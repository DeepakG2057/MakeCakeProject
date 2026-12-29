import mongoose from "mongoose";
import Sale from "../models/Sale.js";
import StockTransaction from "../models/StockTransaction.js";
import productInput from "../services/productInput.js";
import { writeOnce, WriteError } from "../services/writeOnce.js";

import express from "express";
import Product from "../models/Product.js";
import authMiddleware from "../middleware/authMiddleware.js";
import cloudinary from "../config/cloudinary.js";
import subscriptionMiddleware from "../middleware/subscriptionMiddleware.js";

const router = express.Router();

router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id))
    return res.status(400).json({success:false, message:"Invalid product ID"});
  return next();
});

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

  if (resource.public_id !== publicId || typeof resource.secure_url !== "string" || !resource.secure_url.startsWith("https://"))
    throw new WriteError(400, "Image verification failed.");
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
    console.error("Cloudinary cleanup error:", error?.name || "Error");
  }
};

// CREATE PRODUCT — ACTIVE SUBSCRIPTION REQUIRED
router.post(
  "/",
  authMiddleware,
  subscriptionMiddleware,
  productInput,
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

      const session = await mongoose.startSession();
      let result;
      try {
        result = await writeOnce(req, "product", session, async () => {
          const [doc] = await Product.create([{
            user: req.userId,
            name,
            description,
            category,
            costPrice,
            price,
            stock,
            lowStockThreshold: req.body.lowStockThreshold,
            ...imageData,
          }], { session });
          if (doc.stock > 0) {
            await StockTransaction.create([{
              user: req.userId, product: doc._id, productName: doc.name,
              quantity: doc.stock, previousStock: 0, newStock: doc.stock,
              type: "IN", reason: "Opening stock",
            }], { session });
          }
          return doc;
        });
      } finally {
        await session.endSession();
      }
      const product = result.doc || await Product.findOne({ _id: result.id, user: req.userId });
      if (!product) throw new WriteError(409, "Previously created product is no longer available.");

      return res.status(201).json({
        success: true,
        message: "Product created successfully",
        product,
      });
    } catch (error) {
      if (error instanceof WriteError) return res.status(error.status).json({ success:false, message:error.message });
      console.error("Create product error:", error?.name || "Error");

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
    console.error("Fetch products error:", error?.name || "Error");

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
    console.error("Low stock fetch error:", error?.name || "Error");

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
  productInput,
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
        "lowStockThreshold",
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

      if (!Object.keys(updates).length)
        return res.status(400).json({ success:false, message:"No product changes supplied." });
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
      if (error instanceof WriteError) return res.status(error.status).json({ success:false, message:error.message });
      console.error("Update product error:", error?.name || "Error");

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
      const product = await mongoose.connection.transaction(async session => {
        const item = await Product.findOneAndDelete({
          _id: req.params.id, user: req.userId,
        }, { session });
        if (!item) return null;
        const used = await Sale.exists({
          user: req.userId, "items.product": item._id,
        }).session(session);
        if (used) throw new WriteError(409,
          "This product has sales history. Keep the product to preserve stock restoration.");
        return item;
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
      if (error instanceof WriteError) return res.status(error.status).json({ success:false, message:error.message });
      console.error("Delete product error:", error?.name || "Error");

      return res.status(400).json({
        success: false,
        message: "Could not delete product",
      });
    }
  }
);

export default router;
