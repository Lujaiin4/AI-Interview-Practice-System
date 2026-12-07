import { useEffect, useRef, useState } from "react";
import "./InterviewPage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";

function InterviewPage() {
  const { t, language } = useLanguage();
  const translationRef = useRef(t);
  const [settings, setSettings] = useState(null);
  const [question, setQuestion] = useState("");
  const [interviewId, setInterviewId] = useState(null);
  const [questionId, setQuestionId] = useState(null);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [startingRecording, setStartingRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const audioUrlRef = useRef("");
  const mountedRef = useRef(true);
  // Stops React from creating a second interview when the start effect runs twice.
  const startedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(timerRef.current);
      if (recorderRef.current?.state !== "inactive") recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const updateRecording = (blob) => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    const url = blob ? URL.createObjectURL(blob) : "";
    audioUrlRef.current = url;
    setAudioUrl(url);
    setAudioBlob(blob);
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(t("voice.unsupported"));
      return;
    }
    setStartingRecording(true);
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      let failed = false;
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        failed = true;
        if (mountedRef.current) setError(t("voice.recordingFailed"));
      };
      recorder.onstop = () => {
        clearTimeout(timerRef.current);
        stream.getTracks().forEach((track) => track.stop());
        if (!mountedRef.current) return;
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        setRecording(false);
        if (failed) {
          updateRecording(null);
        } else if (!blob.size) {
          updateRecording(null);
          setError(t("voice.empty"));
        } else if (blob.size > 10 * 1024 * 1024) {
          updateRecording(null);
          setError(t("voice.tooLarge"));
        } else {
          updateRecording(blob);
        }
      };
      recorder.start();
      updateRecording(null);
      setRecording(true);
      timerRef.current = setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 180000);
    } catch (exception) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      setError(exception.name === "NotAllowedError" || exception.name === "SecurityError"
        ? t("voice.permission") : t("voice.recordingFailed"));
    } finally {
      if (mountedRef.current) setStartingRecording(false);
    }
  };

  useEffect(() => {
    translationRef.current = t;
  }, [t]);

  useEffect(() => {
    const savedSettings =
      localStorage.getItem("interviewSettings");

    const savedUser =
      localStorage.getItem("user");

    if (!savedSettings || !savedUser) {
      window.location.href = "/dashboard";
      return;
    }

    const parsedSettings =
      JSON.parse(savedSettings);

    const user =
      JSON.parse(savedUser);

    setSettings(parsedSettings);

    const startInterview = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/interview/start`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              user_id: user.user_id,
              mode: parsedSettings.mode,

              // Important:
              // Send mixed directly to the backend.
              category: parsedSettings.category,

              specialization:
                parsedSettings.specialization || null,

              difficulty:
                parsedSettings.difficulty,

              length:
                parsedSettings.length,

              ...(parsedSettings.mode === "cv_based"
                ? { cv_id: parsedSettings.cv_id }
                : {}),
            }),
          }
        );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(translationRef.current("interview.startFailed"));
        }

        setInterviewId(
          data.interview_id
        );

        setQuestion(
          data.first_question
        );

        setQuestionId(
          data.first_question_id
        );
      } catch {
        // Allow a retry if no interview was created.
        startedRef.current = false;
        setError(translationRef.current("interview.startFailed"));
      } finally {
        setLoading(false);
      }
    };

    if (startedRef.current) return;
    startedRef.current = true;
    startInterview();
  }, []);

  const handleSubmitAnswer = async () => {
    const isVoice = settings?.answerMode === "voice";
    if (isVoice && !audioBlob) {
      setError(t("voice.empty"));
      return;
    }
    if (!isVoice && !answer.trim()) {
      setError(
        t("interview.answerRequired")
      );

      return;
    }

    setSubmitting(true);
    setError("");

    try {
      let response;
      if (isVoice) {
        const token = localStorage.getItem("access_token");
        if (!token) {
          setError(t("voice.signIn"));
          return;
        }
        const formData = new FormData();
        formData.append("question_id", String(questionId));
        formData.append("language", language === "ar" ? "ar-SA" : "en-US");
        formData.append("audio", audioBlob, "answer");
        response = await fetch(`${API_BASE_URL}/interview/${interviewId}/voice-answer`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
      } else {
        response = await fetch(`${API_BASE_URL}/interview/${interviewId}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question_id: questionId,
            answer_text: answer,
            language,
          }),
        });
      }

      const data =
        await response.json();

      if (!response.ok) {
        if (isVoice) {
          const errors = {
            empty_recording: "voice.empty",
            recording_too_large: "voice.tooLarge",
            recording_too_long: "voice.tooLong",
            invalid_recording: "voice.invalid",
            no_speech_detected: "voice.noSpeech",
            speech_not_configured: "voice.unavailable",
            audio_decoder_unavailable: "voice.unavailable",
            voice_not_configured: "voice.unavailable",
            speech_failed: "voice.speechFailed",
            voice_evaluation_failed: "voice.evaluationFailed",
            answer_already_submitted: "voice.alreadySubmitted",
          };
          setError(response.status === 401 ? t("voice.signIn") : t(errors[data.detail] || "voice.uploadFailed"));
          return;
        }
        throw new Error(t("interview.submitFailed"));
      }

      if (data.next_question) {
        setQuestion(
          data.next_question
        );

        setQuestionId(
          data.next_question_id
        );

        setQuestionNumber(
          (previous) => previous + 1
        );

        setAnswer("");
        updateRecording(null);
      } else {
        window.location.href =
          `/result/${interviewId}`;
      }
    } catch {
      setError(t(isVoice ? "voice.uploadFailed" : "interview.submitFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  const totalQuestions =
    settings?.length === "quick"
      ? 5
      : settings?.length ===
        "comprehensive"
      ? 10
      : 8;

  const progress = Math.round(
    (questionNumber /
      totalQuestions) *
      100
  );

  if (loading) {
    return (
      <div className="interview-page page-background-soft">
        <div className="interview-background-circle interview-circle-one page-circle page-circle-left"></div>

        <div className="interview-background-circle interview-circle-two page-circle page-circle-right"></div>

        <Navbar
          className="interview-navbar"
          brand={<Brand />}
        />

        <main className="interview-loading">
          <div className="interview-loading-content">
            <div className="interview-loader"></div>

            <p>
              {t("interview.preparing")}
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (error && !question) {
    return (
      <div className="interview-page page-background-soft">
        <div className="interview-background-circle interview-circle-one page-circle page-circle-left"></div>

        <div className="interview-background-circle interview-circle-two page-circle page-circle-right"></div>

        <Navbar
          className="interview-navbar"
          brand={
            <Brand
              onClick={() => {
                window.location.href =
                  "/dashboard";
              }}
            />
          }
        >
          <button
            className="interview-back-button secondary-button"
            onClick={() => {
              window.location.href =
                "/setup";
            }}
          >
            {t("common.backArrow")} {t("interview.backToSetup")}
          </button>
        </Navbar>

        <main className="interview-error-page">
          <div className="interview-error-card">
            <div className="interview-error-icon">
              !
            </div>

            <p className="interview-error-eyebrow">
              {t("interview.setup")}
            </p>

            <h1>
              {t("interview.unableStart")}
            </h1>

            <p>{error}</p>

            <button
              className="primary-button"
              onClick={() => {
                window.location.href =
                  "/setup";
              }}
            >
              {t("interview.backToSetup")}
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="interview-page page-background-soft">
      <div className="interview-background-circle interview-circle-one page-circle page-circle-left"></div>

      <div className="interview-background-circle interview-circle-two page-circle page-circle-right"></div>

      <Navbar
        className="interview-navbar"
        brand={
          <Brand
            onClick={() => {
              window.location.href =
                "/dashboard";
            }}
          />
        }
      >
        <button
          className="interview-back-button secondary-button"
          onClick={() => {
            window.location.href =
              "/setup";
          }}
        >
          {t("common.backArrow")} {t("interview.exit")}
        </button>
      </Navbar>

      <main className="interview-content">
        <div className="interview-heading">
          <p className="interview-eyebrow">
            {t("interview.session")}
          </p>

          <h1>
            {t("interview.inProgress")}
          </h1>

          <p>
            {t("interview.inProgressDescription")}
          </p>
        </div>

        <section className="interview-card design-card design-card-prominent">
          <div className="interview-top-row">
            <div>
              <p className="interview-section-label">
                {t("interview.currentProgress")}
              </p>

              <span className="interview-question-count">
                {t("interview.questionCount", { current: questionNumber })}{" "}
                <span>
                  {t("interview.questionOf", { total: totalQuestions })}
                </span>
              </span>
            </div>

            <div className="interview-progress-percent">
              {progress}%
            </div>
          </div>

          <div className="interview-progress-bar">
            <div
              className="interview-progress-fill"
              style={{
                width: `${progress}%`,
              }}
            ></div>
          </div>

          <div className="question-section">
            <div className="question-number-badge">
              Q{questionNumber}
            </div>

            <div>
              <p className="question-label">
                {t("interview.questionLabel")}
              </p>

              <h2>
                {question}
              </h2>
            </div>
          </div>

          <div className="answer-section">
            <p className="answer-language-hint">{t("interview.expectedAnswerLanguage")}</p>
            {settings?.answerMode === "voice" ? (
              <div className="voice-recorder">
                <p>{t("voice.privacy")}</p>
                <div className="voice-actions">
                  {!recording ? (
                    <button type="button" onClick={startRecording} disabled={startingRecording || submitting}>
                      {startingRecording ? t("voice.starting") : audioBlob ? t("voice.recordAgain") : t("voice.record")}
                    </button>
                  ) : (
                    <button type="button" onClick={() => recorderRef.current?.stop()}>{t("voice.stop")}</button>
                  )}
                  {audioBlob && !recording && (
                    <button type="button" onClick={() => updateRecording(null)} disabled={submitting}>{t("voice.discard")}</button>
                  )}
                </div>
                {recording && <p role="status">{t("voice.recording")}</p>}
                {audioUrl && !recording && <audio controls src={audioUrl} aria-label={t("voice.preview")} />}
              </div>
            ) : (
              <>
            <div className="answer-header">
              <label htmlFor="answer">
                {t("interview.yourAnswer")}
              </label>

              <span className="answer-count">
                {t("interview.characters", { count: answer.length })}
              </span>
            </div>

            <textarea
              id="answer"
              dir="auto"
              value={answer}
              onChange={(event) => {
                setAnswer(
                  event.target.value
                );

                if (error) {
                  setError("");
                }
              }}
              placeholder={t("interview.answerPlaceholder")}
              rows="8"
              disabled={submitting}
            />

            <div className="answer-hint">
              <span>💡</span>

              {t("interview.answerHint")}
            </div>
              </>
            )}

            {error && (
              <p className="interview-error">
                {error}
              </p>
            )}
          </div>

          <button
            className="submit-answer-button primary-button"
            onClick={
              handleSubmitAnswer
            }
            disabled={submitting || recording || startingRecording}
          >
            {submitting ? (
              <>
                <span className="button-spinner"></span>

                {t("interview.evaluating")}
              </>
            ) : (
              <>
                {questionNumber ===
                totalQuestions
                  ? t("interview.finish")
                  : t("interview.submit")}

                <span className="submit-arrow">
                  →
                </span>
              </>
            )}
          </button>
        </section>
      </main>
    </div>
  );
}

export default InterviewPage;