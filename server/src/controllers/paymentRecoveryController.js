import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import razorpay from "../config/razorpay.js";

import {
  validateCapturedPayment,
  activatePaidSubscription,
} from "../services/paymentService.js";

import {
  syncProcessedRefunds,
} from "../services/refundService.js";

const validId = (value, pattern) =>
  typeof value === "string" &&
  value.length <= 100 &&
  pattern.test(value);

const hasRefundSignal = (payment) =>
  payment?.status === "refunded" ||
  payment?.amount_refunded > 0 ||
  ["partial", "full"].includes(payment?.refund_status);

const matchesPayment = (payment, actual, paymentId) =>
  actual?.id === paymentId &&
  actual.order_id === payment.razorpayOrderId &&
  actual.amount === payment.amount &&
  actual.currency === payment.currency &&
  payment.plan === "pro" &&
  (!payment.razorpayPaymentId ||
    payment.razorpayPaymentId === actual.id);

// KEEP THE EXISTING RECOVERY UI STATUS VALUES:
// confirmed, review, unconfirmed.
const reviewResponse = (res, payment, message) => {
  if (payment?.status === "refunded") {
    return res.status(200).json({
      success: true,
      status: "review",
      paymentStatus: "refunded",
      message: payment.refundReviewRequired
        ? "Payment refunded. Its subscription adjustment requires support review."
        : "This payment was refunded and cannot be recovered.",
    });
  }

  const partial = (payment?.refundedAmount ?? 0) > 0;

  return res.status(200).json({
    success: true,
    status: "review",
    paymentStatus: partial ? "partially_refunded" : "review",
    message: partial
      ? "Payment partially refunded. Contact support for review."
      : message || "Payment requires manual support review.",
  });
};

// GET UNCONFIRMED ORDERS
export const getPendingOrders = async (req, res) => {
  try {
    const filter = {
      user: req.userId,
      status: "created",

      // PROCESSED PARTIAL REFUNDS APPEAR IN PAYMENT HISTORY
      // AND MUST NOT BE OFFERED AS RECOVERABLE ORDERS.
      refundedAmount: { $in: [0, null] },
      refundReviewRequired: { $ne: true },
    };

    const { cursor } = req.query;

    if (cursor !== undefined) {
      if (
        typeof cursor !== "string" ||
        !mongoose.isObjectIdOrHexString(cursor)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid cursor.",
        });
      }

      filter._id = {
        $lt: new mongoose.Types.ObjectId(cursor),
      };
    }

    const records = await Payment.find(filter)
      .select("razorpayOrderId amount createdAt")
      .sort({ _id: -1 })
      .limit(11)
      .lean();

    const orders = records.slice(0, 10);

    return res.status(200).json({
      success: true,
      orders,
      nextCursor:
        records.length > 10
          ? String(orders[9]._id)
          : null,
    });
  } catch (error) {
    console.error("Pending orders error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch pending orders.",
    });
  }
};

// RECOVER EXISTING PAYMENT
export const reconcilePayment = async (req, res) => {
  try {
    const { orderId } = req.body || {};

    if (!validId(orderId, /^order_[a-zA-Z0-9]+$/)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const payment = await Payment.findOne({
      user: req.userId,
      razorpayOrderId: orderId,
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment order not found.",
      });
    }

    // DO NOT LABEL A REFUNDED ORDER AS CONFIRMED.
    if (payment.status === "refunded") {
      return reviewResponse(res, payment);
    }

    if (!["created", "paid"].includes(payment.status)) {
      return reviewResponse(res, payment);
    }

    let paymentId = payment.razorpayPaymentId;

    if (payment.status === "paid" && !paymentId) {
      return reviewResponse(
        res,
        payment,
        "Recorded payment is missing its provider reference. Contact support."
      );
    }

    // For an unbound order, inspect all provider attempts.
    // Uncaptured, auto-refunded attempts do not grant Pro
    // and must not prevent the real captured attempt being recovered.
    if (!paymentId) {
      const collection = await razorpay.orders.fetchPayments(orderId);

      if (!Array.isArray(collection?.items)) {
        throw new Error("Invalid Razorpay response.");
      }

      const capturedAttempts = collection.items.filter(
        (item) =>
          item?.captured === true || item?.status === "captured"
      );

      if (capturedAttempts.length > 1) {
        return reviewResponse(
          res,
          payment,
          "Multiple captured payment attempts were found. Contact support."
        );
      }

      if (capturedAttempts.length === 0) {
        if (collection.items.some(hasRefundSignal)) {
          return reviewResponse(
            res,
            payment,
            "A refunded or uncaptured payment attempt was found. Contact support before paying again."
          );
        }

        if (
          (payment.refundedAmount ?? 0) > 0 ||
          payment.refundReviewRequired
        ) {
          return reviewResponse(res, payment);
        }

        return res.status(200).json({
          success: true,
          status: "unconfirmed",
          message:
            "No captured payment has been confirmed. If money was deducted, please check again before paying.",
        });
      }

      paymentId = capturedAttempts[0].id;

      if (
        !validId(paymentId, /^pay_[a-zA-Z0-9]+$/) ||
        !matchesPayment(payment, capturedAttempts[0], paymentId)
      ) {
        return reviewResponse(
          res,
          payment,
          "Payment details require support review."
        );
      }
    }

    if (!validId(paymentId, /^pay_[a-zA-Z0-9]+$/)) {
      return reviewResponse(res, payment);
    }

    // FETCH THE CURRENT STATE, EVEN FOR LOCALLY PAID ORDERS.
    const actualPayment = await razorpay.payments.fetch(paymentId);

    if (!matchesPayment(payment, actualPayment, paymentId)) {
      return reviewResponse(
        res,
        payment,
        "Payment details require support review."
      );
    }

    if (hasRefundSignal(actualPayment)) {
      if (
        actualPayment.captured === true &&
        ["captured", "refunded"].includes(actualPayment.status)
      ) {
        await syncProcessedRefunds(actualPayment);
      }

      const updatedPayment = await Payment.findOne({
        _id: payment._id,
        user: req.userId,
      });

      return reviewResponse(
        res,
        updatedPayment || payment,
        "Refund is pending or requires support review. Do not pay again for this order."
      );
    }

    // DO NOT ALLOW KNOWN PARTIAL REFUNDS TO BE RECOVERED
    // IF RAZORPAY RETURNS A STALE CAPTURE RESPONSE.
    if (
      (payment.refundedAmount ?? 0) > 0 ||
      payment.refundReviewRequired
    ) {
      return reviewResponse(res, payment);
    }

    if (!validateCapturedPayment(payment, actualPayment)) {
      return reviewResponse(res, payment);
    }

    // Shared service rechecks the payment in a MongoDB transaction.
    // Even when the local record was paid, this protects against a
    // concurrently processed refund and duplicate activation.
    const result = await activatePaidSubscription({
      paymentId: payment._id,
      razorpayPayment: actualPayment,
    });

    return res.status(200).json({
      success: true,
      status: "confirmed",
      paymentStatus: "paid",
      message: result.alreadyVerified
        ? "Payment is already recorded."
        : "Payment recovered successfully.",
    });
  } catch (error) {
    console.error("Payment reconciliation error:", error.name);

    return res.status(500).json({
      success: false,
      message:
        "Unable to check payment. Please try again later.",
    });
  }
};
