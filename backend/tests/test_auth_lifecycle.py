"""Authentication and password recovery tests using an in-memory database."""

import hashlib
import re
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch
from urllib.parse import parse_qs, urlparse

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.db.models import Base, User
from app.routers import auth as auth_router
from app.schemas.auth import EmailRequest, LoginRequest, ResetPasswordRequest, SignupRequest
from app.services import email_service


class AuthLifecycleTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.session = sessionmaker(bind=self.engine)()
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.session.close)
        self.signup_data = SignupRequest(
            name="Test User",
            email="test@example.com",
            password="example-password-123",
        )

    def signup(self):
        return auth_router.signup(self.signup_data, self.session)

    def login(self, password="example-password-123"):
        return auth_router.login(
            LoginRequest(email=self.signup_data.email, password=password),
            self.session,
        )

    def user(self):
        return self.session.query(User).filter(User.email == self.signup_data.email).one()

    def test_password_hash_and_verification(self):
        test_password = "synthetic-password-for-test"
        password_hash = auth_router.pwd_context.hash(test_password)

        self.assertTrue(password_hash.startswith("$2b$"))
        self.assertTrue(auth_router.pwd_context.verify(test_password, password_hash))
        self.assertFalse(auth_router.pwd_context.verify("incorrect-password", password_hash))

    def test_existing_bcrypt_hashes_remain_compatible(self):
        legacy_hash = "$2a$05$CCCCCCCCCCCCCCCCCCCCC.E5YPO9kmyuRGyh0XouQYb4YMJKvyOeW"
        for prefix in ("2a", "2b", "2y"):
            password_hash = f"${prefix}${legacy_hash[4:]}"
            with self.subTest(prefix=prefix):
                self.assertTrue(auth_router.pwd_context.verify("U*U", password_hash))
                self.assertFalse(auth_router.pwd_context.verify("incorrect-password", password_hash))

    def test_signup_without_smtp_creates_account_and_allows_login(self):
        with (
            patch.object(email_service, "SMTP_HOST", ""),
            patch.object(email_service, "SMTP_USERNAME", ""),
            patch.object(email_service, "SMTP_PASSWORD", ""),
            patch.object(email_service, "SMTP_FROM_EMAIL", ""),
            patch.object(auth_router, "send_email") as send_email,
            patch.object(auth_router.secrets, "token_urlsafe") as create_token,
        ):
            response = self.signup()

        user = self.user()
        self.assertIn("created", response.message.lower())
        self.assertTrue(user.email_verified)
        self.assertIsNone(user.email_verification_token_hash)
        self.assertIsNone(user.email_verification_expires_at)
        send_email.assert_not_called()
        create_token.assert_not_called()
        self.assertNotEqual(user.password_hash, self.signup_data.password)
        self.assertTrue(auth_router.pwd_context.verify(self.signup_data.password, user.password_hash))
        self.assertEqual(self.login()["user_id"], user.id)

    def test_existing_unverified_user_can_log_in(self):
        self.signup()
        user = self.user()
        user.email_verified = False
        self.session.commit()

        self.assertEqual(self.login()["user_id"], user.id)
        with self.assertRaises(HTTPException) as error:
            self.login("incorrect-password")
        self.assertEqual(error.exception.status_code, 401)

    def test_duplicate_email_is_rejected_without_changing_user(self):
        self.signup()
        user = self.user()
        previous_hash = user.password_hash

        with self.assertRaises(HTTPException) as error:
            self.signup()
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(self.session.query(User).count(), 1)
        self.assertEqual(user.password_hash, previous_hash)

    def test_concurrent_duplicate_signup_is_rejected(self):
        db = MagicMock()
        db.query.return_value.filter.return_value.first.side_effect = [None, User()]
        db.commit.side_effect = IntegrityError("insert", {}, ValueError())

        with self.assertRaises(HTTPException) as error:
            auth_router.signup(self.signup_data, db)
        self.assertEqual(error.exception.status_code, 409)
        db.rollback.assert_called_once()

    def test_unrelated_integrity_errors_are_not_hidden(self):
        db = MagicMock()
        db.query.return_value.filter.return_value.first.return_value = None
        db.commit.side_effect = IntegrityError("insert", {}, ValueError())

        with self.assertRaises(IntegrityError):
            auth_router.signup(self.signup_data, db)
        db.rollback.assert_called_once()

    def test_password_reset_email_token_and_login(self):
        self.signup()
        user = self.user()
        previous_hash = user.password_hash
        with patch.object(auth_router, "send_email", return_value=True) as send_email:
            known = auth_router.forgot_password(EmailRequest(email=user.email), self.session)
            unknown = auth_router.forgot_password(
                EmailRequest(email="unknown@example.com"), self.session
            )
        self.assertEqual(known.message, unknown.message)
        send_email.assert_called_once()
        body = send_email.call_args.args[2]
        link = re.search(r"https?://\S+", body).group()
        token = parse_qs(urlparse(link).query)["token"][0]
        self.assertEqual(user.password_reset_token_hash, hashlib.sha256(token.encode()).hexdigest())
        self.assertIsNotNone(user.password_reset_expires_at)

        auth_router.reset_password(
            ResetPasswordRequest(token=token, new_password="replacement-password-456"),
            self.session,
        )
        self.assertNotEqual(user.password_hash, previous_hash)
        self.assertIsNone(user.password_reset_token_hash)
        self.assertIsNone(user.password_reset_expires_at)
        with self.assertRaises(HTTPException) as error:
            self.login()
        self.assertEqual(error.exception.status_code, 401)
        self.assertEqual(self.login("replacement-password-456")["user_id"], user.id)
        with self.assertRaises(HTTPException) as error:
            auth_router.reset_password(
                ResetPasswordRequest(token=token, new_password="another-password-789"),
                self.session,
            )
        self.assertEqual(error.exception.status_code, 400)

    def test_expired_and_invalid_reset_tokens_are_rejected(self):
        self.signup()
        user = self.user()
        token = "expired-reset-token"
        user.password_reset_token_hash = hashlib.sha256(token.encode()).hexdigest()
        user.password_reset_expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        self.session.commit()
        previous_hash = user.password_hash

        for candidate in (token, "invalid-reset-token"):
            with self.subTest(candidate=candidate), self.assertRaises(HTTPException) as error:
                auth_router.reset_password(
                    ResetPasswordRequest(token=candidate, new_password="replacement-password-456"),
                    self.session,
                )
            self.assertEqual(error.exception.status_code, 400)
        self.assertEqual(user.password_hash, previous_hash)

    def test_email_verification_endpoints_are_removed(self):
        paths = {route.path for route in auth_router.router.routes}
        self.assertNotIn("/verify-email", paths)
        self.assertNotIn("/resend-verification", paths)


if __name__ == "__main__":
    unittest.main()
