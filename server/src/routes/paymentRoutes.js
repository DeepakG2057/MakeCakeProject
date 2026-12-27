import express from "express";
import { rateLimit } from "express-rate-limit";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  createOrder,
  verifyPayment,
  getPaymentHistory,
} from "../controllers/paymentController.js";

import {
  getPendingOrders,
  reconcilePayment,
} from "../controllers/paymentRecoveryController.js";

const router = express.Router();

const createOrderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.userId),

  message: {
    success: false,
    message: "Too many payment attempts.",
  },
});

const verifyPaymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.userId),

  message: {
    success: false,
    message: "Too many verification attempts.",
  },
});

router.post(
  "/create-order",
  authMiddleware,
  createOrderLimiter,
  createOrder
);

router.post(
  "/verify",
  authMiddleware,
  verifyPaymentLimiter,
  verifyPayment
);

router.get(
  "/history",
  authMiddleware,
  getPaymentHistory
);

// NEW PAYMENT RECOVERY ROUTES

router.get(
  "/pending",
  authMiddleware,
  getPendingOrders
);

router.post(
  "/reconcile",
  authMiddleware,
  verifyPaymentLimiter,
  reconcilePayment
);

export default router;