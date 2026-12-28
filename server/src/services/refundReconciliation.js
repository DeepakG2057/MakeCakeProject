import Payment from "../models/Payment.js";

import razorpay from "../config/razorpay.js";

import {
  PAYMENT_MODE,
  validateRazorpayConfiguration,
} from "../config/paymentEnvironment.js";

import {
  syncProcessedRefunds,
} from "./refundService.js";

// ========================================
// REFUND RECONCILIATION CONFIGURATION
// ========================================

const BATCH = 10;

const INTERVAL = 60_000;

const RETRY_DELAY = 5 * 60_000;

// ========================================
// AUTOMATIC REFUND RECONCILIATION
// ========================================

export function startRefundReconciliation() {
  const off = {
    stop: async () => {},
  };

  // CHECK FEATURE STATUS

  if (
    process.env.REFUND_SYNC_ENABLED !== "true"
  ) {
    console.log(
      "[refund-sync] Disabled."
    );

    return off;
  }

  // VERIFY API KEY ENVIRONMENT

  validateRazorpayConfiguration();

  let cursor = null;

  let stopped = false;

  let timer;

  let running = Promise.resolve();

  // ========================================
  // SCAN PAYMENTS
  // ========================================

  async function scan() {
    const filter = {
      razorpayPaymentId: {
        $type: "string",
      },

      $or: [
        {
          status: "paid",
        },

        {
          status: {
            $in: ["created", "failed"],
          },

          refundedAmount: {
            $gt: 0,
          },
        },
      ],
    };

    // CURSOR PAGINATION

    if (cursor) {
      filter._id = {
        $lt: cursor,
      };
    }

    // Payment model automatically filters by mode.

    const rows = await Payment.find(filter)
      .select(
        "paymentMode razorpayPaymentId " +
        "razorpayOrderId amount currency " +
        "plan refundedAmount"
      )
      .sort({
        _id: -1,
      })
      .limit(BATCH + 1)
      .lean();

    let checked = 0;

    let updated = 0;

    let errors = 0;

    // PROCESS ONE PAYMENT AT A TIME

    for (const row of rows.slice(0, BATCH)) {
      if (stopped) {
        return INTERVAL;
      }

      try {
        const id = row.razorpayPaymentId;

        // VALIDATE PAYMENT REFERENCE

        if (
          typeof id !== "string" ||
          id.length > 100 ||
          !/^pay_[A-Za-z0-9]+$/.test(id)
        ) {
          throw new Error(
            "Invalid payment reference."
          );
        }

        // FETCH PAYMENT FROM RAZORPAY

        const actual =
          await razorpay.payments.fetch(id);

        if (stopped) {
          return INTERVAL;
        }

        // VERIFY PAYMENT DETAILS

        if (
          actual?.id !== id ||

          actual.order_id !==
            row.razorpayOrderId ||

          actual.currency !== "INR" ||

          row.currency !== "INR" ||

          !Number.isSafeInteger(row.amount) ||

          row.amount <= 0 ||

          actual.amount !== row.amount ||

          row.plan !== "pro" ||

          actual.captured !== true ||

          ![
            "captured",
            "refunded",
          ].includes(actual.status) ||

          !Number.isSafeInteger(
            actual.amount_refunded
          ) ||

          actual.amount_refunded < 0 ||

          actual.amount_refunded > row.amount
        ) {
          throw new Error(
            "Payment verification mismatch."
          );
        }

        checked++;

        // CHECK FOR NEW REFUNDS

        const previousRefund =
          row.refundedAmount ?? 0;

        const hasNewRefund =
          actual.amount_refunded > previousRefund;

        const fullyRefunded =
          actual.status === "refunded";

        if (
          hasNewRefund ||
          fullyRefunded
        ) {
          const result =
            await syncProcessedRefunds(actual);

          if (
            result.alreadyProcessed === false
          ) {
            updated++;

            console.log(
              "[refund-sync]",
              result.message,
              "reviewRequired:",
              Boolean(result.reviewRequired)
            );
          }
        }

      } catch (error) {
        errors++;

        const code = Number(
          error?.statusCode ??
          error?.response?.status
        );

        console.warn(
          "[refund-sync] Check failed:",
          code ||
          error?.name ||
          "Error"
        );

        // AUTHENTICATION OR RATE LIMIT ERROR

        if (
          [401, 403, 429].includes(code)
        ) {
          console.warn(
            "[refund-sync] Paused for 5 minutes. " +
            "Check Razorpay credentials and API limits."
          );

          return RETRY_DELAY;
        }
      }

      cursor = row._id;
    }

    // RESTART SCAN AFTER LAST PAGE

    if (rows.length <= BATCH) {
      cursor = null;
    }

    console.log(
      "[refund-sync] Scan complete",
      {
        mode: PAYMENT_MODE,
        checked,
        updated,
        errors,
      }
    );

    return INTERVAL;
  }

  // ========================================
  // SCHEDULE NEXT SCAN
  // ========================================

  function run() {
    if (stopped) return;

    running = scan()
      .catch((error) => {
        console.error(
          "[refund-sync] Scan failed:",
          error?.name || "Error"
        );

        return INTERVAL;
      })
      .then((delay) => {
        if (!stopped) {
          timer = setTimeout(run, delay);
        }
      });
  }

  // START WORKER

  console.log(
    `[refund-sync] ${PAYMENT_MODE.toUpperCase()} ` +
    `mode enabled. Up to ${BATCH} records per scan.`
  );

  run();

  // ========================================
  // GRACEFUL SHUTDOWN
  // ========================================

  return {
    async stop() {
      stopped = true;

      clearTimeout(timer);

      await running;

      console.log(
        "[refund-sync] Worker stopped."
      );
    },
  };
}