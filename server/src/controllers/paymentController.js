import mongoose from "mongoose";
import razorpay from "../config/razorpay.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import crypto from "node:crypto";

import {
  validateCapturedPayment,
  activatePaidSubscription,
} from "../services/paymentService.js";

const PRO_AMOUNT = 14900;
const PRO_DURATION_DAYS = 30;
const CURRENCY = "INR";

// CREATE RAZORPAY ORDER
export const createOrder = async (req, res) => {
  try {
    const userId = req.userId;

    const user = await User.findById(userId)
      .select("_id");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const paymentId = new mongoose.Types.ObjectId();

    const order = await razorpay.orders.create({
      amount: PRO_AMOUNT,
      currency: CURRENCY,
      receipt: `bizup_${paymentId.toString()}`,
      notes: {
        userId: userId.toString(),
        plan: "pro",
        durationDays: String(PRO_DURATION_DAYS),
      },
    });

    await Payment.create({
      _id: paymentId,
      user: userId,
      razorpayOrderId: order.id,
      amount: PRO_AMOUNT,
      currency: CURRENCY,
      plan: "pro",
      durationDays: PRO_DURATION_DAYS,
      status: "created",
    });

    return res.status(201).json({
      success: true,
      message: "Payment order created successfully.",
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        plan: "pro",
        durationDays: PRO_DURATION_DAYS,
      },
    });

  } catch (error) {
    console.error(
      "Create payment order error:",
      error.message || "Unknown error"
    );

    return res.status(500).json({
      success: false,
      message: "Unable to create payment order.",
    });
  }
};

// VERIFY PAYMENT
export const verifyPayment = async (req, res) => {
  try {
    const userId = req.userId;

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    // VALIDATE REQUEST
    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string" ||
      !/^[a-fA-F0-9]{64}$/.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment details.",
      });
    }

    // FIND USER'S PAYMENT
    const payment = await Payment.findOne({
      user: userId,
      razorpayOrderId: razorpay_order_id,
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment order not found.",
      });
    }

    // VERIFY PAYMENT SIGNATURE
    const expectedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET
      )
      .update(
        `${payment.razorpayOrderId}|${razorpay_payment_id}`
      )
      .digest("hex");

    const isValidSignature = crypto.timingSafeEqual(
      Buffer.from(expectedSignature, "hex"),
      Buffer.from(razorpay_signature, "hex")
    );

    if (!isValidSignature) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature.",
      });
    }
    // FETCH ACTUAL PAYMENT FROM RAZORPAY
    const razorpayPayment =
      await razorpay.payments.fetch(
        razorpay_payment_id
      );

    // VALIDATE CAPTURED PAYMENT
    if (
      razorpayPayment.id !== razorpay_payment_id ||
      !validateCapturedPayment(
        payment,
        razorpayPayment
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payment has not been successfully captured.",
      });
    }

    // ACTIVATE SUBSCRIPTION USING SHARED SERVICE
    const result = await activatePaidSubscription({
      paymentId: payment._id,
      razorpayPayment,
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyVerified
        ? "Payment already verified."
        : "Payment successful. BizUp Pro activated!",
      alreadyVerified: result.alreadyVerified,
      subscriptionEnd: result.subscriptionEnd,
    });

  } catch (error) {
    console.error(
      "Payment verification error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to verify payment.",
    });
  }
};

// GET USER PAYMENT HISTORY
export const getPaymentHistory = async (req, res) => {
  try {
    const userId = req.userId;

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 50 ||
      !Number.isSafeInteger((page - 1) * limit)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters.",
      });
    }

    const skip = (page - 1) * limit;

    const filter = {
      user: userId,
      status: "paid",
    };

    const [payments, totalPayments, summary] =
      await Promise.all([
        Payment.find(filter)
          .select(
            "razorpayPaymentId amount currency plan durationDays status paidAt subscriptionStart subscriptionEnd"
          )
          .sort({ paidAt: -1, _id: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),

        Payment.countDocuments(filter),

        Payment.aggregate([
          {
            $match: {
              user: new mongoose.Types.ObjectId(userId),
              status: "paid",
            },
          },
          {
            $group: {
              _id: null,
              totalAmount: { $sum: "$amount" },
            },
          },
        ]),
      ]);

    const totalAmount =
      summary[0]?.totalAmount || 0;

    return res.status(200).json({
      success: true,

      payments,

      summary: {
        totalPayments,
        totalAmount,
        currency: "INR",
      },

      pagination: {
        currentPage: page,
        limit,
        totalPages: Math.ceil(totalPayments / limit),
        hasNextPage: page * limit < totalPayments,
        hasPreviousPage: page > 1,
      },
    });

  } catch (error) {
    console.error(
      "Payment history error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch payment history.",
    });
  }
};