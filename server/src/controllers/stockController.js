import { writeOnce, WriteError } from "../services/writeOnce.js";

import mongoose from "mongoose";
import Product from "../models/Product.js";
import StockTransaction from "../models/StockTransaction.js";

const MAX_STOCK = Number.MAX_SAFE_INTEGER;

class StockError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// SHARED STOCK MOVEMENT HANDLER
const updateStock = async (req, res, type) => {
  let session;

  try {
    const { productId, quantity, reason } =
      req.body || {};

    // VALIDATE PRODUCT ID
    if (
      typeof productId !== "string" ||
      !mongoose.isObjectIdOrHexString(productId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    // VALIDATE QUANTITY
    if (
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive integer",
      });
    }

    // VALIDATE REASON
    if (
      reason !== undefined &&
      (
        typeof reason !== "string" ||
        reason.length > 500
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid stock movement reason",
      });
    }

    const movementReason =
      reason?.trim() ||
      (type === "IN"
        ? "Stock added"
        : "Stock removed");

    session = await mongoose.startSession();

    let product;
    let transaction;

    const result = await writeOnce(req, "stock-" + type, session, async () => {
      const filter = {
        _id: productId,
        user: req.userId,
      };

      // PREVENT NEGATIVE STOCK OR INTEGER OVERFLOW
      if (type === "OUT") {
        filter.stock = { $gte: quantity };
      } else {
        filter.stock = {
          $gte: 0,
          $lte: MAX_STOCK - quantity,
        };
      }

      const change =
        type === "IN" ? quantity : -quantity;

      // ATOMIC STOCK UPDATE
      product = await Product.findOneAndUpdate(
        filter,
        {
          $inc: { stock: change },
        },
        {
          returnDocument: "after",
          session,
        }
      );

      if (!product) {
        const exists = await Product.exists({
          _id: productId,
          user: req.userId,
        }).session(session);

        if (!exists) {
          throw new StockError(
            "Product not found",
            404
          );
        }

        throw new StockError(
          type === "OUT"
            ? "Insufficient stock available"
            : "Stock limit exceeded",
          400
        );
      }

      const newStock = product.stock;
      const previousStock = newStock - change;

      if (
        !Number.isSafeInteger(previousStock) ||
        !Number.isSafeInteger(newStock)
      ) {
        throw new StockError(
          "Invalid existing stock value",
          409
        );
      }

      // SAVE HISTORY IN SAME TRANSACTION
      const transactions =
        await StockTransaction.create(
          [
            {
              user: req.userId,
              product: product._id,
              productName: product.name,
              type,
              quantity,
              previousStock,
              newStock,
              reason: movementReason,
            },
          ],
          { session }
        );

      return transactions[0];
    });
    transaction = result.doc || await StockTransaction.findOne({ _id: result.id, user: req.userId });
    if (!transaction) throw new WriteError(409, "Already applied. History was cleared.");
    if (result.replay) product = await Product.findOne({ _id: transaction.product, user: req.userId });


    return res.status(200).json({
      success: true,
      message:
        type === "IN"
          ? "Stock added successfully"
          : "Stock removed successfully",
      product,
      transaction,
    });

  } catch (error) {
    if (error instanceof StockError || error instanceof WriteError) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    console.error(
      "Stock movement error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update stock",
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// STOCK IN
export const stockIn = (req, res) => {
  return updateStock(req, res, "IN");
};

// STOCK OUT
export const stockOut = (req, res) => {
  return updateStock(req, res, "OUT");
};

// GET STOCK HISTORY
export const getStockHistory = async (req, res) => {
  try {
    const history = await StockTransaction.find({
      user: req.userId,
    })
      .populate({
        path: "product",
        select: "name category",
        match: { user: req.userId },
      })
      .sort({ createdAt: -1, _id: -1 });

    return res.status(200).json({
      success: true,
      count: history.length,
      history,
    });

  } catch (error) {
    console.error(
      "Stock history error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch stock history",
    });
  }
};

// RESET STOCK HISTORY
export const resetStockHistory = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access",
      });
    }

    const result = await StockTransaction.deleteMany({
      user: req.userId,
    });

    return res.status(200).json({
      success: true,
      message: "Stock history reset successfully",
      deletedTransactionsCount: result.deletedCount,
    });

  } catch (error) {
    console.error(
      "Stock history reset error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message: "Unable to reset stock history",
    });
  }
};
