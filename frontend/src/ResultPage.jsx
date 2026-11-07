import { useEffect, useState } from "react";
import "./ResultPage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";

function ResultPage() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const interviewId = window.location.pathname.split("/").pop();

  useEffect(() => {
    const fetchResult = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/interview/${interviewId}/result`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail || "Failed to load interview result"
          );
        }

        setResult(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [interviewId]);

  const formatRecommendation = (recommendation) => {
    if (!recommendation) {
      return "Keep Practicing";
    }

    return recommendation
      .replace(/_/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  };

  const getScoreClass = (score) => {
    if (score >= 90) return "result-score-excellent";
    if (score >= 80) return "result-score-good";
    if (score >= 70) return "result-score-average";
    return "result-score-low";
  };

  const getResultMessage = (score) => {
    if (score >= 90) {
      return "Excellent performance! Your answers demonstrated strong interview readiness.";
    }

    if (score >= 80) {
      return "Great job! You demonstrated a solid level of interview readiness.";
    }

    if (score >= 70) {
      return "Good effort! Review the feedback below to strengthen your interview skills.";
    }

    return "Keep practicing! Use the detailed feedback to improve your next interview.";
  };

  if (loading) {
    return (
      <div className="result-page page-background-soft">
        <div className="result-background-circle result-circle-one page-circle page-circle-left"></div>
        <div className="result-background-circle result-circle-two page-circle page-circle-right"></div>

        <Navbar
          className="result-navbar"
          brand={<Brand />}
        />

        <main className="result-loading">
          <div className="result-loading-content">
            <div className="result-loader"></div>
            <p>Preparing your results...</p>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="result-page page-background-soft">
        <div className="result-background-circle result-circle-one page-circle page-circle-left"></div>
        <div className="result-background-circle result-circle-two page-circle page-circle-right"></div>

        <Navbar
          className="result-navbar"
          brand={
            <Brand
              onClick={() => {
                window.location.href = "/dashboard";
              }}
            />
          }
        />

        <main className="result-error-page">
          <div className="result-error-card">
            <div className="result-error-icon">!</div>

            <p className="result-error-label">
              INTERVIEW RESULTS
            </p>

            <h1>Unable to load results</h1>

            <p>{error}</p>

            <button
              className="primary-button"
              onClick={() => {
                window.location.href = "/dashboard";
              }}
            >
              Back to Dashboard
            </button>
          </div>
        </main>
      </div>
    );
  }

  const overallScore = result?.overall_score ?? 0;
  const recommendation = formatRecommendation(
    result?.recommendation
  );
  const questionsAnswered = result?.answers?.length ?? 0;

  return (
    <div className="result-page page-background-soft">
      <div className="result-background-circle result-circle-one page-circle page-circle-left"></div>

      <div className="result-background-circle result-circle-two page-circle page-circle-right"></div>

      <Navbar
        className="result-navbar"
        brand={
          <Brand
            onClick={() => {
              window.location.href = "/dashboard";
            }}
          />
        }
      >
        <button
          className="result-back-button secondary-button"
          type="button"
          onClick={() => {
            window.location.href = "/dashboard";
          }}
        >
          ← Back to Dashboard
        </button>
      </Navbar>

      <main className="result-content">
        <header className="result-heading">
          <p className="result-eyebrow">
            INTERVIEW COMPLETED
          </p>

          <h1>Your Interview Results</h1>

          <p>
            Your interview has been completed. Here's a summary
            of your performance and AI evaluation.
          </p>
        </header>

        <section className="result-main-card design-card design-card-prominent">
          <div className="result-success-mark">
            ✓
          </div>

          <p className="score-label">
            OVERALL SCORE
          </p>

          <div
            className={`score-display ${getScoreClass(
              overallScore
            )}`}
          >
            <strong>{overallScore}</strong>
            <span>/100</span>
          </div>

          <div className="recommendation-area">
            <span className="recommendation-label">
              AI RECOMMENDATION
            </span>

            <span className="recommendation-badge">
              {recommendation}
            </span>
          </div>

          <p className="result-message">
            {getResultMessage(overallScore)}
          </p>

          <div className="result-divider"></div>

          <div className="result-stats">
            <div className="result-stat">
              <div className="result-stat-icon">
                Q
              </div>

              <div>
                <span>QUESTIONS</span>
                <strong>{questionsAnswered}</strong>
              </div>
            </div>

            <div className="result-stat">
              <div className="result-stat-icon">
                ✓
              </div>

              <div>
                <span>STATUS</span>
                <strong>Completed</strong>
              </div>
            </div>

            <div className="result-stat">
              <div className="result-stat-icon">
                AI
              </div>

              <div>
                <span>AI REVIEW</span>
                <strong>Available</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="result-next-step">
          <div className="next-step-content">
            <p className="next-step-label">
              WHAT'S NEXT?
            </p>

            <h2>
              See how you performed
            </h2>

            <p>
              Explore the detailed AI feedback for every
              question, including your strengths, areas to
              improve, and suggested answers.
            </p>
          </div>

          <button
            className="performance-button primary-button"
            type="button"
            onClick={() => {
              window.location.href = `/performance/${interviewId}`;
            }}
          >
            View Performance
            <span>→</span>
          </button>
        </section>

        <div className="result-finish">
          <button
            className="result-home-button secondary-button"
            type="button"
            onClick={() => {
              window.location.href = "/dashboard";
            }}
          >
            Finish & Return to Dashboard
          </button>
        </div>
      </main>
    </div>
  );
}

export default ResultPage;