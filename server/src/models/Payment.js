import mongoose from "mongoose";

import {
  PAYMENT_MODE,
  getPaymentModeFilter,
  isPaymentInCurrentMode,
} from "../config/paymentEnvironment.js";

const paymentSchema = new mongoose.Schema(
  {
    // PAYMENT OWNER

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
      immutable: true,
    },

    // PAYMENT ENVIRONMENT

    paymentMode: {
      type: String,

      enum: [
        "test",
        "live",
      ],

      immutable: true,

      // Existing test records may not have this field.

      required: function () {
        return this.isNew;
      },
    },

    // RAZORPAY ORDER

    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      maxlength: 100,
      match: /^order_[A-Za-z0-9]+$/,
    },

    // RAZORPAY PAYMENT

    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      maxlength: 100,
      match: /^pay_[A-Za-z0-9]+$/,
    },

    // PAYMENT AMOUNT IN PAISE

    amount: {
      type: Number,
      required: true,
      min: 1,
      immutable: true,
      validate: Number.isSafeInteger,
    },

    currency: {
      type: String,
      default: "INR",
      enum: ["INR"],
      required: true,
      immutable: true,
    },

    // SUBSCRIPTION PLAN

    plan: {
      type: String,
      enum: ["pro"],
      default: "pro",
      required: true,
      immutable: true,
    },

    durationDays: {
      type: Number,
      default: 30,
      min: 1,
      max: 365,
      required: true,
      immutable: true,
      validate: Number.isSafeInteger,
    },

    // PAYMENT STATUS

    status: {
      type: String,

      enum: [
        "created",
        "paid",
        "failed",
        "refunded",
      ],

      default: "created",
      required: true,
    },

    // REFUND TRACKING

    refundedAmount: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    refundedAt: {
      type: Date,
      default: null,
    },

    // PROCESSED REFUNDS

    processedRefunds: [
      {
        _id: false,

        refundId: {
          type: String,
          required: true,
          maxlength: 100,
          match: /^rfnd_[A-Za-z0-9]+$/,
        },

        amount: {
          type: Number,
          required: true,
          min: 1,
          validate: Number.isSafeInteger,
        },
      },
    ],

    // MANUAL REFUND REVIEW

    refundReviewRequired: {
      type: Boolean,
      default: false,
    },

    refundReviewReason: {
      type: String,
      default: null,
    },

    // REVOKED SUBSCRIPTION TIME

    revokedMilliseconds: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    // EFFECTIVE ACCESS PERIOD

    accessStart: {
      type: Date,
      default: null,
    },

    accessEnd: {
      type: Date,
      default: null,
    },

    // PAYMENT TIMESTAMP

    paidAt: {
      type: Date,
      default: null,
    },

    // ORIGINAL SUBSCRIPTION PERIOD

    subscriptionStart: {
      type: Date,
      default: null,
    },

    subscriptionEnd: {
      type: Date,
      default: null,
    },
  },

  {
    timestamps: true,
  }
);

// ========================================
// PAYMENT MODE VALIDATION
// ========================================

paymentSchema.pre("validate", function () {
  // ASSIGN SERVER-CONTROLLED MODE TO NEW RECORDS

  if (
    this.isNew &&
    this.paymentMode === undefined
  ) {
    this.paymentMode = PAYMENT_MODE;
  }

  // PREVENT CROSS-ENVIRONMENT RECORD SAVES

  if (
    !isPaymentInCurrentMode(this.paymentMode)
  ) {
    throw new Error(
      "Payment environment mismatch."
    );
  }
});

// ========================================
// AUTOMATIC PAYMENT QUERY ISOLATION
// ========================================

paymentSchema.pre(
  [
    "find",
    "findOne",
    "countDocuments",
  ],

  function () {
    this.and([
      getPaymentModeFilter(),
    ]);
  }
);

// ========================================
// AGGREGATION AND PAYMENT TOTALS
// ========================================

paymentSchema.pre(
  "aggregate",

  function () {
    this.pipeline().unshift({
      $match: getPaymentModeFilter(),
    });
  }
);

// ========================================
// PAYMENT HISTORY INDEX
// ========================================

paymentSchema.index({
  user: 1,
  status: 1,
  paidAt: -1,
  _id: -1,
});

// ENVIRONMENT PAYMENT HISTORY INDEX

paymentSchema.index({
  paymentMode: 1,
  user: 1,
  status: 1,
  paidAt: -1,
  _id: -1,
});

// REFUND RECONCILIATION INDEX

paymentSchema.index({
  paymentMode: 1,
  status: 1,
  _id: -1,
});

const Payment = mongoose.model(
  "Payment",
  paymentSchema
);

export default Payment;