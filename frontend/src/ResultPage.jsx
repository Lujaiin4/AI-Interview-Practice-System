import { useEffect, useRef, useState } from "react";
import "./ResultPage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";
import { getRecommendationLabel } from "./recommendation.js";

function ResultPage() {
  const { t } = useLanguage();
  const translationRef = useRef(t);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const interviewId = window.location.pathname.split("/").pop();

  useEffect(() => {
    translationRef.current = t;
  }, [t]);

  useEffect(() => {
    const fetchResult = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/interview/${interviewId}/result`,
          { headers: localStorage.getItem("access_token")
            ? { Authorization: `Bearer ${localStorage.getItem("access_token")}` }
            : {} }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(response.status === 401
            ? translationRef.current("voice.signIn")
            : translationRef.current("result.loadFailed"));
        }

        setResult(data);
      } catch (exception) {
        setError(exception.message || translationRef.current("result.loadFailed"));
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [interviewId]);

  const formatRecommendation = (recommendation) =>
    getRecommendationLabel(recommendation, t, "recommendation.keepPracticing");

  const getScoreClass = (score) => {
    if (score >= 90) return "result-score-excellent";
    if (score >= 80) return "result-score-good";
    if (score >= 70) return "result-score-average";
    return "result-score-low";
  };

  const getResultMessage = (score) => {
    if (score >= 90) {
      return t("result.excellent");
    }

    if (score >= 80) {
      return t("result.great");
    }

    if (score >= 70) {
      return t("result.good");
    }

    return t("result.keepPracticingMessage");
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
            <p>{t("result.preparing")}</p>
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
              {t("result.eyebrow")}
            </p>

            <h1>{t("result.unable")}</h1>

            <p>{error}</p>

            <button
              className="primary-button"
              onClick={() => {
                window.location.href = "/dashboard";
              }}
            >
              {t("common.backToDashboard")}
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
          {t("common.backArrow")} {t("common.backToDashboard")}
        </button>
      </Navbar>

      <main className="result-content">
        <header className="result-heading">
          <p className="result-eyebrow">
            {t("result.completed")}
          </p>

          <h1>{t("result.title")}</h1>

          <p>
            {t("result.description")}
          </p>
        </header>

        <section className="result-main-card design-card design-card-prominent">
          <div className="result-success-mark">
            ✓
          </div>

          <p className="score-label">
            {t("result.score")}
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
              {t("result.recommendation")}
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
                <span>{t("result.questions")}</span>
                <strong>{questionsAnswered}</strong>
              </div>
            </div>

            <div className="result-stat">
              <div className="result-stat-icon">
                ✓
              </div>

              <div>
                <span>{t("result.status")}</span>
                <strong>{t("common.completed")}</strong>
              </div>
            </div>

            <div className="result-stat">
              <div className="result-stat-icon">
                AI
              </div>

              <div>
                <span>{t("result.aiReview")}</span>
                <strong>{t("common.available")}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="result-next-step">
          <div className="next-step-content">
            <p className="next-step-label">
              {t("result.next")}
            </p>

            <h2>
              {t("result.nextTitle")}
            </h2>

            <p>
              {t("result.nextDescription")}
            </p>
          </div>

          <button
            className="performance-button primary-button"
            type="button"
            onClick={() => {
              window.location.href = `/performance/${interviewId}`;
            }}
          >
            {t("result.viewPerformance")}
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
            {t("result.finish")}
          </button>
        </div>
      </main>
    </div>
  );
}

export default ResultPage;