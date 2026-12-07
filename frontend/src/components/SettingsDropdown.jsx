import { useEffect, useRef, useState } from "react";
import { useTheme } from "../theme-context.js";
import { useLanguage } from "../language-context.js";

function SettingsDropdown({ className = "" }) {
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div className={`settings-wrapper shared-settings ${className}`.trim()} ref={containerRef}>
      <button
        ref={buttonRef}
        className="settings-button"
        type="button"
        aria-label={t("common.settings")}
        aria-expanded={open}
        onClick={() => setOpen((previous) => !previous)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9.7 3.2h4.6l.5 2.1a7.6 7.6 0 0 1 1.3.8l2.1-.6 2.3 4-1.6 1.5v1.9l1.6 1.5-2.3 4-2.1-.6a7.6 7.6 0 0 1-1.3.8l-.5 2.1H9.7l-.5-2.1a7.6 7.6 0 0 1-1.3-.8l-2.1.6-2.3-4 1.6-1.5v-1.9L3.5 9.5l2.3-4 2.1.6a7.6 7.6 0 0 1 1.3-.8l.5-2.1Z" />
          <circle cx="12" cy="12" r="3.1" />
        </svg>
      </button>

      {open && (
        <div className="settings-menu">
          <div className="settings-section">
            <div className="settings-title">{t("common.theme")}</div>
            <div className="theme-options">
              {["light", "soft", "dark"].map((option) => (
                <button
                  key={option}
                  className={`theme-option ${theme === option ? "active" : ""}`}
                  type="button"
                  aria-pressed={theme === option}
                  onClick={() => setTheme(option)}
                >
                  <span className={`theme-circle ${option}-circle`} aria-hidden="true" />
                  <span>{t(`common.${option}`)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="settings-divider" />

          <div className="settings-section">
            <div className="settings-title">{t("common.language")}</div>
            <div className="language-options">
              <button className={`language-option ${language === "en" ? "active" : ""}`} type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>
                <span>{t("common.english")}</span>
                {language === "en" && <span>✓</span>}
              </button>
              <button className={`language-option ${language === "ar" ? "active" : ""}`} type="button" aria-pressed={language === "ar"} onClick={() => setLanguage("ar")}>
                <span>{t("common.arabic")}</span>
                {language === "ar" && <span>✓</span>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SettingsDropdown;
