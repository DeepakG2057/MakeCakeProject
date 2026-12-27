
import express from "express";

import {
  createSale,
  getSales,
  getCustomers,
  getCustomerSales,
  getCustomerInsights,
  resetSales,
} from "../controllers/salesController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import subscriptionMiddleware from "../middleware/subscriptionMiddleware.js";

const router = express.Router();

// RESET SALES — ACTIVE SUBSCRIPTION REQUIRED
router.delete(
  "/reset",
  authMiddleware,
  subscriptionMiddleware,
  resetSales
);

// CREATE SALE — ACTIVE SUBSCRIPTION REQUIRED
router.post(
  "/",
  authMiddleware,
  subscriptionMiddleware,
  createSale
);

// GET SALES — READ ACCESS
router.get(
  "/",
  authMiddleware,
  getSales
);

// GET CUSTOMERS — READ ACCESS
router.get(
  "/customers",
  authMiddleware,
  getCustomers
);

// CUSTOMER INSIGHTS — READ ACCESS
router.get(
  "/customer-insights",
  authMiddleware,
  getCustomerInsights
);

// CUSTOMER PURCHASE HISTORY — READ ACCESS
router.get(
  "/customers/:customerKey",
  authMiddleware,
  getCustomerSales
);

export default router;
