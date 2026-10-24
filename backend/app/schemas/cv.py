"""
Pydantic schemas for CV-based interviews.

These models define the shape of data used across the CV pipeline:
Upload -> Extract Text -> Extract Skills -> Generate Questions.
No database models, PDF parsing, or AI logic live here.
"""

from typing import List
from pydantic import BaseModel

from app.schemas.interview import Difficulty, InterviewLength


class CVUploadResponse(BaseModel):
    """Response returned after a CV is uploaded and its text extracted."""
    cv_id: int
    file_name: str
    extracted_text_length: int
    message: str = "CV uploaded and text extracted successfully"


class ExtractedSkillsResponse(BaseModel):
    """Skills extracted from the CV text by the AI (Stage 3 of the pipeline)."""
    cv_id: int
    skills: List[str]


class GenerateQuestionsFromCVRequest(BaseModel):
    """Data required to generate interview questions from an already-processed CV."""
    cv_id: int
    difficulty: Difficulty
    length: InterviewLength


class GenerateQuestionsFromCVResponse(BaseModel):
    """Personalized interview questions generated from the CV's skills (Stage 4)."""
    interview_id: int
    total_questions: int
    first_question: str