
import Subscription from "../models/Subscription.js";

const subscriptionMiddleware = async (
  req,
  res,
  next
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access",
      });
    }

    const subscription = await Subscription.findOne({
      user: req.userId,
    })
      .select(
        "plan status trialEnd currentPeriodEnd"
      )
      .lean();

    if (!subscription) {
      return res.status(403).json({
        success: false,
        code: "SUBSCRIPTION_REQUIRED",
        message:
          "An active subscription is required.",
      });
    }

    let expiryDate;

    if (subscription.plan === "trial") {
      expiryDate = subscription.trialEnd;

    } else if (subscription.plan === "pro") {
      expiryDate =
        subscription.currentPeriodEnd;

    } else {
      return res.status(403).json({
        success: false,
        code: "SUBSCRIPTION_REQUIRED",
        message: "Invalid subscription plan.",
      });
    }

    const expiryTime = expiryDate
      ? new Date(expiryDate).getTime()
      : NaN;

    const isActive =
      subscription.status === "active" &&
      Number.isFinite(expiryTime) &&
      expiryTime > Date.now();

    if (!isActive) {
      return res.status(403).json({
        success: false,
        code: "SUBSCRIPTION_EXPIRED",
        message:
          "Your subscription is inactive or expired. Please renew to continue managing your business.",
      });
    }

    return next();

  } catch (error) {
    console.error(
      "Subscription middleware error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to verify subscription.",
    });
  }
};

export default subscriptionMiddleware;
