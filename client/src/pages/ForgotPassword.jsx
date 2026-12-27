
import { useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import "../styles/PasswordReset.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setMessageType("");

    try {
      const response = await API.post(
        "/auth/forgot-password",
        {
          email: email.trim().toLowerCase(),
        }
      );

      setMessage(response.data.message);
      setMessageType("success");
      setSubmitted(true);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Something went wrong. Please try again."
      );

      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="password-reset-page">
      <div className="password-reset-card">
        <div className="password-reset-brand">
          BizUp
        </div>

        <h1>
          {submitted
            ? "Check your email"
            : "Forgot password?"}
        </h1>

        <p className="password-reset-subtitle">
          {submitted
            ? "If an account exists with your email, you will receive a password reset link."
            : "Enter your registered email address and we'll send you a password reset link."}
        </p>

        {message && (
          <div
            role="status"
            className={`password-reset-message ${messageType}`}
          >
            {message}
          </div>
        )}

        {!submitted ? (
          <form
            className="password-reset-form"
            onSubmit={handleSubmit}
          >
            <div className="password-reset-field">
              <label htmlFor="email">
                Email address
              </label>

              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                autoComplete="email"
                disabled={loading}
                required
              />
            </div>

            <button
              type="submit"
              className="password-reset-button"
              disabled={loading}
            >
              {loading
                ? "Sending reset link..."
                : "Send reset link"}
            </button>
          </form>
        ) : (
          <div className="password-reset-instructions">
            <p>
              Check your inbox and spam folder.
            </p>

            <p>
              The reset link expires in 15 minutes.
            </p>

            <button
              type="button"
              className="password-reset-button"
              onClick={() => {
                setSubmitted(false);
                setMessage("");
                setMessageType("");
              }}
            >
              Try another email
            </button>
          </div>
        )}

        <Link
          to="/login"
          className="password-reset-back"
        >
          ← Back to login
        </Link>
      </div>
    </div>
  );
}

export default ForgotPassword;
