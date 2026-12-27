
import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? `http://${window.location.hostname}:5000/api`
    : "/api");

const API = axios.create({
  baseURL: API_BASE_URL,

  timeout: 30000,

  headers: {
    "Content-Type": "application/json",
  },
});

// PUBLIC AUTHENTICATION ENDPOINTS
const publicAuthRoutes = [
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
];

const isPublicAuthRoute = (config) => {
  const path = (config?.url || "").split("?")[0];

  return publicAuthRoutes.includes(path);
};

// REQUEST INTERCEPTOR
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token && !isPublicAuthRoute(config)) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },

  (error) => Promise.reject(error)
);

// RESPONSE INTERCEPTOR
API.interceptors.response.use(
  (response) => response,

  (error) => {
    const status = error.response?.status;

    if (
      status === 401 &&
      !isPublicAuthRoute(error.config)
    ) {
      const currentToken =
        localStorage.getItem("token");

      const requestToken =
        error.config?.headers?.Authorization;

      // IGNORE RESPONSES FROM OLD SESSIONS
      if (
        currentToken &&
        requestToken === `Bearer ${currentToken}`
      ) {
        localStorage.removeItem("token");

        window.dispatchEvent(
          new Event("bizup:unauthorized")
        );
      }
    }

    return Promise.reject(error);
  }
);

export default API;
