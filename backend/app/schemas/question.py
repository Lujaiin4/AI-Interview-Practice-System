"""
Pydantic schemas for questions and answers.

These models define the shape of data used when a user submits an
answer to a question, and the AI evaluation returned for that answer.
No database models or business logic live here.
"""

from typing import List, Optional
from pydantic import BaseModel


class SubmitAnswerRequest(BaseModel):
    """Data required to submit an answer to the current question."""
    question_id: int
    answer_text: str


class AnswerEvaluationResponse(BaseModel):
    """AI evaluation result for a single submitted answer."""
    score: float
    strengths: List[str]
    weaknesses: List[str]
    suggested_answer: str


class NextQuestionResponse(BaseModel):
    """The next question to show the user, or None if the interview is finished."""
    question_id: Optional[int] = None
    question_text: Optional[str] = None
    question_number: int
    total_questions: int
    is_last_question: bool