import { useEffect, useRef, useState } from "react";
import "./AuthPages.css";
import "./Login.css";
import { API_BASE_URL } from "./api.js";

const AUTH_API = `${API_BASE_URL}/auth`;

function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <main className="login-page auth-page">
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
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const submitSignup = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(`${AUTH_API}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not create your account.");
      }
      setMessage(data.message || "Check your email to verify your account.");
    } catch (submitError) {
      setError(submitError.message || "Could not create your account.");
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    setResending(true);
    setError("");
    try {
      const response = await fetch(`${AUTH_API}/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not resend the email.");
      }
      setMessage(data.message || "If the account needs verification, an email will be sent shortly.");
    } catch (resendError) {
      setError(resendError.message || "Could not resend the email.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      eyebrow="CREATE YOUR ACCOUNT"
      title={message ? "Check your email" : "Create account"}
      description={message ? "Verify your email to activate your account." : "Create an account to start preparing for interviews."}
      footer={<span>Already registered? <a href="/login">Sign in</a></span>}
    >
      <AuthFeedback error={error} success={message} />
      {!message && (
        <form onSubmit={submitSignup}>
          <div className="login-field">
            <label htmlFor="signup-name">Name</label>
            <input id="signup-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required disabled={loading} />
          </div>
          <div className="login-field">
            <label htmlFor="signup-email">Email</label>
            <input id="signup-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={loading} />
          </div>
          <div className="login-field">
            <label htmlFor="signup-password">Password</label>
            <input id="signup-password" type="password" autoComplete="new-password" minLength="8" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={loading} />
          </div>
          <button className="login-submit primary-button" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>
      )}
      {message && email && (
        <button className="auth-text-button" type="button" onClick={resendVerification} disabled={resending}>
          {resending ? "Sending..." : "Resend verification email"}
        </button>
      )}
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const token = new URLSearchParams(window.location.search).get("token");
  const [state, setState] = useState(() => token
    ? { loading: true, error: "", message: "" }
    : { loading: false, error: "This verification link is missing its token.", message: "" }
  );
  const requestStarted = useRef(false);

  useEffect(() => {
    if (requestStarted.current) return;
    requestStarted.current = true;

    if (!token) return;

    fetch(`${AUTH_API}/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "This verification link is invalid or expired.");
        setState({ loading: false, error: "", message: data.message || "Email verified successfully." });
      })
      .catch((verifyError) => {
        setState({ loading: false, error: verifyError.message || "Could not verify this email.", message: "" });
      });
  }, [token]);

  return (
    <AuthShell
      eyebrow="EMAIL VERIFICATION"
      title={state.loading ? "Verifying email" : state.error ? "Verification failed" : "Email verified"}
      description={state.loading ? "Please wait while we verify your email address." : state.error || state.message}
      footer={<a href="/login">Go to sign in</a>}
    >
      {state.loading && <div className="auth-loading-indicator" aria-label="Loading" />}
      {state.error && <p className="login-error" role="alert">{state.error}</p>}
      {state.message && <p className="login-success" role="status">{state.message}</p>}
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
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
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not submit the request.");
      setMessage(data.message || "If an account matches that email, instructions will be sent shortly.");
    } catch (requestError) {
      setError(requestError.message || "Could not submit the request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="ACCOUNT RECOVERY"
      title="Forgot password?"
      description="Enter your email and, if an account matches, we’ll send reset instructions."
      footer={<a href="/login">Back to sign in</a>}
    >
      <AuthFeedback error={error} success={message} />
      {!message && (
        <form onSubmit={submitRequest}>
          <div className="login-field">
            <label htmlFor="forgot-email">Email</label>
            <input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={loading} />
          </div>
          <button className="login-submit primary-button" type="submit" disabled={loading}>
            {loading ? "Sending..." : "Send reset instructions"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const submitReset = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setError("This reset link is missing its token.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${AUTH_API}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "This reset link is invalid or expired.");
      setMessage(data.message || "Password reset successfully. You can now log in.");
    } catch (resetError) {
      setError(resetError.message || "Could not reset your password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="ACCOUNT RECOVERY"
      title={message ? "Password updated" : "Reset password"}
      description={message || "Choose a new password for your account."}
      footer={<a href="/login">Return to sign in</a>}
    >
      <AuthFeedback error={error} success={message} />
      {!message && (
        <form onSubmit={submitReset}>
          <div className="login-field">
            <label htmlFor="reset-password">New password</label>
            <input id="reset-password" type="password" autoComplete="new-password" minLength="8" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={loading} />
          </div>
          <div className="login-field">
            <label htmlFor="reset-confirm-password">Confirm new password</label>
            <input id="reset-confirm-password" type="password" autoComplete="new-password" minLength="8" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required disabled={loading} />
          </div>
          <button className="login-submit primary-button" type="submit" disabled={loading}>
            {loading ? "Updating password..." : "Reset password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}