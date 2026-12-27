
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import API from "../services/api";
import "../styles/PasswordReset.css";

function ResetPassword() {
  const { token } = useParams();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [success, setSuccess] = useState(false);

  const validToken =
    typeof token === "string" &&
    /^[a-f0-9]{64}$/.test(token);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setMessageType("");

    // VALIDATE TOKEN
    if (!validToken) {
      setMessage("Invalid password reset link.");
      setMessageType("error");
      return;
    }

    // VALIDATE PASSWORD
    if (
      password.length < 8 ||
      new TextEncoder().encode(password).length > 72
    ) {
      setMessage(
        "Password must be at least 8 characters and at most 72 bytes."
      );
      setMessageType("error");
      return;
    }

    // CONFIRM PASSWORD
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      setMessageType("error");
      return;
    }

    setLoading(true);

    try {
      const response = await API.post(
        "/auth/reset-password",
        {
          token,
          password,
        }
      );

      setMessage(response.data.message);
      setMessageType("success");
      setSuccess(true);

      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);

    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Unable to reset password. Please try again."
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
          {success
            ? "Password updated!"
            : "Reset your password"}
        </h1>

        <p className="password-reset-subtitle">
          {success
            ? "Your password has been changed successfully."
            : "Create a new password for your BizUp account."}
        </p>

        {message && (
          <div
            role="status"
            className={`password-reset-message ${messageType}`}
          >
            {message}
          </div>
        )}

        {!validToken ? (
          <div className="password-reset-instructions">

            <div className="password-reset-message error">
              Invalid password reset link.
            </div>

            <Link
              to="/forgot-password"
              className="password-reset-button"
            >
              Request a new link
            </Link>

          </div>
        ) : success ? (
          <div className="password-reset-instructions">

            <p>
              Your previous login sessions have been
              invalidated for your security.
            </p>

            <Link
              to="/login"
              className="password-reset-button"
            >
              Log in with new password
            </Link>

          </div>
        ) : (
          <form
            className="password-reset-form"
            onSubmit={handleSubmit}
          >

            <div className="password-reset-field">
              <label htmlFor="password">
                New password
              </label>

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter new password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                autoComplete="new-password"
                disabled={loading}
                minLength={8}
                required
              />
            </div>

            <div className="password-reset-field">
              <label htmlFor="confirmPassword">
                Confirm password
              </label>

              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                autoComplete="new-password"
                disabled={loading}
                required
              />
            </div>

            <label className="password-reset-checkbox">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) =>
                  setShowPassword(e.target.checked)
                }
              />

              Show passwords
            </label>

            <p className="password-reset-hint">
              Use at least 8 characters.
            </p>

            <button
              type="submit"
              className="password-reset-button"
              disabled={loading}
            >
              {loading
                ? "Resetting password..."
                : "Reset password"}
            </button>

            <Link
              to="/forgot-password"
              className="password-reset-back"
            >
              Request a new reset link
            </Link>

          </form>
        )}

        {!success && (
          <Link
            to="/login"
            className="password-reset-back"
          >
            ← Back to login
          </Link>
        )}

      </div>
    </div>
  );
}

export default ResetPassword;