
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    // PASSWORD RESET
    passwordResetToken: {
      type: String,
      select: false,
    },

    passwordResetExpires: {
      type: Date,
      select: false,
    },
    // JWT SESSION VERSION
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Business Profile
    businessName: {
      type: String,
      trim: true,
      default: "",
    },

    ownerName: {
      type: String,
      trim: true,
      default: "",
    },

    businessPhone: {
      type: String,
      trim: true,
      default: "",
    },

    businessAddress: {
      type: String,
      trim: true,
      default: "",
    },

    businessEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },

    // Business Logo URL
    businessLogo: {
      type: String,
      default: "",
    },

    // Cloudinary Logo Public ID
    businessLogoPublicId: {
      type: String,
      default: "",
    },

    businessTagline: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export default User;