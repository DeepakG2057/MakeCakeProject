import "dotenv/config";
import http from "node:http";
import mongoose from "mongoose";
import connectDB from "./config/db.js";

const PORT = Number(process.env.PORT || 5000);

let server;
let refundWorker;
let isShuttingDown = false;

const shutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Shutting down...`);

  const forceShutdown = setTimeout(() => {
    console.error("Shutdown timed out.");
    process.exit(1);
  }, 10000);

  // Stop scheduling first. Drain HTTP and the current sync before disconnecting.
  const workerDone = refundWorker?.stop();
  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) return reject(error);
          resolve();
        });
      });
      console.log("HTTP server closed.");
    }
  } catch (error) {
    console.error("HTTP shutdown failed:", error.name);
    exitCode = 1;
  }

  try {
    await workerDone;
  } catch (error) {
    console.error("Refund worker shutdown failed:", error.name);
    exitCode = 1;
  }

  try {
    await mongoose.disconnect();
    console.log("MongoDB disconnected.");
  } catch (error) {
    console.error("MongoDB shutdown failed:", error.name);
    exitCode = 1;
  }

  clearTimeout(forceShutdown);
  if (exitCode === 0) console.log("BizUp server stopped safely.");
  process.exit(exitCode);
};

const startServer = async () => {
  try {
    if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
      throw new Error("Invalid server port.");
    }
    console.log("Connecting to MongoDB...");
    // VALIDATE JWT CONFIGURATION

    const secret = process.env.JWT_SECRET;

    if (
      !secret?.trim() ||
      (
        process.env.NODE_ENV === "production" &&
        Buffer.byteLength(secret.trim(), "utf8") < 32
      )
    ) {
      console.error("JWT_SECRET missing or too short.");

      throw new Error(
        "Invalid JWT configuration."
      );
    }

    await connectDB();
    const { default: app } = await import("./app.js");
    const { startRefundReconciliation } = await import(
      "./services/refundReconciliation.js"
    );
    if (isShuttingDown) return;
    server = http.createServer(app);
    server.on("error", (error) => {
      if (error.code === "EADDRINUSE") {
        console.error(`Port ${PORT} is already in use.`);
      } else {
        console.error("Server error:", error.code || error.name);
      }
      void shutdown("SERVER_ERROR", 1);
    });
    server.listen(PORT, "0.0.0.0", () => {
      if (isShuttingDown) return;
      console.log(`BizUp server running on port ${PORT}`);
      refundWorker = startRefundReconciliation();
    });
  } catch (error) {
    console.error("Server startup failed:", {
      name: error.name,
      code: error.code,
      location: error.stack
      ?.split("\n")
      .filter((line) => line.trim().startsWith("at "))
      .slice(0, 5),
    });
    await shutdown("STARTUP_FAILURE", 1);
  }
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
startServer();
