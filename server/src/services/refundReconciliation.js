import Payment from "../models/Payment.js";
import razorpay from "../config/razorpay.js";
import { syncProcessedRefunds } from "./refundService.js";

// Single-process fallback for the BizUp test server. No refund initiation.
const BATCH = 10;
const INTERVAL = 60_000;

export function startRefundReconciliation() {
  const off = { stop: async () => {} };
  if (process.env.REFUND_SYNC_ENABLED !== "true") {
    console.log("[refund-sync] Disabled.");
    return off;
  }
  if (!process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_")) {
    console.warn("[refund-sync] Disabled: test keys required.");
    return off;
  }

  let cursor = null;
  let stopped = false;
  let timer;
  let running = Promise.resolve();

  async function scan() {
    const filter = {
      razorpayPaymentId: { $type: "string" },
      $or: [
        { status: "paid" },
        { status: { $in: ["created", "failed"] }, refundedAmount: { $gt: 0 } },
      ],
    };
    if (cursor) filter._id = { $lt: cursor };
    const rows = await Payment.find(filter)
      .select("razorpayPaymentId razorpayOrderId amount currency plan refundedAmount")
      .sort({ _id: -1 })
      .limit(BATCH + 1)
      .lean();

    let checked = 0;
    let updated = 0;
    let errors = 0;
    for (const row of rows.slice(0, BATCH)) {
      if (stopped) return INTERVAL;
      try {
        const id = row.razorpayPaymentId;
        if (!/^pay_[A-Za-z0-9]+$/.test(id) || id.length > 100) {
          throw new Error("Invalid payment reference");
        }
        const actual = await razorpay.payments.fetch(id);
        if (stopped) return INTERVAL;
        if (
          actual?.id !== id ||
          actual.order_id !== row.razorpayOrderId ||
          actual.currency !== "INR" || row.currency !== "INR" ||
          actual.amount !== row.amount || row.plan !== "pro" ||
          actual.captured !== true ||
          !["captured", "refunded"].includes(actual.status) ||
          !Number.isSafeInteger(actual.amount_refunded) ||
          actual.amount_refunded < 0 ||
          actual.amount_refunded > row.amount
        ) {
          throw new Error("Payment mismatch");
        }
        checked++;
        if (actual.amount_refunded > (row.refundedAmount ?? 0) ||
            actual.status === "refunded") {
          // This service checks individual processed refunds, deduplicates
          // refund IDs and applies access changes in a MongoDB transaction.
          const result = await syncProcessedRefunds(actual);
          if (result.alreadyProcessed === false) {
            updated++;
            console.log("[refund-sync]", result.message,
              "reviewRequired:", Boolean(result.reviewRequired));
          }
        }
      } catch (error) {
        errors++;
        const code = Number(error?.statusCode ?? error?.response?.status);
        console.warn("[refund-sync] Check failed:", code || error?.name || "Error");
        if ([401, 403, 429].includes(code)) {
          console.warn("[refund-sync] Paused for 5 minutes. Check test keys and API limits.");
          return 5 * INTERVAL;
        }
      }
      cursor = row._id;
    }
    if (rows.length <= BATCH) cursor = null;
    console.log("[refund-sync] Scan complete", { checked, updated, errors });
    return INTERVAL;
  }

  function run() {
    if (stopped) return;
    running = scan()
      .catch((error) => {
        console.error("[refund-sync] Scan failed:", error?.name || "Error");
        return INTERVAL;
      })
      .then((delay) => {
        if (!stopped) timer = setTimeout(run, delay);
      });
  }

  console.log("[refund-sync] Test mode enabled. Up to 10 records per scan.");
  run();
  return {
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await running;
    },
  };
}
