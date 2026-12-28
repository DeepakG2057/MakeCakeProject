import mongoose from "mongoose";

const connectDB = async () => {
  const mongoURI = process.env.MONGO_URI;

  if (
    typeof mongoURI !== "string" ||
    !mongoURI.trim()
  ) {
    throw new Error(
      "MongoDB configuration is missing."
    );
  }

  try {
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("MongoDB connected successfully.");

  } catch (error) {
    console.error(
      "MongoDB connection failed:",
      error.name || "UnknownError"
    );

    throw error;
  }
};

export default connectDB;