
import multer from "multer";

const storage = multer.memoryStorage();

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const upload = multer({
  storage,

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 2,
    parts: 4,
    fieldNameSize: 50,
    fieldSize: 256,
  },

  fileFilter: (req, file, cb) => {
    if (allowedTypes.includes(file.mimetype)) {
      return cb(null, true);
    }

    const error = new Error("Invalid image type.");
    error.code = "INVALID_IMAGE_TYPE";

    return cb(error);
  },
});

const uploadImage = (req, res, next) => {
  if (!req.is("multipart/form-data")) {
    return res.status(400).json({
      success: false,
      message: "Invalid upload request.",
    });
  }

  upload.single("image")(req, res, (error) => {
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          message: "Image size must not exceed 5 MB.",
        });
      }

      return res.status(400).json({
        success: false,
        message:
          error.code === "INVALID_IMAGE_TYPE"
            ? "Only JPG, PNG and WebP images are allowed."
            : "Invalid image upload request.",
      });
    }

    if (
      !req.file ||
      !Buffer.isBuffer(req.file.buffer) ||
      req.file.buffer.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid image.",
      });
    }

    return next();
  });
};

export default uploadImage;
