import { useEffect, useRef, useState } from "react";
import "./App.css";
import Brand from "./components/Brand.jsx";
import Navbar from "./components/Navbar.jsx";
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
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [currentPage, setCurrentPage] = useState("home");

  const [showSettings, setShowSettings] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const mobileMenuRef = useRef(null);
  const mobileMenuButtonRef = useRef(null);
  const [theme, setTheme] = useState("light");
  const [language, setLanguage] = useState("en");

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

          alert("Interview setup saved successfully!");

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
        aria-label="Settings"
        aria-expanded={showSettings}
      >
        <span aria-hidden="true">⚙</span>
        {mobile && <span>Settings</span>}
      </button>

      {showSettings && (
        <div className="settings-menu">
          <div className="settings-section">
            <div className="settings-title">
              <span>◉</span>
              <span>Theme</span>
            </div>

            <div className="theme-options">
              <button
                className={`theme-option ${theme === "light" ? "active" : ""}`}
                onClick={() => setTheme("light")}
                type="button"
              >
                <span className="theme-circle light-circle"></span>
                <span>Light</span>
              </button>

              <button
                className={`theme-option ${theme === "soft" ? "active" : ""}`}
                onClick={() => setTheme("soft")}
                type="button"
              >
                <span className="theme-circle soft-circle"></span>
                <span>Soft</span>
              </button>

              <button
                className={`theme-option ${theme === "dark" ? "active" : ""}`}
                onClick={() => setTheme("dark")}
                type="button"
              >
                <span className="theme-circle dark-circle"></span>
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div className="settings-divider"></div>

          <div className="settings-section">
            <div className="settings-title">
              <span>◎</span>
              <span>Language</span>
            </div>

            <div className="language-options">
              <button
                className={`language-option ${language === "en" ? "active" : ""}`}
                onClick={() => setLanguage("en")}
                type="button"
              >
                <span>English</span>
                {language === "en" && <span>✓</span>}
              </button>

              <button
                className={`language-option ${language === "ar" ? "active" : ""}`}
                onClick={() => setLanguage("ar")}
                type="button"
              >
                <span>العربية</span>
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

      <Navbar brand={<Brand onClick={goHome} />}>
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
            aria-label={showMobileMenu ? "Close navigation" : "Open navigation"}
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
            Sign In
          </button>

          <button
            className="nav-signup"
            onClick={() => {
              closeAuth();
              window.location.href = "/signup";
            }}
            type="button"
          >
            Sign Up
          </button>
          {renderSettings(true)}
          </div>
        </div>
      </Navbar>

      <main>
        <section className="hero">
          <p className="hero-label">
            AI-POWERED INTERVIEW PRACTICE
          </p>

          <h1>
            Practice smarter,
            <br />
            interview <em>better.</em>
          </h1>

          <p className="hero-description">
            Sharpen your skills, build confidence, and get ready
            <br />
            for your next opportunity with AI-powered mock interviews.
          </p>

          <button
            className="hero-button"
            onClick={openAuth}
            type="button"
          >
            <span>Start Practicing</span>
            <span className="hero-arrow">→</span>
          </button>
        </section>

        <section className="features">
          <FeatureCard
            number="01"
            title="Realistic Questions"
            description={
              <>
                Get AI-generated questions
                <br />
                based on your field and level.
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
            title="Instant Feedback"
            description={
              <>
                Receive detailed evaluation
                <br />
                and personalized suggestions.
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
            title="Multiple Interview Types"
            description={
              <>
                Practice technical, HR, or
                <br />
                CV-based interviews.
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
            title="Track Your Progress"
            description={
              <>
                See your improvement
                <br />
                over time.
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
            <p className="steps-label">HOW IT WORKS</p>

            <h2>
              From practice
              <br />
              to confidence.
            </h2>
          </div>

          <div className="steps-content">
            <Step
              number="1"
              title="Create an Account"
              description="Sign up and set up your profile."
            />

            <div className="step-line"></div>

            <Step
              number="2"
              title="Choose Your Interview"
              description="Select the type, field, and difficulty."
            />

            <div className="step-line"></div>

            <Step
              number="3"
              title="Start Practicing"
              description="Answer questions and get feedback."
            />

            <div className="step-line"></div>

            <Step
              number="4"
              title="Track Your Progress"
              description="Improve and ace your next interview."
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
            >
              ×
            </button>

            <div className="modal-icon">✧</div>

            <p className="modal-label">GET STARTED</p>

            <h2>
              Your next interview
              <br />
              <em>starts here.</em>
            </h2>

            <p className="modal-description">
              Practice with AI-powered interviews and
              <br />
              build the confidence you need to succeed.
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
                Sign In
              </button>

              <button
                className="modal-signup"
                onClick={() => {
                  closeAuth();
                  window.location.href = "/signup";
                }}
                type="button"
              >
                Sign Up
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