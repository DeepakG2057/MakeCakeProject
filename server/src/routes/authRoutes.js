import validator from "validator";
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import mongoose from "mongoose";
import Subscription from "../models/Subscription.js";
import cloudinary from "../config/cloudinary.js";
import subscriptionMiddleware from "../middleware/subscriptionMiddleware.js";
import crypto from "node:crypto";
import transporter from "../config/email.js";
import { rateLimit } from "express-rate-limit";

const router = express.Router();

// AUTHENTICATION INPUT LIMITS

const profileLimits = {
  businessName: 150,
  ownerName: 100,
  businessPhone: 20,
  businessAddress: 500,
  businessEmail: 254,
  businessTagline: 200,
};

// VALIDATE REQUEST BODY AND FIELD LENGTHS

function checkAuthBody(limits = {}) {
  return (req, res, next) => {
    const body = req.body;

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return res.status(400).json({
        success: false,
        message: "Expected a JSON object.",
      });
    }

    for (const [field, max] of Object.entries(limits)) {
      const value = body[field];

      if (value === undefined) continue;

      if (
        typeof value !== "string" ||
        Array.from(value.trim()).length > max
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid " + field +
            " (max " + max + " characters).",
        });
      }
    }

    return next();
  };
}

// ========================================
// RATE LIMITERS
// ========================================

// LOGIN RATE LIMITER
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,

  message: {
    success: false,
    message:
      "Too many login attempts. Try again after 15 minutes.",
  },
});

// REGISTRATION RATE LIMITER
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many registration attempts. Try again later.",
  },
});

// FORGOT PASSWORD RATE LIMITER
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many password reset requests. Try again later.",
  },
});

// RESET PASSWORD RATE LIMITER
const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many attempts. Try again later.",
  },
});

// ========================================
// BUSINESS PROFILE HELPERS
// ========================================

const businessProfileFields =
  "businessName ownerName businessPhone businessAddress businessEmail businessLogo businessLogoPublicId businessTagline";

const formatBusinessProfile = (user) => ({
  businessName: user.businessName || "",
  ownerName: user.ownerName || "",
  businessPhone: user.businessPhone || "",
  businessAddress: user.businessAddress || "",
  businessEmail: user.businessEmail || "",
  businessLogo: user.businessLogo || "",
  businessLogoPublicId: user.businessLogoPublicId || "",
  businessTagline: user.businessTagline || "",
});

// VERIFY BUSINESS LOGO
const verifyBusinessLogo = async (userId, publicId) => {
  const allowedPrefix = `bizup/${userId}/logos/`;

  if (
    typeof publicId !== "string" ||
    !publicId.startsWith(allowedPrefix)
  ) {
    throw new Error("Invalid business logo");
  }

  const resource = await cloudinary.api.resource(
    publicId,
    {
      resource_type: "image",
      type: "upload",
    }
  );

  if (
    resource.public_id !== publicId ||
    !resource.secure_url
  ) {
    throw new Error("Invalid business logo resource");
  }

  return {
    businessLogo: resource.secure_url,
    businessLogoPublicId: resource.public_id,
  };
};

// DELETE OLD BUSINESS LOGO
const deleteBusinessLogo = async (userId, publicId) => {
  if (
    !publicId ||
    typeof publicId !== "string" ||
    !publicId.startsWith(`bizup/${userId}/logos/`)
  ) {
    return;
  }

  try {
    const logoInUse = await User.exists({
      businessLogoPublicId: publicId,
    });

    if (logoInUse) return;

    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });

  } catch (error) {
    console.error("Old logo cleanup error:", error?.name || "UnknownError");
  }
};

// ========================================
// REGISTER
// ========================================

router.post(
  "/register",
  registerLimiter,
  checkAuthBody({ name: 100, email: 254 }),
  async (req, res) => {
    let session;

    try {
      const { name, email, password } = req.body;

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string" ||
        !name.trim() ||
        !email.trim() ||
        !password
      ) {
        return res.status(400).json({
          success: false,
          message: "All fields are required",
        });
      }

      if (
        password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Password must be at least 8 characters and at most 72 bytes",
        });
      }

      const normalizedEmail =
        email.trim().toLowerCase();

      if (!validator.isEmail(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Invalid email address",
        });
      }

      const existingUser = await User.findOne({
        email: normalizedEmail,
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email already registered",
        });
      }

      const hashedPassword = await bcrypt.hash(
        password,
        12
      );

      session = await mongoose.startSession();

      let user;
      let subscription;
      let token;

      await session.withTransaction(async () => {

        // CREATE USER
        const createdUsers = await User.create(
          [
            {
              name: name.trim(),
              email: normalizedEmail,
              password: hashedPassword,
              tokenVersion: 0,
            },
          ],
          { session }
        );

        user = createdUsers[0];

        // CREATE 14-DAY FREE TRIAL
        const trialStart = new Date();

        const trialEnd = new Date(
          trialStart.getTime() +
            14 * 24 * 60 * 60 * 1000
        );

        const createdSubscriptions =
          await Subscription.create(
            [
              {
                user: user._id,
                plan: "trial",
                status: "active",
                trialStart,
                trialEnd,
              },
            ],
            { session }
          );

        subscription = createdSubscriptions[0];

        // GENERATE JWT
        token = jwt.sign(
          {
            userId: user._id,
            tokenVersion: user.tokenVersion ?? 0,
          },
          process.env.JWT_SECRET,
          { expiresIn: "7d" }
        );
      });

      return res.status(201).json({
        success: true,
        message:
          "Account created! Your 14-day free trial has started.",

        token,

        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },

        subscription: {
          plan: subscription.plan,
          status: subscription.status,
          trialStart: subscription.trialStart,
          trialEnd: subscription.trialEnd,
        },
      });

    } catch (error) {
      console.error("Registration error:", error?.name || "UnknownError");

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "Email already registered",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Registration failed",
      });

    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }
);

// ========================================
// LOGIN
// ========================================

router.post(
  "/login",
  loginLimiter,
  checkAuthBody(),
  async (req, res) => {
    try {
      const { email, password } = req.body;

      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email.trim() ||
        !password
      ) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required",
        });
      }

      const normalizedEmail =
        email.trim().toLowerCase();

      if (!validator.isEmail(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Invalid email address",
        });
      }

      // ENFORCE BCRYPT INPUT LIMIT

      if (Buffer.byteLength(password, "utf8") > 72) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      const user = await User.findOne({
        email: normalizedEmail,
      }).select("+password");

      const dummyHash =
        "$2b$12$MLgKVk0YaACiriI2oUBIt.TkN9BrOESg68Qt3UWz7CwtsBfVLrB/6";

      const passwordHash = user
        ? user.password
        : dummyHash;

      const isPasswordCorrect = await bcrypt.compare(
        password,
        passwordHash
      );

      if (!user || !isPasswordCorrect) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      // GENERATE JWT WITH VERSION
      const token = jwt.sign(
        {
          userId: user._id,
          tokenVersion: user.tokenVersion ?? 0,
        },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      return res.status(200).json({
        success: true,
        message: "Login successful",

        token,

        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      });

    } catch (error) {
      console.error("Login error:", error?.name || "UnknownError");

      return res.status(500).json({
        success: false,
        message: "Login failed",
      });
    }
  }
);

// ========================================
// FORGOT PASSWORD
// ========================================

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  checkAuthBody(),
  async (req, res) => {
    try {
      const { email } = req.body;

      if (
        typeof email !== "string" ||
        !email.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Email is required",
        });
      }

      const normalizedEmail =
        email.trim().toLowerCase();

      if (!validator.isEmail(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Invalid email address",
        });
      }

      const genericResponse = {
        success: true,
        message:
          "If an account exists with this email, a password reset link will be sent.",
      };

      const user = await User.findOne({
        email: normalizedEmail,
      });

      if (!user) {
        return res.status(200).json(genericResponse);
      }

      // GENERATE RESET TOKEN
      const resetToken = crypto
        .randomBytes(32)
        .toString("hex");

      // HASH RESET TOKEN
      const hashedToken = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

      const resetURL =
        `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

      // SAVE TOKEN AND EXPIRY
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            passwordResetToken: hashedToken,

            passwordResetExpires: new Date(
              Date.now() + 15 * 60 * 1000
            ),
          },
        }
      );

      // SEND EMAIL
      try {
        await transporter.sendMail({
          from: `"BizUp" <${process.env.EMAIL_USER}>`,

          to: user.email,

          subject: "Reset your BizUp password",

          text: `
Reset your password using this link:

${resetURL}

This link expires in 15 minutes.

If you did not request a password reset,
you can safely ignore this email.
          `,

          html: `
            <div style="
              font-family: Arial, sans-serif;
              max-width: 500px;
              margin: auto;
              padding: 30px;
            ">

              <h1 style="color: #2563eb;">
                BizUp
              </h1>

              <h2>Reset your password</h2>

              <p>
                We received a request to reset
                your BizUp account password.
              </p>

              <p>
                Click the button below to create
                a new password.
              </p>

              <a
                href="${resetURL}"
                style="
                  display: inline-block;
                  background: #2563eb;
                  color: white;
                  padding: 14px 24px;
                  text-decoration: none;
                  border-radius: 8px;
                "
              >
                Reset Password
              </a>

              <p>
                This link will expire in 15 minutes.
              </p>

              <p>
                If you did not request a password reset,
                you can safely ignore this email.
              </p>

              <hr style="
                border: 0;
                border-top: 1px solid #ddd;
              " />

              <p style="
                color: #777;
                font-size: 12px;
              ">
                BizUp &mdash; Business Management Made Simple
              </p>

            </div>
          `,
        });

      } catch (emailError) {

        // REMOVE TOKEN IF EMAIL DELIVERY FAILS
        await User.updateOne(
          {
            _id: user._id,
            passwordResetToken: hashedToken,
          },
          {
            $unset: {
              passwordResetToken: 1,
              passwordResetExpires: 1,
            },
          }
        );

        console.error(
          "Password reset email delivery failed:",
          emailError.code || "SMTP_ERROR"
        );
      }

      return res.status(200).json(genericResponse);

    } catch (error) {
      console.error("Forgot password error:", error.name);

      return res.status(500).json({
        success: false,
        message:
          "Unable to process request. Try again later.",
      });
    }
  }
);

// ========================================
// RESET PASSWORD
// ========================================

router.post(
  "/reset-password",
  resetPasswordLimiter,
  checkAuthBody(),
  async (req, res) => {
    try {
      const { token, password } = req.body;

      // VALIDATE INPUT
      if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/.test(token) ||
        typeof password !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid token or password",
        });
      }

      // VALIDATE PASSWORD
      if (
        password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Password must be at least 8 characters and at most 72 bytes",
        });
      }

      // HASH RECEIVED TOKEN
      const hashedToken = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

      // FIND VALID RESET TOKEN
      const user = await User.findOne({
        passwordResetToken: hashedToken,

        passwordResetExpires: {
          $gt: new Date(),
        },
      }).select("_id");

      if (!user) {
        return res.status(400).json({
          success: false,
          message: "Invalid or expired password reset link",
        });
      }

      // HASH NEW PASSWORD
      const hashedPassword = await bcrypt.hash(
        password,
        12
      );

      // UPDATE PASSWORD AND INVALIDATE OLD SESSIONS
      const updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,

          passwordResetToken: hashedToken,

          passwordResetExpires: {
            $gt: new Date(),
          },
        },
        {
          $set: {
            password: hashedPassword,
          },

          $inc: {
            tokenVersion: 1,
          },

          $unset: {
            passwordResetToken: 1,
            passwordResetExpires: 1,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      ).select("_id");

      if (!updatedUser) {
        return res.status(400).json({
          success: false,
          message: "Invalid or expired password reset link",
        });
      }

      return res.status(200).json({
        success: true,
        message:
          "Password reset successfully. Please log in.",
      });

    } catch (error) {
      console.error("Reset password error:", error.name);

      return res.status(500).json({
        success: false,
        message:
          "Unable to reset password. Try again later.",
      });
    }
  }
);

// ========================================
// GET CURRENT USER
// ========================================

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .select("_id name email createdAt updatedAt " + businessProfileFields);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });

  } catch (error) {
    console.error("Profile error:", error?.name || "UnknownError");

    return res.status(500).json({
      success: false,
      message: "Could not fetch profile",
    });
  }
});

// ========================================
// GET BUSINESS PROFILE
// ========================================

router.get(
  "/business-profile",
  authMiddleware,
  async (req, res) => {
    try {
      const user = await User.findById(req.userId)
        .select(businessProfileFields);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      return res.status(200).json({
        success: true,

        businessProfile: formatBusinessProfile(user),
      });

    } catch (error) {
      console.error("Business profile fetch error:", error?.name || "UnknownError");

      return res.status(500).json({
        success: false,
        message: "Could not fetch business profile",
      });
    }
  }
);

// ========================================
// UPDATE BUSINESS PROFILE
// ========================================

router.put(
  "/business-profile",
  authMiddleware,
  subscriptionMiddleware,
  checkAuthBody(profileLimits),
  async (req, res) => {
    try {
      const existingUser = await User.findById(req.userId)
        .select(businessProfileFields);

      if (!existingUser) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const allowedFields = [
        "businessName",
        "ownerName",
        "businessPhone",
        "businessAddress",
        "businessEmail",
        "businessTagline",
      ];

      const updates = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {

          if (typeof req.body[field] !== "string") {
            return res.status(400).json({
              success: false,
              message: `Invalid value for ${field}`,
            });
          }

          updates[field] = req.body[field].trim();
        }
      }

      if (updates.businessEmail) {
        updates.businessEmail =
          updates.businessEmail.toLowerCase();

        if (!validator.isEmail(updates.businessEmail)) {
          return res.status(400).json({
            success: false,
            message: "Invalid business email address",
          });
        }
      }

      const {
        businessLogoPublicId,
        removeLogo,
      } = req.body;

      const oldLogoPublicId =
        existingUser.businessLogoPublicId || "";

      if (
        businessLogoPublicId !== undefined &&
        typeof businessLogoPublicId !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid business logo ID",
        });
      }

      if (
        removeLogo !== undefined &&
        typeof removeLogo !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid remove logo value",
        });
      }

      // REMOVE EXISTING LOGO
      if (removeLogo === true) {

        updates.businessLogo = "";
        updates.businessLogoPublicId = "";

      }

      // VERIFY NEW LOGO
      else if (
        businessLogoPublicId &&
        businessLogoPublicId !== oldLogoPublicId
      ) {
        try {
          const logoData = await verifyBusinessLogo(
            req.userId,
            businessLogoPublicId
          );

          updates.businessLogo =
            logoData.businessLogo;

          updates.businessLogoPublicId =
            logoData.businessLogoPublicId;

        } catch (error) {
          console.error("Logo verification error:", error?.name || "UnknownError");

          return res.status(400).json({
            success: false,
            message:
              "Unable to verify uploaded business logo",
          });
        }
      }

      // UPDATE BUSINESS PROFILE
      const user = await User.findByIdAndUpdate(
        req.userId,
        {
          $set: updates,
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      ).select(businessProfileFields);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      // CLEAN UP OLD LOGO
      if (
        oldLogoPublicId &&
        oldLogoPublicId !== user.businessLogoPublicId
      ) {
        await deleteBusinessLogo(
          req.userId,
          oldLogoPublicId
        );
      }

      return res.status(200).json({
        success: true,
        message:
          "Business profile updated successfully!",

        businessProfile: formatBusinessProfile(user),
      });

    } catch (error) {
      console.error("Business profile update error:", error?.name || "UnknownError");

      return res.status(500).json({
        success: false,
        message:
          "Could not update business profile",
      });
    }
  }
);

export default router;


