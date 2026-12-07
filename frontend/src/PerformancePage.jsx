import { useEffect, useRef, useState } from "react";
import "./PerformancePage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";
import { getRecommendationLabel } from "./recommendation.js";
import LearningRecommendations from "./components/LearningRecommendations.jsx";
import useLearningRecommendations from "./useLearningRecommendations.js";

function PerformancePage() {
  const { t } = useLanguage();
  const translationRef = useRef(t);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [voiceFeedback, setVoiceFeedback] = useState([]);
  const [voiceError, setVoiceError] = useState("");

  const interviewId = window.location.pathname.split("/").pop();
  const learning = useLearningRecommendations(
    interviewId,
    Boolean(result?.answers?.some((answer) => answer.weaknesses?.length > 0))
  );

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
            : translationRef.current("performance.loadFailed"));
        }

        setResult(data);
        if (data.has_voice_answers) {
          try {
            const voiceResponse = await fetch(`${API_BASE_URL}/interview/${interviewId}/voice-feedback`, {
              headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` },
            });
            if (!voiceResponse.ok) throw new Error("Voice feedback request failed");
            const voiceData = await voiceResponse.json();
            setVoiceFeedback(voiceData.feedback);
          } catch {
            setVoiceError(translationRef.current("voice.feedbackFailed"));
          }
        }
      } catch (exception) {
        setError(exception.message || translationRef.current("performance.loadFailed"));
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [interviewId]);

  const formatRecommendation = (recommendation) =>
    getRecommendationLabel(recommendation, t, "recommendation.notAvailable");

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
          <p>{t("performance.loading")}</p>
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
              {t("performance.eyebrow")}
            </p>

            <h1>{t("performance.unable")}</h1>

            <p>{error}</p>

            <button
              className="primary-button"
              onClick={() => {
                window.location.href = `/result/${interviewId}`;
              }}
            >
              {t("common.backToResults")}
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
          {t("common.backArrow")} {t("common.backToResults")}
        </button>
      </Navbar>

      <main className="performance-content">
        <header className="performance-header">
          <p className="performance-eyebrow">
            {t("performance.eyebrow")}
          </p>

          <h1>{t("performance.title")}</h1>

          <p>
            {t("performance.description")}
          </p>
        </header>

        <section className="performance-summary design-card design-card-prominent">
          <div className="summary-score">
            <p>{t("performance.score")}</p>

            <div className="summary-score-value">
              {overallScore}
              <span>/100</span>
            </div>
          </div>

          <div className="summary-divider"></div>

          <div className="summary-item">
            <p>{t("performance.recommendation")}</p>

            <span className="recommendation-badge">
              {recommendation}
            </span>
          </div>

          <div className="summary-divider"></div>

          <div className="summary-item">
            <p>{t("performance.reviewed")}</p>

            <strong>{answers.length}</strong>
          </div>
        </section>

        <div className="performance-section-heading">
          <div>
            <p className="performance-section-eyebrow">
              {t("performance.analysis")}
            </p>

            <h2>{t("performance.answerReview")}</h2>
          </div>

          <span>{answers.length} {t("common.questions")}</span>
        </div>

        <section className="questions-list">
          {voiceError && <p className="voice-feedback-error" role="alert">{voiceError}</p>}
          {answers.map((item, index) => {
            const score = item.score ?? 0;
            const voice = voiceFeedback.find((feedback) => feedback.question_id === item.question_id);

            return (
              <article
                className="performance-card design-card"
                key={item.question_id}
              >
                <div className="performance-card-top">
                  <div className="question-number">
                    <span>{t("common.shortQuestion")}</span>
                    {index + 1}
                  </div>

                  <div className="question-card-title">
                    <p>{t("performance.questionLabel")}</p>
                    <span>{t("common.question")} {index + 1}</span>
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

                    <h3>{t("performance.yourAnswer")}</h3>
                  </div>

                  <div className="answer-box">
                    <p>
                      {item.answer_text ||
                        t("performance.noAnswer")}
                    </p>
                  </div>
                </div>

                <div className="voice-feedback">
                  <p><strong>{t("voice.accuracy")}:</strong>{" "}
                    {item.accuracy || voice?.accuracy || t("performance.feedbackUnavailable")}
                  </p>
                  <p><strong>{t("voice.completeness")}:</strong>{" "}
                    {item.completeness || voice?.completeness || t("performance.feedbackUnavailable")}
                  </p>
                </div>

                {voice && (
                  <div className="voice-feedback">
                    <p><strong>{t("voice.fluency")}:</strong>{" "}
                      {voice.fluency == null ? t("voice.fluencyUnavailable") : `${voice.fluency}/100`}
                    </p>
                    <p>{item.speech_gap_seconds == null
                      ? t("voice.timingUnavailable")
                      : `${t("voice.speechGap")} ${item.speech_gap_seconds} ${t("voice.seconds")}`}</p>
                    <p className="voice-feedback-note">{t("voice.fluencyNote")}</p>
                  </div>
                )}

                <div className="feedback-grid">
                  <div className="feedback-box strengths-box">
                    <div className="section-title-row">
                      <div className="section-icon strength-icon">
                        ✓
                      </div>

                      <h3>{t("performance.strengths")}</h3>
                    </div>

                    {item.strengths?.length > 0 ? (
                      <ul>
                        {item.strengths.slice(0, 3).map(
                          (strength, strengthIndex) => (
                            <li key={strengthIndex}>
                              {strength}
                            </li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="empty-feedback">
                        {t("performance.noStrengths")}
                      </p>
                    )}
                  </div>

                  <div className="feedback-box improvements-box">
                    <div className="section-title-row">
                      <div className="section-icon improvement-icon">
                        !
                      </div>

                      <h3>{t("performance.improvements")}</h3>
                    </div>

                    {item.weaknesses?.length > 0 ? (
                      <ul>
                        {item.weaknesses.slice(0, 3).map(
                          (weakness, weaknessIndex) => (
                            <li key={weaknessIndex}>
                              {weakness}
                            </li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="empty-feedback">
                        {t("performance.noImprovements")}
                      </p>
                    )}
                  </div>
                </div>

                <div className="suggested-answer">
                  <div className="suggested-answer-header">
                    <div className="suggested-icon">✦</div>

                    <div>
                      <p>{t("performance.aiSuggestion")}</p>
                      <h3>{t("performance.suggestedAnswer")}</h3>
                    </div>
                  </div>

                  <p className="suggested-answer-text">
                    {item.suggested_answer ||
                      t("performance.noSuggestion")}
                  </p>
                </div>
              </article>
            );
          })}
        </section>

        {answers.some((answer) => answer.weaknesses?.length > 0) && (
          <LearningRecommendations learning={learning} />
        )}

        <div className="finish-container">
          <button
            className="finish-button primary-button"
            onClick={() => {
              window.location.href = "/dashboard";
            }}
          >
            {t("interview.finish")}
            <span>→</span>
          </button>
        </div>
      </main>
    </div>
  );
}

export default PerformancePage;