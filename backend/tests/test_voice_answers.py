"""Voice endpoint tests using an isolated SQLite database and mocked providers."""

import asyncio
import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import create_access_token
from app.core.voice_upload_limit import VoiceUploadLimitMiddleware
from app.db.database import get_db
from app.db.models import Answer, Base, Interview, Question, User, VoiceAnswerFeedback
from app.routers import interview, voice
from app.services import ai_service, voice_service


async def request(app, method, path, body=b"", content_type=None, token=None):
    headers = []
    if content_type:
        headers.append((b"content-type", content_type.encode()))
    if token:
        headers.append((b"authorization", ("Bearer " + token).encode()))
    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "method": method, "scheme": "http", "path": path, "raw_path": path.encode(),
        "query_string": b"", "headers": headers, "server": ("test", 80),
        "client": ("test", 1), "root_path": "",
    }
    messages = []
    received = False

    async def receive():
        nonlocal received
        if not received:
            received = True
            return {"type": "http.request", "body": body, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        messages.append(message)

    await app(scope, receive, send)
    status = next(message["status"] for message in messages if message["type"] == "http.response.start")
    data = b"".join(message.get("body", b"") for message in messages if message["type"] == "http.response.body")
    return status, json.loads(data) if data else None


def multipart(question_id, language="en-US", audio=b"sample"):
    boundary = "test-voice-boundary"
    parts = []
    for name, value in (("question_id", str(question_id)), ("language", language)):
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    parts.append(
        f'--{boundary}\r\nContent-Disposition: form-data; name="audio"; filename="answer.webm"\r\n'
        'Content-Type: audio/webm\r\n\r\n'.encode() + audio + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


class VoiceEndpointTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine, expire_on_commit=False)
        self.db = self.Session()
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.db.close)
        self.app = FastAPI()
        self.app.add_middleware(VoiceUploadLimitMiddleware)
        self.app.include_router(interview.router, prefix="/interview")
        self.app.include_router(voice.router, prefix="/interview")

        def db_override():
            with self.Session() as session:
                yield session

        self.app.dependency_overrides[get_db] = db_override
        self.owner = User(name="Owner", email="owner@example.com", password_hash="unused")
        self.other = User(name="Other", email="other@example.com", password_hash="unused")
        self.db.add_all([self.owner, self.other])
        self.db.flush()
        self.interview = Interview(user_id=self.owner.id, mode="general", category="technical",
                                   difficulty="beginner", total_questions=1)
        self.db.add(self.interview)
        self.db.flush()
        self.question = Question(interview_id=self.interview.id, question_text="Explain a loop.", order_index=1)
        self.db.add(self.question)
        self.db.commit()
        self.owner_token = create_access_token(self.owner.id)
        self.other_token = create_access_token(self.other.id)
        self.upload_path = f"/interview/{self.interview.id}/voice-answer"
        self.result_path = f"/interview/{self.interview.id}/result"
        self.feedback_path = f"/interview/{self.interview.id}/voice-feedback"

    def call(self, method, path, body=b"", content_type=None, token=None):
        return asyncio.run(request(self.app, method, path, body, content_type, token))

    def upload(self, token=None, language="en-US", audio=b"sample"):
        body, content_type = multipart(self.question.id, language, audio)
        return self.call("POST", self.upload_path, body, content_type, token)

    def test_owner_only_submission_and_feedback(self):
        with patch.object(voice, "transcribe_and_assess", return_value=("A loop repeats.", 78.5, 1.2)) as speech, \
             patch.object(interview, "evaluate_interview_answer", return_value={
                 "score": 88, "accuracy": "Correct", "completeness": "Add an example",
                 "strengths": ["Clear"], "weaknesses": ["No example"], "suggested_answer": "Example"
             }) as evaluator:
            self.assertEqual(self.upload()[0], 401)
            self.assertEqual(self.upload("invalid")[0], 401)
            self.assertEqual(self.upload(self.other_token)[0], 404)
            speech.assert_not_called()
            status, _ = self.upload(self.owner_token, language="ar-SA")
            self.assertEqual(status, 200)
            speech.assert_called_once_with(b"sample", "ar-SA")
            self.assertEqual(evaluator.call_args.kwargs["language"], "ar")
            self.assertEqual(self.upload(self.owner_token)[0], 409)

        self.assertEqual(self.call("GET", self.result_path)[0], 401)
        self.assertEqual(self.call("GET", self.result_path, token=self.other_token)[0], 404)
        status, result = self.call("GET", self.result_path, token=self.owner_token)
        self.assertEqual(status, 200)
        self.assertEqual(result["answers"][0]["answer_text"], "A loop repeats.")
        self.assertEqual(result["overall_score"], 88)
        self.assertEqual(result["recommendation"], "Consider")
        self.assertTrue(result["has_voice_answers"])
        self.assertEqual(result["answers"][0]["accuracy"], "Correct")
        self.assertEqual(result["answers"][0]["speech_gap_seconds"], 1.2)
        self.assertEqual(result["answers"][0]["strengths"], ["Clear"])
        self.assertEqual(self.call("GET", self.feedback_path, token=self.other_token)[0], 404)
        feedback = self.call("GET", self.feedback_path, token=self.owner_token)[1]["feedback"][0]
        self.assertEqual(feedback["fluency"], 78.5)
        self.assertEqual(feedback["accuracy"], "Correct")
        self.assertEqual(feedback["completeness"], "Add an example")

    def test_english_voice_language_reaches_both_evaluators(self):
        with patch.object(voice, "transcribe_and_assess", return_value=("A loop repeats.", None, None)) as speech, \
             patch.object(interview, "evaluate_interview_answer", return_value={
                 "score": 80, "accuracy": "Correct", "completeness": "Complete",
                 "strengths": [], "weaknesses": [], "suggested_answer": "Example"
             }) as evaluator:
            self.assertEqual(self.upload(self.owner_token, language="en-US")[0], 200)
        speech.assert_called_once_with(b"sample", "en-US")
        self.assertEqual(evaluator.call_args.kwargs["language"], "en")

    def test_text_languages_and_legacy_request(self):
        self.interview.total_questions = 3
        questions = [
            self.question,
            Question(interview_id=self.interview.id, question_text="Second", order_index=2),
            Question(interview_id=self.interview.id, question_text="Third", order_index=3),
        ]
        self.db.add_all(questions[1:])
        self.db.commit()
        evaluation = {"score": 80, "accuracy": "Correct", "completeness": "Complete",
                      "strengths": [], "weaknesses": [], "suggested_answer": "Example"}
        with patch.object(interview, "evaluate_interview_answer", return_value=evaluation) as evaluator:
            for question, language in zip(questions, ["ar", "en", None]):
                body = {"question_id": question.id, "answer_text": "Answer"}
                if language is not None:
                    body["language"] = language
                status, _ = self.call(
                    "POST", f"/interview/{self.interview.id}/answer",
                    json.dumps(body).encode(), "application/json",
                )
                self.assertEqual(status, 200)
                self.assertEqual(evaluator.call_args.kwargs["language"], language)
        self.assertEqual(evaluator.call_count, 3)
        result = self.call("GET", self.result_path)[1]
        self.assertEqual(result["answers"][0]["accuracy"], "Correct")
        self.assertEqual(result["answers"][0]["completeness"], "Complete")
        self.assertIsNone(result["answers"][0]["speech_gap_seconds"])

    def test_invalid_text_language_is_rejected(self):
        body = json.dumps({"question_id": self.question.id, "answer_text": "Answer", "language": "fr"}).encode()
        with patch.object(interview, "evaluate_interview_answer") as evaluator:
            self.assertEqual(self.call("POST", f"/interview/{self.interview.id}/answer", body, "application/json")[0], 422)
            evaluator.assert_not_called()
        self.assertEqual(self.db.query(Answer).count(), 0)

    def test_speech_failure_saves_nothing(self):
        with patch.object(voice, "transcribe_and_assess", side_effect=voice_service.VoiceError("speech_failed")):
            self.assertEqual(self.upload(self.owner_token)[0], 503)
        self.assertEqual(self.db.query(Answer).count(), 0)
        self.assertEqual(self.db.query(VoiceAnswerFeedback).count(), 0)

    def test_invalid_language_and_text_results(self):
        self.assertEqual(self.upload(self.owner_token, language="fr-FR")[0], 422)
        self.db.add(Answer(question_id=self.question.id, answer_text="Typed", score=80))
        self.db.commit()
        status, result = self.call("GET", self.result_path)
        self.assertEqual(status, 200)
        self.assertFalse(result["has_voice_answers"])
        self.assertEqual(result["answers"][0]["answer_text"], "Typed")
        self.assertIsNone(result["answers"][0]["accuracy"])

    def test_oversized_multipart_body_is_rejected_before_provider_calls(self):
        body = b"x" * (voice_service.MAX_AUDIO_BYTES + 65537)
        with patch.object(voice, "transcribe_and_assess") as speech:
            status, data = self.call("POST", self.upload_path, body, "multipart/form-data; boundary=x", self.owner_token)
        self.assertEqual(status, 413)
        self.assertEqual(data["detail"], "recording_too_large")
        speech.assert_not_called()

    def test_unavailable_fluency_is_preserved(self):
        with patch.object(voice, "transcribe_and_assess", return_value=("Answer", None, None)), \
             patch.object(interview, "evaluate_interview_answer", return_value={
                 "score": 70, "accuracy": "Correct", "completeness": "Partial",
                 "strengths": [], "weaknesses": [], "suggested_answer": "Example"
             }):
            self.assertEqual(self.upload(self.owner_token)[0], 200)
        feedback = self.call("GET", self.feedback_path, token=self.owner_token)[1]["feedback"][0]
        self.assertIsNone(feedback["fluency"])


class DecodeTests(unittest.TestCase):
    def test_invalid_and_oversized_audio(self):
        for audio, expected in ((b"", "empty_recording"), (b"x" * (voice_service.MAX_AUDIO_BYTES + 1), "recording_too_large")):
            with self.assertRaises(voice_service.VoiceError) as error:
                voice_service.decode_audio(audio)
            self.assertEqual(error.exception.code, expected)

    def test_duration_limit_and_decoder_errors(self):
        long_pcm = b"x" * (voice_service.MAX_DURATION_SECONDS * voice_service.SAMPLE_RATE * 2 + 2)
        with patch.object(voice_service.subprocess, "run", return_value=SimpleNamespace(returncode=0, stdout=long_pcm)):
            with self.assertRaises(voice_service.VoiceError) as error:
                voice_service.decode_audio(b"sample")
            self.assertEqual(error.exception.code, "recording_too_long")
        with patch.object(voice_service.subprocess, "run", side_effect=FileNotFoundError):
            with self.assertRaises(voice_service.VoiceError) as error:
                voice_service.decode_audio(b"sample")
            self.assertEqual(error.exception.code, "audio_decoder_unavailable")

    def test_speech_callbacks_produce_audio_fluency_from_memory(self):
        class Signal:
            def __init__(self):
                self.callback = None

            def connect(self, callback):
                self.callback = callback

        class Future:
            def __init__(self, callback=None):
                self.callback = callback

            def get(self):
                if self.callback:
                    self.callback()

        recognizer = SimpleNamespace(recognized=Signal(), canceled=Signal(), session_stopped=Signal())
        properties = {
            voice_service.speechsdk.PropertyId.SpeechServiceResponse_JsonResult:
                json.dumps({"NBest": [{"PronunciationAssessment": {"FluencyScore": 82}}]})
        }
        result = SimpleNamespace(reason=voice_service.speechsdk.ResultReason.RecognizedSpeech,
                                 text="Hello there.", offset=0, duration=10_000_000, properties=properties)
        second = SimpleNamespace(reason=voice_service.speechsdk.ResultReason.RecognizedSpeech,
                                 text="Next.", offset=25_000_000, duration=10_000_000, properties=properties)

        def finish():
            recognizer.recognized.callback(SimpleNamespace(result=result))
            recognizer.recognized.callback(SimpleNamespace(result=second))
            recognizer.session_stopped.callback(None)

        recognizer.start_continuous_recognition_async = lambda: Future()
        recognizer.stop_continuous_recognition_async = lambda: Future()
        written = []
        stream = SimpleNamespace(write=written.append, close=finish)

        with patch.dict(os.environ, {"AZURE_SPEECH_KEY": "test-key", "AZURE_SPEECH_REGION": "test-region"}), \
             patch.object(voice_service, "decode_audio", return_value=b"\0" * 32000), \
             patch.object(voice_service.speechsdk, "SpeechConfig"), \
             patch.object(voice_service.speechsdk.audio, "AudioStreamFormat"), \
             patch.object(voice_service.speechsdk.audio, "PushAudioInputStream", return_value=stream), \
             patch.object(voice_service.speechsdk.audio, "AudioConfig") as audio_config, \
             patch.object(voice_service.speechsdk, "SpeechRecognizer", return_value=recognizer), \
             patch.object(voice_service.speechsdk, "PronunciationAssessmentConfig"):
            transcript, fluency, gap = voice_service.transcribe_and_assess(b"audio", "ar-SA")
        self.assertEqual((transcript, fluency, gap), ("Hello there. Next.", 82, 1.5))
        self.assertEqual(written, [b"\0" * 32000])
        audio_config.assert_called_once_with(stream=stream)


class EvaluationLanguageTests(unittest.TestCase):
    def test_both_languages_reach_all_evaluation_prompts(self):
        prompts = []

        class FakeClient:
            responses = None

            def __init__(self):
                self.responses = self

            def with_options(self, **_kwargs):
                return self

            def create(self, *, model, input):
                prompts.append(input)
                return SimpleNamespace(output_text=json.dumps({
                    "score": 80, "strengths": ["Clear"], "weaknesses": [],
                    "suggested_answer": "Example", "accuracy": "Correct", "completeness": "Complete",
                }))

        with patch.object(ai_service, "get_openai_client", return_value=FakeClient()):
            for language, expected in (("en", "English"), ("ar", "Arabic")):
                ai_service.evaluate_interview_answer("Question", "Answer", "technical", None, "intermediate", language)
                ai_service.evaluate_cv_interview_answer("Question", "Answer", "CV", "intermediate", language)
                for prompt in prompts[-2:]:
                    self.assertIn(f"The expected answer language is {expected}.", prompt)
                    self.assertIn(f"do not penalize the use of {expected}", prompt)

    def test_short_and_detailed_answers_keep_scores_and_limit_feedback(self):
        prompts = []

        class FakeResponses:
            def create(self, *, model, input):
                prompts.append(input)
                return SimpleNamespace(output_text=json.dumps({
                    "score": 93, "accuracy": "Correct", "completeness": "Complete",
                    "strengths": ["First", "Second", "Third", "Fourth"],
                    "weaknesses": ["One", "Two", "Three", "Four"],
                    "suggested_answer": "A concise answer.",
                }))

        with patch.object(ai_service, "get_openai_client", return_value=SimpleNamespace(responses=FakeResponses())):
            for language, answer in (("en", "Yes."), ("ar", "إجابة مفصلة تشرح المفهوم وتقدم مثالاً مناسباً.")):
                for evaluator in (
                    lambda: ai_service.evaluate_interview_answer("Question", answer, "technical", None, "beginner", language),
                    lambda: ai_service.evaluate_cv_interview_answer("Question", answer, "CV", "beginner", language),
                ):
                    result = evaluator()
                    self.assertEqual(result["score"], 93)
                    self.assertEqual(len(result["strengths"]), 3)
                    self.assertEqual(len(result["weaknesses"]), 3)
                    self.assertEqual((result["accuracy"], result["completeness"]), ("Correct", "Complete"))
                    self.assertIn(answer, prompts[-1])
