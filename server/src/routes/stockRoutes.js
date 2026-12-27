
import express from "express";

import {
  stockIn,
  stockOut,
  getStockHistory,
  resetStockHistory,
} from "../controllers/stockController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import subscriptionMiddleware from "../middleware/subscriptionMiddleware.js";

const router = express.Router();

// STOCK IN — ACTIVE SUBSCRIPTION REQUIRED
router.post(
  "/in",
  authMiddleware,
  subscriptionMiddleware,
  stockIn
);

// STOCK OUT — ACTIVE SUBSCRIPTION REQUIRED
router.post(
  "/out",
  authMiddleware,
  subscriptionMiddleware,
  stockOut
);

// VIEW STOCK HISTORY — READ ACCESS
router.get(
  "/history",
  authMiddleware,
  getStockHistory
);

// RESET STOCK HISTORY — ACTIVE SUBSCRIPTION REQUIRED
router.delete(
  "/history/reset",
  authMiddleware,
  subscriptionMiddleware,
  resetStockHistory
);

export default router;
