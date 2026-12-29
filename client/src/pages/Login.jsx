
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import useAuthRequest from "../services/useAuthRequest";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { submit, loading, slow, message } = useAuthRequest();
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();

    await submit(
      "/auth/login",
      { email, password },
      async (token, signal) => {
        await login(token);

        if (!signal.aborted) {
          navigate("/dashboard", { replace: true });
        }
      }
    );
  };

  return (
    <AuthLayout
      title="Welcome back."
      subtitle="Sign in to your BizUp workspace."
      footer={
        <>
          New to BizUp?{" "}
          <Link to="/register">Create an account</Link>
        </>
      }
    >

      <form onSubmit={handleLogin} className="auth-form">

        <div className="auth-input-group">

          <label htmlFor="login-email">
            Email address
          </label>

          <div className="auth-input-wrapper">

            <Mail size={19} className="auth-input-icon" />

            <input
              id="login-email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />

          </div>

        </div>

        <div className="auth-input-group">

          <label htmlFor="login-password">
            Password
          </label>

          <div className="auth-input-wrapper">

            <Lock size={19} className="auth-input-icon" />

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="auth-password-input"
              required
            />

            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword ? "Hide password" : "Show password"
              }
            >
              {showPassword ? (
                <EyeOff size={19} />
              ) : (
                <Eye size={19} />
              )}
            </button>

          </div>

          {/* FORGOT PASSWORD LINK */}

          <div className="forgot-password-wrapper">
            <Link
              to="/forgot-password"
              className="forgot-password-link"
            >
              Forgot password?
            </Link>
          </div>

        </div>

        {slow && (
          <p role="status" className="auth-wait">
            Connecting to BizUp. This can take about a minute.
            Please keep this page open.
          </p>
        )}

        {message && (
          <div className="auth-error" role="alert">
            <AlertCircle size={18} />
            <span>{message}</span>
          </div>
        )}

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={loading}
        >
          {loading ? (
            <>
              <LoaderCircle
                size={19}
                className="auth-spinner"
              />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight size={19} />
            </>
          )}
        </button>

      </form>

    </AuthLayout>
  );
}

export default Login;
