import { writeOnce, WriteError } from "../services/writeOnce.js";

import mongoose from "mongoose";
import Sale from "../models/Sale.js";
import Product from "../models/Product.js";
import StockTransaction from "../models/StockTransaction.js";

// BUSINESS ERROR HELPER
class SalesError extends Error {
  constructor(message, status = 400, code) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// CUSTOMER GROUPING HELPERS
const normalizedPhone = {
  $trim: {
    input: {
      $ifNull: ["$customerPhone", ""],
    },
  },
};

const normalizedName = {
  $toLower: {
    $trim: {
      input: {
        $ifNull: ["$customerName", "Walk-in Customer"],
      },
    },
  },
};

const customerGroupKey = {
  $cond: [
    { $ne: [normalizedPhone, ""] },
    { $concat: ["phone:", normalizedPhone] },
    { $concat: ["name:", normalizedName] },
  ],
};

// ==========================================
// CREATE SALE
// ==========================================

export const createSale = async (req, res) => {
  let session;

  try {
    const {
      customerName,
      customerPhone,
      items,
      paymentMethod,
      notes,
    } = req.body || {};

    const textFields = [
      [customerName, 150],
      [customerPhone, 30],
      [notes, 2000],
    ];

    for (const [value, maxLength] of textFields) {
      if (
        value !== undefined &&
        (
          typeof value !== "string" ||
          value.length > maxLength
        )
      ) {
        throw new SalesError(
          "Invalid customer details or notes."
        );
      }
    }

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 200
    ) {
      throw new SalesError(
        "Cart must contain 1 to 200 items."
      );
    }

    const allowedPaymentMethods = [
      "Cash",
      "UPI",
      "Card",
    ];

    if (
      paymentMethod !== undefined &&
      !allowedPaymentMethods.includes(paymentMethod)
    ) {
      throw new SalesError("Invalid payment method.");
    }

    const productQuantities = new Map();
    const expected = new Map();

    for (const item of items) {
      if (
        !item ||
        typeof item.productId !== "string" ||
        !mongoose.isObjectIdOrHexString(item.productId)
      ) {
        throw new SalesError("Invalid product ID.");
      }

      const quantity = item.quantity;

      if (
        !Number.isSafeInteger(quantity) ||
        quantity <= 0
      ) {
        throw new SalesError(
          "Invalid product quantity."
        );
      }

      const key = new mongoose.Types.ObjectId(
        item.productId
      ).toHexString();

      const combinedQuantity =
        (productQuantities.get(key) || 0) +
        quantity;

      if (!Number.isSafeInteger(combinedQuantity)) {
        throw new SalesError(
          "Product quantity limit exceeded."
        );
      }

      if (!Number.isSafeInteger(item.expectedPaise) || item.expectedPaise < 0 ||
          (expected.has(key) && expected.get(key) !== item.expectedPaise))
        throw new SalesError("Refresh BizUp and check product prices before submitting.");
      expected.set(key, item.expectedPaise);
      productQuantities.set(key, combinedQuantity);

    }

    session = await mongoose.startSession();

    let sale;

    const result = await writeOnce(req, "sale", session, async () => {
      const saleItems = [];
      const stockTransactions = [];

      let totalPaise = 0;

      for (const [productId, quantity] of productQuantities) {
        const product = await Product.findOneAndUpdate(
          {
            _id: productId,
            user: req.userId,
            stock: { $gte: quantity },
          },
          {
            $inc: { stock: -quantity },
          },
          {
            returnDocument: "after",
            session,
          }
        );

        if (!product) {
          throw new SalesError(
            "Product unavailable or insufficient stock."
          );
        }

        const previousStock =
          product.stock + quantity;

        if (
          !Number.isSafeInteger(product.stock) ||
          !Number.isSafeInteger(previousStock)
        ) {
          throw new SalesError(
            "Invalid existing stock value.",
            409
          );
        }

        const price = product.price;
        const costPrice = product.costPrice ?? 0;

        if (
          !Number.isFinite(price) ||
          price < 0 ||
          !Number.isFinite(costPrice) ||
          costPrice < 0
        ) {
          throw new SalesError(
            "Invalid product pricing.",
            409
          );
        }

        const pricePaise = Math.round(price * 100);
        if (expected.get(productId) !== pricePaise) {
          throw new SalesError("Prices changed. Check the revised cart before confirming.", 409, "PRICE_CHANGED");
        }
        const subtotalPaise = pricePaise * quantity;

        if (
          !Number.isSafeInteger(pricePaise) ||
          !Number.isSafeInteger(subtotalPaise) ||
          !Number.isSafeInteger(
            totalPaise + subtotalPaise
          )
        ) {
          throw new SalesError(
            "Sale amount exceeds supported limit."
          );
        }

        totalPaise += subtotalPaise;

        saleItems.push({
          product: product._id,
          name: product.name,
          quantity,
          price: pricePaise / 100,
          costPrice,
          subtotal: subtotalPaise / 100,
        });

        stockTransactions.push({
          user: req.userId,
          product: product._id,
          productName: product.name,
          type: "OUT",
          quantity,
          previousStock,
          newStock: product.stock,
          reason: "Sale",
        });
      }

      const [createdSale] = await Sale.create(
        [
          {
            user: req.userId,
            customerName:
              customerName?.trim() ||
              "Walk-in Customer",

            customerPhone:
              customerPhone?.trim() || "",

            items: saleItems,

            totalAmount: totalPaise / 100,

            paymentMethod:
              paymentMethod || "Cash",

            notes: notes?.trim() || "",
          },
        ],
        { session }
      );

      await StockTransaction.insertMany(
        stockTransactions,
        { session }
      );

      return createdSale;
    });
    sale = result.doc || await Sale.findOne({ _id: result.id, user: req.userId });
    if (!sale) throw new WriteError(409, "Previously completed sale was reset. Check sales history.");

    return res.status(201).json({
      success: true,
      message: "Sale created successfully!",
      sale,
    });

  } catch (error) {
    if (error instanceof SalesError || error instanceof WriteError) {
      return res.status(error.status).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }

    console.error("Create sale error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Unable to create sale.",
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// ==========================================
// GET ALL SALES
// ==========================================

export const getSales = async (req, res) => {
  try {
    const sales = await Sale.find({
      user: req.userId,
    })
      .sort({ createdAt: -1 })
      .populate({
        path: "items.product",
        select: "name category",
        match: { user: req.userId },
      });

    return res.status(200).json({
      success: true,
      count: sales.length,
      sales,
    });

  } catch (error) {
    console.error("Get sales error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch sales.",
    });
  }
};

// ==========================================
// GET ALL CUSTOMERS
// ==========================================

export const getCustomers = async (req, res) => {
  try {
    const customers = await Sale.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(
            req.userId
          ),
        },
      },
      {
        $sort: {
          createdAt: -1,
          _id: -1,
        },
      },
      {
        $group: {
          _id: customerGroupKey,

          customerName: {
            $first: "$customerName",
          },

          customerPhone: {
            $first: "$customerPhone",
          },

          totalOrders: {
            $sum: 1,
          },

          totalSpent: {
            $sum: "$totalAmount",
          },

          lastPurchase: {
            $first: "$createdAt",
          },
        },
      },
      {
        $sort: {
          lastPurchase: -1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      count: customers.length,
      customers,
    });

  } catch (error) {
    console.error(
      "Get customers error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch customers.",
    });
  }
};

// ==========================================
// GET CUSTOMER PURCHASE HISTORY
// ==========================================

export const getCustomerSales = async (req, res) => {
  try {
    const customerKey = req.params.customerKey;

    if (
      typeof customerKey !== "string" ||
      customerKey.length > 200
    ) {
      throw new SalesError("Invalid customer ID.");
    }

    const filter = {
      user: req.userId,
    };

    if (customerKey.startsWith("phone:")) {
      const phone = customerKey.slice(6).trim();

      if (!phone) {
        throw new SalesError(
          "Invalid customer phone."
        );
      }

      filter.$expr = {
        $eq: [
          normalizedPhone,
          { $literal: phone },
        ],
      };

    } else if (customerKey.startsWith("name:")) {
      const name = customerKey
        .slice(5)
        .trim()
        .toLowerCase();

      if (!name) {
        throw new SalesError(
          "Invalid customer name."
        );
      }

      filter.$expr = {
        $and: [
          {
            $eq: [normalizedPhone, ""],
          },
          {
            $eq: [
              normalizedName,
              { $literal: name },
            ],
          },
        ],
      };

    } else {
      throw new SalesError("Invalid customer ID.");
    }

    const sales = await Sale.find(filter)
      .sort({ createdAt: -1 })
      .populate({
        path: "items.product",
        select: "name category",
        match: { user: req.userId },
      });

    const totalSpent = sales.reduce(
      (total, sale) => total + sale.totalAmount,
      0
    );

    return res.status(200).json({
      success: true,
      count: sales.length,
      totalSpent: Number(totalSpent.toFixed(2)),
      sales,
    });

  } catch (error) {
    if (error instanceof SalesError || error instanceof WriteError) {
      return res.status(error.status).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }

    console.error(
      "Customer sales error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to fetch customer purchase history.",
    });
  }
};

// ==========================================
// CUSTOMER INSIGHTS
// ==========================================

export const getCustomerInsights = async (req, res) => {
  try {
    const customerAnalytics = await Sale.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(
            req.userId
          ),
        },
      },
      {
        $sort: {
          createdAt: -1,
          _id: -1,
        },
      },
      {
        $group: {
          _id: customerGroupKey,

          customerName: {
            $first: "$customerName",
          },

          customerPhone: {
            $first: "$customerPhone",
          },

          totalOrders: {
            $sum: 1,
          },

          totalSpent: {
            $sum: "$totalAmount",
          },

          lastPurchase: {
            $max: "$createdAt",
          },
        },
      },
    ]);

    const totalCustomers =
      customerAnalytics.length;

    const totalOrders = customerAnalytics.reduce(
      (total, customer) =>
        total + customer.totalOrders,
      0
    );

    const totalRevenue = customerAnalytics.reduce(
      (total, customer) =>
        total + customer.totalSpent,
      0
    );

    const repeatCustomers =
      customerAnalytics.filter(
        (customer) => customer.totalOrders >= 2
      );

    const newCustomers =
      customerAnalytics.filter(
        (customer) => customer.totalOrders === 1
      );

    const topSpendingCustomers = [
      ...customerAnalytics,
    ]
      .sort(
        (a, b) => b.totalSpent - a.totalSpent
      )
      .slice(0, 5);

    const frequentCustomers = [
      ...customerAnalytics,
    ]
      .sort(
        (a, b) => b.totalOrders - a.totalOrders
      )
      .slice(0, 5);

    const revenueRanking = [
      ...customerAnalytics,
    ].sort(
      (a, b) => b.totalSpent - a.totalSpent
    );

    const topFiveRevenue =
      revenueRanking.slice(0, 5);

    const remainingRevenue = revenueRanking
      .slice(5)
      .reduce(
        (total, customer) =>
          total + customer.totalSpent,
        0
      );

    const revenueDistribution =
      topFiveRevenue.map((customer) => ({
        name:
          customer.customerName ||
          "Walk-in Customer",

        totalSpent: customer.totalSpent,
      }));

    if (remainingRevenue > 0) {
      revenueDistribution.push({
        name: "Others",
        totalSpent: remainingRevenue,
      });
    }

    return res.status(200).json({
      success: true,

      overview: {
        totalCustomers,
        totalOrders,
        totalRevenue,

        averageOrderValue:
          totalOrders > 0
            ? totalRevenue / totalOrders
            : 0,

        newCustomers: newCustomers.length,

        repeatCustomers: repeatCustomers.length,

        repeatCustomerRate:
          totalCustomers > 0
            ? (repeatCustomers.length /
                totalCustomers) * 100
            : 0,
      },

      topSpendingCustomers,
      frequentCustomers,
      revenueDistribution,
    });

  } catch (error) {
    console.error(
      "Customer insights error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch customer insights.",
    });
  }
};

// ==========================================
// RESET SALES AND RESTORE STOCK
// ==========================================

export const resetSales = async (req, res) => {
  let session;

  try {
    session = await mongoose.startSession();

    let deletedSalesCount = 0;
    let restoredProductsCount = 0;

    await session.withTransaction(async () => {
      // RESET COUNTERS ON TRANSACTION RETRY
      deletedSalesCount = 0;
      restoredProductsCount = 0;

      const sales = await Sale.find({
        user: req.userId,
      }).session(session);

      if (sales.length === 0) {
        return;
      }

      const productQuantities = new Map();

      for (const sale of sales) {
        for (const item of sale.items) {
          const productId = String(item.product);
          const quantity = item.quantity;

          if (
            !mongoose.isObjectIdOrHexString(productId) ||
            !Number.isSafeInteger(quantity) ||
            quantity <= 0
          ) {
            throw new SalesError(
              "Invalid historical sale data. Reset cancelled.",
              409
            );
          }

          const combinedQuantity =
            (productQuantities.get(productId) || 0) +
            quantity;

          if (!Number.isSafeInteger(combinedQuantity)) {
            throw new SalesError(
              "Stock restoration limit exceeded.",
              409
            );
          }

          productQuantities.set(
            productId,
            combinedQuantity
          );
        }
      }

      const stockTransactions = [];

      for (
        const [productId, quantity]
        of productQuantities
      ) {
        const product = await Product.findOneAndUpdate(
          {
            _id: productId,
            user: req.userId,

            stock: {
              $gte: 0,
              $lte:
                Number.MAX_SAFE_INTEGER - quantity,
            },
          },
          {
            $inc: {
              stock: quantity,
            },
          },
          {
            returnDocument: "after",
            session,
          }
        );

        if (!product) {
          throw new SalesError(
            "Associated product unavailable or stock limit exceeded. Reset cancelled.",
            409
          );
        }

        const newStock = product.stock;
        const previousStock = newStock - quantity;

        if (
          !Number.isSafeInteger(previousStock) ||
          !Number.isSafeInteger(newStock)
        ) {
          throw new SalesError(
            "Invalid stock value. Reset cancelled.",
            409
          );
        }

        stockTransactions.push({
          user: req.userId,
          product: product._id,
          productName: product.name,
          type: "IN",
          quantity,
          previousStock,
          newStock,
          reason: "Sale Reset",
        });

        restoredProductsCount++;
      }

      if (stockTransactions.length > 0) {
        await StockTransaction.insertMany(
          stockTransactions,
          { session }
        );
      }

      const deleteResult = await Sale.deleteMany({
        user: req.userId,
        _id: {
          $in: sales.map((sale) => sale._id),
        },
      }).session(session);

      deletedSalesCount =
        deleteResult.deletedCount;
    });

    return res.status(200).json({
      success: true,
      message:
        "Sales reset successfully and stock restored!",
      deletedSalesCount,
      restoredProductsCount,
    });

  } catch (error) {
    if (error instanceof SalesError || error instanceof WriteError) {
      return res.status(error.status).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }

    console.error(
      "Reset sales error:",
      error.name
    );

    return res.status(500).json({
      success: false,
      message: "Unable to reset sales.",
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};
