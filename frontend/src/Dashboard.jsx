import { useEffect, useRef, useState } from "react";
import "./Dashboard.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import ProfileDropdown from "./components/ProfileDropdown.jsx";
import { API_BASE_URL } from "./api.js";
import { useTheme } from "./theme-context.js";
import { useLanguage } from "./language-context.js";
import { getRecommendationLabel } from "./recommendation.js";

function Dashboard() {
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [user, setUser] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [interviewsError, setInterviewsError] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const settingsRef = useRef(null);
  const settingsButtonRef = useRef(null);

  useEffect(() => {
    if (window.location.hash === "#interview-progress") {
      document.getElementById("interview-progress")?.scrollIntoView();
    }
  }, []);

  useEffect(() => {
    if (!showSettings) return;

    const closeOnOutsideClick = (event) => {
      if (!settingsRef.current?.contains(event.target)) {
        setShowSettings(false);
      }
    };

    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setShowSettings(false);
        settingsButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showSettings]);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");

    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);

      fetch(`${API_BASE_URL}/interview/user/${parsedUser.user_id}`)
        .then((response) => {
          if (!response.ok) throw new Error(`Interview request failed (${response.status})`);
          return response.json();
        })
        .then((data) => {
          if (!Array.isArray(data)) throw new Error("Invalid interview response");
          setInterviews(data);
        })
        .catch((error) => {
          console.error("Failed to load interviews:", error);
          setInterviewsError(true);
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("access_token");
    window.location.href = "/";
  };

  const handleStartInterview = () => {
    window.location.href = "/setup";
  };

  const completedInterviews = interviews.filter(
    (interview) => interview.overall_score !== null
  );

  const scores = completedInterviews.map((interview) =>
    Number(interview.overall_score)
  );

  const averageScore =
    scores.length > 0
      ? (scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1)
      : "—";

  const bestScore = scores.length > 0 ? Math.max(...scores) : "—";

  const questionsAnswered = completedInterviews.reduce(
    (total, interview) => total + (interview.total_questions || 0),
    0
  );

  const sortedInterviews = [...interviews].sort(
  (a, b) => b.interview_id - a.interview_id
);

const visibleInterviews = showAllHistory
  ? sortedInterviews
  : sortedInterviews.slice(0, 4);

  return (
    <div className="dashboard-page">
      <div className="dashboard-bg dashboard-bg-one"></div>
      <div className="dashboard-bg dashboard-bg-two"></div>

      <Navbar
        className="dashboard-navbar"
        brand={<Brand onClick={() => (window.location.href = "/")} />}
        showSettings={false}
      >
        <div className="dashboard-nav-right">
          <ProfileDropdown user={user} interviews={interviews} loading={loading} error={interviewsError} />

          <div className="dashboard-settings" ref={settingsRef}>
            <button
              ref={settingsButtonRef}
              className="dashboard-settings-button"
              type="button"
              aria-label={t("common.settings")}
              aria-expanded={showSettings}
              aria-controls="dashboard-settings-menu"
              onClick={() => setShowSettings((previous) => !previous)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9.7 3.2h4.6l.5 2.1a7.6 7.6 0 0 1 1.3.8l2.1-.6 2.3 4-1.6 1.5v1.9l1.6 1.5-2.3 4-2.1-.6a7.6 7.6 0 0 1-1.3.8l-.5 2.1H9.7l-.5-2.1a7.6 7.6 0 0 1-1.3-.8l-2.1.6-2.3-4 1.6-1.5v-1.9L3.5 9.5l2.3-4 2.1.6a7.6 7.6 0 0 1 1.3-.8l.5-2.1Z" />
                <circle cx="12" cy="12" r="3.1" />
              </svg>
            </button>

            {showSettings && (
              <div className="dashboard-settings-menu" id="dashboard-settings-menu">
                <div className="dashboard-settings-title">{t("common.theme")}</div>
                <div className="dashboard-theme-options">
                  {["light", "soft", "dark"].map((option) => (
                    <button
                      key={option}
                      className={`dashboard-theme-option ${theme === option ? "active" : ""}`}
                      type="button"
                      aria-pressed={theme === option}
                      onClick={() => setTheme(option)}
                    >
                      <span className={`dashboard-theme-swatch ${option}`} aria-hidden="true" />
                      <span>{t(`common.${option}`)}</span>
                    </button>
                  ))}
                </div>
                <div className="dashboard-settings-divider" />
                <div className="dashboard-settings-title">{t("common.language")}</div>
                <div className="dashboard-language-options">
                  <button className={`dashboard-theme-option ${language === "en" ? "active" : ""}`} type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>{t("common.english")}</button>
                  <button className={`dashboard-theme-option ${language === "ar" ? "active" : ""}`} type="button" aria-pressed={language === "ar"} onClick={() => setLanguage("ar")}>{t("common.arabic")}</button>
                </div>
              </div>
            )}
          </div>

          <button
            className="dashboard-logout secondary-button"
            onClick={handleLogout}
            type="button"
          >
            {t("common.logOut")}
          </button>
        </div>
      </Navbar>

      <main className="dashboard-main">
        <section className="dashboard-welcome">
          <div>
            <h1>
              {t("dashboard.welcome")}
              <br />
              <em>{user?.name || t("dashboard.welcomeFallback")}.</em>
            </h1>
          </div>

          <button
            className="dashboard-start-button primary-button"
            type="button"
            onClick={handleStartInterview}
          >
            <span>{t("dashboard.start")}</span>
            <span className="dashboard-arrow">→</span>
          </button>
        </section>

        <section className="dashboard-stats" id="interview-progress">
          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon purple"></div>

            <div>
              <span className="dashboard-stat-number">
                {interviews.length}
              </span>
              <span className="dashboard-stat-title">{t("dashboard.interviews")}</span>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon peach">↗</div>

            <div>
              <span className="dashboard-stat-number">{averageScore}</span>
              <span className="dashboard-stat-title">{t("dashboard.averageScore")}</span>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon pink">◌</div>

            <div>
              <span className="dashboard-stat-number">
                {questionsAnswered}
              </span>
              <span className="dashboard-stat-title">
                {t("dashboard.questionsAnswered")}
              </span>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon yellow">✓</div>

            <div>
              <span className="dashboard-stat-number">{bestScore}</span>
              <span className="dashboard-stat-title">{t("dashboard.bestScore")}</span>
            </div>
          </div>
        </section>

        <section className="dashboard-content">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-section-label">{t("dashboard.practice")}</p>
              <h2>{t("dashboard.ready")}</h2>
            </div>

          </div>

          <div className="dashboard-interview-card">
            <div className="dashboard-card-symbol">✧</div>

            <div className="dashboard-card-text">
              <h3>{t("dashboard.startCard")}</h3>

              <p>
                {t("dashboard.startDescriptionOne")}
                <br />
                {t("dashboard.startDescriptionTwo")}
              </p>
            </div>

            <button
              className="dashboard-card-button secondary-button"
              type="button"
              onClick={handleStartInterview}
            >
              {t("dashboard.begin")}
              <span>→</span>
            </button>
          </div>
        </section>

        <section className="dashboard-content recent-section">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-section-label">{t("common.history")}</p>
              <h2>{t("dashboard.recent")}</h2>
            </div>
          </div>

          {loading ? (
            <div className="dashboard-empty-card">
              <h3>{t("common.loadingInterviews")}</h3>
            </div>
          ) : interviewsError ? (
            <div className="dashboard-empty-card" role="alert">
              <h3>{t("common.loadInterviewsError")}</h3>
              <p>{t("common.tryAgainLater")}</p>
            </div>
          ) : interviews.length === 0 ? (
            <div className="dashboard-empty-card">
              <div className="dashboard-empty-icon">◌</div>
              <h3>{t("common.noInterviews")}</h3>
              <p>{t("common.noInterviewsDescription")}</p>
            </div>
          ) : (
            <div className="dashboard-history-list">
               {visibleInterviews.map((interview, index) => (
                <div
                  className="dashboard-history-card design-card design-card-list"
                  key={interview.interview_id}
                >
                  <div>
                    <h3>{t("common.interviewNumber", { number: index + 1 })}</h3>
                    <p>
                      {getRecommendationLabel(interview.recommendation, t, "common.inProgress")}
                    </p>
                  </div>

                  <div className="dashboard-history-score">
                    {interview.overall_score ?? "—"}
                    <span>/ 100</span>
                  </div>

                  <button
                    className="dashboard-card-button secondary-button"
                    type="button"
                    onClick={() => {
                      window.location.href = `/result/${interview.interview_id}`;
                    }}
                  >
                    {t("common.viewResults")}
                    <span>→</span>
                  </button>
                </div>
              ))}
            </div>
          )}


  {interviews.length > 0 && (
  <div className="dashboard-history-actions">
    <button
      className="dashboard-start-button primary-button"
      type="button"
     onClick={() =>  {
  window.location.href = "/history#top";
}}
    >
      {t("dashboard.viewAll")} <span>→</span>
    </button>
  </div>
)}

        </section>
      </main>
    </div>
  );
}

export default Dashboard;