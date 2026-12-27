import mongoose from "mongoose";

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(
      process.env.MONGO_URI,
      {
        serverSelectionTimeoutMS: 10000,
      }
    );

    console.log(
      `MongoDB connected: ${conn.connection.host}`
    );

  } catch (error) {
    console.error("MongoDB connection failed:");
    console.dir(error, { depth: 4 });

    process.exit(1);
  }
};

export default connectDB;