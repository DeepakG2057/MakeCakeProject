
import express from "express";

import {
  handleRazorpayWebhook,
} from "../controllers/webhookController.js";

const router = express.Router();

router.post(
  "/razorpay",

  express.raw({
    type: "application/json",
    limit: "100kb",
    inflate: false,
  }),

  handleRazorpayWebhook
);

export default router;
