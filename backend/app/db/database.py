"""
Database configuration.

Creates the SQLAlchemy engine, session factory,
and database dependency used by FastAPI.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import DATABASE_URL
from app.db.base import Base


# Create the SQLAlchemy engine.
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)


# Create a session factory.
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db():
    """
    Provide a database session for FastAPI endpoints.

    The session is automatically closed after the request.
    """
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()