import { writeOnce, WriteError } from "../services/writeOnce.js";

import mongoose from "mongoose";
import Expense from "../models/Expense.js";

const allowedCategories = [
  "Electricity",
  "Rent",
  "Salary",
  "Marketing",
  "Other",
];

class ExpenseError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// ==========================================
// VALIDATE EXPENSE ID
// ==========================================

const validateExpenseId = (id) => {
  if (
    typeof id !== "string" ||
    !mongoose.isObjectIdOrHexString(id)
  ) {
    throw new ExpenseError("Invalid expense ID.");
  }
};

// ==========================================
// VALIDATE EXPENSE INPUT
// ==========================================

const validateExpenseInput = (
  body,
  isUpdate = false
) => {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw new ExpenseError("Invalid expense data.");
  }

  const {
    title,
    amount,
    category,
    date,
    notes,
  } = body;

  const updates = {};

  // VALIDATE TITLE
  if (!isUpdate || title !== undefined) {
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 150
    ) {
      throw new ExpenseError(
        "Title must contain 1 to 150 characters."
      );
    }

    updates.title = title.trim();
  }

  // VALIDATE AMOUNT
  if (!isUpdate || amount !== undefined) {
    const validType =
      typeof amount === "number" ||
      (
        typeof amount === "string" &&
        /^\d+(?:\.\d{1,2})?$/.test(amount.trim())
      );

    if (!validType) {
      throw new ExpenseError(
        "Invalid expense amount."
      );
    }

    const numericAmount = Number(amount);
    const paise = Math.round(numericAmount * 100);

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      !Number.isSafeInteger(paise) ||
      paise <= 0 ||
      numericAmount !== paise / 100
    ) {
      throw new ExpenseError(
        "Amount must be positive with up to two decimal places."
      );
    }

    if (typeof amount === "string") {
      const [whole, fraction = ""] = amount.trim().split(".");
      const exact = whole.replace(/^0+/, "") + fraction.padEnd(2, "0");
      if (exact.replace(/^0+/, "") !== String(paise)) {
        throw new ExpenseError("Amount cannot be represented exactly.");
      }
    }
    updates.amount = paise / 100;
  }

  // VALIDATE CATEGORY
  if (!isUpdate || category !== undefined) {
    if (!allowedCategories.includes(category)) {
      throw new ExpenseError(
        "Invalid expense category."
      );
    }

    updates.category = category;
  }

  // VALIDATE DATE
  if (date !== undefined) {
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      throw new ExpenseError(
        "Date must use YYYY-MM-DD format."
      );
    }

    const parsedDate = new Date(
      `${date}T00:00:00.000Z`
    );

    if (
      !Number.isFinite(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date
    ) {
      throw new ExpenseError(
        "Invalid expense date."
      );
    }

    updates.date = parsedDate;

  } else if (!isUpdate) {
    const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    updates.date = new Date(day + "T00:00:00.000Z");
  }

  // VALIDATE NOTES
  if (notes !== undefined) {
    if (
      typeof notes !== "string" ||
      notes.length > 2000
    ) {
      throw new ExpenseError(
        "Notes must not exceed 2000 characters."
      );
    }

    updates.notes = notes.trim();
  }

  return updates;
};

// ==========================================
// SHARED ERROR HANDLER
// ==========================================

const handleExpenseError = (
  res,
  error,
  message
) => {
  if (error instanceof ExpenseError || error instanceof WriteError) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: "Invalid expense data.",
    });
  }

  console.error(message, error.name);

  return res.status(500).json({
    success: false,
    message,
  });
};

// ==========================================
// CREATE EXPENSE
// ==========================================

export const createExpense = async (req, res) => {
  try {
    const data = validateExpenseInput(req.body);

    const session = await mongoose.startSession();
    let result;
    try {
      result = await writeOnce(req, "expense", session, async () => {
        const [created] = await Expense.create(
          [{ ...data, user: req.userId }], { session }
        );
        return created;
      });
    } finally {
      await session.endSession();
    }
    const expense = result.doc ?? await Expense.findOne({
      _id: result.id, user: req.userId,
    });
    if (!expense) throw new ExpenseError("Expense already processed and deleted. Refresh your history.", 409);
    return res.status(result.replay ? 200 : 201).json({
      replay: result.replay,
      success: true,
      message: "Expense added successfully!",
      expense,
    });

  } catch (error) {
    return handleExpenseError(
      res,
      error,
      "Unable to create expense."
    );
  }
};

// ==========================================
// GET ALL EXPENSES
// ==========================================

export const getExpenses = async (req, res) => {
  try {
    const expenses = await Expense.find({
      user: req.userId,
    }).sort({
      date: -1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: expenses.length,
      expenses,
    });

  } catch (error) {
    return handleExpenseError(
      res,
      error,
      "Unable to fetch expenses."
    );
  }
};

// ==========================================
// UPDATE EXPENSE
// ==========================================

export const updateExpense = async (req, res) => {
  try {
    validateExpenseId(req.params.id);

    const updates = validateExpenseInput(
      req.body,
      true
    );

    if (Object.keys(updates).length === 0) {
      throw new ExpenseError(
        "No valid expense fields provided."
      );
    }

    const expense = await Expense.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.userId,
        category: { $in: allowedCategories },
      },
      {
        $set: updates,
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!expense) {
      throw new ExpenseError(
        "Expense not found.",
        404
      );
    }

    return res.status(200).json({
      success: true,
      message: "Expense updated successfully!",
      expense,
    });

  } catch (error) {
    return handleExpenseError(
      res,
      error,
      "Unable to update expense."
    );
  }
};

// ==========================================
// DELETE EXPENSE
// ==========================================

export const deleteExpense = async (req, res) => {
  try {
    validateExpenseId(req.params.id);

    const expense = await Expense.findOneAndDelete({
      _id: req.params.id,
      user: req.userId,
    });

    if (!expense) {
      throw new ExpenseError(
        "Expense not found.",
        404
      );
    }

    return res.status(200).json({
      success: true,
      message: "Expense deleted successfully!",
    });

  } catch (error) {
    return handleExpenseError(
      res,
      error,
      "Unable to delete expense."
    );
  }
};

// ==========================================
// GET EXPENSE ANALYTICS
// ==========================================

export const getExpenseAnalytics = async (
  req,
  res
) => {
  try {
    const categoryExpenses = await Expense.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(
            req.userId
          ),
          category: {
            $in: allowedCategories,
          },
        },
      },
      {
        $group: {
          _id: "$category",
          totalAmount: {
            $sum: { $toDecimal: { $toLong: { $round: [
              { $multiply: ["$amount", 100] }, 0
            ] } } },
          },
          totalRecords: {
            $sum: 1,
          },
        },
      },
      {
        $sort: {
          totalAmount: -1,
        },
      },
    ]);

    let totalPaise = 0;
    for (const item of categoryExpenses) {
      const paise = Number(item.totalAmount.toString());
      if (!Number.isSafeInteger(paise) || paise < 0 ||
          !Number.isSafeInteger(totalPaise + paise)) {
        throw new ExpenseError("Expense total exceeds supported precision.", 422);
      }
      item.paise = paise;
      totalPaise += paise;
    }
    const totalExpenses = totalPaise / 100;
    const analytics = categoryExpenses.map(item => ({
      category: item._id,
      totalAmount: item.paise / 100,
      totalRecords: item.totalRecords,
      percentage: totalPaise ? Number((100 * item.paise / totalPaise).toFixed(2)) : 0,
    }));

    return res.status(200).json({
      success: true,
      totalExpenses,
      totalCategories: analytics.length,
      categoryExpenses: analytics,
    });

  } catch (error) {
    return handleExpenseError(
      res,
      error,
      "Unable to generate expense analytics."
    );
  }
};
