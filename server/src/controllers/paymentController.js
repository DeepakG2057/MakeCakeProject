import { PAYMENT_MODE } from "../config/paymentEnvironment.js";
import mongoose from "mongoose";
import razorpay from "../config/razorpay.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import crypto from "node:crypto";

import {
  validateCapturedPayment,
  activatePaidSubscription,
} from "../services/paymentService.js";

import {
  syncProcessedRefunds,
} from "../services/refundService.js";

const PRO_AMOUNT = 14900;
const PRO_DURATION_DAYS = 30;
const CURRENCY = "INR";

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

const refundConflict = (res, payment) => {
  if (payment?.status === "refunded") {
    return res.status(409).json({
      success: false,
      code: "PAYMENT_REFUNDED",
      paymentStatus: "refunded",
      message: payment.refundReviewRequired
        ? "This payment was refunded. Its subscription adjustment requires support review."
        : "This payment was refunded and cannot activate Pro.",
    });
  }

  const partial = (payment?.refundedAmount ?? 0) > 0;

  return res.status(409).json({
    success: false,
    code: "REFUND_REVIEW_REQUIRED",
    paymentStatus: partial ? "partially_refunded" : "review",
    message: partial
      ? "This payment has a partial refund and requires support review."
      : "A refund or payment issue requires support review. Do not make another payment for this order.",
  });
};

// CREATE RAZORPAY ORDER
export const createOrder = async (req, res) => {
  try {
    const userId = req.userId;

    const user = await User.findById(userId).select("_id");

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

    if (
      !validId(order?.id, /^order_[a-zA-Z0-9]+$/) ||
      order.amount !== PRO_AMOUNT ||
      order.currency !== CURRENCY
    ) {
      throw new Error("Invalid Razorpay order response.");
    }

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
        paymentMode: PAYMENT_MODE,
        plan: "pro",
        durationDays: PRO_DURATION_DAYS,
      },
    });
  } catch (error) {
    console.error("Create payment order error:", {
      name: error.name,
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      razorpayCode: error.error?.code,
      description: error.error?.description,
    });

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
    } = req.body || {};

    if (
      !validId(razorpay_order_id, /^order_[a-zA-Z0-9]+$/) ||
      !validId(razorpay_payment_id, /^pay_[a-zA-Z0-9]+$/) ||
      typeof razorpay_signature !== "string" ||
      !/^[a-fA-F0-9]{64}$/.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment details.",
      });
    }

    // FIND ONLY THE AUTHENTICATED USER'S ORDER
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

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${payment.razorpayOrderId}|${razorpay_payment_id}`)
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

    if (
      payment.razorpayPaymentId &&
      payment.razorpayPaymentId !== razorpay_payment_id
    ) {
      return res.status(409).json({
        success: false,
        code: "PAYMENT_REVIEW_REQUIRED",
        message: "Payment reference mismatch. Contact support.",
      });
    }

    // NEVER REACTIVATE AN ALREADY FULLY REFUNDED PAYMENT
    if (payment.status === "refunded") {
      return refundConflict(res, payment);
    }

    if (!["created", "paid"].includes(payment.status)) {
      return res.status(409).json({
        success: false,
        code: "PAYMENT_REVIEW_REQUIRED",
        message: "Payment requires support review.",
      });
    }

    const actual = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (!matchesPayment(payment, actual, razorpay_payment_id)) {
      return res.status(400).json({
        success: false,
        message: "Payment details could not be verified.",
      });
    }

    // SYNC PROCESSED REFUNDS IF THE WEBHOOK WAS DELAYED
    if (hasRefundSignal(actual)) {
      if (
        actual.captured === true &&
        ["captured", "refunded"].includes(actual.status)
      ) {
        await syncProcessedRefunds(actual);
      }

      const updatedPayment = await Payment.findOne({
        _id: payment._id,
        user: userId,
      });

      return refundConflict(res, updatedPayment || payment);
    }

    // ALSO REJECT A STALE RAZORPAY RESPONSE AFTER A KNOWN REFUND
    if (
      (payment.refundedAmount ?? 0) > 0 ||
      payment.refundReviewRequired
    ) {
      return refundConflict(res, payment);
    }

    if (!validateCapturedPayment(payment, actual)) {
      return res.status(400).json({
        success: false,
        message: "Payment has not been successfully captured.",
      });
    }

    const result = await activatePaidSubscription({
      paymentId: payment._id,
      razorpayPayment: actual,
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyVerified
        ? "Payment already verified."
        : "Payment successful. BizUp Pro activated!",
      alreadyVerified: result.alreadyVerified,
      subscriptionEnd: result.alreadyVerified
        ? payment.accessEnd ?? result.subscriptionEnd
        : result.subscriptionEnd,
    });
  } catch (error) {
    console.error("Payment verification error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Unable to verify payment.",
    });
  }
};

// GET USER PAYMENT HISTORY (INCLUDING REFUNDS)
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

    // A REFUND CAN EXIST EVEN IF THE PAYMENT WAS NEVER ACTIVATED.
    // NEVER INCLUDE ANOTHER USER'S RECORDS.
    const [history] = await Payment.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(userId),
          $or: [
            { status: { $in: ["paid", "refunded"] } },
            { refundedAmount: { $gt: 0 } },
          ],
        },
      },
      {
        $set: {
          historyDate: {
            $ifNull: [
              "$paidAt",
              { $ifNull: ["$refundedAt", "$updatedAt", "$createdAt"] },
            ],
          },

          // LEGACY FULL REFUNDS WITHOUT AN AMOUNT MUST NOT
          // BE REPORTED AS ZERO OR AS A VERIFIED AMOUNT.
          knownRefundedAmount: {
            $cond: [
              { $eq: ["$status", "refunded"] },
              {
                $cond: [
                  { $eq: ["$refundedAmount", "$amount"] },
                  "$refundedAmount",
                  null,
                ],
              },
              { $ifNull: ["$refundedAmount", 0] },
            ],
          },
        },
      },
      {
        $facet: {
          payments: [
            { $sort: { historyDate: -1, _id: -1 } },
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                razorpayPaymentId: 1,
                amount: 1,
                currency: 1,
                plan: 1,
                durationDays: 1,
                status: 1,
                paidAt: 1,
                historyDate: 1,
                subscriptionStart: 1,
                subscriptionEnd: 1,
                accessStart: 1,
                accessEnd: 1,
                refundedAt: 1,
                refundedAmount: "$knownRefundedAmount",
                revokedMilliseconds: {
                  $ifNull: ["$revokedMilliseconds", 0],
                },
                refundReviewRequired: {
                  $or: [
                    { $eq: ["$refundReviewRequired", true] },
                    { $eq: ["$knownRefundedAmount", null] },
                    {
                      $and: [
                        { $gt: ["$knownRefundedAmount", 0] },
                        { $ne: ["$status", "refunded"] },
                      ],
                    },
                  ],
                },
              },
            },
          ],

          summary: [
            {
              $group: {
                _id: null,
                totalPayments: { $sum: 1 },
                totalAmount: { $sum: "$amount" },
                totalRefundedAmount: {
                  $sum: "$knownRefundedAmount",
                },
                unknownRefundCount: {
                  $sum: {
                    $cond: [
                      { $eq: ["$knownRefundedAmount", null] },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    ]);

    const stats = history?.summary?.[0] || {};
    const totalPayments = stats.totalPayments ?? 0;
    const totalAmount = stats.totalAmount ?? 0;
    const totalRefundedAmount = stats.totalRefundedAmount ?? 0;
    const unknownRefundCount = stats.unknownRefundCount ?? 0;

    return res.status(200).json({
      success: true,
      payments: history?.payments || [],

      summary: {
        totalPayments,
        totalAmount,
        totalRefundedAmount,
        unknownRefundCount,
        netAmount:
          unknownRefundCount > 0
            ? null
            : totalAmount - totalRefundedAmount,
        currency: CURRENCY,
      },

      pagination: {
        currentPage: page,
        limit,
        totalPages: Math.ceil(totalPayments / limit),
        hasNextPage: skip + limit < totalPayments,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Payment history error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch payment history.",
    });
  }
};
