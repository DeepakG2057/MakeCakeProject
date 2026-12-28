import "dotenv/config";

// PAYMENT ENVIRONMENT

export const PAYMENT_MODE =
  process.env.RAZORPAY_MODE ?? "test";

// VALIDATE PAYMENT MODE

if (!["test", "live"].includes(PAYMENT_MODE)) {
  throw new Error("Invalid Razorpay payment mode.");
}

// ENVIRONMENT FLAGS

export const IS_LIVE_PAYMENT =
  PAYMENT_MODE === "live";

export const LIVE_DATABASE_NAME =
  "bizup_production";

// PREVENT LIVE PAYMENTS IN DEVELOPMENT

if (
  IS_LIVE_PAYMENT &&
  process.env.NODE_ENV !== "production"
) {
  throw new Error(
    "Live payments require production environment."
  );
}

// CHECK PAYMENT RECORD ENVIRONMENT

export const isPaymentInCurrentMode = (value) => {
  // LEGACY RECORDS BELONG TO TEST MODE ONLY

  return (
    value === PAYMENT_MODE ||
    (
      value === undefined &&
      PAYMENT_MODE === "test"
    )
  );
};

// PAYMENT DATABASE QUERY FILTER

export const getPaymentModeFilter = () => {
  if (IS_LIVE_PAYMENT) {
    return {
      paymentMode: "live",
    };
  }

  return {
    $or: [
      {
        paymentMode: "test",
      },
      {
        paymentMode: {
          $exists: false,
        },
      },
    ],
  };
};

// VALIDATE RAZORPAY CONFIGURATION

export const validateRazorpayConfiguration = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;

  const keySecret =
    process.env.RAZORPAY_KEY_SECRET;

  const webhookSecret =
    process.env.RAZORPAY_WEBHOOK_SECRET;

  if (
    !keyId?.trim() ||
    !keySecret?.trim() ||
    !webhookSecret?.trim()
  ) {
    throw new Error(
      "Razorpay configuration is incomplete."
    );
  }

  const expectedPrefix = IS_LIVE_PAYMENT
    ? "rzp_live_"
    : "rzp_test_";

  if (
    !keyId.startsWith(expectedPrefix) ||
    keyId.length <= expectedPrefix.length ||
    keyId !== keyId.trim()
  ) {
    throw new Error(
      "Razorpay key does not match payment mode."
    );
  }

  return true;
};