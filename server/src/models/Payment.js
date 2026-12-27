
import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
      immutable: true,
    },

    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      maxlength: 100,
      match: /^order_[a-zA-Z0-9]+$/,
    },

    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      maxlength: 100,
      match: /^pay_[a-zA-Z0-9]+$/,
    },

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

    paidAt: {
      type: Date,
      default: null,
    },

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

// PAYMENT HISTORY INDEX
paymentSchema.index({
  user: 1,
  status: 1,
  paidAt: -1,
  _id: -1,
});

const Payment = mongoose.model(
  "Payment",
  paymentSchema
);

export default Payment;
