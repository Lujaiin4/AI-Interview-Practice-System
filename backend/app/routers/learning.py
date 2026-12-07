"""Protected, persistent learning recommendations."""

import logging
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.database import get_db
from app.db.models import (
    Answer,
    Interview,
    LearningGenerationQuota,
    LearningRecommendation,
    Question,
    User,
)
from app.services.ai_service import generate_learning_recommendations

router = APIRouter()
logger = logging.getLogger(__name__)
Language = Literal["en", "ar"]


def owned_interview(interview_id: int, user: User, db: Session) -> Interview:
    interview = db.query(Interview).filter(
        Interview.id == interview_id, Interview.user_id == user.id
    ).first()
    if interview is None:
        raise HTTPException(status_code=404, detail="Interview not found.")
    return interview


def find_record(db: Session, interview_id: int, language: str):
    return db.query(LearningRecommendation).filter_by(
        interview_id=interview_id, language=language
    ).first()


@router.get("/{interview_id}/learning-recommendations")
def get_learning_recommendations(
    interview_id: int,
    language: Language,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    owned_interview(interview_id, user, db)
    record = find_record(db, interview_id, language)
    if record is None:
        raise HTTPException(status_code=404, detail="Recommendations not generated.")
    if record.status == "generating" and record.retry_after:
        retry_after = record.retry_after
        if retry_after.tzinfo is None:
            retry_after = retry_after.replace(tzinfo=timezone.utc)
        if retry_after <= datetime.now(timezone.utc):
            return {"status": "failed", "recommendations": None}
    return {"status": record.status, "recommendations": record.content}


@router.post("/{interview_id}/learning-recommendations")
def create_learning_recommendations(
    interview_id: int,
    language: Language,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    interview = owned_interview(interview_id, user, db)
    answers = (
        db.query(Answer, Question)
        .join(Question, Answer.question_id == Question.id)
        .filter(Question.interview_id == interview_id)
        .order_by(Question.order_index)
        .all()
    )
    if len(answers) != interview.total_questions or interview.overall_score is None:
        raise HTTPException(status_code=409, detail="Interview is not complete.")

    record = find_record(db, interview_id, language)
    if record is None:
        record = LearningRecommendation(interview_id=interview_id, language=language, status="new")
        db.add(record)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
        record = find_record(db, interview_id, language)
    if record.status == "ready":
        return {"status": "ready", "recommendations": record.content}

    now = datetime.now(timezone.utc)
    lease_until = now + timedelta(seconds=120)
    claimed = db.query(LearningRecommendation).filter(
        LearningRecommendation.id == record.id,
        LearningRecommendation.status != "ready",
        or_(LearningRecommendation.retry_after.is_(None), LearningRecommendation.retry_after <= now),
    ).update(
        {"status": "generating", "retry_after": lease_until},
        synchronize_session=False,
    )
    if not claimed:
        db.rollback()
        response.status_code = 202 if record.status == "generating" else 429
        return {"status": record.status, "recommendations": None}

    quota = db.query(LearningGenerationQuota).filter(
        LearningGenerationQuota.user_id == user.id,
        LearningGenerationQuota.next_allowed_at <= now,
    ).update({"next_allowed_at": now + timedelta(seconds=30)}, synchronize_session=False)
    if not quota:
        if db.query(LearningGenerationQuota).filter_by(user_id=user.id).first() is not None:
            db.rollback()
            raise HTTPException(status_code=429, detail="Please wait before trying again.")
        db.add(LearningGenerationQuota(user_id=user.id, next_allowed_at=now + timedelta(seconds=30)))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=429, detail="Please wait before trying again.")

    context = {
        "category": interview.category or interview.mode,
        "specialization": interview.specialization,
        "difficulty": interview.difficulty,
        "overall_score": interview.overall_score,
        "answers": [
            {
                "question_id": question.id,
                "question": question.question_text,
                "answer": answer.answer_text,
                "score": answer.score,
                "weaknesses": answer.weaknesses or [],
            }
            for answer, question in answers
        ],
    }
    try:
        recommendations = generate_learning_recommendations(context, language)
    except Exception:
        logger.exception("Learning recommendation generation failed for interview %s", interview_id)
        db.query(LearningRecommendation).filter(
            LearningRecommendation.id == record.id,
            LearningRecommendation.status == "generating",
            LearningRecommendation.retry_after == lease_until,
        ).update(
            {"status": "failed", "retry_after": datetime.now(timezone.utc) + timedelta(seconds=60)},
            synchronize_session=False,
        )
        db.commit()
        raise HTTPException(status_code=503, detail="Learning recommendations are unavailable.")

    updated = db.query(LearningRecommendation).filter(
        LearningRecommendation.id == record.id,
        LearningRecommendation.status == "generating",
        LearningRecommendation.retry_after == lease_until,
    ).update(
        {"status": "ready", "content": recommendations, "retry_after": None},
        synchronize_session=False,
    )
    db.commit()
    if not updated:
        raise HTTPException(status_code=409, detail="Generation expired; please try again.")
    return {"status": "ready", "recommendations": recommendations}
