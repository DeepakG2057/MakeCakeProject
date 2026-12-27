
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";

import API from "../services/api";
import { useAuth } from "./AuthContext";

const SubscriptionContext = createContext(null);

// CONFIGURATION
const DAY_MS = 24 * 60 * 60 * 1000;

const CLOCK_INTERVAL = 1000;

const REFRESH_INTERVAL = 60 * 1000;

export function SubscriptionProvider({ children }) {
  const { token } = useAuth();

  const [subscription, setSubscription] = useState(null);
  const [subscriptionToken, setSubscriptionToken] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentTime, setCurrentTime] = useState(
    Date.now()
  );

  const requestIdRef = useRef(0);
  const controllerRef = useRef(null);

  // REFRESH SUBSCRIPTION STATUS
  const refreshSubscription = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestIdRef.current;

      // Cancel previous request
      controllerRef.current?.abort();

      if (!token) {
        setSubscription(null);
        setSubscriptionToken(null);
        setLoading(false);
        setError("");
        return;
      }

      const controller = new AbortController();

      controllerRef.current = controller;

      if (!silent) {
        setLoading(true);
        setError("");
      }

      try {
        const response = await API.get(
          "/subscriptions/status",
          {
            signal: controller.signal,
          }
        );

        // Ignore outdated requests
        if (
          requestId !== requestIdRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        const data = response.data.subscription;

        if (!data || typeof data.isActive !== "boolean") {
          throw new Error(
            "Invalid subscription response."
          );
        }

        setSubscription(data);
        setSubscriptionToken(token);
        setCurrentTime(Date.now());
        setError("");
      } catch (err) {
        if (
          requestId !== requestIdRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        setSubscription(null);
        setSubscriptionToken(token);

        setError(
          err.response?.data?.message ||
            err.message ||
            "Unable to fetch subscription status."
        );
      } finally {
        if (
          requestId === requestIdRef.current &&
          !controller.signal.aborted
        ) {
          setLoading(false);
        }
      }
    },
    [token]
  );

  // INITIAL SUBSCRIPTION CHECK
  // ALSO RUNS WHEN USER LOGS IN OR LOGS OUT
  useEffect(() => {
    refreshSubscription();

    return () => {
      requestIdRef.current += 1;
      controllerRef.current?.abort();
    };
  }, [refreshSubscription]);

  // AUTOMATIC LOCAL EXPIRY DETECTION
  useEffect(() => {
    if (!token) return;

    setCurrentTime(Date.now());

    const clockInterval = setInterval(() => {
      setCurrentTime(Date.now());
    }, CLOCK_INTERVAL);

    return () => {
      clearInterval(clockInterval);
    };
  }, [token]);

  // PERIODIC BACKEND VERIFICATION
  useEffect(() => {
    if (!token) return;

    const refreshInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshSubscription({
          silent: true,
        });
      }
    }, REFRESH_INTERVAL);

    return () => {
      clearInterval(refreshInterval);
    };
  }, [token, refreshSubscription]);

  // REFRESH WHEN USER RETURNS TO BIZUP
  useEffect(() => {
    if (!token) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setCurrentTime(Date.now());

        refreshSubscription({
          silent: true,
        });
      }
    };

    const handleOnline = () => {
      setCurrentTime(Date.now());

      refreshSubscription({
        silent: true,
      });
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener(
      "online",
      handleOnline
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener(
        "online",
        handleOnline
      );
    };
  }, [token, refreshSubscription]);

  // PREVENT PREVIOUS ACCOUNT DATA FROM BEING USED
  const validSubscription =
    token && subscriptionToken === token
      ? subscription
      : null;

  const effectiveLoading =
    Boolean(token) &&
    (
      loading ||
      subscriptionToken !== token
    );

  const effectiveError =
    token && subscriptionToken === token
      ? error
      : "";

  // EXPIRY CALCULATIONS
  const expiryDate =
    validSubscription?.expiryDate || null;

  const expiryTime = expiryDate
    ? new Date(expiryDate).getTime()
    : null;

  const hasValidExpiry =
    expiryTime !== null &&
    Number.isFinite(expiryTime);

  const now = Math.max(
    currentTime,
    Date.now()
  );

  const hasExpired =
    hasValidExpiry &&
    expiryTime <= now;

  const isActive =
    validSubscription?.isActive === true &&
    validSubscription?.status === "active" &&
    hasValidExpiry &&
    !hasExpired;

  const isTrial =
    validSubscription?.plan === "trial";

  const isPro =
    validSubscription?.plan === "pro";

  const remainingMilliseconds =
    hasValidExpiry
      ? Math.max(0, expiryTime - now)
      : 0;

  const remainingDays = Math.ceil(
    remainingMilliseconds / DAY_MS
  );

  // FINAL WRITE PERMISSION
  const canWrite =
    Boolean(token) &&
    !effectiveLoading &&
    !effectiveError &&
    isActive &&
    validSubscription?.canWrite === true;

  // KEEP SUBSCRIPTION STATUS CONSISTENT
  const effectiveSubscription = validSubscription
    ? {
        ...validSubscription,

        status:
          hasExpired &&
          validSubscription.status === "active"
            ? "expired"
            : validSubscription.status,

        isActive,
        canWrite,
        remainingDays,
      }
    : null;

  return (
    <SubscriptionContext.Provider
      value={{
        subscription: effectiveSubscription,

        loading: effectiveLoading,
        error: effectiveError,

        isActive,
        isTrial,
        isPro,
        hasExpired,

        remainingDays,
        remainingMilliseconds,
        expiryDate,

        canWrite,
        refreshSubscription,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

// CUSTOM SUBSCRIPTION HOOK
export function useSubscription() {
  const context = useContext(
    SubscriptionContext
  );

  if (!context) {
    throw new Error(
      "useSubscription must be used within SubscriptionProvider"
    );
  }

  return context;
}
