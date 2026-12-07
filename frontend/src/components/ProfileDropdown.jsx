import { useEffect, useRef, useState } from "react";
import "./ProfileDropdown.css";
import { useLanguage } from "../language-context.js";

function ProfileDropdown({ user, interviews, loading, error }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const completed = interviews.filter(
    (interview) => typeof interview.overall_score === "number" && Number.isFinite(interview.overall_score)
  );
  const average = completed.length
    ? (completed.reduce((sum, interview) => sum + interview.overall_score, 0) / completed.length).toFixed(1)
    : null;
  const progress = interviews.length
    ? Math.round((completed.length / interviews.length) * 100)
    : null;

  return (
    <div className="profile-dropdown" ref={containerRef}>
      <button
        ref={buttonRef}
        className="profile-trigger site-user"
        type="button"
        aria-label={t("profile.aria", { name: user?.name || t("common.user") })}
        aria-expanded={open}
        aria-controls="profile-dropdown-panel"
        onClick={() => setOpen((previous) => !previous)}
      >
        <span className="site-user-avatar">
          {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
        </span>
        <span className="site-user-info">
          <span className="site-user-name">{user?.name || t("common.user")}</span>
          <span className="site-user-label">{t("common.candidate")}</span>
        </span>
      </button>

      {open && (
        <div className="profile-panel" id="profile-dropdown-panel">
          <div className="profile-heading">
            <strong>{user?.name || t("common.user")}</strong>
            <span>{t("common.candidate")}</span>
          </div>

          <div className="profile-metrics" aria-live="polite">
            {loading ? (
              <p className="profile-message">{t("profile.loading")}</p>
            ) : error ? (
              <p className="profile-message" role="alert">{t("profile.loadError")}</p>
            ) : !user ? (
              <p className="profile-message">{t("profile.signIn")}</p>
            ) : (
              <>
                <div className="profile-progress-heading">
                  <strong>{t("profile.progress")}</strong>
                  <span>{progress === null ? "—" : `${progress}%`}</span>
                </div>
                {progress === null ? (
                  <p className="profile-message">{t("profile.progressEmpty")}</p>
                ) : (
                  <>
                    <div
                      className="profile-progress-track"
                      role="progressbar"
                      aria-label={t("profile.progressAria")}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progress}
                      aria-valuetext={t("profile.completedOfTotal", { completed: completed.length, total: interviews.length })}
                    >
                      <div className="profile-progress-fill" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="profile-message">{t("profile.completedOfTotal", { completed: completed.length, total: interviews.length })}</p>
                  </>
                )}
                <div className="profile-metric"><span>{t("profile.completed")}</span><strong>{completed.length}</strong></div>
                <div className="profile-metric"><span>{t("profile.average")}</span><strong>{average === null ? "—" : `${average} / 100`}</strong></div>
              </>
            )}
          </div>

          <nav className="profile-links" aria-label={t("profile.quickLinks")}>
            <a href="/dashboard#interview-progress" onClick={() => setOpen(false)}>{t("profile.fullProgress")} <span aria-hidden="true">→</span></a>
            <a href="/history" onClick={() => setOpen(false)}>{t("profile.history")} <span aria-hidden="true">→</span></a>
          </nav>
        </div>
      )}
    </div>
  );
}

export default ProfileDropdown;
