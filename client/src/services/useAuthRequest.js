import { useEffect, useRef, useState } from "react";
import API from "./api";

function failure(error, registering) {
  const status = error.response?.status;
  const message = error.response?.data?.message;

  const uncertain = registering
    ? " Try signing in before registering again."
    : " Please try again.";

  if (status === 429) {
    return "Too many attempts. Please wait and try again.";
  }

  if (status === 401 && !registering) {
    return "Incorrect email or password.";
  }

  if (status >= 500) {
    return "BizUp is temporarily unavailable." + uncertain;
  }

  if (
    ["ECONNABORTED", "ETIMEDOUT"].includes(error.code)
  ) {
    return "The server took too long to respond." + uncertain;
  }

  if (
    !status &&
    (error.request || error.code === "ERR_NETWORK")
  ) {
    return "Could not reach BizUp. Check your connection." + uncertain;
  }

  if (
    status &&
    typeof message === "string" &&
    message.trim()
  ) {
    return message;
  }

  return "Could not complete your request." + uncertain;
}

export default function useAuthRequest() {
  const active = useRef(null);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);

  // CLEAN UP WHEN LEAVING PAGE

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  async function submit(url, body, onSuccess) {
    // PREVENT DUPLICATE REQUESTS

    if (active.current) return;

    const request = new AbortController();

    active.current = request;

    setMessage("");
    setLoading(true);
    setSlow(false);

    // SHOW SERVER STARTUP MESSAGE

    const timer = setTimeout(() => {
      if (active.current === request) {
        setSlow(true);
      }
    }, 5000);

    try {
      const { data } = await API.post(url, body, {
        timeout: 90000,
        signal: request.signal,
      });

      if (request.signal.aborted) return;

      if (
        typeof data?.token !== "string" ||
        !data.token.trim()
      ) {
        throw new Error("Missing session token");
      }

      await onSuccess(data.token, request.signal);

    } catch (error) {
      if (!request.signal.aborted) {
        setMessage(
          failure(error, url === "/auth/register")
        );
      }
    } finally {
      clearTimeout(timer);

      if (active.current === request) {
        active.current = null;
        setLoading(false);
        setSlow(false);
      }
    }
  }

  return {
    submit,
    message,
    loading,
    slow,
  };
}
