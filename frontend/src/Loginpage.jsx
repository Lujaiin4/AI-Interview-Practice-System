import { useState } from "react";
import "./Login.css";
import { API_BASE_URL } from "./api.js";

function Login({ onBack, onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setVerificationRequired(false);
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
        if (response.status === 403) {
          setVerificationRequired(true);
        }
        throw new Error(
          data.detail || "Invalid email or password"
        );
      }

      // Save logged-in user
      localStorage.setItem(
        "user",
        JSON.stringify({
          user_id: data.user_id,
          name: data.name,
          email: data.email,
        })
      );

      console.log("Login successful:", data);

      // Show success message
      setSuccess("Login successful!");

     setTimeout(() => {
     window.location.href = "/dashboard";
      }, 500);
    } catch (error) 
    {
      console.error("Login error:", error);

      setError(
        error.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setResendingVerification(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/auth/resend-verification`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email: email.trim() }),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not resend the verification email.");
      }

      setSuccess(data.message || "If the account needs verification, an email will be sent shortly.");
    } catch (error) {
      setError(error.message || "Could not resend the verification email.");
    } finally {
      setResendingVerification(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card design-card">

        {/* Back button */}
        <button
          className="login-back"
          onClick={onBack}
          type="button"
        >
          ← Back
        </button>

        {/* Header */}
        <div className="login-header">
          <h1>Sign In</h1>

          <p>
            Sign in to continue your interview practice.
          </p>
        </div>

        {/* Login form */}
        <form onSubmit={handleSubmit}>

          {/* Email */}
          <div className="login-field">
            <label htmlFor="email">
              Email
            </label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
                setSuccess("");
                setVerificationRequired(false);
              }}
              required
              disabled={loading}
            />
          </div>

          {/* Password */}
          <div className="login-field">
            <label htmlFor="password">
              Password
            </label>

            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
                setSuccess("");
              }}
              required
              disabled={loading}
            />
          </div>

          <div className="login-forgot-row">
            <a href="/forgot-password">Forgot password?</a>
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

          {verificationRequired && (
            <div className="login-verification-prompt">
              <p>Please verify your email before logging in.</p>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendingVerification || !email.trim()}
              >
                {resendingVerification ? "Sending..." : "Resend verification email"}
              </button>
            </div>
          )}

          {/* Sign in button */}
          <button
            className="login-submit primary-button"
            type="submit"
            disabled={loading}
          >
            <span>
              {loading ? "Signing In..." : "Sign In"}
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
          Don't have an account?{" "}
          <button
            type="button"
            onClick={() => {
              window.location.href = "/signup";
            }}
          >
            Sign Up
          </button>
        </p>

      </div>
    </div>
  );
}

export default Login;