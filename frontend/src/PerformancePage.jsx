import { useEffect, useState } from "react";
import "./PerformancePage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";

function PerformancePage() {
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
            data.detail || "Failed to load performance details"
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
    if (!recommendation) return "Not Available";

    return recommendation
      .replace(/_/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  };

  const getScoreClass = (score) => {
    if (score >= 90) return "score-excellent";
    if (score >= 80) return "score-good";
    if (score >= 70) return "score-average";
    return "score-low";
  };

  if (loading) {
    return (
      <div className="performance-page page-background-soft">
        <Navbar
          className="performance-navbar"
          brand={<Brand />}
        />

        <main className="performance-loading">
          <div className="performance-loader"></div>
          <p>Loading your performance...</p>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="performance-page page-background-soft">
        <Navbar
          className="performance-navbar"
          brand={
            <Brand
              onClick={() => {
                window.location.href = "/dashboard";
              }}
            />
          }
        />

        <main className="performance-error-page">
          <div className="performance-error-card">
            <div className="performance-error-icon">!</div>

            <p className="performance-error-label">
              INTERVIEW REVIEW
            </p>

            <h1>Unable to load performance</h1>

            <p>{error}</p>

            <button
              className="primary-button"
              onClick={() => {
                window.location.href = `/result/${interviewId}`;
              }}
            >
              Back to Results
            </button>
          </div>
        </main>
      </div>
    );
  }

  const answers = result?.answers || [];
  const overallScore = result?.overall_score ?? 0;
  const recommendation = formatRecommendation(
    result?.recommendation
  );

  return (
    <div className="performance-page page-background-soft">
      <div className="performance-background-circle performance-circle-one page-circle page-circle-left"></div>

      <div className="performance-background-circle performance-circle-two page-circle page-circle-right"></div>

      <Navbar
        className="performance-navbar"
        brand={
          <Brand
            onClick={() => {
              window.location.href = "/dashboard";
            }}
          />
        }
      >
        <button
          className="performance-back-button secondary-button"
          onClick={() => {
            window.location.href = `/result/${interviewId}`;
          }}
        >
          ← Back to Results
        </button>
      </Navbar>

      <main className="performance-content">
        <header className="performance-header">
          <p className="performance-eyebrow">
            INTERVIEW REVIEW
          </p>

          <h1>Performance Breakdown</h1>

          <p>
            Review your answers, AI feedback, and areas for
            improvement.
          </p>
        </header>

        <section className="performance-summary design-card design-card-prominent">
          <div className="summary-score">
            <p>OVERALL SCORE</p>

            <div className="summary-score-value">
              {overallScore}
              <span>/100</span>
            </div>
          </div>

          <div className="summary-divider"></div>

          <div className="summary-item">
            <p>RECOMMENDATION</p>

            <span className="recommendation-badge">
              {recommendation}
            </span>
          </div>

          <div className="summary-divider"></div>

          <div className="summary-item">
            <p>QUESTIONS REVIEWED</p>

            <strong>{answers.length}</strong>
          </div>
        </section>

        <div className="performance-section-heading">
          <div>
            <p className="performance-section-eyebrow">
              DETAILED ANALYSIS
            </p>

            <h2>Answer Review</h2>
          </div>

          <span>{answers.length} questions</span>
        </div>

        <section className="questions-list">
          {answers.map((item, index) => {
            const score = item.score ?? 0;

            return (
              <article
                className="performance-card design-card"
                key={item.question_id}
              >
                <div className="performance-card-top">
                  <div className="question-number">
                    <span>Q</span>
                    {index + 1}
                  </div>

                  <div className="question-card-title">
                    <p>INTERVIEW QUESTION</p>
                    <span>Question {index + 1}</span>
                  </div>

                  <div
                    className={`question-score ${getScoreClass(
                      score
                    )}`}
                  >
                    <strong>{score}</strong>
                    <span>/100</span>
                  </div>
                </div>

                <div className="question-text">
                  <h3>{item.question}</h3>
                </div>

                <div className="answer-review-section">
                  <div className="section-title-row">
                    <div className="section-icon answer-icon">
                      A
                    </div>

                    <h3>Your Answer</h3>
                  </div>

                  <div className="answer-box">
                    <p>
                      {item.answer_text ||
                        "No answer provided."}
                    </p>
                  </div>
                </div>

                <div className="feedback-grid">
                  <div className="feedback-box strengths-box">
                    <div className="section-title-row">
                      <div className="section-icon strength-icon">
                        ✓
                      </div>

                      <h3>Strengths</h3>
                    </div>

                    {item.strengths?.length > 0 ? (
                      <ul>
                        {item.strengths.map(
                          (strength, strengthIndex) => (
                            <li key={strengthIndex}>
                              {strength}
                            </li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="empty-feedback">
                        No strengths identified.
                      </p>
                    )}
                  </div>

                  <div className="feedback-box improvements-box">
                    <div className="section-title-row">
                      <div className="section-icon improvement-icon">
                        !
                      </div>

                      <h3>Areas to Improve</h3>
                    </div>

                    {item.weaknesses?.length > 0 ? (
                      <ul>
                        {item.weaknesses.map(
                          (weakness, weaknessIndex) => (
                            <li key={weaknessIndex}>
                              {weakness}
                            </li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="empty-feedback">
                        No areas for improvement identified.
                      </p>
                    )}
                  </div>
                </div>

                <div className="suggested-answer">
                  <div className="suggested-answer-header">
                    <div className="suggested-icon">✦</div>

                    <div>
                      <p>AI SUGGESTION</p>
                      <h3>Suggested Answer</h3>
                    </div>
                  </div>

                  <p className="suggested-answer-text">
                    {item.suggested_answer ||
                      "No suggested answer available."}
                  </p>
                </div>
              </article>
            );
          })}
        </section>

        <div className="finish-container">
          <button
            className="finish-button primary-button"
            onClick={() => {
              window.location.href = "/dashboard";
            }}
          >
            Finish Interview
            <span>→</span>
          </button>
        </div>
      </main>
    </div>
  );
}

export default PerformancePage;