import { useEffect, useState } from "react";
import "./HistoryPage.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";

function HistoryPage() {
  const [user, setUser] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);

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
      .then((response) => response.json())
      .then((data) => {
        setInterviews(Array.isArray(data) ? data : []);
        console.log("HISTORY DATA:", data);
      })
      .catch((error) => {
        console.error("Failed to load interview history:", error);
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
        <div className="history-user site-user">
          <div className="history-avatar site-user-avatar">
            {user?.name
              ? user.name.charAt(0).toUpperCase()
              : "U"}
          </div>

          <div className="history-user-info site-user-info">
            <span className="history-user-name site-user-name">
              {user?.name || "User"}
            </span>

            <span className="history-user-label site-user-label">
              Candidate
            </span>
          </div>
        </div>
      </Navbar>

      <main className="history-main">
        <button
          className="history-back-button secondary-button"
          type="button"
          onClick={() => {
            window.location.href = "/dashboard";
          }}
        >
          ← Back to Dashboard
        </button>

        <section className="history-header">
          <p className="history-label">HISTORY</p>

          <h1>Interview History</h1>

          <p className="history-subtitle">
            Review all your previous interview attempts and results.
          </p>
        </section>

        {loading ? (
          <div className="history-empty-card">
            <h3>Loading interviews...</h3>
          </div>
        ) : interviews.length === 0 ? (
          <div className="history-empty-card">
            <div className="history-empty-icon">◌</div>

            <h3>No interviews yet</h3>

            <p>
              Your completed interviews will appear here.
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
                        INTERVIEW
                      </p>

                      <h2>
                        Interview #{index + 1}
                      </h2>
                    </div>

                    <span className="history-card-number">
                      #{index + 1}
                    </span>
                  </div>

                  <div className="history-card-status">
                    {interview.recommendation || "In progress"}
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
                    View Results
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