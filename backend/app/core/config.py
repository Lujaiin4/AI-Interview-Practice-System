"""
Application settings and constants.
"""

import os

from dotenv import load_dotenv


# Load environment variables from backend/.env
load_dotenv()


# Basic app metadata
APP_NAME = "AI Interview Practice System"
APP_VERSION = "0.1.0"


# Database
DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL is not configured. Add the PostgreSQL connection URL "
        "to backend/.env."
    )


# OpenAI
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

# Email delivery. Credentials are read only from the backend environment.
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587") or "587")
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", "")
FRONTEND_URL = os.getenv(
    "FRONTEND_URL",
    "http://localhost:5173",
).rstrip("/")


# JWT authentication
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")

if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is not configured.")
JWT_ALGORITHM = "HS256"
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = 60


# Interview length options
INTERVIEW_LENGTH_OPTIONS = {
    "quick": 5,
    "standard": 8,
    "comprehensive": 10,
}


# Score thresholds
RECOMMENDATION_THRESHOLDS = {
    "hire": 90,
    "consider": 80,
}