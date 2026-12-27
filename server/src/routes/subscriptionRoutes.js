
import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  getSubscriptionStatus,
} from "../controllers/subscriptionController.js";

const router = express.Router();

// Get current subscription status
router.get(
  "/status",
  authMiddleware,
  getSubscriptionStatus
);

export default router;
