"""Focused tests for email verification and password recovery."""

import hashlib
import re
import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse
from unittest.mock import patch

from fastapi import HTTPException

from app.db.models import User
from app.routers import auth as auth_router
from app.schemas.auth import (
    EmailRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignupRequest,
    TokenRequest,
)


class FakeQuery:
    def __init__(self, db):
        self.db = db
        self.criteria = []

    def filter(self, *criteria):
        self.criteria.extend(criteria)
        return self

    def first(self):
        for criterion in self.criteria:
            key = criterion.left.key
            value = criterion.right.value
            for user in self.db.users:
                if getattr(user, key) == value:
                    return user
        return None


class FakeDB:
    def __init__(self, users=None):
        self.users = list(users or [])
        self.next_id = 100
        self.commits = 0

    def query(self, _model):
        return FakeQuery(self)

    def add(self, user):
        user.id = self.next_id
        self.next_id += 1
        self.users.append(user)

    def commit(self):
        self.commits += 1

    def refresh(self, _user):
        pass


def token_from_email(call):
    args = call.args if hasattr(call, "args") else call
    body = args[2]
    links = re.findall(r"https?://\S+", body)
    return parse_qs(urlparse(links[0]).query)["token"][0]


class AuthLifecycleTests(unittest.TestCase):
    def setUp(self):
        self.db = FakeDB()

    def create_unverified_user(self):
        user = User(
            id=10,
            name="Test User",
            email="test@example.com",
            password_hash="old-hash",
            email_verified=False,
            email_verification_token_hash=None,
            email_verification_expires_at=None,
            password_reset_token_hash=None,
            password_reset_expires_at=None,
        )
        self.db.users.append(user)
        return user

    def test_signup_creates_unverified_account_and_sends_link(self):
        with (
            patch.object(auth_router.pwd_context, "hash", return_value="bcrypt-hash"),
            patch.object(auth_router, "send_email", return_value=True) as send_email,
        ):
            response = auth_router.signup(
                SignupRequest(
                    name="New User",
                    email="new@example.com",
                    password="strong-password",
                ),
                self.db,
            )

        user = next(user for user in self.db.users if user.email == "new@example.com")
        self.assertFalse(user.email_verified)
        self.assertEqual(user.password_hash, "bcrypt-hash")
        self.assertEqual(response.message, auth_router.GENERIC_SIGNUP_MESSAGE)
        raw_token = token_from_email(send_email.call_args)
        self.assertNotEqual(user.email_verification_token_hash, raw_token)
        self.assertEqual(
            user.email_verification_token_hash,
            hashlib.sha256(raw_token.encode()).hexdigest(),
        )

    def test_signup_existing_email_uses_same_generic_response(self):
        user = self.create_unverified_user()
        with patch.object(auth_router, "send_email", return_value=True) as send_email:
            response = auth_router.signup(
                SignupRequest(
                    name="Another Name",
                    email=user.email,
                    password="strong-password",
                ),
                self.db,
            )

        self.assertEqual(response.message, auth_router.GENERIC_SIGNUP_MESSAGE)
        self.assertEqual(len(self.db.users), 1)
        send_email.assert_called_once()

    def test_verification_succeeds_and_token_is_single_use(self):
        user = self.create_unverified_user()
        token = "verification-token"
        user.email_verification_token_hash = hashlib.sha256(token.encode()).hexdigest()
        user.email_verification_expires_at = datetime.now(timezone.utc) + timedelta(hours=1)

        response = auth_router.verify_email(TokenRequest(token=token), self.db)

        self.assertTrue(user.email_verified)
        self.assertIsNone(user.email_verification_token_hash)
        self.assertIsNone(user.email_verification_expires_at)
        self.assertIn("verified", response.message.lower())
        with self.assertRaises(HTTPException) as context:
            auth_router.verify_email(TokenRequest(token=token), self.db)
        self.assertEqual(context.exception.status_code, 400)

    def test_invalid_verification_token_fails(self):
        with self.assertRaises(HTTPException) as context:
            auth_router.verify_email(TokenRequest(token="not-valid"), self.db)
        self.assertEqual(context.exception.status_code, 400)

    def test_expired_verification_token_fails(self):
        user = self.create_unverified_user()
        token = "expired-verification-token"
        user.email_verification_token_hash = hashlib.sha256(token.encode()).hexdigest()
        user.email_verification_expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        with self.assertRaises(HTTPException) as context:
            auth_router.verify_email(TokenRequest(token=token), self.db)
        self.assertEqual(context.exception.status_code, 400)
        self.assertFalse(user.email_verified)

    def test_resend_verification_issues_new_token_and_is_generic(self):
        user = self.create_unverified_user()
        user.email_verification_token_hash = "old-hash"
        with patch.object(auth_router, "send_email", return_value=True) as send_email:
            response = auth_router.resend_verification(
                EmailRequest(email="test@example.com"),
                self.db,
            )
            unknown_response = auth_router.resend_verification(
                EmailRequest(email="unknown@example.com"),
                self.db,
            )

        self.assertEqual(response.message, unknown_response.message)
        self.assertEqual(send_email.call_count, 1)
        self.assertNotEqual(user.email_verification_token_hash, "old-hash")

    def test_forgot_password_response_is_generic_for_known_and_unknown(self):
        user = self.create_unverified_user()
        with patch.object(auth_router, "send_email", return_value=True):
            known = auth_router.forgot_password(
                EmailRequest(email=user.email),
                self.db,
            )
            unknown = auth_router.forgot_password(
                EmailRequest(email="unknown@example.com"),
                self.db,
            )

        self.assertEqual(known.message, unknown.message)
        self.assertIsNotNone(user.password_reset_token_hash)
        self.assertIsNotNone(user.password_reset_expires_at)

    def test_reset_password_changes_hash_and_consumes_token(self):
        user = self.create_unverified_user()
        token = "reset-token"
        user.password_reset_token_hash = hashlib.sha256(token.encode()).hexdigest()
        user.password_reset_expires_at = datetime.now(timezone.utc) + timedelta(minutes=20)

        with patch.object(auth_router.pwd_context, "hash", return_value="new-bcrypt-hash"):
            response = auth_router.reset_password(
                ResetPasswordRequest(token=token, new_password="new-password-123"),
                self.db,
            )

        self.assertEqual(user.password_hash, "new-bcrypt-hash")
        self.assertIsNone(user.password_reset_token_hash)
        self.assertIsNone(user.password_reset_expires_at)
        self.assertIn("reset", response.message.lower())
        with self.assertRaises(HTTPException):
            auth_router.reset_password(
                ResetPasswordRequest(token=token, new_password="other-password-123"),
                self.db,
            )

    def test_expired_reset_token_fails(self):
        user = self.create_unverified_user()
        token = "expired-reset-token"
        user.password_reset_token_hash = hashlib.sha256(token.encode()).hexdigest()
        user.password_reset_expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)

        with self.assertRaises(HTTPException) as context:
            auth_router.reset_password(
                ResetPasswordRequest(token=token, new_password="new-password-123"),
                self.db,
            )
        self.assertEqual(context.exception.status_code, 400)
        self.assertEqual(user.password_hash, "old-hash")

    def test_reset_token_cannot_be_reused(self):
        user = self.create_unverified_user()
        token = "one-use-reset-token"
        user.password_reset_token_hash = hashlib.sha256(token.encode()).hexdigest()
        user.password_reset_expires_at = datetime.now(timezone.utc) + timedelta(minutes=20)

        with patch.object(auth_router.pwd_context, "hash", return_value="updated-hash"):
            auth_router.reset_password(
                ResetPasswordRequest(token=token, new_password="new-password-123"),
                self.db,
            )
            with self.assertRaises(HTTPException):
                auth_router.reset_password(
                    ResetPasswordRequest(token=token, new_password="again-password-123"),
                    self.db,
                )

        self.assertEqual(user.password_hash, "updated-hash")

    def test_existing_verified_login_behavior_is_preserved(self):
        user = User(
            id=25,
            name="Existing User",
            email="existing@example.com",
            password_hash="existing-hash",
            email_verified=True,
        )
        self.db.users.append(user)

        with patch.object(auth_router.pwd_context, "verify", return_value=True):
            response = auth_router.login(
                LoginRequest(email=user.email, password="existing-password"),
                self.db,
            )

        self.assertEqual(response["user_id"], user.id)
        self.assertEqual(response["email"], user.email)

    def test_unverified_login_requests_email_verification(self):
        user = self.create_unverified_user()
        with patch.object(auth_router.pwd_context, "verify", return_value=True):
            with self.assertRaises(HTTPException) as context:
                auth_router.login(
                    LoginRequest(email=user.email, password="old-password"),
                    self.db,
                )
        self.assertEqual(context.exception.status_code, 403)
        self.assertIn("verify your email", context.exception.detail.lower())

    def test_real_database_auth_lifecycle_and_password_login(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import sessionmaker
        from app.db.database import Base
        
        engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(engine)
        test_session_factory = sessionmaker(bind=engine)
        email_calls = []

        def capture_email(*args):
            email_calls.append(args)
            return True

        try:
            with test_session_factory() as session, patch.object(
                auth_router,
                "send_email",
                side_effect=capture_email,
            ):
                signup_response = auth_router.signup(
                    SignupRequest(
                        name="Integration User",
                        email="integration@example.com",
                        password="old-password-123",
                    ),
                    session,
                )
                self.assertEqual(
                    signup_response.message,
                    auth_router.GENERIC_SIGNUP_MESSAGE,
                )

                user = (
                    session.query(User)
                    .filter(User.email == "integration@example.com")
                    .one()
                )
                self.assertFalse(user.email_verified)
                verification_token = token_from_email(email_calls[-1])
                auth_router.verify_email(
                    TokenRequest(token=verification_token),
                    session,
                )
                session.expire_all()
                user = session.query(User).filter(User.id == user.id).one()
                self.assertTrue(user.email_verified)

                login_response = auth_router.login(
                    LoginRequest(
                        email=user.email,
                        password="old-password-123",
                    ),
                    session,
                )
                self.assertEqual(login_response["user_id"], user.id)

                auth_router.forgot_password(
                    EmailRequest(email=user.email),
                    session,
                )
                reset_token = token_from_email(email_calls[-1])
                previous_password_hash = user.password_hash
                auth_router.reset_password(
                    ResetPasswordRequest(
                        token=reset_token,
                        new_password="new-password-456",
                    ),
                    session,
                )
                session.expire_all()
                user = session.query(User).filter(User.id == user.id).one()
                self.assertNotEqual(user.password_hash, previous_password_hash)

                with self.assertRaises(HTTPException):
                    auth_router.login(
                        LoginRequest(
                            email=user.email,
                            password="old-password-123",
                        ),
                        session,
                    )
                self.assertEqual(
                    auth_router.login(
                        LoginRequest(
                            email=user.email,
                            password="new-password-456",
                        ),
                        session,
                    )["user_id"],
                    user.id,
                )
                with self.assertRaises(HTTPException):
                    auth_router.reset_password(
                        ResetPasswordRequest(
                            token=reset_token,
                            new_password="third-password-789",
                        ),
                        session,
                    )
        finally:
            Base.metadata.drop_all(engine)
            engine.dispose()


if __name__ == "__main__":
    unittest.main()