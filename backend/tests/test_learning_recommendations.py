"""Tests for authenticated, persistent learning recommendations."""

import asyncio
import json
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import FastAPI
from alembic import command
from alembic.config import Config
from jose import jwt
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import JWT_ALGORITHM, JWT_SECRET_KEY
from app.db.database import get_db
from app.db.models import Answer, Base, Interview, LearningGenerationQuota, LearningRecommendation, Question, User
from app.routers import auth, interview, learning
from app.services import ai_service
from app.services.learning_courses import COURSES

async def request(app, method, path, body=None, token=None):
    headers = [(b"content-type", b"application/json")]
    if token:
        headers.append((b"authorization", f"Bearer {token}".encode()))
    path_only, _, query = path.partition("?")
    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "method": method, "scheme": "http", "path": path_only,
        "raw_path": path_only.encode(), "query_string": query.encode(), "headers": headers,
        "server": ("test", 80), "client": ("test", 1), "root_path": "",
    }
    sent = []
    received = False

    async def receive():
        nonlocal received
        if not received:
            received = True
            return {"type": "http.request", "body": json.dumps(body or {}).encode(), "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        sent.append(message)

    await app(scope, receive, send)
    status = next(message["status"] for message in sent if message["type"] == "http.response.start")
    content = b"".join(message.get("body", b"") for message in sent if message["type"] == "http.response.body")
    return status, json.loads(content) if content else None


class LearningEndpointTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine, expire_on_commit=False)
        self.db = self.Session()
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.db.close)
        self.app = FastAPI()
        self.app.include_router(auth.router, prefix="/auth")
        self.app.include_router(interview.router, prefix="/interview")
        self.app.include_router(learning.router, prefix="/interview")

        def db_override():
            with self.Session() as session:
                yield session

        self.app.dependency_overrides[get_db] = db_override
        self.owner = User(name="Owner", email="owner@example.com", password_hash=auth.pwd_context.hash("test-password"))
        self.other = User(name="Other", email="other@example.com", password_hash=auth.pwd_context.hash("test-password"))
        self.db.add_all([self.owner, self.other])
        self.db.flush()
        self.interview = Interview(user_id=self.owner.id, mode="general", category="technical",
                                   difficulty="beginner", total_questions=1, overall_score=42, recommendation="Not Recommended")
        self.db.add(self.interview)
        self.db.flush()
        self.question = Question(interview_id=self.interview.id, question_text="Explain Python loops", order_index=1)
        self.db.add(self.question)
        self.db.flush()
        self.db.add(Answer(question_id=self.question.id, answer_text="I am unsure", score=42,
                           strengths=[], weaknesses=["No loop example"], suggested_answer="Use a loop."))
        self.db.commit()
        self.path = f"/interview/{self.interview.id}/learning-recommendations?language=en"

    def call(self, method, path, body=None, token=None):
        return asyncio.run(request(self.app, method, path, body, token))

    def login(self, email):
        status, data = self.call("POST", "/auth/login", {"email": email, "password": "test-password"})
        self.assertEqual(status, 200)
        return data["access_token"]

    def test_login_token_and_authorization(self):
        token = self.login(self.owner.email)
        other = self.login(self.other.email)
        expired = jwt.encode({"sub": str(self.owner.id), "type": "access",
                              "exp": datetime.now(timezone.utc) - timedelta(seconds=1)},
                             JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
        no_expiry = jwt.encode({"sub": str(self.owner.id), "type": "access"},
                               JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
        for invalid in (None, "invalid", expired, no_expiry):
            self.assertEqual(self.call("GET", self.path, token=invalid)[0], 401)
            self.assertEqual(self.call("POST", self.path, token=invalid)[0], 401)
        self.assertEqual(self.call("GET", self.path, token=other)[0], 404)
        self.assertEqual(self.call("POST", self.path, token=other)[0], 404)
        self.assertEqual(self.call("GET", self.path, token=token)[0], 404)

    def test_generation_is_saved_and_reused_on_history_revisit(self):
        token = self.login(self.owner.email)
        generated = [{"question_id": self.question.id, "weakness_index": 0, "skill": "Loops"}]
        with patch.object(learning, "generate_learning_recommendations", return_value=generated) as generate:
            status, data = self.call("POST", self.path, token=token)
            self.assertEqual(status, 200)
            self.assertEqual(data["recommendations"], generated)
            context, language = generate.call_args.args
            self.assertEqual(language, "en")
            self.assertEqual(context["category"], "technical")
            self.assertEqual(context["answers"][0]["answer"], "I am unsure")
            self.assertEqual(context["answers"][0]["score"], 42)
            self.assertEqual(context["answers"][0]["weaknesses"], ["No loop example"])
            self.assertEqual(self.call("POST", self.path, token=token)[0], 200)
            self.assertEqual(self.call("GET", self.path, token=token)[1]["recommendations"], generated)
            generate.assert_called_once()
        status, history = self.call("GET", f"/interview/{self.interview.id}/result")
        self.assertEqual(status, 200)
        self.assertEqual(history["overall_score"], 42)
        self.assertEqual(history["recommendation"], "Not Recommended")
        self.assertEqual(history["answers"][0]["weaknesses"], ["No loop example"])

    def test_failure_cooldown_and_separate_language_quota(self):
        token = self.login(self.owner.email)
        with patch.object(learning, "generate_learning_recommendations", side_effect=RuntimeError("test failure")) as generate:
            self.assertEqual(self.call("POST", self.path, token=token)[0], 503)
            self.assertEqual(self.call("GET", self.path, token=token)[1]["status"], "failed")
            self.assertEqual(self.call("POST", self.path, token=token)[0], 429)
            self.assertEqual(self.call("POST", self.path.replace("language=en", "language=ar"), token=token)[0], 429)
            generate.assert_called_once()
        self.db.expire_all()
        self.assertIsNone(self.db.query(LearningRecommendation).filter_by(language="en").one().content)
        self.db.query(LearningRecommendation).filter_by(language="en").one().retry_after = (
            datetime.now(timezone.utc) - timedelta(seconds=1)
        )
        self.db.query(LearningGenerationQuota).filter_by(user_id=self.owner.id).one().next_allowed_at = (
            datetime.now(timezone.utc) - timedelta(seconds=1)
        )
        self.db.commit()
        with patch.object(learning, "generate_learning_recommendations", return_value=[]) as generate:
            self.assertEqual(self.call("POST", self.path, token=token)[0], 200)
            generate.assert_called_once()

    def test_expired_generation_lease_can_be_retried(self):
        token = self.login(self.owner.email)
        self.db.add(LearningRecommendation(interview_id=self.interview.id, language="en",
                                           status="generating", retry_after=datetime.now(timezone.utc) - timedelta(seconds=1)))
        self.db.commit()
        self.assertEqual(self.call("GET", self.path, token=token)[1]["status"], "failed")
        with patch.object(learning, "generate_learning_recommendations", return_value=[]):
            self.assertEqual(self.call("POST", self.path, token=token)[0], 200)

    def test_in_progress_prevents_duplicate_generation(self):
        token = self.login(self.owner.email)
        self.db.add(LearningRecommendation(interview_id=self.interview.id, language="en",
                                           status="generating", retry_after=datetime.now(timezone.utc) + timedelta(seconds=90)))
        self.db.commit()
        with patch.object(learning, "generate_learning_recommendations") as generate:
            status, data = self.call("POST", self.path, token=token)
            self.assertEqual((status, data["status"]), (202, "generating"))
            generate.assert_not_called()

    def test_simultaneous_requests_generate_only_once(self):
        token = self.login(self.owner.email)
        started, release = threading.Event(), threading.Event()

        def generate(_context, _language):
            started.set()
            if not release.wait(5):
                raise RuntimeError("Timed out waiting for concurrent request.")
            return []

        with patch.object(learning, "generate_learning_recommendations", side_effect=generate) as mocked:
            with ThreadPoolExecutor(max_workers=1) as executor:
                first = executor.submit(self.call, "POST", self.path, None, token)
                try:
                    self.assertTrue(started.wait(5))
                    self.assertEqual(self.call("POST", self.path, token=token)[0], 202)
                finally:
                    release.set()
                self.assertEqual(first.result(timeout=5)[0], 200)
            mocked.assert_called_once()

    def test_incomplete_interview_is_not_generated(self):
        token = self.login(self.owner.email)
        self.interview.overall_score = None
        self.db.commit()
        self.assertEqual(self.call("POST", self.path, token=token)[0], 409)


class LearningAIValidationTests(unittest.TestCase):
    def setUp(self):
        self.context = {"category": "technical", "answers": [
            {"question_id": 1, "weaknesses": ["Needs loops"]}
        ]}
        self.item = {"question_id": 1, "weakness_index": 0, "skill": "Loops",
                     "why_it_matters": "The answer omitted a loop.",
                     "course_ids": ["python_programs"],
                     "practice_activities": ["Write a loop", "Explain a loop"],
                     "expected_improvement": "Explain iteration."}

    def run_ai(self, data):
        client = SimpleNamespace(with_options=lambda **_: SimpleNamespace(
            responses=SimpleNamespace(create=lambda **_: SimpleNamespace(output_text=json.dumps(data)))
        ))
        with patch.object(ai_service, "get_openai_client", return_value=client):
            return ai_service.generate_learning_recommendations(self.context, "en")

    def test_course_metadata_comes_only_from_catalog(self):
        result = self.run_ai([self.item])
        self.assertEqual(result[0]["courses"][0]["platform"], "Microsoft Learn")
        self.assertTrue(result[0]["courses"][0]["url"].startswith("https://learn.microsoft.com/"))

    def test_unknown_courses_and_omitted_weaknesses_are_rejected(self):
        self.item["course_ids"] = ["invented"]
        with self.assertRaises(RuntimeError):
            self.run_ai([self.item])
        with self.assertRaises(RuntimeError):
            self.run_ai([])

    def test_prioritizes_up_to_two_skills_and_accepts_one_exercise(self):
        self.context["answers"][0]["weaknesses"] = ["Loops", "Functions", "Testing"]
        self.item["practice_activities"] = ["Write a loop"]
        result = self.run_ai([self.item])
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["practice_activities"], ["Write a loop"])
        items = [dict(self.item, weakness_index=i) for i in range(3)]
        with self.assertRaises(RuntimeError):
            self.run_ai(items)
        self.item["practice_activities"] = ["One", "Two", "Three"]
        with self.assertRaises(RuntimeError):
            self.run_ai([self.item])


class CourseCatalogTests(unittest.TestCase):
    ORIGINAL_IDS = {
        "python_basics", "python_programs", "web_basics", "security_basics", "cloud_basics",
        "machine_learning", "generative_ai", "interview_skills", "interview_guide",
    }

    def test_original_courses_are_kept_and_entries_are_valid(self):
        self.assertTrue(self.ORIGINAL_IDS <= set(COURSES))
        urls = [course["url"] for course in COURSES.values()]
        self.assertEqual(len(urls), len(set(urls)))
        for course in COURSES.values():
            self.assertEqual(set(course), {"title", "platform", "price_type", "url", "topics"})
            self.assertIn(course["price_type"], {"free", "paid"})
            self.assertTrue(course["url"].startswith("https://"))


class LearningMigrationTests(unittest.TestCase):
    def test_upgrade_preserves_existing_interview_data(self):
        backend = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as directory:
            url = f"sqlite:///{Path(directory) / 'migration.db'}"
            config = Config(str(backend / "alembic.ini"))
            config.set_main_option("script_location", str(backend / "alembic"))
            with patch.dict(os.environ, {"DATABASE_URL": url}):
                command.upgrade(config, "0001_initial_schema")
                engine = create_engine(url)
                try:
                    with engine.begin() as connection:
                        connection.exec_driver_sql(
                            "INSERT INTO users (id, name, email, password_hash) VALUES (1, 'Test', 'test@example.com', 'hash')"
                        )
                        connection.exec_driver_sql(
                            "INSERT INTO interviews (id, user_id, mode, difficulty, total_questions) VALUES (1, 1, 'general', 'beginner', 1)"
                        )
                    command.upgrade(config, "head")
                    with engine.connect() as connection:
                        self.assertEqual(connection.exec_driver_sql("SELECT count(*) FROM interviews").scalar(), 1)
                        self.assertEqual(connection.exec_driver_sql("SELECT count(*) FROM users").scalar(), 1)
                        self.assertEqual(connection.exec_driver_sql("SELECT count(*) FROM learning_recommendations").scalar(), 0)
                finally:
                    engine.dispose()


if __name__ == "__main__":
    unittest.main()
