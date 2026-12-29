import mongoose from "mongoose";

const saleSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    customerName: {
      maxlength: 150,
      type: String,
      trim: true,
      default: "Walk-in Customer",
    },

    customerPhone: {
      maxlength: 30,
      type: String,
      trim: true,
      default: "",
    },

    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },

        name: {
          type: String,
          required: true,
          trim: true,
        },

        quantity: {
          type: Number,
          required: true,
          min: 1,
          validate: Number.isSafeInteger,
        },

        price: {
          type: Number,
          required: true,
          min: 0,
          validate: Number.isFinite,
        },

        costPrice: {
          type: Number,
          required: true,
          min: 0,
          validate: Number.isFinite,
        },

        subtotal: {
          type: Number,
          required: true,
          min: 0,
          validate: Number.isFinite,
        },
      },
    ],

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isFinite,
    },

    paymentMethod: {
      enum: ["Cash", "UPI", "Card"],
      type: String,
      default: "Cash",
      trim: true,
    },

    notes: {
      maxlength: 2000,
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

saleSchema.index({ user: 1, "items.product": 1 });
saleSchema.index({ user: 1, createdAt: -1 });

const Sale = mongoose.model("Sale", saleSchema);

export default Sale;