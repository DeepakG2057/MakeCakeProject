// ========================================
// BIZUP PAYMENT CONFIGURATION
// ========================================

export const CHECKOUT_MODE =
  import.meta.env.VITE_RAZORPAY_MODE ?? "test";

export const LIVE_PAYMENTS_ENABLED =
  CHECKOUT_MODE === "live";

export const TEST_PAYMENTS_ENABLED =
  CHECKOUT_MODE === "test";

// VALIDATE CHECKOUT CONFIGURATION

export const isValidCheckoutMode = (order) => {
  if (
    !LIVE_PAYMENTS_ENABLED &&
    !TEST_PAYMENTS_ENABLED
  ) {
    return false;
  }

  if (
    !order ||
    typeof order.keyId !== "string" ||
    typeof order.paymentMode !== "string"
  ) {
    return false;
  }

  // FRONTEND AND BACKEND MUST AGREE

  if (order.paymentMode !== CHECKOUT_MODE) {
    return false;
  }

  // VERIFY RAZORPAY KEY ENVIRONMENT

  const expectedPrefix = LIVE_PAYMENTS_ENABLED
    ? "rzp_live_"
    : "rzp_test_";

  return (
    order.keyId.startsWith(expectedPrefix) &&
    order.keyId.length > expectedPrefix.length
  );
};
