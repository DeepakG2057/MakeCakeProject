
import mongoose from "mongoose";

const stockTransactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    type: {
      type: String,
      enum: ["IN", "OUT"],
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    previousStock: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    newStock: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    productName: { type: String, trim: true },
    reason: {
      maxlength: 500,
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

  stockTransactionSchema.index({ user: 1, createdAt: -1, _id: -1 });
  stockTransactionSchema.pre("validate", function () {
    const change = this.type === "IN" ? this.quantity : -this.quantity;
    if (this.previousStock + change !== this.newStock)
      this.invalidate("newStock", "Stock movement does not balance.");
  });

const StockTransaction = mongoose.model(
  "StockTransaction",
  stockTransactionSchema
);

export default StockTransaction;
