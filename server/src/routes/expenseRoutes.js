
import express from "express";

import {
  createExpense,
  getExpenses,
  updateExpense,
  deleteExpense,
  getExpenseAnalytics,
} from "../controllers/expenseController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import subscriptionMiddleware from "../middleware/subscriptionMiddleware.js";

const router = express.Router();

// EXPENSE ANALYTICS — READ ACCESS
router.get(
  "/analytics",
  authMiddleware,
  getExpenseAnalytics
);

// CREATE EXPENSE — ACTIVE SUBSCRIPTION REQUIRED
router.post(
  "/",
  authMiddleware,
  subscriptionMiddleware,
  createExpense
);

// GET EXPENSES — READ ACCESS
router.get(
  "/",
  authMiddleware,
  getExpenses
);

// UPDATE EXPENSE — ACTIVE SUBSCRIPTION REQUIRED
router.put(
  "/:id",
  authMiddleware,
  subscriptionMiddleware,
  updateExpense
);

// DELETE EXPENSE — ACTIVE SUBSCRIPTION REQUIRED
router.delete(
  "/:id",
  authMiddleware,
  subscriptionMiddleware,
  deleteExpense
);

export default router;
