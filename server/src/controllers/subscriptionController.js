
import Subscription from "../models/Subscription.js";
import User from "../models/User.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const TRIAL_DAYS = 14;

export const getSubscriptionStatus = async (req, res) => {
  try {
    const userId = req.userId;

    // FETCH USER AND ORIGINAL REGISTRATION DATE
    const user = await User.findById(userId)
      .select("_id createdAt");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // FIND EXISTING SUBSCRIPTION
    let subscription = await Subscription.findOne({
      user: userId,
    });

    // INITIALIZE MISSING SUBSCRIPTION
    if (!subscription) {

      // VALIDATE ORIGINAL REGISTRATION DATE
      if (
        !user.createdAt ||
        !Number.isFinite(
          new Date(user.createdAt).getTime()
        )
      ) {
        return res.status(500).json({
          success: false,
          message: "Invalid user registration date",
        });
      }

      // USE ORIGINAL REGISTRATION DATE
      const trialStart = new Date(user.createdAt);

      const trialEnd = new Date(
        trialStart.getTime() + TRIAL_DAYS * DAY_MS
      );

      // CHECK WHETHER TRIAL HAS ALREADY EXPIRED
      const trialExpired =
        trialEnd.getTime() <= Date.now();

      subscription = await Subscription.findOneAndUpdate(
        { user: userId },
        {
          $setOnInsert: {
            user: userId,
            plan: "trial",
            status: trialExpired
              ? "expired"
              : "active",
            trialStart,
            trialEnd,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
        }
      );
    }

    // CURRENT SERVER TIME
    const now = new Date();

    // DETERMINE EXPIRY DATE
    const expiryDate =
      subscription.plan === "trial"
        ? subscription.trialEnd
        : subscription.currentPeriodEnd;

    const expiryTime = expiryDate
      ? new Date(expiryDate).getTime()
      : NaN;

    const hasValidExpiry =
      Number.isFinite(expiryTime);

    // CALCULATE REMAINING DAYS
    const remainingDays = hasValidExpiry
      ? Math.max(
          0,
          Math.ceil(
            (expiryTime - now.getTime()) / DAY_MS
          )
        )
      : 0;

    // CHECK EXPIRY
    const hasExpired =
      !hasValidExpiry ||
      now.getTime() >= expiryTime;

    // CHECK ACTIVE STATUS
    const isActive =
      subscription.status === "active" &&
      !hasExpired;

    // DETERMINE EFFECTIVE STATUS
    const effectiveStatus =
      subscription.status === "active" &&
      hasExpired
        ? "expired"
        : subscription.status;

    // RETURN SUBSCRIPTION DETAILS
    return res.status(200).json({
      success: true,
      subscription: {
        plan: subscription.plan,
        status: effectiveStatus,

        trialStart: subscription.trialStart,
        trialEnd: subscription.trialEnd,

        currentPeriodStart:
          subscription.currentPeriodStart,

        currentPeriodEnd:
          subscription.currentPeriodEnd,

        expiryDate,
        remainingDays,
        isActive,
        canWrite: isActive,
      },
    });

  } catch (error) {
    console.error(
      "Subscription status error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch subscription status",
    });
  }
};
