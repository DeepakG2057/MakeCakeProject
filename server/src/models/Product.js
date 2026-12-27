
import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    costPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: Number.isFinite,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isFinite,
    },

    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Stock must be a safe integer",
      },
    },

    lowStockThreshold: {
      type: Number,
      default: 5,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Threshold must be a safe integer",
      },
    },

    image: {
      type: String,
      default: "",
    },

    imagePublicId: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

// OPTIMIZE BUSINESS-SPECIFIC QUERIES
productSchema.index({
  user: 1,
  createdAt: -1,
});

productSchema.index({
  user: 1,
  stock: 1,
});

productSchema.index({
  imagePublicId: 1,
});

const Product = mongoose.model(
  "Product",
  productSchema
);

export default Product;
