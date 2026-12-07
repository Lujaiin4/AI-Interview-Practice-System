"""Decode and assess a final recording without retaining it."""

import json
import logging
import math
import os
import subprocess
import threading

import azure.cognitiveservices.speech as speechsdk

MAX_AUDIO_BYTES = 10 * 1024 * 1024
MAX_DURATION_SECONDS = 180
SAMPLE_RATE = 16000
logger = logging.getLogger(__name__)


class VoiceError(Exception):
    """A safe, user-facing voice processing error."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def decode_audio(audio: bytes) -> bytes:
    if not audio:
        raise VoiceError("empty_recording")
    if len(audio) > MAX_AUDIO_BYTES:
        raise VoiceError("recording_too_large")
    try:
        result = subprocess.run(
            [
                "ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "pipe",
                "-i", "pipe:0", "-vn", "-t", str(MAX_DURATION_SECONDS + 1),
                "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
            ],
            input=audio, capture_output=True, timeout=30, check=False,
        )
    except FileNotFoundError as exc:
        raise VoiceError("audio_decoder_unavailable") from exc
    except subprocess.TimeoutExpired as exc:
        raise VoiceError("invalid_recording") from exc
    if result.returncode != 0 or not result.stdout:
        raise VoiceError("invalid_recording")
    if len(result.stdout) > MAX_DURATION_SECONDS * SAMPLE_RATE * 2:
        raise VoiceError("recording_too_long")
    return result.stdout


def transcribe_and_assess(audio: bytes, language: str) -> tuple[str, float | None, float | None]:
    key = os.environ.get("AZURE_SPEECH_KEY")
    region = os.environ.get("AZURE_SPEECH_REGION")
    if not key or not region:
        raise VoiceError("speech_not_configured")
    pcm = decode_audio(audio)
    stream_format = speechsdk.audio.AudioStreamFormat(
        samples_per_second=SAMPLE_RATE, bits_per_sample=16, channels=1,
    )
    stream = speechsdk.audio.PushAudioInputStream(stream_format=stream_format)
    config = speechsdk.SpeechConfig(subscription=key, region=region)
    config.speech_recognition_language = language
    recognizer = speechsdk.SpeechRecognizer(
        speech_config=config,
        audio_config=speechsdk.audio.AudioConfig(stream=stream),
    )
    assessment = speechsdk.PronunciationAssessmentConfig(
        reference_text="",
        grading_system=speechsdk.PronunciationAssessmentGradingSystem.HundredMark,
        granularity=speechsdk.PronunciationAssessmentGranularity.Word,
    )
    assessment.apply_to(recognizer)
    finished = threading.Event()
    transcripts = []
    fluency_samples = []
    speech_segments = []
    cancelled = []

    def recognized(event):
        result = event.result
        if result.reason != speechsdk.ResultReason.RecognizedSpeech or not result.text.strip():
            return
        transcripts.append(result.text.strip())
        offset = getattr(result, "offset", None)
        duration = getattr(result, "duration", None)
        if (isinstance(offset, (int, float)) and math.isfinite(offset) and offset >= 0
                and isinstance(duration, (int, float)) and math.isfinite(duration) and duration > 0):
            speech_segments.append((float(offset), float(offset) + float(duration)))
        try:
            details = json.loads(result.properties.get(speechsdk.PropertyId.SpeechServiceResponse_JsonResult))
            score = details["NBest"][0]["PronunciationAssessment"]["FluencyScore"]
            duration = float(result.duration)
            if isinstance(score, (int, float)) and math.isfinite(score) and 0 <= score <= 100 and duration > 0:
                fluency_samples.append((float(score), duration))
        except (TypeError, ValueError, KeyError, IndexError, json.JSONDecodeError):
            logger.warning("Speech result did not include a valid fluency measurement.")

    def on_cancelled(event):
        if event.result.cancellation_details.reason == speechsdk.CancellationReason.Error:
            cancelled.append(True)
        finished.set()

    recognizer.recognized.connect(recognized)
    recognizer.canceled.connect(on_cancelled)
    recognizer.session_stopped.connect(lambda _event: finished.set())
    try:
        recognizer.start_continuous_recognition_async().get()
        try:
            stream.write(pcm)
        finally:
            stream.close()
        completed = finished.wait(240)
        recognizer.stop_continuous_recognition_async().get()
    except RuntimeError as exc:
        raise VoiceError("speech_failed") from exc
    if not completed or cancelled:
        raise VoiceError("speech_failed")
    transcript = " ".join(transcripts).strip()
    if not transcript:
        raise VoiceError("no_speech_detected")
    fluency = None
    if fluency_samples:
        fluency = round(
            sum(score * duration for score, duration in fluency_samples)
            / sum(duration for _, duration in fluency_samples), 1,
        )
    longest_gap = None
    if len(speech_segments) > 1:
        speech_segments.sort()
        end = speech_segments[0][1]
        gap = 0.0
        for start, segment_end in speech_segments[1:]:
            gap = max(gap, start - end)
            end = max(end, segment_end)
        longest_gap = round(gap / 10_000_000, 1)
    return transcript, fluency, longest_gap
