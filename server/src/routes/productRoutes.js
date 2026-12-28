
import express from "express";
import Product from "../models/Product.js";
import authMiddleware from "../middleware/authMiddleware.js";
import cloudinary from "../config/cloudinary.js";
import subscriptionMiddleware from "../middleware/subscriptionMiddleware.js";

const router = express.Router();

// VERIFY CLOUDINARY IMAGE OWNERSHIP
const verifyImage = async (userId, publicId) => {
  const prefix = `bizup/${userId}/products/`;

  if (
    typeof publicId !== "string" ||
    !publicId.startsWith(prefix)
  ) {
    throw new Error("Invalid image ownership");
  }

  const resource = await cloudinary.api.resource(publicId, {
    resource_type: "image",
    type: "upload",
  });

  return {
    image: resource.secure_url,
    imagePublicId: resource.public_id,
  };
};

// DELETE CLOUDINARY IMAGE
const deleteCloudinaryImage = async (publicId, userId) => {
  if (
    !publicId ||
    !publicId.startsWith(`bizup/${userId}/products/`)
  ) {
    return;
  }

  try {
    // Do not delete an image still used by another product
    const stillUsed = await Product.exists({
      imagePublicId: publicId,
    });

    if (stillUsed) return;

    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
  } catch (error) {
    console.error("Cloudinary cleanup error:", error);
  }
};

// CREATE PRODUCT — ACTIVE SUBSCRIPTION REQUIRED
router.post(
  "/",
  authMiddleware,
  subscriptionMiddleware,
  async (req, res) => {
    try {
      const {
        name,
        description,
        category,
        costPrice,
        price,
        stock,
        imagePublicId,
      } = req.body;

      let imageData = {
        image: "",
        imagePublicId: "",
      };

      if (imagePublicId) {
        imageData = await verifyImage(
          req.userId,
          imagePublicId
        );
      }

      const product = await Product.create({
        user: req.userId,
        name,
        description,
        category,
        costPrice,
        price,
        stock,
        ...imageData,
      });

      return res.status(201).json({
        success: true,
        message: "Product created successfully",
        product,
      });
    } catch (error) {
      console.error("Create product error:", error);

      return res.status(400).json({
        success: false,
        message: "Could not create product",
      });
    }
  }
);

// GET ALL PRODUCTS — READ ACCESS
router.get("/", authMiddleware, async (req, res) => {
  try {
    const products = await Product.find({
      user: req.userId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Fetch products error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not fetch products",
    });
  }
});

// GET LOW STOCK PRODUCTS — READ ACCESS
router.get("/low-stock", authMiddleware, async (req, res) => {
  try {
    const products = await Product.find({
      user: req.userId,
      $expr: {
        $lte: ["$stock", "$lowStockThreshold"],
      },
    }).sort({ stock: 1 });

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Low stock fetch error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not fetch low stock products",
    });
  }
});

// GET SINGLE PRODUCT — READ ACCESS
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      user: req.userId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid product ID",
    });
  }
});

// UPDATE PRODUCT — ACTIVE SUBSCRIPTION REQUIRED
router.put(
  "/:id",
  authMiddleware,
  subscriptionMiddleware,
  async (req, res) => {
    try {
      const existingProduct = await Product.findOne({
        _id: req.params.id,
        user: req.userId,
      });

      if (!existingProduct) {
        return res.status(404).json({
          success: false,
          message: "Product not found",
        });
      }

      const allowedFields = [
        "name",
        "description",
        "category",
        "costPrice",
        "price",
        "stock",
      ];

      const updates = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      const oldPublicId =
        existingProduct.imagePublicId || "";

      // REMOVE EXISTING IMAGE
      if (req.body.removeImage === true) {
        updates.image = "";
        updates.imagePublicId = "";
      }

      // REPLACE EXISTING IMAGE
      else if (
        req.body.imagePublicId &&
        req.body.imagePublicId !== oldPublicId
      ) {
        const imageData = await verifyImage(
          req.userId,
          req.body.imagePublicId
        );

        Object.assign(updates, imageData);
      }

      const product = await Product.findOneAndUpdate(
        {
          _id: req.params.id,
          user: req.userId,
        },
        { $set: updates },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

      if (!product) {
        return res.status(404).json({
          success: false,
          message: "Product not found",
        });
      }

      // CLEAN UP OLD IMAGE AFTER DATABASE UPDATE
      if (
        oldPublicId &&
        oldPublicId !== product.imagePublicId
      ) {
        await deleteCloudinaryImage(
          oldPublicId,
          req.userId
        );
      }

      return res.status(200).json({
        success: true,
        message: "Product updated successfully",
        product,
      });
    } catch (error) {
      console.error("Update product error:", error);

      return res.status(400).json({
        success: false,
        message: "Could not update product",
      });
    }
  }
);

// DELETE PRODUCT — ACTIVE SUBSCRIPTION REQUIRED
router.delete(
  "/:id",
  authMiddleware,
  subscriptionMiddleware,
  async (req, res) => {
    try {
      const product = await Product.findOneAndDelete({
        _id: req.params.id,
        user: req.userId,
      });

      if (!product) {
        return res.status(404).json({
          success: false,
          message: "Product not found",
        });
      }

      await deleteCloudinaryImage(
        product.imagePublicId,
        req.userId
      );

      return res.status(200).json({
        success: true,
        message: "Product deleted successfully",
      });
    } catch (error) {
      console.error("Delete product error:", error);

      return res.status(400).json({
        success: false,
        message: "Could not delete product",
      });
    }
  }
);

export default router;
