
import crypto from "node:crypto";
import Payment from "../models/Payment.js";
import razorpay from "../config/razorpay.js";

import {
  validateCapturedPayment,
  activatePaidSubscription,
} from "../services/paymentService.js";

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

    // GENERATE EXPECTED SIGNATURE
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

    // PARSE VERIFIED WEBHOOK BODY
    let event;

    try {
      event = JSON.parse(req.body.toString("utf8"));
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook payload.",
      });
    }

    // HANDLE ONLY CAPTURED PAYMENTS
    if (event?.event !== "payment.captured") {
      return res.status(200).json({
        success: true,
        message: "Event ignored.",
      });
    }

    const entity = event.payload?.payment?.entity;

    if (!entity?.id || !entity?.order_id) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment payload.",
      });
    }

    // FIND INTERNAL PAYMENT RECORD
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

    // VALIDATE CAPTURED PAYMENT
    if (
      razorpayPayment.id !== entity.id ||
      !validateCapturedPayment(payment, razorpayPayment)
    ) {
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
    console.error(
      "Razorpay webhook error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};
