import { useEffect, useState } from "react";
import "./InterviewPage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";

function InterviewPage() {
  const [settings, setSettings] = useState(null);
  const [question, setQuestion] = useState("");
  const [interviewId, setInterviewId] = useState(null);
  const [questionId, setQuestionId] = useState(null);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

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
          const errorMessage =
            Array.isArray(data.detail)
              ? data.detail
                  .map((item) => item.msg)
                  .join(", ")
              : typeof data.detail === "object"
              ? JSON.stringify(data.detail)
              : data.detail ||
                "Failed to start interview";

          throw new Error(errorMessage);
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
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    startInterview();
  }, []);

  const handleSubmitAnswer = async () => {
    if (!answer.trim()) {
      setError(
        "Please write an answer first."
      );

      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/interview/${interviewId}/answer`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question_id: questionId,
            answer_text: answer,
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Failed to submit answer"
        );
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
      } else {
        window.location.href =
          `/result/${interviewId}`;
      }
    } catch (err) {
      setError(err.message);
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
              Preparing your interview...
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
            ← Back to Setup
          </button>
        </Navbar>

        <main className="interview-error-page">
          <div className="interview-error-card">
            <div className="interview-error-icon">
              !
            </div>

            <p className="interview-error-eyebrow">
              INTERVIEW SETUP
            </p>

            <h1>
              Unable to start interview
            </h1>

            <p>{error}</p>

            <button
              className="primary-button"
              onClick={() => {
                window.location.href =
                  "/setup";
              }}
            >
              Back to Setup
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
          ← Exit Interview
        </button>
      </Navbar>

      <main className="interview-content">
        <div className="interview-heading">
          <p className="interview-eyebrow">
            YOUR INTERVIEW SESSION
          </p>

          <h1>
            Interview in Progress
          </h1>

          <p>
            Take your time, think carefully,
            and provide your best answer.
          </p>
        </div>

        <section className="interview-card design-card design-card-prominent">
          <div className="interview-top-row">
            <div>
              <p className="interview-section-label">
                CURRENT PROGRESS
              </p>

              <span className="interview-question-count">
                Question {questionNumber}{" "}
                <span>
                  of {totalQuestions}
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
                INTERVIEW QUESTION
              </p>

              <h2>
                {question}
              </h2>
            </div>
          </div>

          <div className="answer-section">
            <div className="answer-header">
              <label htmlFor="answer">
                Your Answer
              </label>

              <span className="answer-count">
                {answer.length} characters
              </span>
            </div>

            <textarea
              id="answer"
              value={answer}
              onChange={(event) => {
                setAnswer(
                  event.target.value
                );

                if (error) {
                  setError("");
                }
              }}
              placeholder="Type your answer here..."
              rows="8"
              disabled={submitting}
            />

            <div className="answer-hint">
              <span>💡</span>

              Try to give a clear and
              specific answer.
            </div>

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
            disabled={submitting}
          >
            {submitting ? (
              <>
                <span className="button-spinner"></span>

                Evaluating your answer...
              </>
            ) : (
              <>
                {questionNumber ===
                totalQuestions
                  ? "Finish Interview"
                  : "Submit Answer"}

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