import { useState } from "react";
import "./Login.css";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";
import SettingsDropdown from "./components/SettingsDropdown.jsx";

function Login({ onBack }) {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim(),
            password: password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(t("auth.invalidCredentials"));
      }

      // Save logged-in user
      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem(
        "user",
        JSON.stringify({
          user_id: data.user_id,
          name: data.name,
          email: data.email,
        })
      );

      // Show success message
      setSuccess(t("auth.success"));

     setTimeout(() => {
     window.location.href = "/dashboard";
      }, 500);
    } catch (error) 
    {
      console.error("Login error:", error);

      setError(
        error.message === t("auth.invalidCredentials")
          ? t("auth.invalidCredentials")
          : t("auth.genericError")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <SettingsDropdown className="auth-settings" />
      <div className="login-card design-card">

        {/* Back button */}
        <button
          className="login-back"
          onClick={onBack}
          type="button"
        >
          {t("common.backArrow")} {t("common.back")}
        </button>

        {/* Header */}
        <div className="login-header">
          <h1>{t("common.signIn")}</h1>

          <p>
            {t("auth.signInDescription")}
          </p>
        </div>

        {/* Login form */}
        <form onSubmit={handleSubmit}>

          {/* Email */}
          <div className="login-field">
            <label htmlFor="email">
              {t("auth.email")}
            </label>

            <input
              id="email"
              type="email"
              placeholder={t("auth.emailPlaceholder")}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
                setSuccess("");
              }}
              required
              disabled={loading}
            />
          </div>

          {/* Password */}
          <div className="login-field">
            <label htmlFor="password">
              {t("auth.password")}
            </label>

            <div className="login-password-input">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder={t("auth.passwordPlaceholder")}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                  setSuccess("");
                }}
                required
                disabled={loading}
              />
              <button
                className="login-password-toggle"
                type="button"
                aria-label={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}
                aria-controls="password"
                onClick={() => setShowPassword((visible) => !visible)}
                disabled={loading}
              >
                {showPassword ? (
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 2l20 20" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.5 0 9.3 4.4 10 7a10.5 10.5 0 0 1-3 4.3" />
                    <path d="M6.6 6.6A11.1 11.1 0 0 0 2 12c.7 2.6 4.5 7 10 7 1.5 0 2.9-.3 4.1-.9" />
                  </svg>
                ) : (
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div className="login-forgot-row">
            <a href="/forgot-password">{t("auth.forgotPassword")}</a>
          </div>

          {/* Error message */}
          {error && (
            <p className="login-error">
              {error}
            </p>
          )}

          {/* Success message */}
          {success && (
            <p className="login-success">
              {success}
            </p>
          )}

          {/* Sign in button */}
          <button
            className="login-submit primary-button"
            type="submit"
            disabled={loading}
          >
            <span>
              {loading ? t("auth.signingIn") : t("common.signIn")}
            </span>

            {!loading && (
              <span className="login-arrow">
                →
              </span>
            )}
          </button>
        </form>

        {/* Sign up */}
        <p className="login-signup-text">
          {t("auth.noAccount")}{" "}
          <button
            type="button"
            onClick={() => {
              window.location.href = "/signup";
            }}
          >
            {t("common.signUp")}
          </button>
        </p>

      </div>
    </div>
  );
}

export default Login;