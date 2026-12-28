import { useEffect, useState } from "react";

import {
  ReceiptText,
  Wallet,
  CreditCard,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";

import API from "../services/api";
import "../styles/PaymentHistory.css";

const PAGE_SIZE = 10;

const formatAmount = (amount) => {
  if (!Number.isFinite(amount)) return "Not available";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount / 100);
};

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Not available";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatDuration = (milliseconds) => {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    return "Not available";
  }

  if (milliseconds === 0) return "None";

  const minutes = Math.floor(milliseconds / 60000);

  if (minutes === 0) return "Less than 1 minute";

  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const remainingMinutes = minutes % 60;

  return [
    days > 0 && `${days}d`,
    hours > 0 && `${hours}h`,
    remainingMinutes > 0 && `${remainingMinutes}m`,
  ].filter(Boolean).join(" ");
};

const datesEqual = (a, b) =>
  Boolean(a && b) &&
  new Date(a).getTime() === new Date(b).getTime();

const SummaryCard = ({ icon: Icon, label, value }) => (
  <div className="ph-summary-card">
    <div className="ph-summary-icon">
      <Icon size={22} />
    </div>
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  </div>
);

const PaymentDetail = ({ label, value, icon: Icon = CalendarDays }) => (
  <div className="ph-detail">
    <span>
      <Icon size={14} />
      {label}
    </span>
    <strong>{value}</strong>
  </div>
);

const PaymentCard = ({ payment }) => {
  const fullyRefunded = payment.status === "refunded";
  const knownRefund = Number.isFinite(payment.refundedAmount);
  const partiallyRefunded =
    !fullyRefunded &&
    knownRefund &&
    payment.refundedAmount > 0;

  const hasRefund = fullyRefunded || partiallyRefunded;
  const needsReview =
    Boolean(payment.refundReviewRequired) || partiallyRefunded;

  const activationRecorded =
    Boolean(payment.paidAt) ||
    Boolean(payment.subscriptionStart && payment.subscriptionEnd);

  // Old payment records may not have accessStart/accessEnd fields.
  const effectiveStart =
    payment.accessStart ?? payment.subscriptionStart;

  const effectiveEnd =
    payment.accessEnd ?? payment.subscriptionEnd;

  const adjustedPeriod =
    !fullyRefunded &&
    (
      (
        payment.accessStart &&
        !datesEqual(payment.accessStart, payment.subscriptionStart)
      ) ||
      (
        payment.accessEnd &&
        !datesEqual(payment.accessEnd, payment.subscriptionEnd)
      )
    );

  const statusLabel = fullyRefunded
    ? "Refunded"
    : partiallyRefunded
      ? "Partially Refunded"
      : "Paid";

  const StatusIcon = hasRefund ? ReceiptText : CheckCircle2;

  const statusStyle = fullyRefunded
    ? {
        color: "#94a3b8",
        backgroundColor: "rgba(148, 163, 184, 0.13)",
        borderColor: "rgba(148, 163, 184, 0.3)",
      }
    : partiallyRefunded
      ? {
          color: "#f59e0b",
          backgroundColor: "rgba(245, 158, 11, 0.13)",
          borderColor: "rgba(245, 158, 11, 0.3)",
        }
      : undefined;

  return (
    <article className="ph-payment-card">
      <div className="ph-payment-top">
        <div className="ph-payment-identity">
          <div className="ph-payment-icon">
            <CreditCard size={23} />
          </div>

          <div>
            <h3>BizUp Pro</h3>
            <p>{payment.durationDays}-day subscription</p>
          </div>
        </div>

        <div className="ph-payment-amount">
          <strong>{formatAmount(payment.amount)}</strong>

          <span className="ph-paid-status" style={statusStyle}>
            <StatusIcon size={13} />
            {statusLabel}
          </span>
        </div>
      </div>

      <div className="ph-payment-details">
        <PaymentDetail
          label={payment.paidAt ? "Payment Date" : "Record Date"}
          value={formatDate(payment.paidAt ?? payment.historyDate)}
        />

        {fullyRefunded ? (
          <>
            <PaymentDetail
              label="Original Start"
              value={formatDate(payment.subscriptionStart)}
            />

            <PaymentDetail
              label="Original End"
              value={formatDate(payment.subscriptionEnd)}
            />
          </>
        ) : (
          <>
            <PaymentDetail
              label="Period Start"
              value={formatDate(effectiveStart)}
            />

            <PaymentDetail
              label="Valid Until"
              value={formatDate(effectiveEnd)}
            />
          </>
        )}

        {hasRefund && (
          <>
            <PaymentDetail
              icon={Wallet}
              label="Refunded Amount"
              value={formatAmount(payment.refundedAmount)}
            />

            <PaymentDetail
              icon={Wallet}
              label="Net Paid"
              value={
                knownRefund
                  ? formatAmount(payment.amount - payment.refundedAmount)
                  : "Not available"
              }
            />
          </>
        )}

        {fullyRefunded && (
          <>
            <PaymentDetail
              label="Refund Recorded"
              value={formatDate(payment.refundedAt)}
            />

            <PaymentDetail
              label="Unused Access Removed"
              value={
                needsReview
                  ? "Review required"
                  : formatDuration(payment.revokedMilliseconds ?? 0)
              }
            />
          </>
        )}
      </div>

      {adjustedPeriod && (
        <p className="ph-reference" style={{ lineHeight: 1.5 }}>
          Effective access dates were adjusted after a refund.
          Original period: {formatDate(payment.subscriptionStart)}
          {" - "}
          {formatDate(payment.subscriptionEnd)}.
        </p>
      )}

      {needsReview ? (
        <div
          className="ph-reference"
          role="status"
          style={{
            color: "#f59e0b",
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            lineHeight: 1.5,
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>
            {fullyRefunded
              ? "Refund recorded. Subscription adjustment requires support review."
              : "Partial refund recorded. Access and payment status require support review."}
            {!activationRecorded && " No access activation is recorded for this payment."}
          </span>
        </div>
      ) : fullyRefunded ? (
        <div className="ph-reference" style={{ lineHeight: 1.5 }}>
          <span>
            {activationRecorded
              ? "This refunded payment no longer grants unused Pro access."
              : "No Pro access was activated by this refunded payment."}
          </span>
        </div>
      ) : null}

      <div className="ph-reference">
        <span>Payment Reference</span>
        <code>{payment.razorpayPaymentId || "Not available"}</code>
      </div>
    </article>
  );
};

function PaymentHistory({ refreshKey = 0 }) {
  const [payments, setPayments] = useState([]);

  const [summary, setSummary] = useState({
    totalPayments: 0,
    totalAmount: 0,
    totalRefundedAmount: 0,
    netAmount: 0,
    unknownRefundCount: 0,
  });

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Return to the first page after a new payment.
  useEffect(() => {
    setPage(1);
  }, [refreshKey]);

  // Fetch payment history.
  useEffect(() => {
    const controller = new AbortController();

    const fetchPaymentHistory = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await API.get("/payments/history", {
          params: {
            page,
            limit: PAGE_SIZE,
          },
          signal: controller.signal,
          timeout: 15000,
        });

        if (controller.signal.aborted) return;

        const data = response.data;

        if (
          !data?.success ||
          !Array.isArray(data.payments) ||
          !data.summary ||
          !data.pagination ||
          !Number.isSafeInteger(data.pagination.totalPages) ||
          data.pagination.totalPages < 0
        ) {
          throw new Error("Invalid payment history response.");
        }

        // Avoid getting stranded on an empty out-of-range page.
        const lastAvailablePage = Math.max(1, data.pagination.totalPages);

        if (page > lastAvailablePage) {
          setPage(lastAvailablePage);
          return;
        }

        setPayments(data.payments);
        setSummary(data.summary);
        setPagination(data.pagination);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.message ||
            "Unable to load payment history. Please try again."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchPaymentHistory();

    return () => controller.abort();
  }, [page, reloadKey, refreshKey]);

  const handleRefresh = () => {
    setReloadKey((previous) => previous + 1);
  };

  const firstRecord =
    (pagination.currentPage - 1) * PAGE_SIZE + 1;

  const lastRecord =
    firstRecord + payments.length - 1;

  const unknownRefunds = (summary.unknownRefundCount ?? 0) > 0;

  const netAmount = summary.netAmount === null
    ? null
    : summary.netAmount ?? summary.totalAmount;

  return (
    <section className="payment-history">

      <div className="ph-header">
        <div className="ph-heading">
          <div className="ph-heading-icon">
            <ReceiptText size={24} />
          </div>

          <div>
            <h2>Payment History</h2>
            <p>Track subscription payments, renewals and refunds.</p>
          </div>
        </div>

        <button
          type="button"
          className="ph-refresh-button"
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            className={loading ? "billing-spinner" : ""}
          />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="ph-state">
          <LoaderCircle size={30} className="billing-spinner" />
          <p>Loading payment history...</p>
        </div>
      ) : error ? (
        <div className="ph-state ph-error" role="alert">
          <AlertCircle size={30} />
          <h3>Unable to load payments</h3>
          <p>{error}</p>

          <button
            type="button"
            className="ph-refresh-button"
            onClick={handleRefresh}
          >
            <RefreshCw size={15} />
            Try Again
          </button>
        </div>
      ) : (
        <>
          <div className="ph-summary-grid">
            <SummaryCard
              icon={Wallet}
              label="Total Charged"
              value={formatAmount(summary.totalAmount)}
            />

            <SummaryCard
              icon={ReceiptText}
              label={unknownRefunds ? "Known Refunds" : "Total Refunded"}
              value={formatAmount(summary.totalRefundedAmount ?? 0)}
            />

            <SummaryCard
              icon={Wallet}
              label="Net Paid"
              value={formatAmount(netAmount)}
            />

            <SummaryCard
              icon={ReceiptText}
              label="Payment Records"
              value={summary.totalPayments}
            />
          </div>

          {unknownRefunds && (
            <div
              className="ph-reference"
              role="status"
              style={{ color: "#f59e0b", lineHeight: 1.5 }}
            >
              Older refund records have missing amounts. Net payment totals
              are unavailable until those records are reviewed.
            </div>
          )}

          {payments.length === 0 ? (
            <div className="ph-state ph-empty">
              <div className="ph-empty-icon">
                <ReceiptText size={32} />
              </div>

              <h3>No payments yet</h3>
              <p>Your subscription payments and refunds will appear here.</p>
            </div>
          ) : (
            <>
              <div className="ph-list">
                {payments.map((payment) => (
                  <PaymentCard key={payment._id} payment={payment} />
                ))}
              </div>

              <div className="ph-pagination">
                <p>
                  Showing {firstRecord}{" - "}{lastRecord} of{" "}
                  {summary.totalPayments} payments
                </p>

                <div className="ph-pagination-controls">
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={loading || !pagination.hasPreviousPage}
                    onClick={() =>
                      setPage((previous) => Math.max(1, previous - 1))
                    }
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <span>
                    Page {pagination.currentPage} of{" "}
                    {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={loading || !pagination.hasNextPage}
                    onClick={() => setPage((previous) => previous + 1)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export default PaymentHistory;
