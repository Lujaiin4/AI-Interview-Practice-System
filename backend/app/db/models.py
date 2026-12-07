"""
SQLAlchemy ORM models.
"""

from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    Float,
    Index,
    Text,
    JSON,
    ForeignKey,
    UniqueConstraint,
    text,
    true,
)
from sqlalchemy.orm import relationship

from app.db.base import Base


class User(Base):
    """A registered user."""

    __tablename__ = "users"
    __table_args__ = (
        Index(
            "uq_users_email_verification_token_hash",
            "email_verification_token_hash",
            unique=True,
            postgresql_where=text("email_verification_token_hash IS NOT NULL"),
            sqlite_where=text("email_verification_token_hash IS NOT NULL"),
        ),
        Index(
            "uq_users_password_reset_token_hash",
            "password_reset_token_hash",
            unique=True,
            postgresql_where=text("password_reset_token_hash IS NOT NULL"),
            sqlite_where=text("password_reset_token_hash IS NOT NULL"),
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    email_verified = Column(
        Boolean,
        nullable=False,
        default=True,
        server_default=true(),
    )
    email_verification_token_hash = Column(String(64), nullable=True)
    email_verification_expires_at = Column(DateTime(timezone=True), nullable=True)
    password_reset_token_hash = Column(String(64), nullable=True)
    password_reset_expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    interviews = relationship(
        "Interview",
        back_populates="user",
        cascade="all, delete-orphan",
    )

    cvs = relationship(
        "CV",
        back_populates="user",
        cascade="all, delete-orphan",
    )


class CV(Base):
    """An uploaded CV."""

    __tablename__ = "cvs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    file_name = Column(String, nullable=False)
    extracted_text = Column(Text, nullable=True)
    extracted_skills = Column(JSON, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="cvs")
    interviews = relationship("Interview", back_populates="cv")


class Interview(Base):
    """A single interview session."""

    __tablename__ = "interviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    cv_id = Column(Integer, ForeignKey("cvs.id"), nullable=True)

    mode = Column(String, nullable=False)
    category = Column(String, nullable=True)
    specialization = Column(String, nullable=True)
    difficulty = Column(String, nullable=False)

    total_questions = Column(Integer, nullable=False)
    overall_score = Column(Float, nullable=True)
    recommendation = Column(String, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="interviews")
    cv = relationship("CV", back_populates="interviews")

    questions = relationship(
        "Question",
        back_populates="interview",
        cascade="all, delete-orphan",
    )


class Question(Base):
    """A question belonging to an interview."""

    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    interview_id = Column(Integer, ForeignKey("interviews.id"), nullable=False)

    question_text = Column(Text, nullable=False)
    order_index = Column(Integer, nullable=False)

    interview = relationship("Interview", back_populates="questions")

    answer = relationship(
        "Answer",
        back_populates="question",
        uselist=False,
        cascade="all, delete-orphan",
    )


class Answer(Base):
    """A user's answer and AI evaluation."""

    __tablename__ = "answers"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(
        Integer,
        ForeignKey("questions.id"),
        nullable=False,
        unique=True,
    )

    answer_text = Column(Text, nullable=False)

    score = Column(Float, nullable=True)
    strengths = Column(JSON, nullable=True)
    weaknesses = Column(JSON, nullable=True)

    suggested_answer = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    question = relationship("Question", back_populates="answer")


class VoiceAnswerFeedback(Base):
    """Audio-based and content-specific feedback for a submitted answer."""

    __tablename__ = "voice_answer_feedback"

    answer_id = Column(Integer, ForeignKey("answers.id"), primary_key=True)
    language = Column(String(5), nullable=False)
    accuracy = Column(Text, nullable=False)
    completeness = Column(Text, nullable=False)
    fluency = Column(Float, nullable=True)


class LearningRecommendation(Base):
    """Stored learning guidance for an interview and language."""

    __tablename__ = "learning_recommendations"
    __table_args__ = (
        UniqueConstraint("interview_id", "language"),
    )

    id = Column(Integer, primary_key=True)
    interview_id = Column(Integer, ForeignKey("interviews.id"), nullable=False)
    language = Column(String(2), nullable=False)
    status = Column(String(16), nullable=False)
    content = Column(JSON, nullable=True)
    retry_after = Column(DateTime(timezone=True), nullable=True)


class LearningGenerationQuota(Base):
    """Shared generation cooldown for a user."""

    __tablename__ = "learning_generation_quotas"

    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    next_allowed_at = Column(DateTime(timezone=True), nullable=False)