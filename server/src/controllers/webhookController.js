import crypto from "node:crypto";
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

export const handleRazorpayWebhook = async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    // CHECK WEBHOOK CONFIGURATION
    if (!secret || !Buffer.isBuffer(req.body)) {
      return res.status(500).json({
        success: false,
        message: "Webhook configuration error.",
      });
    }

    // VALIDATE SIGNATURE FORMAT
    if (
      typeof signature !== "string" ||
      !/^[a-fA-F0-9]{64}$/.test(signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature.",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(req.body)
      .digest("hex");

    const isValidSignature = crypto.timingSafeEqual(
      Buffer.from(expectedSignature, "hex"),
      Buffer.from(signature, "hex")
    );

    if (!isValidSignature) {
      return res.status(400).json({
        success: false,
        message: "Webhook signature verification failed.",
      });
    }

    // PARSE ONLY AFTER VERIFYING THE RAW BODY SIGNATURE
    let event;

    try {
      event = JSON.parse(req.body.toString("utf8"));
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook payload.",
      });
    }

    // HANDLE PROCESSED REFUNDS
    if (event?.event === "refund.processed") {
      const refund = event.payload?.refund?.entity;

      if (
        !validId(refund?.id, /^rfnd_[a-zA-Z0-9]+$/) ||
        !validId(refund?.payment_id, /^pay_[a-zA-Z0-9]+$/)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid refund payload.",
        });
      }

      const razorpayPayment = await razorpay.payments.fetch(
        refund.payment_id
      );

      if (razorpayPayment?.id !== refund.payment_id) {
        throw new Error("Refund payment ID mismatch.");
      }

      const result = await syncProcessedRefunds(
        razorpayPayment,
        refund.id
      );

      return res.status(200).json({
        success: true,
        ...result,
      });
    }

    // IGNORE OTHER EVENTS (INCLUDING CREATED/FAILED REFUNDS)
    if (event?.event !== "payment.captured") {
      return res.status(200).json({
        success: true,
        message: "Event ignored.",
      });
    }

    const entity = event.payload?.payment?.entity;

    if (
      !validId(entity?.id, /^pay_[a-zA-Z0-9]+$/) ||
      !validId(entity?.order_id, /^order_[a-zA-Z0-9]+$/)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment payload.",
      });
    }

    const payment = await Payment.findOne({
      razorpayOrderId: entity.order_id,
    });

    if (!payment) {
      console.warn("Webhook payment order not found.");

      return res.status(503).json({
        success: false,
        message: "Payment record unavailable.",
      });
    }

    // FETCH CURRENT PAYMENT FROM RAZORPAY
    const razorpayPayment = await razorpay.payments.fetch(
      entity.id
    );

    if (
      razorpayPayment?.id !== entity.id ||
      razorpayPayment.order_id !== entity.order_id
    ) {
      return res.status(422).json({
        success: false,
        message: "Payment validation failed.",
      });
    }

    // HANDLE CAPTURE EVENTS RECEIVED AFTER A REFUND
    if (
      razorpayPayment.status === "refunded" ||
      razorpayPayment.amount_refunded > 0
    ) {
      const result = await syncProcessedRefunds(razorpayPayment);

      return res.status(200).json({
        success: true,
        ...result,
      });
    }

    // VALIDATE CAPTURED PAYMENT
    if (!validateCapturedPayment(payment, razorpayPayment)) {
      console.error("Webhook payment validation failed.");

      return res.status(422).json({
        success: false,
        message: "Payment validation failed.",
      });
    }

    // ACTIVATE OR EXTEND PRO SUBSCRIPTION
    const result = await activatePaidSubscription({
      paymentId: payment._id,
      razorpayPayment,
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyVerified
        ? "Payment already processed."
        : "Subscription activated successfully.",
    });
  } catch (error) {
    console.error("Razorpay webhook error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};
