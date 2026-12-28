import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import Subscription from "../models/Subscription.js";
import razorpay from "../config/razorpay.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const validId = (value, pattern) =>
  typeof value === "string" &&
  value.length <= 100 &&
  pattern.test(value);

const getTime = (value) =>
  value ? new Date(value).getTime() : NaN;

// GET EFFECTIVE PAYMENT ACCESS PERIOD
const getAccessPeriod = (payment) => {
  // Existing payments may predate the effective access fields.
  const hasAccessStart = payment.accessStart != null;
  const hasAccessEnd = payment.accessEnd != null;

  if (hasAccessStart !== hasAccessEnd) {
    return null;
  }

  const start = getTime(
    payment.accessStart ?? payment.subscriptionStart
  );

  const end = getTime(
    payment.accessEnd ?? payment.subscriptionEnd
  );

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    !Number.isSafeInteger(payment.durationDays) ||
    payment.durationDays < 1 ||
    payment.durationDays > 365 ||
    end - start !== payment.durationDays * DAY_MS
  ) {
    return null;
  }

  return { start, end };
};

// REVOKE ONLY UNUSED ACCESS FROM REFUNDED PAYMENT
const revokeRemainingAccess = async ({
  payment,
  session,
  now,
}) => {
  const review = (reason) => ({
    revokedMilliseconds: 0,
    reviewReason: reason,
  });

  const noChange = {
    revokedMilliseconds: 0,
    reviewReason: null,
  };

  const subscription = await Subscription.findOne({
    user: payment.user,
  }).session(session);

  if (!subscription) {
    return review("MISSING_SUBSCRIPTION");
  }

  if (
    subscription.plan !== "pro" ||
    subscription.status !== "active"
  ) {
    return noChange;
  }

  const currentStart = getTime(
    subscription.currentPeriodStart
  );

  const currentEnd = getTime(
    subscription.currentPeriodEnd
  );

  if (
    !Number.isFinite(currentStart) ||
    !Number.isFinite(currentEnd) ||
    currentEnd < currentStart
  ) {
    return review("INVALID_SUBSCRIPTION_PERIOD");
  }

  if (currentEnd <= now) {
    return noChange;
  }

  const target = getAccessPeriod(payment);

  if (!target) {
    return review("INVALID_PAYMENT_PERIOD");
  }

  // REFUNDED PERIOD ALREADY CONSUMED
  if (target.end <= now || target.end <= currentStart) {
    return noChange;
  }

  // DO NOT MODIFY INCONSISTENT ENTITLEMENTS
  if (
    target.start < currentStart ||
    target.end > currentEnd ||
    target.start >= currentEnd
  ) {
    return review("INCONSISTENT_PAYMENT_PERIOD");
  }

  const paidPayments = await Payment.find({
    user: payment.user,
    status: "paid",
  })
    .limit(1001)
    .session(session);

  if (paidPayments.length > 1000) {
    return review("ENTITLEMENT_REVIEW_REQUIRED");
  }

  const periods = [];

  for (const record of paidPayments) {
    const period = getAccessPeriod(record);

    if (!period) {
      return review("INVALID_PAYMENT_HISTORY");
    }

    if (period.end <= now || period.end <= currentStart) {
      continue;
    }

    if (
      period.start < currentStart ||
      period.end > currentEnd
    ) {
      return review("INCONSISTENT_PAYMENT_HISTORY");
    }

    periods.push({
      record,
      ...period,
    });
  }

  periods.sort((a, b) => a.start - b.start);

  // VERIFY CONTINUOUS REMAINING PAID ACCESS
  let cursor = now;

  for (const period of periods) {
    if (Math.max(period.start, now) !== cursor) {
      return review("ENTITLEMENT_GAP_OR_OVERLAP");
    }

    cursor = period.end;
  }

  if (
    cursor !== currentEnd ||
    !periods.some(
      ({ record }) =>
        String(record._id) === String(payment._id)
    )
  ) {
    return review("ENTITLEMENT_HISTORY_MISMATCH");
  }

  // CALCULATE UNUSED TIME FROM REFUNDED PAYMENT
  const removedTime =
    target.end - Math.max(now, target.start);

  if (
    !Number.isSafeInteger(removedTime) ||
    removedTime <= 0
  ) {
    return noChange;
  }

  // PRESERVE OTHER PREPAID PERIODS
  for (const period of periods) {
    if (
      String(period.record._id) === String(payment._id)
    ) {
      continue;
    }

    if (period.start >= target.end) {
      period.record.accessStart = new Date(
        period.start - removedTime
      );

      period.record.accessEnd = new Date(
        period.end - removedTime
      );

      await period.record.save({ session });
    }
  }

  const newEnd = currentEnd - removedTime;

  subscription.currentPeriodEnd = new Date(newEnd);

  if (newEnd <= now) {
    subscription.status = "expired";
  }

  await subscription.save({ session });

  return {
    revokedMilliseconds: removedTime,
    reviewReason: null,
  };
};

// COLLECT VERIFIED PROCESSED REFUNDS
const fetchProcessedRefunds = async (
  razorpayPayment,
  refundId
) => {
  const refunds = new Map();

  const addRefund = (refund) => {
    if (refund?.status !== "processed") return;

    if (
      !validId(refund.id, /^rfnd_[a-zA-Z0-9]+$/) ||
      refund.payment_id !== razorpayPayment.id ||
      refund.currency !== razorpayPayment.currency ||
      !Number.isSafeInteger(refund.amount) ||
      refund.amount <= 0
    ) {
      throw new Error("Invalid processed refund.");
    }

    if (
      refunds.has(refund.id) &&
      refunds.get(refund.id) !== refund.amount
    ) {
      throw new Error("Refund amount mismatch.");
    }

    refunds.set(refund.id, refund.amount);
  };

  // VERIFY THE REFUND THAT TRIGGERED THE WEBHOOK
  if (refundId) {
    if (!validId(refundId, /^rfnd_[a-zA-Z0-9]+$/)) {
      throw new Error("Invalid refund ID.");
    }

    const refund = await razorpay.payments.fetchRefund(
      razorpayPayment.id,
      refundId
    );

    if (
      refund?.id !== refundId ||
      refund.status !== "processed"
    ) {
      throw new Error("Refund not yet verified.");
    }

    addRefund(refund);
  }

  // FETCH ALL REFUNDS, INCLUDING MULTIPLE PARTIAL REFUNDS
  const PAGE_SIZE = 100;

  for (let page = 0; page < 20; page++) {
    const response =
      await razorpay.payments.fetchMultipleRefund(
        razorpayPayment.id,
        {
          count: PAGE_SIZE,
          skip: page * PAGE_SIZE,
        }
      );

    if (!Array.isArray(response?.items)) {
      throw new Error("Invalid refund collection.");
    }

    for (const refund of response.items) {
      addRefund(refund);
    }

    if (response.items.length < PAGE_SIZE) {
      return refunds;
    }
  }

  throw new Error("Refund pagination limit exceeded.");
};

// PROCESS VERIFIED REFUNDS
export const syncProcessedRefunds = async (
  razorpayPayment,
  refundId = null
) => {
  if (
    !validId(razorpayPayment?.id, /^pay_[a-zA-Z0-9]+$/)
  ) {
    throw new Error("Invalid payment ID.");
  }

  // IGNORE AUTO-REFUNDS OF UNCAPTURED PAYMENTS
  if (razorpayPayment.captured === false) {
    return {
      message: "Uncaptured payment refund ignored.",
    };
  }

  if (
    razorpayPayment.captured !== true ||
    !["captured", "refunded"].includes(
      razorpayPayment.status
    ) ||
    !validId(
      razorpayPayment.order_id,
      /^order_[a-zA-Z0-9]+$/
    ) ||
    !Number.isSafeInteger(razorpayPayment.amount) ||
    razorpayPayment.amount <= 0 ||
    razorpayPayment.currency !== "INR"
  ) {
    throw new Error("Invalid refunded payment.");
  }

  const verifiedRefunds = await fetchProcessedRefunds(
    razorpayPayment,
    refundId
  );

  if (verifiedRefunds.size === 0) {
    return {
      message: "No processed refunds found.",
    };
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      result = undefined;

      const payment = await Payment.findOne({
        razorpayOrderId: razorpayPayment.order_id,
      }).session(session);

      if (!payment) {
        throw new Error("Refund payment record not found.");
      }

      if (
        payment.amount !== razorpayPayment.amount ||
        payment.currency !== razorpayPayment.currency ||
        payment.plan !== "pro" ||
        (
          payment.razorpayPaymentId &&
          payment.razorpayPaymentId !== razorpayPayment.id
        ) ||
        (
          payment.status === "paid" &&
          payment.razorpayPaymentId !== razorpayPayment.id
        )
      ) {
        throw new Error("Refund payment mismatch.");
      }

      const known = new Map();

      for (const refund of payment.processedRefunds || []) {
        if (
          !validId(refund.refundId, /^rfnd_[a-zA-Z0-9]+$/) ||
          !Number.isSafeInteger(refund.amount) ||
          refund.amount <= 0 ||
          known.has(refund.refundId)
        ) {
          throw new Error("Invalid stored refund history.");
        }

        known.set(refund.refundId, refund.amount);
      }

      const previousTotal = [...known.values()].reduce(
        (total, amount) => total + amount,
        0
      );

      if (
        !Number.isSafeInteger(previousTotal) ||
        previousTotal !== (payment.refundedAmount ?? 0)
      ) {
        throw new Error("Refund history mismatch.");
      }

      const previousCount = known.size;

      // DEDUPLICATE REFUND IDS
      for (const [id, amount] of verifiedRefunds) {
        if (known.has(id) && known.get(id) !== amount) {
          throw new Error("Stored refund amount mismatch.");
        }

        known.set(id, amount);
      }

      const totalRefunded = [...known.values()].reduce(
        (total, amount) => total + amount,
        0
      );

      if (
        !Number.isSafeInteger(totalRefunded) ||
        totalRefunded <= 0 ||
        totalRefunded > payment.amount
      ) {
        throw new Error("Invalid total refund amount.");
      }

      if (known.size === previousCount) {
        result = {
          message: "Refund already processed.",
          alreadyProcessed: true,
        };

        return;
      }

      payment.razorpayPaymentId = razorpayPayment.id;
      payment.refundedAmount = totalRefunded;

      payment.processedRefunds = [...known].map(
        ([refundId, amount]) => ({
          refundId,
          amount,
        })
      );

      // FULL REFUND
      if (totalRefunded === payment.amount) {
        if (payment.status !== "refunded") {
          let adjustment = {
            revokedMilliseconds: 0,
            reviewReason: null,
          };

          if (payment.status === "paid") {
            adjustment = await revokeRemainingAccess({
              payment,
              session,
              now: Date.now(),
            });
          } else if (payment.paidAt) {
            adjustment.reviewReason =
              "INCONSISTENT_ACTIVATION_HISTORY";
          }

          payment.revokedMilliseconds =
            adjustment.revokedMilliseconds;

          payment.refundReviewReason =
            adjustment.reviewReason;

          payment.refundReviewRequired = Boolean(
            adjustment.reviewReason
          );

          payment.status = "refunded";
          payment.refundedAt = new Date();
        } else {
          // LEGACY REFUND RECORD
          payment.refundReviewRequired = true;
          payment.refundReviewReason = "LEGACY_REFUND";
          payment.refundedAt ??= new Date();
        }
      }

      // PARTIAL REFUND
      else {
        payment.refundReviewRequired = true;
        payment.refundReviewReason = "PARTIAL_REFUND";
      }

      await payment.save({ session });

      result = {
        message:
          totalRefunded === payment.amount
            ? "Full refund recorded."
            : "Partial refund recorded for manual review.",

        alreadyProcessed: false,
        reviewRequired: payment.refundReviewRequired,
      };
    });

    return result;
  } finally {
    await session.endSession();
  }
};
