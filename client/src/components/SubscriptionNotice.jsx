
import { useNavigate } from "react-router-dom";
import {
  LockKeyhole,
  ArrowUpRight,
  AlertCircle,
  RefreshCw,
  LoaderCircle,
} from "lucide-react";

import { useSubscription } from "../context/SubscriptionContext";
import "../styles/SubscriptionNotice.css";

function SubscriptionNotice({ feature = "business data" }) {
  const navigate = useNavigate();

  const {
    loading,
    error,
    isActive,
    isPro,
    canWrite,
    refreshSubscription,
  } = useSubscription();

  // Active subscription
  if (canWrite) {
    return null;
  }

  // Loading subscription
  if (loading) {
    return (
      <div className="subscription-notice subscription-notice-loading">
        <LoaderCircle
          size={21}
          className="subscription-notice-spinner"
        />

        <div className="subscription-notice-content">
          <h3>Verifying subscription</h3>
          <p>Please wait while we verify your account access.</p>
        </div>
      </div>
    );
  }

  // Subscription API error
  if (error || isActive) {
    return (
      <div className="subscription-notice subscription-notice-error">
        <AlertCircle size={23} />

        <div className="subscription-notice-content">
          <h3>Unable to verify subscription access</h3>

          <p>
            Editing is temporarily disabled. Please refresh
            your subscription status to continue.
          </p>
        </div>

        <button
          type="button"
          className="subscription-notice-retry"
          onClick={refreshSubscription}
        >
          <RefreshCw size={15} />
          Retry
        </button>
      </div>
    );
  }

  // Expired or inactive subscription
  return (
    <div className="subscription-notice subscription-notice-expired">

      <div className="subscription-notice-icon">
        <LockKeyhole size={23} strokeWidth={1.8} />
      </div>

      <div className="subscription-notice-content">
        <h3>Read-only mode</h3>

        <p>
          Your subscription is inactive or expired. You can still
          view your existing records, but an active subscription
          is required to manage {feature}.
        </p>
      </div>

      <button
        type="button"
        className="subscription-notice-upgrade"
        onClick={() => navigate("/billing")}
      >
        {isPro ? "Renew Subscription" : "Upgrade to Pro"}
        <ArrowUpRight size={16} />
      </button>

    </div>
  );
}

export default SubscriptionNotice;
