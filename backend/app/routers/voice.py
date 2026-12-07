"""Authenticated voice submission and feedback retrieval."""

import logging
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import inspect
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.database import get_db
from app.db.models import Answer, Question, User, VoiceAnswerFeedback
from app.routers.interview import save_answer
from app.routers.learning import owned_interview
from app.schemas.interview import SubmitAnswerRequest, SubmitAnswerResponse
from app.services.voice_service import MAX_AUDIO_BYTES, VoiceError, transcribe_and_assess

router = APIRouter()
logger = logging.getLogger(__name__)


def require_voice_schema(db: Session):
    if not inspect(db.get_bind()).has_table("voice_answer_feedback"):
        raise HTTPException(status_code=503, detail="voice_not_configured")


@router.post("/{interview_id}/voice-answer", response_model=SubmitAnswerResponse)
def submit_voice_answer(
    interview_id: int,
    question_id: int = Form(...),
    language: Literal["ar-SA", "en-US"] = Form(...),
    audio: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    owned_interview(interview_id, user, db)
    require_voice_schema(db)
    question = db.query(Question).filter(
        Question.id == question_id, Question.interview_id == interview_id,
    ).with_for_update().first()
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found.")
    if db.query(Answer).filter(Answer.question_id == question_id).first():
        raise HTTPException(status_code=409, detail="answer_already_submitted")

    recording = audio.file.read(MAX_AUDIO_BYTES + 1)
    try:
        transcript, fluency, longest_gap = transcribe_and_assess(recording, language)
    except VoiceError as exc:
        status = 400 if exc.code in {
            "empty_recording", "recording_too_large", "recording_too_long",
            "invalid_recording", "no_speech_detected",
        } else 503
        raise HTTPException(status_code=status, detail=exc.code) from exc
    except (OSError, RuntimeError, ValueError) as exc:
        logger.warning("Speech service failed: %s", type(exc).__name__)
        raise HTTPException(status_code=503, detail="speech_failed") from exc
    finally:
        audio.file.close()

    feedback = {"language": language, "fluency": fluency, "longest_gap": longest_gap}
    return save_answer(
        interview_id, SubmitAnswerRequest(
            question_id=question_id,
            answer_text=transcript,
            language="ar" if language == "ar-SA" else "en",
        ),
        db, voice_feedback=feedback,
    )


@router.get("/{interview_id}/voice-feedback")
def get_voice_feedback(
    interview_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    owned_interview(interview_id, user, db)
    require_voice_schema(db)
    rows = (
        db.query(Question.id, VoiceAnswerFeedback)
        .join(Answer, Answer.question_id == Question.id)
        .join(VoiceAnswerFeedback, VoiceAnswerFeedback.answer_id == Answer.id)
        .filter(Question.interview_id == interview_id)
        .all()
    )
    return {
        "feedback": [
            {
                "question_id": question_id,
                "language": feedback.language,
                "accuracy": feedback.accuracy,
                "completeness": feedback.completeness,
                "fluency": feedback.fluency,
            }
            for question_id, feedback in rows
        ]
    }
