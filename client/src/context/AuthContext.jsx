
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";

import API from "../services/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem("token")
  );

  const [verifiedToken, setVerifiedToken] =
    useState(null);

  const [failedToken, setFailedToken] =
    useState(null);

  const [retryCount, setRetryCount] =
    useState(0);

  // LOGIN
  const login = useCallback((newToken) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
  }, []);

  // LOGOUT
  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken(null);
    setVerifiedToken(null);
    setFailedToken(null);
  }, []);

  // SESSION SYNCHRONIZATION
  useEffect(() => {
    const syncSession = () => {
      setToken(localStorage.getItem("token"));
    };

    const handleStorage = (event) => {
      if (
        event.storageArea === localStorage &&
        (event.key === "token" ||
          event.key === null)
      ) {
        syncSession();
      }
    };

    window.addEventListener(
      "bizup:unauthorized",
      syncSession
    );

    window.addEventListener(
      "storage",
      handleStorage
    );

    return () => {
      window.removeEventListener(
        "bizup:unauthorized",
        syncSession
      );

      window.removeEventListener(
        "storage",
        handleStorage
      );
    };
  }, []);

  // VERIFY SESSION WITH BACKEND
  useEffect(() => {
    if (!token) {
      setVerifiedToken(null);
      setFailedToken(null);
      return;
    }

    const controller = new AbortController();

    const verifySession = async () => {
      setVerifiedToken(null);
      setFailedToken(null);

      try {
        await API.get("/auth/me", {
          signal: controller.signal,
          timeout: 90000,
        });

        if (
          !controller.signal.aborted &&
          localStorage.getItem("token") === token
        ) {
          setVerifiedToken(token);
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        if (
          localStorage.getItem("token") !== token
        ) {
          return;
        }

        if (error.response?.status === 401) {
          logout();
        } else {
          setFailedToken(token);
        }
      }
    };

    verifySession();

    return () => controller.abort();
  }, [token, retryCount, logout]);

  const retrySession = () => {
    setFailedToken(null);
    setRetryCount((previous) => previous + 1);
  };

  const isAuthenticated =
    !!token && verifiedToken === token;

  const sessionError =
    !!token && failedToken === token;

  const authLoading =
    !!token &&
    !isAuthenticated &&
    !sessionError;

  return (
    <AuthContext.Provider
      value={{
        token,
        isAuthenticated,
        authLoading,
        sessionError,
        retrySession,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
