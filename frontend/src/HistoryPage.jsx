import { useEffect, useState } from "react";
import "./HistoryPage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import ProfileDropdown from "./components/ProfileDropdown.jsx";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";
import { getRecommendationLabel } from "./recommendation.js";

function HistoryPage() {
  const { t } = useLanguage();
  const [user, setUser] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [interviewsError, setInterviewsError] = useState(false);

  useEffect(() => {
    window.history.scrollRestoration = "manual";

    window.scrollTo(0, 0);

    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
    });

    const savedUser = localStorage.getItem("user");

    if (!savedUser) {
      window.location.href = "/";
      return;
    }

    const parsedUser = JSON.parse(savedUser);
    setUser(parsedUser);

    fetch(
      `${API_BASE_URL}/interview/user/${parsedUser.user_id}`
    )
      .then((response) => {
        if (!response.ok) throw new Error(`Interview request failed (${response.status})`);
        return response.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) throw new Error("Invalid interview response");
        setInterviews(data);
        console.log("HISTORY DATA:", data);
      })
      .catch((error) => {
        console.error("Failed to load interview history:", error);
        setInterviewsError(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <div className="history-page">
      <Navbar
        className="history-navbar"
        brand={
          <Brand
            onClick={() => {
              window.location.href = "/dashboard";
            }}
          />
        }
      >
        <ProfileDropdown user={user} interviews={interviews} loading={loading} error={interviewsError} />
      </Navbar>

      <main className="history-main">
        <button
          className="history-back-button secondary-button"
          type="button"
          onClick={() => {
            window.location.href = "/dashboard";
          }}
        >
          {t("common.backArrow")} {t("common.backToDashboard")}
        </button>

        <section className="history-header">
          <p className="history-label">{t("common.history")}</p>

          <h1>{t("history.title")}</h1>

          <p className="history-subtitle">
            {t("history.subtitle")}
          </p>
        </section>

        {loading ? (
          <div className="history-empty-card">
            <h3>{t("common.loadingInterviews")}</h3>
          </div>
        ) : interviewsError ? (
          <div className="history-empty-card" role="alert">
            <h3>{t("common.loadInterviewsError")}</h3>
            <p>{t("common.tryAgainLater")}</p>
          </div>
        ) : interviews.length === 0 ? (
          <div className="history-empty-card">
            <div className="history-empty-icon">◌</div>

            <h3>{t("common.noInterviews")}</h3>

            <p>
              {t("common.noInterviewsDescription")}
            </p>
          </div>
        ) : (
          <div className="history-grid">
            {[...interviews]
              .reverse()
              .map((interview, index) => (
                <div
                  className="history-card design-card design-card-list"
                  key={interview.interview_id}
                >
                  <div className="history-card-top">
                    <div>
                      <p className="history-card-label">
                        {t("common.interview")}
                      </p>

                      <h2>
                        {t("common.interviewNumber", { number: index + 1 })}
                      </h2>
                    </div>

                    <span className="history-card-number">
                      #{index + 1}
                    </span>
                  </div>

                  <div className="history-card-status">
                    {getRecommendationLabel(interview.recommendation, t, "common.inProgress")}
                  </div>

                  <div className="history-card-score">
                    <strong>
                      {interview.overall_score ?? "—"}
                    </strong>

                    <span>/ 100</span>
                  </div>

                  <button
                    className="history-results-button secondary-button"
                    type="button"
                    onClick={() => {
                      window.location.href =
                        `/result/${interview.interview_id}`;
                    }}
                  >
                    {t("common.viewResults")}
                    <span>→</span>
                  </button>
                </div>
              ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default HistoryPage;