import { useEffect, useState } from "react";
import "./Dashboard.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { API_BASE_URL } from "./api.js";

function Dashboard() {
  const [user, setUser] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAllHistory, setShowAllHistory] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");

    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);

      fetch(`${API_BASE_URL}/interview/user/${parsedUser.user_id}`)
        .then((response) => response.json())
        .then((data) => {
          setInterviews(Array.isArray(data) ? data : []);
        })
        .catch((error) => {
          console.error("Failed to load interviews:", error);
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
      >
        <div className="dashboard-nav-right">
          <div className="dashboard-user site-user">
            <div className="dashboard-avatar site-user-avatar">
              {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
            </div>

            <div className="dashboard-user-info site-user-info">
              <span className="dashboard-user-name site-user-name">
                {user?.name || "User"}
              </span>

              <span className="dashboard-user-label site-user-label">Candidate</span>
            </div>
          </div>

          <button
            className="dashboard-logout secondary-button"
            onClick={handleLogout}
            type="button"
          >
            Log out
          </button>
        </div>
      </Navbar>

      <main className="dashboard-main">
        <section className="dashboard-welcome">
          <div>
            <h1>
              Welcome back,
              <br />
              <em>{user?.name || "there"}.</em>
            </h1>
          </div>

          <button
            className="dashboard-start-button primary-button"
            type="button"
            onClick={handleStartInterview}
          >
            <span>Start New Interview</span>
            <span className="dashboard-arrow">→</span>
          </button>
        </section>

        <section className="dashboard-stats">
          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon purple"></div>

            <div>
              <span className="dashboard-stat-number">
                {interviews.length}
              </span>
              <span className="dashboard-stat-title">Interviews</span>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon peach">↗</div>

            <div>
              <span className="dashboard-stat-number">{averageScore}</span>
              <span className="dashboard-stat-title">Average Score</span>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon pink">◌</div>

            <div>
              <span className="dashboard-stat-number">
                {questionsAnswered}
              </span>
              <span className="dashboard-stat-title">
                Questions Answered
              </span>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon yellow">✓</div>

            <div>
              <span className="dashboard-stat-number">{bestScore}</span>
              <span className="dashboard-stat-title">Best Score</span>
            </div>
          </div>
        </section>

        <section className="dashboard-content">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-section-label">PRACTICE</p>
              <h2>Ready to practice?</h2>
            </div>

          </div>

          <div className="dashboard-interview-card">
            <div className="dashboard-card-symbol">✧</div>

            <div className="dashboard-card-text">
              <h3>Start a new interview</h3>

              <p>
                Choose an interview type and let AI
                <br />
                help you prepare with realistic questions.
              </p>
            </div>

            <button
              className="dashboard-card-button secondary-button"
              type="button"
              onClick={handleStartInterview}
            >
              Begin
              <span>→</span>
            </button>
          </div>
        </section>

        <section className="dashboard-content recent-section">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-section-label">HISTORY</p>
              <h2>Recent interviews</h2>
            </div>
          </div>

          {loading ? (
            <div className="dashboard-empty-card">
              <h3>Loading interviews...</h3>
            </div>
          ) : interviews.length === 0 ? (
            <div className="dashboard-empty-card">
              <div className="dashboard-empty-icon">◌</div>
              <h3>No interviews yet</h3>
              <p>Your completed interviews will appear here.</p>
            </div>
          ) : (
            <div className="dashboard-history-list">
               {visibleInterviews.map((interview, index) => (
                <div
                  className="dashboard-history-card design-card design-card-list"
                  key={interview.interview_id}
                >
                  <div>
                    <h3>Interview #{index + 1}</h3>
                    <p>
                      {interview.recommendation || "In progress"}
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
                    View Results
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
      View All History <span>→</span>
    </button>
  </div>
)}

        </section>
      </main>
    </div>
  );
}

export default Dashboard;