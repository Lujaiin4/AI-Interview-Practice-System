"""
Database configuration.

Creates the SQLAlchemy engine, session factory,
and database dependency used by FastAPI.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from app.core.config import DATABASE_URL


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


# Base class for SQLAlchemy models.
Base = declarative_base()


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