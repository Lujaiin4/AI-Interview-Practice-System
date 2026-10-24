"""
Pydantic schemas for authentication.

These models define the shape of data going in and out of the
/auth endpoints (signup, login, token response). No actual
authentication logic lives here - just data validation shapes.
"""

from pydantic import BaseModel, EmailStr, Field


class SignupRequest(BaseModel):
    """Data required to create a new user account."""
    name: str
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    """Data required to log in an existing user."""
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    """Response returned after a successful login (or signup)."""
    access_token: str
    token_type: str = "bearer"


class EmailRequest(BaseModel):
    email: EmailStr


class TokenRequest(BaseModel):
    token: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=256)


class AuthMessageResponse(BaseModel):
    message: str