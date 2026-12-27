
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute({ children }) {
  const {
    isAuthenticated,
    authLoading,
    sessionError,
    retrySession,
    logout,
  } = useAuth();

  const screenStyle = {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "16px",
    background: "var(--bg-primary, #0f172a)",
    color: "var(--text-primary, #ffffff)",
  };

  if (authLoading) {
    return (
      <div style={screenStyle}>
        <h3>Verifying your session...</h3>
        <p>Please wait.</p>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div style={screenStyle}>
        <h3>Unable to verify your session.</h3>

        <p>
          Please check your connection and try again.
        </p>

        <button onClick={retrySession}>
          Try Again
        </button>

        <button onClick={logout}>
          Log Out
        </button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;
