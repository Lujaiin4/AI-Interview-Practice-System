import { useEffect, useRef, useState } from "react";
import "./App.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
import { useTheme } from "./theme-context.js";
import { useLanguage } from "./language-context.js";
import Login from "./Loginpage.jsx";
import Dashboard from "./Dashboard.jsx";
import InterviewSetup from "./InterviewSetup.jsx";
import InterviewPage from "./InterviewPage.jsx";
import ResultPage from "./ResultPage.jsx";
import PerformancePage from "./PerformancePage.jsx";
import HistoryPage from "./HistoryPage.jsx";
import {
  SignupPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from "./AuthPages.jsx";

function App() {
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [currentPage, setCurrentPage] = useState("home");

  const [showSettings, setShowSettings] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const mobileMenuRef = useRef(null);
  const mobileMenuButtonRef = useRef(null);

  useEffect(() => {
    if (!showMobileMenu) return;

    const closeOnOutsideClick = (event) => {
      if (!mobileMenuRef.current?.contains(event.target)) {
        setShowMobileMenu(false);
        setShowSettings(false);
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [showMobileMenu]);

  const goHome = () => {
    setCurrentPage("home");
    window.history.pushState({}, "", "/");
  };

  const openAuth = () => {
    setShowAuthModal(true);
  };

  const closeAuth = () => {
    setShowAuthModal(false);
  };

  const goToDashboard = () => {
    window.location.href = "/dashboard";
  };

  const goToSetup = () => {
    window.location.href = "/setup";
  };

  if (window.location.pathname === "/login") {
    return <Login onBack={() => { window.location.href = "/"; }} />;
  }

  if (window.location.pathname === "/signup") {
    return <SignupPage />;
  }

  if (window.location.pathname === "/forgot-password") {
    return <ForgotPasswordPage />;
  }

  if (window.location.pathname === "/reset-password") {
    return <ResetPasswordPage />;
  }

  // صفحة إعداد المقابلة
  if (window.location.pathname === "/setup") {
    return (
      <InterviewSetup
        onBack={goToDashboard}
        onStartInterview={(settings) => {
          console.log("Interview settings:", settings);

          localStorage.setItem(
            "interviewSettings",
            JSON.stringify(settings)
          );

          alert(t("setup.saved"));

          // مؤقتًا يرجع للداشبورد بعد الحفظ
          // لاحقًا نربطه بصفحة المقابلة الفعلية
          goToDashboard();
        }}
      />
    );
  }

  // صفحة الداشبورد
  if (window.location.pathname === "/dashboard") {
    return <Dashboard />;
  }

  // صفحة تسجيل الدخول
  if (currentPage === "login") {
    return <Login onBack={goHome} />;
    
  }
  if (window.location.pathname === "/interview") {
  return <InterviewPage />;
}

if (window.location.pathname.startsWith("/result/")) {
  return <ResultPage />;
}

if (window.location.pathname.startsWith("/performance/")) {
  return <PerformancePage />;
}

if (window.location.pathname === "/history") {
  return <HistoryPage />;
}

  const renderSettings = (mobile) => (
    <div className={`settings-wrapper ${mobile ? "mobile-settings" : "desktop-settings"}`}>
      <button
        className="settings-button"
        type="button"
        onClick={() => setShowSettings(!showSettings)}
        aria-label={t("common.settings")}
        aria-expanded={showSettings}
      >
        <span aria-hidden="true">⚙</span>
        {mobile && <span>{t("common.settings")}</span>}
      </button>

      {showSettings && (
        <div className="settings-menu">
          <div className="settings-section">
            <div className="settings-title">
              <span>◉</span>
              <span>{t("common.theme")}</span>
            </div>

            <div className="theme-options">
              <button
                className={`theme-option ${theme === "light" ? "active" : ""}`}
                onClick={() => setTheme("light")}
                aria-pressed={theme === "light"}
                type="button"
              >
                <span className="theme-circle light-circle"></span>
                <span>{t("common.light")}</span>
              </button>

              <button
                className={`theme-option ${theme === "soft" ? "active" : ""}`}
                onClick={() => setTheme("soft")}
                aria-pressed={theme === "soft"}
                type="button"
              >
                <span className="theme-circle soft-circle"></span>
                <span>{t("common.soft")}</span>
              </button>

              <button
                className={`theme-option ${theme === "dark" ? "active" : ""}`}
                onClick={() => setTheme("dark")}
                aria-pressed={theme === "dark"}
                type="button"
              >
                <span className="theme-circle dark-circle"></span>
                <span>{t("common.dark")}</span>
              </button>
            </div>
          </div>

          <div className="settings-divider"></div>

          <div className="settings-section">
            <div className="settings-title">
              <span>◎</span>
              <span>{t("common.language")}</span>
            </div>

            <div className="language-options">
              <button
                className={`language-option ${language === "en" ? "active" : ""}`}
                onClick={() => setLanguage("en")}
                type="button"
              >
                <span>{t("common.english")}</span>
                {language === "en" && <span>✓</span>}
              </button>

              <button
                className={`language-option ${language === "ar" ? "active" : ""}`}
                onClick={() => setLanguage("ar")}
                type="button"
              >
                <span>{t("common.arabic")}</span>
                {language === "ar" && <span>✓</span>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="landing-page">
      <div className="background-circle circle-one"></div>
      <div className="background-circle circle-two"></div>
      <div className="background-circle circle-three"></div>

      <Navbar brand={<Brand onClick={goHome} />} showSettings={false}>
        <div
          className="landing-navigation"
          ref={mobileMenuRef}
          onKeyDown={(event) => {
            if (event.key === "Escape" && showMobileMenu) {
              setShowMobileMenu(false);
              setShowSettings(false);
              mobileMenuButtonRef.current?.focus();
            }
          }}
        >
          <button
            ref={mobileMenuButtonRef}
            className="mobile-menu-button"
            type="button"
            aria-label={t(showMobileMenu ? "landing.closeNavigation" : "landing.openNavigation")}
            aria-expanded={showMobileMenu}
            aria-controls="landing-navigation-items"
            onClick={() => {
              setShowMobileMenu(!showMobileMenu);
              setShowSettings(false);
            }}
          >
            <span aria-hidden="true">{showMobileMenu ? "×" : "☰"}</span>
          </button>
          <div
            id="landing-navigation-items"
            className={`landing-navigation-items${showMobileMenu ? " is-open" : ""}`}
          >
          {renderSettings(false)}

          <button
            className="nav-signin"
            onClick={() => {
              setShowMobileMenu(false);
              setShowSettings(false);
              setCurrentPage("login");
            }}
            type="button"
          >
            {t("common.signIn")}
          </button>

          <button
            className="nav-signup"
            onClick={() => {
              closeAuth();
              window.location.href = "/signup";
            }}
            type="button"
          >
            {t("common.signUp")}
          </button>
          {renderSettings(true)}
          </div>
        </div>
      </Navbar>

      <main>
        <section className="hero">
          <p className="hero-label">
            {t("landing.eyebrow")}
          </p>

          <h1>
            {t("landing.titleOne")}
            <br />
            {language === "ar"
              ? t("landing.titleTwo").replace(/ $/, "\u00a0")
              : t("landing.titleTwo")}<em>{t("landing.titleAccent")}</em>
          </h1>

          <p className="hero-description">
            {t("landing.descriptionOne")}
            <br />
            {t("landing.descriptionTwo")}
          </p>

          <button
            className="hero-button"
            onClick={openAuth}
            type="button"
          >
            <span>{t("landing.start")}</span>
            <span className="hero-arrow">→</span>
          </button>
        </section>

        <section className="features">
          <FeatureCard
            number="01"
            title={t("landing.featureOneTitle")}
            description={
              <>
                {t("landing.featureOneTextOne")}
                <br />
                {t("landing.featureOneTextTwo")}
              </>
            }
            icon={
              <svg viewBox="0 0 48 48" fill="none">
                <rect
                  x="8"
                  y="11"
                  width="32"
                  height="23"
                  rx="7"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path
                  d="M17 34L15 39L21 34"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="19" cy="22.5" r="1.5" fill="currentColor" />
                <circle cx="24" cy="22.5" r="1.5" fill="currentColor" />
                <circle cx="29" cy="22.5" r="1.5" fill="currentColor" />
              </svg>
            }
          />

          <FeatureCard
            number="02"
            title={t("landing.featureTwoTitle")}
            description={
              <>
                {t("landing.featureTwoTextOne")}
                <br />
                {t("landing.featureTwoTextTwo")}
              </>
            }
            icon={
              <svg viewBox="0 0 48 48" fill="none">
                <path
                  d="M9 39H40"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <rect x="12" y="26" width="6" height="11" rx="1" stroke="currentColor" strokeWidth="2" />
                <rect x="21" y="20" width="6" height="17" rx="1" stroke="currentColor" strokeWidth="2" />
                <rect x="30" y="13" width="6" height="24" rx="1" stroke="currentColor" strokeWidth="2" />
              </svg>
            }
          />

          <FeatureCard
            number="03"
            title={t("landing.featureThreeTitle")}
            description={
              <>
                {t("landing.featureThreeTextOne")}
                <br />
                {t("landing.featureThreeTextTwo")}
              </>
            }
            icon={
              <svg viewBox="0 0 48 48" fill="none">
                <path d="M10 18L24 11L38 18L24 25L10 18Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M10 24L24 31L38 24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M10 30L24 37L38 30" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            }
          />

          <FeatureCard
            number="04"
            title={t("landing.featureFourTitle")}
            description={
              <>
                {t("landing.featureFourTextOne")}
                <br />
                {t("landing.featureFourTextTwo")}
              </>
            }
            icon={
              <svg viewBox="0 0 48 48" fill="none">
                <path d="M9 38H39" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M12 32L20 25L26 28L36 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M30 17H36V23" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          />
        </section>

        <section className="steps-section">
          <div className="steps-heading">
            <p className="steps-label">{t("landing.stepsEyebrow")}</p>

            <h2>
              {t("landing.stepsTitleOne")}
              <br />
              {t("landing.stepsTitleTwo")}
            </h2>
          </div>

          <div className="steps-content">
            <Step
              number="1"
              title={t("landing.stepOneTitle")}
              description={t("landing.stepOneText")}
            />

            <div className="step-line"></div>

            <Step
              number="2"
              title={t("landing.stepTwoTitle")}
              description={t("landing.stepTwoText")}
            />

            <div className="step-line"></div>

            <Step
              number="3"
              title={t("landing.stepThreeTitle")}
              description={t("landing.stepThreeText")}
            />

            <div className="step-line"></div>

            <Step
              number="4"
              title={t("landing.stepFourTitle")}
              description={t("landing.stepFourText")}
            />
          </div>
        </section>
      </main>

      {showAuthModal && (
        <div className="modal-overlay" onClick={closeAuth}>
          <div
            className="auth-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={closeAuth}
              type="button"
              aria-label={t("landing.modalClose")}
            >
              ×
            </button>

            <div className="modal-icon">✧</div>

            <p className="modal-label">{t("landing.modalEyebrow")}</p>

            <h2>
              {t("landing.modalTitleOne")}
              <br />
              <em>{t("landing.modalTitleTwo")}</em>
            </h2>

            <p className="modal-description">
              {t("landing.modalDescriptionOne")}
              <br />
              {t("landing.modalDescriptionTwo")}
            </p>

            <div className="modal-buttons">
              <button
                className="modal-signin"
                onClick={() => {
                  closeAuth();
                  setCurrentPage("login");
                }}
                type="button"
              >
                {t("common.signIn")}
              </button>

              <button
                className="modal-signup"
                onClick={() => {
                  closeAuth();
                  window.location.href = "/signup";
                }}
                type="button"
              >
                {t("common.signUp")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FeatureCard({ number, title, description, icon }) {
  return (
    <article className="feature-card">
      <div className="feature-top">
        <div className="feature-icon">{icon}</div>
        <span className="feature-number">{number}</span>
      </div>

      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  );
}

function Step({ number, title, description }) {
  return (
    <div className="step">
      <div className="step-number">{number}</div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export default App;