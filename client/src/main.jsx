
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

import { AuthProvider } from "./context/AuthContext";
import { SubscriptionProvider } from "./context/SubscriptionContext";

import API from "./services/api";

// WAKE BACKEND ON PRODUCTION PAGE LOAD

if (import.meta.env.PROD && API.defaults?.baseURL) {
  const base = new URL(
    API.defaults.baseURL,
    window.location.origin
  );

  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    90000
  );

  fetch(new URL("/health", base), {
    signal: controller.signal,
    credentials: "omit",
    cache: "no-store",
  })
    .catch(() => {})
    .finally(() => clearTimeout(timer));
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <SubscriptionProvider>
        <App />
      </SubscriptionProvider>
    </AuthProvider>
  </StrictMode>
);
