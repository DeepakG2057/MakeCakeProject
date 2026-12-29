
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import stockRoutes from "./routes/stockRoutes.js";
import salesRoutes from "./routes/salesRoutes.js";
import expenseRoutes from "./routes/expenseRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import webhookRoutes from "./routes/webhookRoutes.js";

import mongoose from "mongoose";

const app = express();

const isProduction =
  process.env.NODE_ENV === "production";

// TRUST RENDER REVERSE PROXY
if (isProduction) {
  app.set("trust proxy", 1);
}
// DISABLE EXPRESS IDENTIFICATION
app.disable("x-powered-by");

// SECURITY HEADERS
app.use(helmet());

// ALLOWED FRONTEND ORIGINS
const allowedOrigins = [
  process.env.CLIENT_URL,

  ...(!isProduction
    ? [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
      ]
    : []),
].filter(Boolean);

// ALLOW PRIVATE NETWORK IPs DURING DEVELOPMENT
const isLocalDevelopmentOrigin = (origin) => {
  if (isProduction || !origin) return false;

  try {
    const url = new URL(origin);

    if (
      url.protocol !== "http:" ||
      url.port !== "5173"
    ) {
      return false;
    }

    const hostname = url.hostname;

    return (
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname)
    );

  } catch {
    return false;
  }
};

// CORS CONFIGURATION
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isLocalDevelopmentOrigin(origin)
      ) {
        return callback(null, true);
      }

      const error = new Error("Not allowed by CORS");
      error.status = 403;

      return callback(error);
    },

    credentials: true,
  })
);

// RAZORPAY WEBHOOK ROUTES
// MUST BE BEFORE express.json()
app.use("/api/webhooks", webhookRoutes);

// PARSE JSON REQUESTS
app.use(
  express.json({
    limit: "100kb",
  })
);

// PARSE COOKIES
app.use(cookieParser());

// DATABASE READINESS CHECK

app.get("/ready", async (req, res) => {
  res.set("Cache-Control", "no-store");

  const db = mongoose.connection;

  if (db.readyState === 1 && db.db) {
    try {
      await db.db.command(
        { ping: 1 },
        { timeoutMS: 2000 }
      );

      return res.status(200).json({
        success: true,
        status: "ready",
      });

    } catch {
      // Never expose database error details
    }
  }

  return res.status(503).json({
    success: false,
    status: "unavailable",
  });
});

// HEALTH CHECK
app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    status: "ok",
  });
});

// GLOBAL API RATE LIMITING
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,

    limit: isProduction ? 300 : 5000,

    standardHeaders: true,
    legacyHeaders: false,

    message: {
      success: false,
      message: "Too many requests. Please try again later.",
    },
  })
);

// API ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/stock", stockRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/payments", paymentRoutes);

// BASIC TEST ROUTE
app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to BizUp API!",
  });
});

// UNKNOWN ROUTE HANDLER
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

// CENTRALIZED ERROR HANDLER
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  // REQUEST BODY TOO LARGE
  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large.",
    });
  }

  // INVALID JSON
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request.",
    });
  }

  // CORS REJECTION
  if (
    error.status === 403 &&
    error.message === "Not allowed by CORS"
  ) {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed.",
    });
  }

  // LOG ERROR WITHOUT EXPOSING SECRETS
  console.error(
    "Unhandled application error:",
    error.name || "UnknownError"
  );

  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
});

export default app;
