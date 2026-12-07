"""
Pydantic schemas for interviews.

These models define the shape of data used to start an interview,
submit answers, and return interview results.
"""

from datetime import datetime
from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel


class InterviewMode(str, Enum):
    """Whether this is a general interview or based on an uploaded CV."""

    general = "general"
    cv_based = "cv_based"


class InterviewCategory(str, Enum):
    """Interview track."""

    hr = "hr"
    technical = "technical"
    mixed = "mixed"


class Specialization(str, Enum):
    """Technical specialization."""

    software_engineering = "software_engineering"
    artificial_intelligence = "artificial_intelligence"
    cybersecurity = "cybersecurity"
    data_science = "data_science"
    web_development = "web_development"
    cloud_computing = "cloud_computing"


class Difficulty(str, Enum):
    """Interview difficulty level."""

    beginner = "beginner"
    intermediate = "intermediate"
    advanced = "advanced"


class InterviewLength(str, Enum):
    """Interview length."""

    quick = "quick"
    standard = "standard"
    comprehensive = "comprehensive"


class StartInterviewRequest(BaseModel):
    """Data required to start a new interview session."""

    user_id: int
    mode: InterviewMode
    cv_id: Optional[int] = None
    category: Optional[InterviewCategory] = None
    specialization: Optional[Specialization] = None
    difficulty: Difficulty
    length: InterviewLength


class StartInterviewResponse(BaseModel):
    """Response returned after successfully starting an interview."""

    interview_id: int
    total_questions: int
    first_question: str
    first_question_id: int


class SubmitAnswerRequest(BaseModel):
    """Data required to submit an answer to a question."""

    question_id: int
    answer_text: str
    language: Literal["ar", "en"] | None = None


class SubmitAnswerResponse(BaseModel):
    """Response returned after submitting and evaluating an answer."""

    interview_id: int
    question_id: int
    message: str

    score: float
    strengths: list[str]
    weaknesses: list[str]
    suggested_answer: str

    next_question: Optional[str] = None
    next_question_id: Optional[int] = None


class InterviewResultResponse(BaseModel):
    """Summary of a completed interview's result."""

    interview_id: int
    overall_score: float
    recommendation: str
    created_at: datetime

    class Config:
        from_attributes = True