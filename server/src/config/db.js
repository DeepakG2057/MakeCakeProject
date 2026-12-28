import mongoose from "mongoose";

import {
  PAYMENT_MODE,
  IS_LIVE_PAYMENT,
  LIVE_DATABASE_NAME,
  validateRazorpayConfiguration,
} from "./paymentEnvironment.js";

// CONNECT TO DATABASE

const connectDB = async () => {
  validateRazorpayConfiguration();

  // SEPARATE DATABASE CONNECTION STRINGS

  const mongoURI = IS_LIVE_PAYMENT
    ? process.env.MONGO_LIVE_URI
    : process.env.MONGO_URI;

  if (
    typeof mongoURI !== "string" ||
    !mongoURI.trim()
  ) {
    throw new Error(
      "MongoDB configuration is missing."
    );
  }

  try {
    // CHECK DATABASE NAME BEFORE CONNECTION

    const client = new mongoose.mongo.MongoClient(
      mongoURI.trim()
    );

    const configuredDatabase =
      client.db().databaseName;

    await client.close();

    // LIVE MODE MUST USE PRODUCTION DATABASE

    if (
      IS_LIVE_PAYMENT &&
      configuredDatabase !== LIVE_DATABASE_NAME
    ) {
      throw new Error(
        "Invalid live database configuration."
      );
    }

    // TEST MODE CANNOT USE PRODUCTION DATABASE

    if (
      !IS_LIVE_PAYMENT &&
      configuredDatabase === LIVE_DATABASE_NAME
    ) {
      throw new Error(
        "Test mode cannot use production database."
      );
    }

    // CONNECT TO MONGODB

    await mongoose.connect(
      mongoURI.trim(),
      {
        serverSelectionTimeoutMS: 10000,
      }
    );

    // VERIFY CONNECTED DATABASE

    const connectedDatabase =
      mongoose.connection.name;

    if (
      connectedDatabase !== configuredDatabase
    ) {
      throw new Error(
        "Connected database mismatch."
      );
    }

    console.log(
      "MongoDB connected successfully."
    );

    console.log(
      `[database] ${PAYMENT_MODE.toUpperCase()} environment connected.`
    );

  } catch (error) {
    console.error(
      "MongoDB connection failed:",
      error.name || "UnknownError"
    );

    throw error;
  }
};

export default connectDB;