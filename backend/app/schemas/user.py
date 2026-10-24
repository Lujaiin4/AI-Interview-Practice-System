"""
Pydantic schemas for representing a user profile.

These models define how user data is shaped when sent back to the
frontend (e.g., after login, or when displaying account info).
No database models or business logic live here.
"""

from datetime import datetime
from pydantic import BaseModel, EmailStr


class UserResponse(BaseModel):
    """Public-facing representation of a user (never includes the password)."""
    id: int
    name: str
    email: EmailStr
    created_at: datetime

    class Config:
        # Allows this schema to be created directly from a database model
        # (e.g., UserResponse.from_orm(user)) once the DB is connected.
        from_attributes = True