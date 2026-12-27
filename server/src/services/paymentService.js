
import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import Subscription from "../models/Subscription.js";
import User from "../models/User.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const TRIAL_DAYS = 14;

// VALIDATE CAPTURED PAYMENT
export const validateCapturedPayment = (
  payment,
  razorpayPayment
) => {
  if (!payment || !razorpayPayment) {
    return false;
  }

  return (
    typeof razorpayPayment.id === "string" &&
    /^pay_[a-zA-Z0-9]+$/.test(
      razorpayPayment.id
    ) &&
    razorpayPayment.id.length <= 100 &&

    razorpayPayment.order_id ===
      payment.razorpayOrderId &&

    Number.isSafeInteger(payment.amount) &&
    payment.amount > 0 &&

    razorpayPayment.amount === payment.amount &&

    payment.currency === "INR" &&
    razorpayPayment.currency === payment.currency &&

    payment.plan === "pro" &&

    Number.isSafeInteger(payment.durationDays) &&
    payment.durationDays >= 1 &&
    payment.durationDays <= 365 &&

    razorpayPayment.status === "captured" &&

    razorpayPayment.amount_refunded === 0
  );
};

// ACTIVATE OR EXTEND SUBSCRIPTION
export const activatePaidSubscription = async ({
  paymentId,
  razorpayPayment,
}) => {
  let session;

  try {
    session = await mongoose.startSession();

    let result;

    await session.withTransaction(async () => {
      // RESET RESULT ON TRANSACTION RETRY
      result = undefined;

      // FETCH PAYMENT INSIDE TRANSACTION
      const payment = await Payment.findById(
        paymentId
      ).session(session);

      if (!payment) {
        throw new Error("Payment record not found.");
      }

      // VALIDATE PAYMENT DETAILS
      if (
        !validateCapturedPayment(
          payment,
          razorpayPayment
        )
      ) {
        throw new Error("Invalid captured payment.");
      }

      // PREVENT DUPLICATE ACTIVATION
      if (payment.status === "paid") {
        if (
          payment.razorpayPaymentId !==
          razorpayPayment.id
        ) {
          throw new Error("Payment ID mismatch.");
        }

        result = {
          alreadyVerified: true,
          subscriptionEnd: payment.subscriptionEnd,
        };

        return;
      }

      if (payment.status !== "created") {
        throw new Error("Invalid payment status.");
      }

      // VERIFY PAYMENT OWNER STILL EXISTS
      const user = await User.findById(
        payment.user
      )
        .select("_id createdAt")
        .session(session);

      if (!user) {
        throw new Error("Payment owner not found.");
      }

      // FETCH SUBSCRIPTION
      let subscription = await Subscription.findOne({
        user: payment.user,
      }).session(session);

      // RECOVER MISSING SUBSCRIPTION
      if (!subscription) {
        const trialStart = new Date(
          user.createdAt
        );

        if (
          !user.createdAt ||
          !Number.isFinite(trialStart.getTime())
        ) {
          throw new Error(
            "Invalid registration date."
          );
        }

        const trialEnd = new Date(
          trialStart.getTime() +
            TRIAL_DAYS * DAY_MS
        );

        subscription = new Subscription({
          user: payment.user,
          plan: "trial",
          status:
            trialEnd.getTime() > Date.now()
              ? "active"
              : "expired",
          trialStart,
          trialEnd,
        });
      }

      const now = new Date();

      const existingExpiry =
        subscription.currentPeriodEnd
          ? new Date(
              subscription.currentPeriodEnd
            )
          : null;

      // CHECK EXISTING ACTIVE PRO
      const hasActivePro =
        subscription.plan === "pro" &&
        subscription.status === "active" &&
        existingExpiry !== null &&
        Number.isFinite(
          existingExpiry.getTime()
        ) &&
        existingExpiry.getTime() > now.getTime();

      // PRESERVE EXISTING PRO DAYS
      const periodStart = hasActivePro
        ? existingExpiry
        : now;

      const periodEnd = new Date(
        periodStart.getTime() +
          payment.durationDays * DAY_MS
      );

      if (
        !Number.isFinite(periodEnd.getTime()) ||
        periodEnd.getTime() <= periodStart.getTime()
      ) {
        throw new Error(
          "Invalid subscription period."
        );
      }

      // UPDATE SUBSCRIPTION
      subscription.plan = "pro";
      subscription.status = "active";

      if (
        !hasActivePro ||
        !subscription.currentPeriodStart
      ) {
        subscription.currentPeriodStart = now;
      }

      subscription.currentPeriodEnd = periodEnd;
      subscription.cancelledAt = null;

      await subscription.save({ session });

      // UPDATE PAYMENT RECORD
      payment.razorpayPaymentId =
        razorpayPayment.id;

      payment.status = "paid";
      payment.paidAt = now;
      payment.subscriptionStart = periodStart;
      payment.subscriptionEnd = periodEnd;

      await payment.save({ session });

      result = {
        alreadyVerified: false,
        subscriptionEnd: periodEnd,
      };
    });

    return result;

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};
