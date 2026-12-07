"""Focused tests for CV-based interview creation and AI context."""

import unittest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException

from app.db.models import Answer, CV, Interview, Question, User
from app.routers import interview as interview_router
from app.schemas.interview import (
    Difficulty,
    InterviewCategory,
    InterviewLength,
    InterviewMode,
    Specialization,
    StartInterviewRequest,
    SubmitAnswerRequest,
)
from app.services import ai_service


CV_TEXT = (
    "Education: BSc Computer Science. "
    "Project: inventory service using Python and FastAPI."
)


class FakeQuery:
    def __init__(self, db, entity):
        self.db = db
        self.entity = entity
        self.is_joined = False

    def filter(self, *_args, **_kwargs):
        return self

    def join(self, *_args, **_kwargs):
        self.is_joined = True
        return self

    def order_by(self, *_args, **_kwargs):
        return self

    def with_for_update(self):
        return self

    def first(self):
        if self.entity is User:
            return self.db.user
        if self.entity is CV:
            return self.db.cv
        if self.entity is Interview:
            return self.db.interview
        if self.entity is Question:
            self.db.question_queries += 1
            return self.db.question if self.db.question_queries == 1 else None
        if self.entity is Answer:
            return None
        return None

    def all(self):
        if self.entity is Answer and self.is_joined and self.db.answer:
            return [self.db.answer]
        return []


class FakeDB:
    def __init__(self, cv=None):
        self.user = SimpleNamespace(id=7)
        self.cv = cv
        self.interview = None
        self.question = SimpleNamespace(
            id=901,
            question_text="Explain the inventory service in your CV.",
            order_index=1,
        )
        self.question_queries = 0
        self.saved_questions = []
        self.answer = None
        self.next_interview_id = 41
        self.next_question_id = 901

    def query(self, entity):
        return FakeQuery(self, entity)

    def add(self, record):
        if isinstance(record, Interview):
            record.id = self.next_interview_id
            self.next_interview_id += 1
            self.interview = record
        elif isinstance(record, Question):
            record.id = self.next_question_id
            self.next_question_id += 1
            self.saved_questions.append(record)
        elif isinstance(record, Answer):
            record.score = 88
            record.strengths = ["Relevant detail"]
            record.weaknesses = []
            record.suggested_answer = "A supported response."
            self.answer = record

    def commit(self):
        pass

    def refresh(self, _record):
        pass

    def rollback(self):
        pass


def start_request(
    *,
    mode=InterviewMode.cv_based,
    cv_id=12,
    category=None,
    specialization=None,
    length=InterviewLength.quick,
):
    return StartInterviewRequest(
        user_id=7,
        mode=mode,
        cv_id=cv_id,
        category=category,
        specialization=specialization,
        difficulty=Difficulty.intermediate,
        length=length,
    )


class CVInterviewStartTests(unittest.TestCase):
    def setUp(self):
        self.cv = SimpleNamespace(
            id=12,
            user_id=7,
            extracted_text=CV_TEXT,
        )

    def test_cv_id_is_required(self):
        with self.assertRaises(HTTPException) as context:
            interview_router.start_interview(
                start_request(cv_id=None),
                FakeDB(cv=self.cv),
            )

        self.assertEqual(context.exception.status_code, 400)

    def test_nonexistent_cv_is_rejected(self):
        with self.assertRaises(HTTPException) as context:
            interview_router.start_interview(
                start_request(),
                FakeDB(cv=None),
            )

        self.assertEqual(context.exception.status_code, 404)

    def test_cv_owned_by_another_user_is_rejected(self):
        foreign_cv = SimpleNamespace(
            id=12,
            user_id=999,
            extracted_text=CV_TEXT,
        )

        with self.assertRaises(HTTPException) as context:
            interview_router.start_interview(
                start_request(),
                FakeDB(cv=foreign_cv),
            )

        self.assertEqual(context.exception.status_code, 403)

    def test_quick_cv_interview_generates_five_and_associates_cv(self):
        generated = [f"CV question {number}" for number in range(1, 6)]
        db = FakeDB(cv=self.cv)

        with patch.object(
            interview_router,
            "generate_cv_interview_questions",
            return_value=generated,
        ) as generate:
            response = interview_router.start_interview(
                start_request(),
                db,
            )

        generate.assert_called_once_with(
            cv_text=CV_TEXT,
            difficulty="intermediate",
            number_of_questions=5,
        )
        self.assertEqual(response.total_questions, 5)
        self.assertEqual(response.first_question, "CV question 1")
        self.assertEqual(response.first_question_id, 901)
        self.assertEqual(db.interview.cv_id, self.cv.id)
        self.assertEqual(len(db.saved_questions), 5)

    def test_cv_generator_must_return_exact_requested_count(self):
        with patch.object(
            interview_router,
            "generate_cv_interview_questions",
            return_value=["Only one question"],
        ):
            with self.assertRaises(HTTPException) as context:
                interview_router.start_interview(
                    start_request(),
                    FakeDB(cv=self.cv),
                )

        self.assertEqual(context.exception.status_code, 500)

    def test_general_modes_keep_their_existing_generation_paths(self):
        cases = (
            (
                InterviewCategory.technical,
                Specialization.software_engineering,
                [("technical", 5)],
            ),
            (
                InterviewCategory.hr,
                None,
                [("hr", 5)],
            ),
            (
                InterviewCategory.mixed,
                Specialization.software_engineering,
                [("technical", 3), ("hr", 2)],
            ),
        )

        for category, specialization, expected_calls in cases:
            with self.subTest(category=category.value):
                db = FakeDB()

                def generate(category, specialization, difficulty, number_of_questions):
                    return [
                        f"{category} question {index}"
                        for index in range(number_of_questions)
                    ]

                with patch.object(
                    interview_router,
                    "generate_interview_questions",
                    side_effect=generate,
                ) as existing_generator:
                    response = interview_router.start_interview(
                        start_request(
                            mode=InterviewMode.general,
                            cv_id=None,
                            category=category,
                            specialization=specialization,
                        ),
                        db,
                    )

                actual_calls = [
                    (call.kwargs["category"], call.kwargs["number_of_questions"])
                    for call in existing_generator.call_args_list
                ]
                self.assertEqual(actual_calls, expected_calls)
                self.assertEqual(response.total_questions, 5)
                self.assertIsNone(db.interview.cv_id)


class CVInterviewAIContextTests(unittest.TestCase):
    def test_cv_question_generator_receives_cv_text_and_requested_count(self):
        captured = {}

        class FakeResponses:
            def create(self, *, model, input):
                captured["model"] = model
                captured["prompt"] = input
                return SimpleNamespace(
                    output_text="Question one\nQuestion two\nQuestion three\nQuestion four\nQuestion five"
                )

        fake_client = SimpleNamespace(responses=FakeResponses())
        with patch.object(ai_service, "get_openai_client", return_value=fake_client):
            questions = ai_service.generate_cv_interview_questions(
                cv_text=CV_TEXT,
                difficulty="intermediate",
                number_of_questions=5,
            )

        self.assertEqual(len(questions), 5)
        self.assertIn(CV_TEXT, captured["prompt"])
        self.assertIn("Generate exactly 5", captured["prompt"])
        self.assertIn("Do not invent", captured["prompt"])

    def test_cv_evaluator_receives_cv_context(self):
        captured = {}

        class FakeResponses:
            def create(self, *, model, input):
                captured["prompt"] = input
                return SimpleNamespace(
                    output_text=(
                        '{"score": 82, "accuracy": "Correct", "completeness": "Complete", "strengths": ["Clear"], '
                        '"weaknesses": [], "suggested_answer": "Supported answer."}'
                    )
                )

        fake_client = SimpleNamespace(responses=FakeResponses())
        with patch.object(ai_service, "get_openai_client", return_value=fake_client):
            evaluation = ai_service.evaluate_cv_interview_answer(
                question="Describe the inventory service in your CV.",
                answer="It used FastAPI.",
                cv_text=CV_TEXT,
                difficulty="intermediate",
            )

        self.assertEqual(evaluation["score"], 82)
        self.assertIn(CV_TEXT, captured["prompt"])
        self.assertIn("Describe the inventory service in your CV.", captured["prompt"])

    def test_answer_route_passes_associated_cv_context_to_evaluator(self):
        db = FakeDB(cv=self.cv_for_answer())
        db.interview = SimpleNamespace(
            id=41,
            user_id=7,
            cv_id=12,
            mode="cv_based",
            category=None,
            specialization=None,
            difficulty="intermediate",
            total_questions=1,
            overall_score=None,
            recommendation=None,
        )
        db.question_queries = 0

        with patch.object(
            interview_router,
            "evaluate_cv_interview_answer",
            return_value={
                "score": 88.0,
                "accuracy": "Correct",
                "completeness": "Complete",
                "strengths": ["Relevant"],
                "weaknesses": [],
                "suggested_answer": "Supported response.",
            },
        ) as evaluate:
            interview_router.submit_answer(
                interview_id=41,
                data=SubmitAnswerRequest(
                    question_id=901,
                    answer_text="It used Python and FastAPI.",
                    language="ar",
                ),
                db=db,
            )

        evaluate.assert_called_once_with(
            question=db.question.question_text,
            answer="It used Python and FastAPI.",
            cv_text=CV_TEXT,
            difficulty="intermediate",
            language="ar",
        )

    @staticmethod
    def cv_for_answer():
        return SimpleNamespace(
            id=12,
            user_id=7,
            extracted_text=CV_TEXT,
        )


if __name__ == "__main__":
    unittest.main()