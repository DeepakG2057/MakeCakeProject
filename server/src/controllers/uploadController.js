
import cloudinary from "../config/cloudinary.js";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

const MAX_PIXELS = 16_000_000;

const allowedFormats = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};

// CHECK IMAGE FILE SIGNATURE
const detectImageFormat = (buffer) => {
  if (buffer.length < 12) return null;

  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpeg";
  }

  if (
    buffer.subarray(0, 8).equals(
      Buffer.from([
        137, 80, 78, 71, 13, 10, 26, 10,
      ])
    )
  ) {
    return "png";
  }

  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }

  return null;
};

export const uploadImage = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No image selected.",
      });
    }

    const { type } = req.body || {};

    if (Object.keys(req.body || {}).length !== 1 || !["product", "logo"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid image upload type.",
      });
    }

    // VALIDATE ACTUAL FILE CONTENT
    const detectedFormat = detectImageFormat(
      req.file.buffer
    );

    if (
      !detectedFormat ||
      detectedFormat !== allowedFormats[req.file.mimetype]
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or unsupported image file.",
      });
    }

    let processedImage;

    try {
      const image = sharp(req.file.buffer, {
        limitInputPixels: MAX_PIXELS,
        failOn: "warning",
      });

      const metadata = await image.metadata();

      if (
        metadata.format !== detectedFormat ||
        !metadata.width ||
        !metadata.height ||
        metadata.width * metadata.height > MAX_PIXELS ||
        (metadata.pages || 1) > 1
      ) {
        return res.status(400).json({
          success: false,
          message: "Unsupported image dimensions or format.",
        });
      }

      const maxSize = type === "logo" ? 500 : 1000;

      // DECODE, RESIZE AND REMOVE METADATA
      processedImage = await image
        .rotate()
        .resize({
          width: maxSize,
          height: maxSize,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({
          quality: 85,
        })
        .toBuffer();

    } catch {
      return res.status(400).json({
        success: false,
        message:
          "Image is corrupted, unsupported or too large.",
      });
    }

    if (res.destroyed) return;

    // GENERATE USER-SPECIFIC CLOUDINARY ID
    const folder =
      type === "logo" ? "logos" : "products";

    const publicId =
      `bizup/${req.userId}/${folder}/${randomUUID()}`;

    // UPLOAD PROCESSED IMAGE ONLY
    const result = await new Promise((resolve, reject) => {
      const uploadStream =
        cloudinary.uploader.upload_stream(
          {
            public_id: publicId,
            resource_type: "image",
            allowed_formats: ["webp"],
            overwrite: false,
            timeout: 25000,
          },

          (error, result) => {
            if (error) {
              return reject(error);
            }

            resolve(result);
          }
        );

      uploadStream.once("error", reject);

      uploadStream.end(processedImage);
    });

    if (
      !result ||
      result.public_id !== publicId ||
      typeof result.secure_url !== "string" ||
      !result.secure_url.startsWith("https://") ||
      result.format !== "webp"
    ) {
      throw new Error("Invalid upload response.");
    }

    return res.status(201).json({
      success: true,
      message: "Image uploaded successfully.",

      image: {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes,
      },
    });

  } catch (error) {
    console.error(
      "Image upload error:",
      error.name || "UnknownError"
    );

    return res.status(500).json({
      success: false,
      message: "Unable to upload image.",
    });
  }
};
