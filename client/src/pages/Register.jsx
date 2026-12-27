
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleRegister = async (e) => {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setMessage("");

    try {
      const response = await API.post("/auth/register", {
        name,
        email,
        password,
      });

      login(response.data.token);

      navigate("/dashboard", { replace: true });

    } catch (error) {
      setMessage(
        error.response?.data?.message || "Registration failed!"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account."
      subtitle="Start managing your business with BizUp."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login">Sign in</Link>
        </>
      }
    >

      <form onSubmit={handleRegister} className="auth-form">

        <div className="auth-input-group">

          <label htmlFor="register-name">
            Full name
          </label>

          <div className="auth-input-wrapper">

            <User size={19} className="auth-input-icon" />

            <input
              id="register-name"
              type="text"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />

          </div>

        </div>

        <div className="auth-input-group">

          <label htmlFor="register-email">
            Email address
          </label>

          <div className="auth-input-wrapper">

            <Mail size={19} className="auth-input-icon" />

            <input
              id="register-email"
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

          <label htmlFor="register-password">
            Password
          </label>

          <div className="auth-input-wrapper">

            <Lock size={19} className="auth-input-icon" />

            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              className="auth-password-input"
              minLength={8}
              aria-describedby="register-password-hint"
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

          <p
            className="auth-input-hint"
            id="register-password-hint"
          >
            Use at least 8 characters.
          </p>

        </div>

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
              <LoaderCircle size={19} className="auth-spinner" />
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight size={19} />
            </>
          )}
        </button>

      </form>

    </AuthLayout>
  );
}

export default Register;
