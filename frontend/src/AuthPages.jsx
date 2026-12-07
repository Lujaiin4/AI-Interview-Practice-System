import { useState } from "react";
import "./AuthPages.css";
import "./Login.css";
import { API_BASE_URL } from "./api.js";
import { useLanguage } from "./language-context.js";
import SettingsDropdown from "./components/SettingsDropdown.jsx";

const AUTH_API = `${API_BASE_URL}/auth`;

function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <main className="login-page auth-page">
      <SettingsDropdown className="auth-settings" />
      <section className="login-card design-card auth-card">
        <p className="auth-eyebrow">{eyebrow}</p>
        <header className="login-header">
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        {children}
        {footer && <div className="auth-footer">{footer}</div>}
      </section>
    </main>
  );
}

function AuthFeedback({ error, success }) {
  return (
    <>
      {error && <p className="login-error" role="alert">{error}</p>}
      {success && <p className="login-success" role="status">{success}</p>}
    </>
  );
}

export function SignupPage() {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submitSignup = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${AUTH_API}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      if (!response.ok) {
        throw new Error(t("auth.createAccountError"));
      }
      window.location.href = "/login";
    } catch {
      setError(t("auth.createAccountError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow={t("auth.signupEyebrow")}
      title={t("auth.createAccount")}
      description={t("auth.signupDescription")}
      footer={<span>{t("auth.alreadyRegistered")} <a href="/login">{t("common.signIn")}</a></span>}
    >
      <AuthFeedback error={error} />
      <form onSubmit={submitSignup}>
        <div className="login-field">
          <label htmlFor="signup-name">{t("auth.name")}</label>
          <input id="signup-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required disabled={loading} />
        </div>
        <div className="login-field">
          <label htmlFor="signup-email">{t("auth.email")}</label>
          <input id="signup-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={loading} />
        </div>
        <div className="login-field">
          <label htmlFor="signup-password">{t("auth.password")}</label>
          <input id="signup-password" type="password" autoComplete="new-password" minLength="8" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={loading} />
        </div>
        <button className="login-submit primary-button" type="submit" disabled={loading}>
          {loading ? t("auth.creatingAccount") : t("auth.createAccount")}
        </button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const submitRequest = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch(`${AUTH_API}/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!response.ok) throw new Error(t("auth.requestError"));
      setMessage(t("auth.resetRequestSuccess"));
    } catch {
      setError(t("auth.requestError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow={t("auth.recoveryEyebrow")}
      title={t("auth.forgotPassword")}
      description={t("auth.forgotDescription")}
      footer={<a href="/login">{t("auth.backToSignIn")}</a>}
    >
      <AuthFeedback error={error} success={message} />
      {!message && (
        <form onSubmit={submitRequest}>
          <div className="login-field">
            <label htmlFor="forgot-email">{t("auth.email")}</label>
            <input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={loading} />
          </div>
          <button className="login-submit primary-button" type="submit" disabled={loading}>
            {loading ? t("auth.sending") : t("auth.sendInstructions")}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const submitReset = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setError(t("auth.missingToken"));
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${AUTH_API}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: password }),
      });
      if (!response.ok) throw new Error(t("auth.invalidToken"));
      setMessage(t("auth.resetSuccess"));
    } catch {
      setError(t("auth.resetError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow={t("auth.recoveryEyebrow")}
      title={message ? t("auth.passwordUpdated") : t("auth.resetPassword")}
      description={message || t("auth.resetDescription")}
      footer={<a href="/login">{t("auth.returnToSignIn")}</a>}
    >
      <AuthFeedback error={error} success={message} />
      {!message && (
        <form onSubmit={submitReset}>
          <div className="login-field">
            <label htmlFor="reset-password">{t("auth.newPassword")}</label>
            <input id="reset-password" type="password" autoComplete="new-password" minLength="8" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={loading} />
          </div>
          <div className="login-field">
            <label htmlFor="reset-confirm-password">{t("auth.confirmPassword")}</label>
            <input id="reset-confirm-password" type="password" autoComplete="new-password" minLength="8" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required disabled={loading} />
          </div>
          <button className="login-submit primary-button" type="submit" disabled={loading}>
            {loading ? t("auth.updatingPassword") : t("auth.resetPassword")}
          </button>
        </form>
      )}
    </AuthShell>
  );
}