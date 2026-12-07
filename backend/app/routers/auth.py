"""Authentication endpoints for signup, login, and recovery."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException
from passlib.context import CryptContext
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import FRONTEND_URL
from app.core.security import create_access_token
from app.db.database import get_db
from app.db.models import User
from app.schemas.auth import (
    AuthMessageResponse,
    EmailRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignupRequest,
)
from app.services.email_service import send_email


router = APIRouter()

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto",
)

PASSWORD_RESET_TOKEN_LIFETIME = timedelta(minutes=45)
GENERIC_RECOVERY_MESSAGE = (
    "If an account matches that email, instructions will be sent shortly."
)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _is_expired(expires_at: datetime, now: datetime) -> bool:
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at <= now


@router.post("/signup", response_model=AuthMessageResponse)
def signup(
    data: SignupRequest,
    db: Session = Depends(get_db),
):
    """Create an account with a hashed password."""

    existing_user = (
        db.query(User)
        .filter(User.email == data.email)
        .first()
    )
    if existing_user:
        raise HTTPException(status_code=409, detail="Email is already registered.")

    user = User(
        name=data.name,
        email=data.email,
        password_hash=pwd_context.hash(data.password),
        email_verified=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.query(User).filter(User.email == data.email).first():
            raise HTTPException(status_code=409, detail="Email is already registered.")
        raise

    return AuthMessageResponse(message="Account created successfully. You can now log in.")


@router.post("/login")
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    """Authenticate an account using the existing bcrypt hash."""

    user = db.query(User).filter(User.email == data.email).first()
    if not user or not pwd_context.verify(data.password, user.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )

    return {
        "message": "Login successful",
        "user_id": user.id,
        "name": user.name,
        "email": user.email,
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
    }


@router.post("/forgot-password", response_model=AuthMessageResponse)
def forgot_password(
    data: EmailRequest,
    db: Session = Depends(get_db),
):
    """Send a reset link if possible and always return the generic response."""

    user = db.query(User).filter(User.email == data.email).first()
    if user is not None:
        token = secrets.token_urlsafe(32)
        user.password_reset_token_hash = _hash_token(token)
        user.password_reset_expires_at = (
            _utc_now() + PASSWORD_RESET_TOKEN_LIFETIME
        )
        db.commit()

        link = f"{FRONTEND_URL}/reset-password?token={quote(token, safe='')}"
        body = (
            "A password reset was requested for your AI Interview Practice account.\n\n"
            f"Reset your password using this link:\n{link}\n\n"
            "This link expires in 45 minutes. If you did not request a reset, "
            "you can ignore this email."
        )
        try:
            send_email(
                user.email,
                "Reset your AI Interview Practice password",
                body,
            )
        except Exception:
            pass

    return AuthMessageResponse(message=GENERIC_RECOVERY_MESSAGE)


@router.post("/reset-password", response_model=AuthMessageResponse)
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    """Set a new password and consume its reset token."""

    user = (
        db.query(User)
        .filter(User.password_reset_token_hash == _hash_token(data.token))
        .first()
    )
    now = _utc_now()
    if (
        user is None
        or user.password_reset_expires_at is None
        or _is_expired(user.password_reset_expires_at, now)
    ):
        raise HTTPException(
            status_code=400,
            detail="Password reset link is invalid or expired.",
        )

    user.password_hash = pwd_context.hash(data.new_password)
    user.password_reset_token_hash = None
    user.password_reset_expires_at = None
    db.commit()
    return AuthMessageResponse(
        message="Password reset successfully. You can now log in."
    )