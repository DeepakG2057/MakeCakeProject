import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import razorpay from "../config/razorpay.js";

import {
  validateCapturedPayment,
  activatePaidSubscription,
} from "../services/paymentService.js";

// GET UNCONFIRMED ORDERS
export const getPendingOrders = async (req, res) => {
  try {
    const filter = {
      user: req.userId,
      status: "created",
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
    console.error(
      "Pending orders error:",
      error.name
    );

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

    if (
      typeof orderId !== "string" ||
      orderId.length > 100 ||
      !/^order_[a-zA-Z0-9]+$/.test(orderId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    // CHECK OWNERSHIP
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

    if (payment.status === "paid") {
      return res.status(200).json({
        success: true,
        status: "confirmed",
        message: "Payment is already recorded.",
      });
    }

    if (payment.status !== "created") {
      return res.status(409).json({
        success: false,
        message: "Payment requires support review.",
      });
    }

    // FETCH PAYMENTS DIRECTLY FROM RAZORPAY
    const collection =
      await razorpay.orders.fetchPayments(orderId);

    if (!Array.isArray(collection?.items)) {
      throw new Error("Invalid Razorpay response.");
    }

    const capturedPayments =
      collection.items.filter(
        (item) => validateCapturedPayment(payment, item)
      );

    // ACTIVATE ONLY A VALID CAPTURED PAYMENT
    if (capturedPayments.length === 1) {
      const actualPayment =
        await razorpay.payments.fetch(
          capturedPayments[0].id
        );

      if (
        actualPayment.id !== capturedPayments[0].id ||
        !validateCapturedPayment(payment, actualPayment)
      ) {
        return res.status(409).json({
          success: false,
          message: "Payment requires support review.",
        });
      }

      await activatePaidSubscription({
        paymentId: payment._id,
        razorpayPayment: actualPayment,
      });

      return res.status(200).json({
        success: true,
        status: "confirmed",
        message: "Payment recovered successfully.",
      });
    }

    const requiresReview = collection.items.some(
      (item) =>
        item.status === "refunded" ||
        item.status === "captured" ||
        Number(item.amount_refunded || 0) > 0
    );

    if (requiresReview) {
      return res.status(200).json({
        success: true,
        status: "review",
        message: "Payment requires manual support review.",
      });
    }

    return res.status(200).json({
      success: true,
      status: "unconfirmed",
      message:
        "No captured payment has been confirmed. If money was deducted, please check again before paying.",
    });
  } catch (error) {
    console.error(
      "Payment reconciliation error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to check payment. Please try again later.",
    });
  }
};