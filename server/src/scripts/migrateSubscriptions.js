
import mongoose from "mongoose";
import dotenv from "dotenv";

import User from "../models/User.js";
import Subscription from "../models/Subscription.js";

dotenv.config();

const DAY_MS = 24 * 60 * 60 * 1000;

const migrateSubscriptions = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully.");

    const users = await User.find().select("_id createdAt");

    let created = 0;
    let skipped = 0;
    let expired = 0;
    let invalid = 0;

    console.log(`Total users found: ${users.length}`);

    for (const user of users) {
      const existingSubscription =
        await Subscription.exists({
          user: user._id,
        });

      if (existingSubscription) {
        skipped++;
        continue;
      }

      if (
        !user.createdAt ||
        !Number.isFinite(new Date(user.createdAt).getTime())
      ) {
        invalid++;
        console.warn(`Invalid registration date: ${user._id}`);
        continue;
      }

      const trialStart = new Date(user.createdAt);

      const trialEnd = new Date(
        trialStart.getTime() + 14 * DAY_MS
      );

      const isExpired =
        trialEnd.getTime() <= Date.now();

      const result = await Subscription.updateOne(
        { user: user._id },
        {
          $setOnInsert: {
            user: user._id,
            plan: "trial",
            status: isExpired ? "expired" : "active",
            trialStart,
            trialEnd,
          },
        },
        {
          upsert: true,
          runValidators: true,
        }
      );

      if (result.upsertedCount === 1) {
        created++;

        if (isExpired) expired++;

        console.log(
          `Subscription created for ${user._id}`
        );
      } else {
        skipped++;
      }
    }

    console.log("\n===== MIGRATION COMPLETE =====");

    console.log(`Total users: ${users.length}`);
    console.log(`New subscriptions: ${created}`);
    console.log(`Existing subscriptions skipped: ${skipped}`);
    console.log(`Active trials created: ${created - expired}`);
    console.log(`Expired trials created: ${expired}`);
    console.log(`Invalid registration dates: ${invalid}`);

  } catch (error) {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

migrateSubscriptions();
