
import express from "express";
import { rateLimit } from "express-rate-limit";
import authMiddleware from "../middleware/authMiddleware.js";
import subscriptionMiddleware from "../middleware/subscriptionMiddleware.js";
import uploadMiddleware from "../middleware/uploadMiddleware.js";
import { uploadImage } from "../controllers/uploadController.js";

const router = express.Router();

// USER-BASED RATE LIMIT
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,

  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) => String(req.userId),

  message: {
    success: false,
    message:
      "Too many image uploads. Please try again later.",
  },
});

// CONCURRENT UPLOAD PROTECTION
const activeUsers = new Set();

const MAX_CONCURRENT_UPLOADS = 3;

const limitConcurrentUploads = (req, res, next) => {
  const userId = String(req.userId);

  if (
    activeUsers.has(userId) ||
    activeUsers.size >= MAX_CONCURRENT_UPLOADS
  ) {
    return res.status(429).json({
      success: false,
      message:
        "Another upload is in progress. Please try again shortly.",
    });
  }

  activeUsers.add(userId);

  let released = false;

  const release = () => {
    if (released) return;

    released = true;
    activeUsers.delete(userId);
  };

  res.once("finish", release);
  res.once("close", release);

  return next();
};

// IMAGE UPLOAD
router.post(
  "/image",
  authMiddleware,
  uploadLimiter,
  subscriptionMiddleware,
  limitConcurrentUploads,
  uploadMiddleware,
  uploadImage
);

export default router;
