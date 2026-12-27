
import mongoose from "mongoose";

const expenseSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01,

      validate: {
        validator: (value) => {
          const paise = Math.round(value * 100);

          return (
            Number.isFinite(value) &&
            Number.isSafeInteger(paise) &&
            value === paise / 100
          );
        },

        message: "Invalid expense amount.",
      },
    },

    category: {
      type: String,
      required: true,

      // Legacy categories retained
      // for historical records.
      enum: [
        "Ingredients",
        "Packaging",
        "Electricity",
        "Rent",
        "Salary",
        "Marketing",
        "Other",
      ],
    },

    date: {
      type: Date,
      required: true,
      default: Date.now,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
  }
);

// OPTIMIZE EXPENSE LIST QUERIES
expenseSchema.index({
  user: 1,
  date: -1,
  createdAt: -1,
});

// OPTIMIZE CATEGORY ANALYTICS
expenseSchema.index({
  user: 1,
  category: 1,
});

const Expense = mongoose.model(
  "Expense",
  expenseSchema
);

export default Expense;
