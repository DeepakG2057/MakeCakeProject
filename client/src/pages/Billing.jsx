import {
  TEST_PAYMENTS_ENABLED,
  isValidCheckoutMode,
} from "../services/paymentMode";


import { useState, useRef } from "react";

import {
  Crown,
  Check,
  Clock,
  Zap,
  CalendarDays,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
  LockKeyhole,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";

import API from "../services/api";
import { useSubscription } from "../context/SubscriptionContext";
import PaymentHistory from "../components/PaymentHistory";
import PaymentRecovery from "../components/PaymentRecovery";
import { useAuth } from "../context/AuthContext";
import "../styles/Billing.css";

const PRO_PRICE = 149;

const features = [
  "Unlimited product management",
  "Inventory and stock tracking",
  "Sales management",
  "Branded invoices",
  "Customer insights",
  "Expense management",
  "Revenue and profit analytics",
  "Custom business branding",
  "Product and logo image uploads",
];

// LOAD RAZORPAY CHECKOUT SDK

let razorpayScriptPromise = null;

const loadRazorpayScript = () => {
  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");

    script.src =
      "https://checkout.razorpay.com/v1/checkout.js";

    script.async = true;

    script.onload = () => {
      const loaded = Boolean(window.Razorpay);

      if (!loaded) {
        script.remove();
        razorpayScriptPromise = null;
      }

      resolve(loaded);
    };

    script.onerror = () => {
      script.remove();
      razorpayScriptPromise = null;
      resolve(false);
    };

    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
};

function BillingContent() {
  const {
    subscription,
    loading,
    error,
    isActive,
    isTrial,
    isPro,
    remainingDays,
    expiryDate,
    refreshSubscription,
  } = useSubscription();

  const [paymentStage, setPaymentStage] =
    useState("idle");

  const [paymentMessage, setPaymentMessage] =
    useState("");

  const [paymentMessageType, setPaymentMessageType] =
    useState("");

  const [pendingVerification, setPendingVerification] =
    useState(null);

  // PAYMENT HISTORY REFRESH

  const [historyRefreshKey, setHistoryRefreshKey] =
    useState(0);

  const paymentLock = useRef(false);

  const paymentBusy = paymentStage !== "idle";

  const formatDate = (date) => {
    if (!date) return "Not available";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not available";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const trialProgress = Math.min(
    100,
    Math.max(0, (remainingDays / 14) * 100)
  );

  const planName = isPro ? "BizUp Pro" : "Free Trial";

  const statusLabel = isActive
    ? "Active"
    : subscription?.status === "cancelled"
    ? "Cancelled"
    : "Expired";

  // PAYMENT MESSAGE

  const showPaymentMessage = (message, type) => {
    setPaymentMessage(message);
    setPaymentMessageType(type);
  };

  // VERIFY PAYMENT WITH BACKEND

  const verifyPayment = async (paymentDetails) => {
    paymentLock.current = true;
    setPaymentStage("verifying");
    setPendingVerification(paymentDetails);

    showPaymentMessage(
      "Verifying your payment securely...",
      "info"
    );

    try {
      const response = await API.post(
        "/payments/verify",
        paymentDetails
      );

      if (!response.data.success) {
        throw new Error("Payment verification failed.");
      }

      setPendingVerification(null);

      // AUTOMATICALLY REFRESH PAYMENT HISTORY

      setHistoryRefreshKey(
        (previous) => previous + 1
      );

      showPaymentMessage(
        response.data.alreadyVerified
          ? "Your payment has already been verified."
          : "Payment successful! BizUp Pro has been activated.",
        "success"
      );

      // REFRESH GLOBAL SUBSCRIPTION STATUS

      await refreshSubscription({
        silent: true,
      });

    } catch (err) {
      showPaymentMessage(
        "Payment verification could not be completed. " +
          "Please retry verification. Do not make another payment.",
        "warning"
      );

      console.error(
        "Payment verification failed:",
        err.message
      );

    } finally {
      paymentLock.current = false;
      setPaymentStage("idle");
    }
  };

  // RETRY VERIFICATION WITHOUT CHARGING AGAIN

  const handleRetryVerification = async () => {
    if (
      paymentLock.current ||
      !pendingVerification
    ) {
      return;
    }

    await verifyPayment(pendingVerification);
  };

  // START RAZORPAY CHECKOUT

  const handlePayment = async () => {
    if (
      paymentLock.current ||
      pendingVerification
    ) {
      return;
    }

    paymentLock.current = true;

    setPaymentStage("creating");
    setPaymentMessage("");
    setPaymentMessageType("");

    try {
      const sdkLoaded =
        await loadRazorpayScript();

      if (!sdkLoaded) {
        throw new Error(
          "Unable to load Razorpay. Please check your internet connection."
        );
      }

      // CREATE ORDER ON BACKEND

      const response = await API.post(
        "/payments/create-order"
      );

      const order = response.data.order;

      if (
        !response.data.success ||
        !order?.id ||
        !order?.keyId ||
        order.amount !== PRO_PRICE * 100 ||
        order.currency !== "INR" ||
        order.plan !== "pro" ||
        order.durationDays !== 30
      ) {
        throw new Error(
          "Invalid payment order. Please refresh and try again."
        );
      }

      // VERIFY PAYMENT ENVIRONMENT

      if (!isValidCheckoutMode(order)) {
        throw new Error(
          "Payment configuration mismatch. Please contact support."
        );
      }

      let checkoutCompleted = false;

      // RAZORPAY CHECKOUT OPTIONS

      const options = {
        key: order.keyId,

        amount: order.amount,

        currency: order.currency,

        name: "BizUp",

        description: "BizUp Pro - 30 Days",

        order_id: order.id,

        theme: {
          color: "#059669",
        },

        handler: async (paymentResponse) => {
          if (checkoutCompleted) return;

          checkoutCompleted = true;

          await verifyPayment({
            razorpay_order_id:
              paymentResponse.razorpay_order_id,

            razorpay_payment_id:
              paymentResponse.razorpay_payment_id,

            razorpay_signature:
              paymentResponse.razorpay_signature,
          });
        },

        modal: {
          confirm_close: true,

          ondismiss: () => {
            if (checkoutCompleted) return;

            checkoutCompleted = true;

            paymentLock.current = false;

            setPaymentStage("idle");

            showPaymentMessage(
              "Checkout closed. If a payment was deducted, check its status before trying again.",
              "info"
            );
          },
        },
      };

      const checkout = new window.Razorpay(
        options
      );

      // PAYMENT FAILURE

      checkout.on("payment.failed", () => {
        if (checkoutCompleted) return;

        showPaymentMessage(
          "Payment attempt failed. You may retry inside checkout or close it.",
          "error"
        );
      });

      setPaymentStage("checkout");

      checkout.open();

    } catch (err) {
      paymentLock.current = false;

      setPaymentStage("idle");

      showPaymentMessage(
        err.response?.data?.message ||
          err.message ||
          "Unable to start payment.",
        "error"
      );
    }
  };

  // PAYMENT BUTTON LABEL

  const beginRecovery = () => {
    if (paymentLock.current) return false;

    paymentLock.current = true;
    setPaymentStage("recovering");
    return true;
  };

  const finishRecovery = () => {
    paymentLock.current = false;
    setPaymentStage("idle");
  };

  const getPaymentButtonLabel = () => {
    if (paymentStage === "recovering") {
      return "Checking Payment...";
    }
    if (paymentStage === "creating") {
      return "Preparing Checkout...";
    }

    if (paymentStage === "checkout") {
      return "Checkout Open...";
    }

    if (paymentStage === "verifying") {
      return "Verifying Payment...";
    }

    if (pendingVerification) {
      return "Verification Pending";
    }

    return isPro
      ? "Renew Subscription"
      : "Upgrade to Pro";
  };

  // LOADING

  if (loading && !paymentBusy && !pendingVerification) {
    return (
      <div className="billing-loading">
        <LoaderCircle
          size={30}
          className="billing-spinner"
        />

        <p>Loading subscription details...</p>
      </div>
    );
  }

  // SUBSCRIPTION ERROR

  if (
    (error || !subscription) &&
    !paymentBusy &&
    !pendingVerification &&
    paymentMessageType !== "success"
  ) {
    return (
      <div className="billing-error">
        <AlertCircle size={32} />

        <h2>Unable to load subscription</h2>

        <p>
          {error ||
            "Subscription information is unavailable."}
        </p>

        <button
          type="button"
          onClick={() => refreshSubscription()}
          className="billing-retry-button"
        >
          <RefreshCw size={16} />
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="billing-page">

      {/* PAGE HEADER */}

      <header className="billing-header">
        <div>
          <div className="billing-eyebrow">
            <CreditCard size={15} />
            ACCOUNT & BILLING
          </div>

          <h1>Subscription & Billing</h1>

          <p>
            Manage your subscription and keep
            your business growing.
          </p>
        </div>

        <button
          type="button"
          className="billing-refresh-button"
          onClick={() =>
            refreshSubscription({ silent: true })
          }
          disabled={paymentBusy}
        >
          <RefreshCw size={16} />
          Refresh Status
        </button>
      </header>

      {/* PAYMENT MESSAGE */}

      {paymentMessage && (
        <section
          className={
            `billing-payment-message ` +
            `billing-message-${paymentMessageType}`
          }
          role={
            paymentMessageType === "error"
              ? "alert"
              : "status"
          }
        >
          <div className="billing-message-icon">

            {paymentMessageType === "success" ? (
              <CheckCircle2 size={23} />
            ) : paymentStage === "verifying" ? (
              <LoaderCircle
                size={23}
                className="billing-spinner"
              />
            ) : (
              <AlertCircle size={23} />
            )}

          </div>

          <div className="billing-message-content">

            <h3>
              {paymentMessageType === "success"
                ? "Payment Successful"
                : paymentMessageType === "warning"
                ? "Verification Pending"
                : paymentMessageType === "error"
                ? "Payment Notice"
                : "Payment Update"}
            </h3>

            <p>{paymentMessage}</p>

            {pendingVerification && !paymentBusy && (
              <button
                type="button"
                className="billing-verification-button"
                onClick={handleRetryVerification}
              >
                <RefreshCw size={15} />
                Retry Verification
              </button>
            )}

          </div>
        </section>
      )}

      {(error || !subscription) && (
        <section
          className="billing-payment-message billing-message-warning"
          role="status"
        >
          <AlertCircle size={23} />

          <div className="billing-message-content">
            <h3>Subscription status unavailable</h3>

            <p>
              Refresh your subscription status
              before starting another payment.
            </p>
          </div>
        </section>
      )}

      {/* CURRENT SUBSCRIPTION */}

      {subscription && (
        <section className="billing-current-plan">

          <div className="billing-current-top">

            <div className="billing-plan-identity">

              <div className="billing-plan-icon">
                <Crown
                  size={26}
                  strokeWidth={1.8}
                />
              </div>

              <div>
                <span className="billing-small-label">
                  YOUR CURRENT PLAN
                </span>

                <h2>{planName}</h2>
              </div>

            </div>

            <span
              className={
                isActive
                  ? "billing-status billing-status-active"
                  : "billing-status billing-status-expired"
              }
            >
              <span className="billing-status-dot" />
              {statusLabel}
            </span>

          </div>

          <div className="billing-details-grid">

            <div className="billing-detail">
              <span>
                <Clock size={16} />
                Time Remaining
              </span>

              <strong>
                {remainingDays}{" "}
                {remainingDays === 1 ? "day" : "days"}
              </strong>
            </div>

            <div className="billing-detail">
              <span>
                <CalendarDays size={16} />

                {isTrial
                  ? "Trial Started"
                  : "Plan Started"}
              </span>

              <strong>
                {formatDate(
                  isTrial
                    ? subscription.trialStart
                    : subscription.currentPeriodStart
                )}
              </strong>
            </div>

            <div className="billing-detail">
              <span>
                <CalendarDays size={16} />
                Expiry Date
              </span>

              <strong>
                {formatDate(expiryDate)}
              </strong>
            </div>

            <div className="billing-detail">
              <span>
                <ShieldCheck size={16} />
                Account Access
              </span>

              <strong
                className={
                  isActive
                    ? "billing-access-active"
                    : "billing-access-expired"
                }
              >
                {isActive
                  ? "Full Access"
                  : "Read-only"}
              </strong>
            </div>

          </div>

          {/* TRIAL PROGRESS */}

          {isTrial && (
            <div className="billing-trial-progress">

              <div className="billing-progress-label">
                <span>Trial time remaining</span>

                <strong>
                  {remainingDays} of 14 days
                </strong>
              </div>

              <div
                className="billing-progress-track"
                role="progressbar"
                aria-label="Trial time remaining"
                aria-valuenow={Math.round(trialProgress)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="billing-progress-fill"
                  style={{
                    width: `${trialProgress}%`,
                  }}
                />
              </div>

            </div>
          )}

        </section>
      )}

      {/* EXPIRED SUBSCRIPTION NOTICE */}

      {subscription && !isActive && (
        <section className="billing-expiry-notice">

          <LockKeyhole size={23} />

          <div>
            <h3>
              Your account is in read-only mode
            </h3>

            <p>
              Your existing business data remains
              accessible. You can view products,
              sales, customers, expenses and
              invoices. Activate BizUp Pro to
              resume managing your business data.
            </p>
          </div>

        </section>
      )}

      {/* PRICING HEADER */}

      <div className="billing-section-heading">
        <h2>Simple, transparent pricing</h2>

        <p>
          Everything your business needs,
          without complicated plans.
        </p>
      </div>

      {/* PRICING CARDS */}

      <div className="billing-pricing-grid">

        {/* FREE TRIAL */}

        <section className="billing-pricing-card">

          <div className="billing-pricing-icon">
            <Clock size={23} />
          </div>

          <h3>Free Trial</h3>

          <p className="billing-plan-description">
            Explore BizUp before committing
            to a paid plan.
          </p>

          <div className="billing-price">
            <strong>₹0</strong>
            <span>/ 14 days</span>
          </div>

          <div className="billing-price-note">
            One-time trial for new accounts
          </div>

          <div className="billing-card-divider" />

          <span className="billing-features-label">
            EVERYTHING INCLUDED
          </span>

          <ul className="billing-feature-list">
            {features.map((feature) => (
              <li key={feature}>
                <Check size={17} />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            className="billing-trial-button"
            disabled
          >
            {isTrial && isActive
              ? "Your Current Plan"
              : "Trial Unavailable"}
          </button>

        </section>

        {/* BIZUP PRO */}

        <section className="billing-pricing-card billing-pro-card">

          <div className="billing-recommended">
            <Crown size={13} />
            BUILT FOR GROWING BUSINESSES
          </div>

          <div className="billing-pricing-icon billing-pro-icon">
            <Zap size={23} />
          </div>

          <h3>BizUp Pro</h3>

          <p className="billing-plan-description">
            Run your business with uninterrupted access.
          </p>

          <div className="billing-price">
            <strong>₹{PRO_PRICE}</strong>
            <span>/ 30 days</span>
          </div>

          <div className="billing-price-note">
            Less than ₹5/day · Manual renewal
          </div>

          <div className="billing-card-divider" />

          <span className="billing-features-label">
            FULL BUSINESS ACCESS
          </span>

          <ul className="billing-feature-list">
            {features.map((feature) => (
              <li key={feature}>
                <Check size={17} />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          {isPro && isActive && (
            <div className="billing-renewal-info">
              <CalendarDays size={16} />

              <span>
                Renew early without losing your
                remaining Pro days.
              </span>
            </div>
          )}

          {isTrial && isActive && (
            <div className="billing-renewal-info">
              <CalendarDays size={16} />

              <span>
                Upgrading now starts your 30-day
                Pro plan immediately and replaces
                your remaining trial.
              </span>
            </div>
          )}

          <button
            type="button"
            className="billing-upgrade-button"
            onClick={handlePayment}
            disabled={
              paymentBusy ||
              Boolean(pendingVerification) ||
              Boolean(error) ||
              !subscription ||
              loading
            }
          >
            {paymentBusy ? (
              <LoaderCircle
                size={18}
                className="billing-spinner"
              />
            ) : (
              <Zap size={17} />
            )}

            {getPaymentButtonLabel()}

            {!paymentBusy &&
              !pendingVerification && (
                <ArrowUpRight size={17} />
              )}

          </button>

          <p className="billing-payment-note">
            <LockKeyhole size={12} />
            Secure checkout powered by Razorpay
          </p>

          {TEST_PAYMENTS_ENABLED && (
            <div className="billing-test-mode">
              <span className="billing-test-dot" />
              Test Mode &middot; No real money charged
            </div>
          )}

        </section>

      </div>

      {/* PAYMENT SECURITY */}

      <section className="billing-security">

        <div className="billing-security-icon">
          <ShieldCheck size={26} />
        </div>

        <div>
          <h3>Secure payment experience</h3>

          <p>
            Payments are processed through Razorpay.
            Your subscription is activated only
            after successful server-side payment
            verification. BizUp does not store
            your card details.
          </p>
        </div>

      </section>

      {/* PAYMENT HISTORY */}

      <PaymentRecovery
        busy={paymentBusy}
        onStart={beginRecovery}
        onFinish={finishRecovery}
        onRecovered={async (orderId) => {
          setPendingVerification(previous =>
            previous?.razorpay_order_id === orderId
              ? null
              : previous
          );

          setHistoryRefreshKey(previous => previous + 1);

          await refreshSubscription({ silent: true });
        }}
      />

      <PaymentHistory
        refreshKey={historyRefreshKey}
      />

      {/* FAQ */}

      <section className="billing-faq">

        <h2>Frequently asked questions</h2>

        <details>
          <summary>
            What happens when my free trial expires?
          </summary>

          <p>
            Your account switches to read-only mode.
            You can access existing business records,
            but adding, updating and deleting records
            requires an active subscription.
          </p>
        </details>

        <details>
          <summary>
            Will my existing business data be deleted?
          </summary>

          <p>
            Subscription expiry does not automatically
            delete your existing business records.
          </p>
        </details>

        <details>
          <summary>
            Will my subscription renew automatically?
          </summary>

          <p>
            BizUp Pro uses manual renewal.
            You will not be automatically charged
            when your subscription expires.
          </p>
        </details>

        <details>
          <summary>
            Can I renew before my subscription expires?
          </summary>

          <p>
            Yes. If your Pro subscription is active,
            renewing adds another 30 days to your
            existing expiry date.
          </p>
        </details>

        <details>
          <summary>
            Are trial features different from Pro features?
          </summary>

          <p>
            Both plans provide full access to
            BizUp's current business management
            features. The free trial lasts 14 days,
            while Pro provides 30 days of paid access.
          </p>
        </details>

        <details>
          <summary>
            What if my payment verification fails?
          </summary>

          <p>
            Use the Retry Verification button
            without making another payment.
            If the issue continues, retain your
            Razorpay payment reference for support.
          </p>
        </details>

      </section>

    </div>
  );
}

function Billing() {
  const { token } = useAuth();

  return (
    <BillingContent key={token || "signed-out"} />
  );
}

export default Billing;
