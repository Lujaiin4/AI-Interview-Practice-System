"""
Interview endpoints.

Handles:
- Starting interviews
- Submitting answers
- AI evaluation
- Retrieving interview results
"""

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import inspect
from sqlalchemy.orm import Session

from app.core.security import bearer, get_current_user
from app.db.database import get_db
from app.db.models import CV, Interview, Question, Answer, VoiceAnswerFeedback
from app.schemas.interview import (
    StartInterviewRequest,
    StartInterviewResponse,
    SubmitAnswerRequest,
    SubmitAnswerResponse,
)
from app.core.config import INTERVIEW_LENGTH_OPTIONS
from app.services.ai_service import (
    evaluate_cv_interview_answer,
    generate_interview_questions,
    generate_cv_interview_questions,
    evaluate_interview_answer,
)


router = APIRouter()


@router.get("/user/{user_id}")
def get_user_interviews(
    user_id: int,
    db: Session = Depends(get_db),
):
    """Get all interviews for a specific user."""

    interviews = (
        db.query(Interview)
        .filter(Interview.user_id == user_id)
        .order_by(Interview.created_at.desc())
        .all()
    )

    return [
        {
            "interview_id": interview.id,
            "overall_score": interview.overall_score,
            "recommendation": interview.recommendation,
            "created_at": interview.created_at,
            "total_questions": interview.total_questions,
        }
        for interview in interviews
    ]


@router.post(
    "/start",
    response_model=StartInterviewResponse,
)
def start_interview(
    data: StartInterviewRequest,
    db: Session = Depends(get_db),
):
    """Create a new interview and generate AI questions."""

    from app.db.models import User

    user = (
        db.query(User)
        .filter(User.id == data.user_id)
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    cv = None

    if data.mode.value == "cv_based":
        if data.cv_id is None:
            raise HTTPException(
                status_code=400,
                detail="cv_id is required for a CV-based interview",
            )

        if data.category is not None or data.specialization is not None:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Category and specialization are not used "
                    "for CV-based interviews"
                ),
            )

        cv = (
            db.query(CV)
            .filter(CV.id == data.cv_id)
            .first()
        )

        if cv is None:
            raise HTTPException(
                status_code=404,
                detail="CV not found",
            )

        if cv.user_id != data.user_id:
            raise HTTPException(
                status_code=403,
                detail="CV does not belong to this user",
            )

        if not cv.extracted_text or not cv.extracted_text.strip():
            raise HTTPException(
                status_code=422,
                detail="CV has no extracted text; upload a readable CV first",
            )

    # Validate general interview options
    if data.mode.value == "general":

        if data.category is None:
            raise HTTPException(
                status_code=400,
                detail="Category is required for a general interview",
            )

        # Specialization is required only for technical interviews.
        if (
            data.category.value == "technical"
            and data.specialization is None
        ):
            raise HTTPException(
                status_code=400,
                detail="Specialization is required for a technical interview",
            )

        # Mixed interviews can optionally use a specialization,
        # because their technical questions can use it.
        if data.category.value == "hr":
            data.specialization = None

    total_questions = INTERVIEW_LENGTH_OPTIONS[
        data.length.value
    ]

    # Generate AI questions
    try:

        if data.mode.value == "cv_based":
            generated_questions = generate_cv_interview_questions(
                cv_text=cv.extracted_text,
                difficulty=data.difficulty.value,
                number_of_questions=total_questions,
            )

            if len(generated_questions) != total_questions:
                raise HTTPException(
                    status_code=500,
                    detail="AI did not generate the requested number of CV-based questions",
                )

        elif data.category and data.category.value == "mixed":
            # Mixed interview:
            # 50% technical and 50% behavioral.
            technical_count = (
                total_questions + 1
            ) // 2

            behavioral_count = (
                total_questions // 2
            )

            technical_questions = (
                generate_interview_questions(
                    category="technical",
                    specialization=(
                        data.specialization.value
                        if data.specialization
                        else None
                    ),
                    difficulty=data.difficulty.value,
                    number_of_questions=technical_count,
                )
            )

            behavioral_questions = (
                generate_interview_questions(
                    category="hr",
                    specialization=None,
                    difficulty=data.difficulty.value,
                    number_of_questions=behavioral_count,
                )
            )

            if (
                len(technical_questions) < technical_count
                or len(behavioral_questions) < behavioral_count
            ):
                raise HTTPException(
                    status_code=500,
                    detail="AI did not generate enough questions",
                )

            # Alternate technical and behavioral questions
            # to keep the interview mixed throughout.
            generated_questions = []

            for index in range(
                max(
                    technical_count,
                    behavioral_count,
                )
            ):
                if index < technical_count:
                    generated_questions.append(
                        technical_questions[index]
                    )

                if index < behavioral_count:
                    generated_questions.append(
                        behavioral_questions[index]
                    )

        else:
            ai_category = (
                data.category.value
                if data.category
                else "cv_based"
            )

            generated_questions = (
                generate_interview_questions(
                    category=ai_category,
                    specialization=(
                        data.specialization.value
                        if data.specialization
                        else None
                    ),
                    difficulty=data.difficulty.value,
                    number_of_questions=total_questions,
                )
            )

    except HTTPException:
        raise

    except Exception as e:
        if data.mode.value != "cv_based":
            print(
                "AI QUESTION GENERATION ERROR:",
                e,
            )

        raise HTTPException(
            status_code=500,
            detail="Failed to generate interview questions",
        )

    if len(generated_questions) < total_questions:
        raise HTTPException(
            status_code=500,
            detail="AI did not generate enough questions",
        )

    generated_questions = generated_questions[
        :total_questions
    ]

    # Create interview
    interview = Interview(
        user_id=data.user_id,
        mode=data.mode.value,
        cv_id=cv.id if cv else None,
        category=(
            data.category.value
            if data.category
            else None
        ),
        specialization=(
            data.specialization.value
            if data.specialization
            else None
        ),
        difficulty=data.difficulty.value,
        total_questions=total_questions,
    )

    db.add(interview)
    db.commit()
    db.refresh(interview)

    # Save AI-generated questions
    questions = []

    for index, question_text in enumerate(
        generated_questions,
        start=1,
    ):
        question = Question(
            interview_id=interview.id,
            question_text=question_text,
            order_index=index,
        )

        db.add(question)
        questions.append(question)

    db.commit()

    return StartInterviewResponse(
        interview_id=interview.id,
        total_questions=total_questions,
        first_question=questions[0].question_text,
        first_question_id=questions[0].id,
    )


@router.post(
    "/{interview_id}/answer",
    response_model=SubmitAnswerResponse,
)
def submit_answer(
    interview_id: int,
    data: SubmitAnswerRequest,
    db: Session = Depends(get_db),
):
    return save_answer(interview_id, data, db)


def save_answer(
    interview_id: int,
    data: SubmitAnswerRequest,
    db: Session,
    voice_feedback: dict | None = None,
):
    """
    Submit an answer, evaluate it using AI,
    save the evaluation, and calculate the
    final interview score when all questions are answered.
    """

    # Find interview
    interview = (
        db.query(Interview)
        .filter(Interview.id == interview_id)
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found",
        )

    # Find question
    question = (
        db.query(Question)
        .filter(
            Question.id == data.question_id,
            Question.interview_id == interview_id,
        )
        .with_for_update()
        .first()
    )

    if not question:
        raise HTTPException(
            status_code=404,
            detail="Question not found for this interview",
        )

    # Prevent duplicate answers
    existing_answer = (
        db.query(Answer)
        .filter(
            Answer.question_id == data.question_id
        )
        .first()
    )

    if existing_answer:
        raise HTTPException(
            status_code=400,
            detail="An answer has already been submitted for this question",
        )

    # Prevent empty answers
    if not data.answer_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Answer cannot be empty",
        )

    answer_text = data.answer_text.strip()

    # Evaluate answer using AI
    try:
        if interview.mode == "cv_based":
            if interview.cv_id is None:
                raise HTTPException(
                    status_code=500,
                    detail="CV-based interview is missing its CV association",
                )

            cv = (
                db.query(CV)
                .filter(CV.id == interview.cv_id)
                .first()
            )

            if cv is None or not cv.extracted_text:
                raise HTTPException(
                    status_code=500,
                    detail="CV context is unavailable for this interview",
                )

            evaluation = evaluate_cv_interview_answer(
                question=question.question_text,
                answer=answer_text,
                cv_text=cv.extracted_text,
                difficulty=interview.difficulty,
                language=data.language,
            )
        else:
            evaluation = evaluate_interview_answer(
                question=question.question_text,
                answer=answer_text,
                category=(
                    interview.category
                    if interview.category
                    else "cv_based"
                ),
                specialization=interview.specialization,
                difficulty=interview.difficulty,
                language=data.language,
            )

    except HTTPException:
        raise
    except Exception as e:
        if interview.mode != "cv_based":
            print(
                "AI ANSWER EVALUATION ERROR:",
                e,
            )

        raise HTTPException(
            status_code=500,
            detail="Failed to evaluate the answer",
        )

    # Save answer and AI evaluation
    answer = Answer(
        question_id=data.question_id,
        answer_text=answer_text,
        score=evaluation["score"],
        strengths={
            "version": 1,
            "items": evaluation["strengths"],
            "accuracy": evaluation["accuracy"],
            "completeness": evaluation["completeness"],
            "speech_gap_seconds": voice_feedback["longest_gap"] if voice_feedback is not None else None,
        },
        weaknesses=evaluation["weaknesses"],
        suggested_answer=evaluation["suggested_answer"],
    )

    db.add(answer)
    if voice_feedback is not None:
        db.flush()
        db.add(VoiceAnswerFeedback(
            answer_id=answer.id,
            language=voice_feedback["language"],
            fluency=voice_feedback["fluency"],
            accuracy=evaluation["accuracy"],
            completeness=evaluation["completeness"],
        ))
    db.commit()
    db.refresh(answer)

    # Get all answered questions for this interview
    answered_questions = (
        db.query(Answer)
        .join(
            Question,
            Answer.question_id == Question.id,
        )
        .filter(
            Question.interview_id == interview_id
        )
        .all()
    )

    # Check if the interview is complete
    if len(answered_questions) == interview.total_questions:

        # Calculate overall score
        scores = [
            float(item.score)
            for item in answered_questions
            if item.score is not None
        ]

        if scores:
            overall_score = (
                sum(scores) / len(scores)
            )

            # Determine recommendation
            if overall_score >= 90:
                recommendation = "Hire"

            elif overall_score >= 80:
                recommendation = "Consider"

            else:
                recommendation = "Not Recommended"

            interview.overall_score = round(
                overall_score,
                2,
            )

            interview.recommendation = recommendation

            db.commit()
            db.refresh(interview)

    # Find next question
    next_question = (
        db.query(Question)
        .filter(
            Question.interview_id == interview_id,
            Question.order_index
            == question.order_index + 1,
        )
        .first()
    )

    return SubmitAnswerResponse(
        interview_id=interview_id,
        question_id=data.question_id,
        message="Answer submitted and evaluated successfully",
        score=evaluation["score"],
        strengths=evaluation["strengths"],
        weaknesses=evaluation["weaknesses"],
        suggested_answer=evaluation["suggested_answer"],
        next_question=(
            next_question.question_text
            if next_question
            else None
        ),
        next_question_id=(
            next_question.id
            if next_question
            else None
        ),
    )


@router.get("/{interview_id}/result")
def get_interview_result(
    interview_id: int,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
):
    """Get the result of an interview."""

    interview = (
        db.query(Interview)
        .filter(Interview.id == interview_id)
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found",
        )

    has_voice = False
    if inspect(db.get_bind()).has_table("voice_answer_feedback"):
        has_voice = (
            db.query(VoiceAnswerFeedback.answer_id)
            .join(Answer, Answer.id == VoiceAnswerFeedback.answer_id)
            .join(Question, Question.id == Answer.question_id)
            .filter(Question.interview_id == interview_id)
            .first()
        )
        if has_voice:
            user = get_current_user(credentials, db)
            if interview.user_id != user.id:
                raise HTTPException(status_code=404, detail="Interview not found")

    answers = (
        db.query(Answer, Question)
        .join(
            Question,
            Answer.question_id == Question.id,
        )
        .filter(
            Question.interview_id == interview_id
        )
        .order_by(Question.order_index)
        .all()
    )

    return {
        "interview_id": interview.id,
        "overall_score": interview.overall_score,
        "recommendation": interview.recommendation,
        "created_at": interview.created_at,
        "has_voice_answers": bool(has_voice),
        "answers": [
            {
                "question_id": question.id,
                "question": question.question_text,
                "answer_text": answer.answer_text,
                "score": answer.score,
                "strengths": (
                    answer.strengths.get("items", [])
                    if isinstance(answer.strengths, dict) else answer.strengths or []
                ),
                "accuracy": answer.strengths.get("accuracy") if isinstance(answer.strengths, dict) else None,
                "completeness": answer.strengths.get("completeness") if isinstance(answer.strengths, dict) else None,
                "speech_gap_seconds": answer.strengths.get("speech_gap_seconds") if isinstance(answer.strengths, dict) else None,
                "weaknesses": answer.weaknesses or [],
                "suggested_answer": answer.suggested_answer,
            }
            for answer, question in answers
        ],
    }