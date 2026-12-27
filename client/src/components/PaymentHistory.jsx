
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

function PaymentHistory({ refreshKey = 0 }) {
  const [payments, setPayments] = useState([]);

  const [summary, setSummary] = useState({
    totalPayments: 0,
    totalAmount: 0,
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

  // Return to the first page after a new payment
  useEffect(() => {
    setPage(1);
  }, [refreshKey]);

  // Fetch payment history
  useEffect(() => {
    const controller = new AbortController();

    const fetchPaymentHistory = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await API.get(
          "/payments/history",
          {
            params: {
              page,
              limit: PAGE_SIZE,
            },
            signal: controller.signal,
            timeout: 15000,
          }
        );

        if (controller.signal.aborted) return;

        const data = response.data;

        if (
          !data.success ||
          !Array.isArray(data.payments) ||
          !data.summary ||
          !data.pagination
        ) {
          throw new Error(
            "Invalid payment history response."
          );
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

    return () => {
      controller.abort();
    };

  }, [page, reloadKey, refreshKey]);

  const handleRefresh = () => {
    setReloadKey((previous) => previous + 1);
  };

  const firstRecord =
    (pagination.currentPage - 1) * PAGE_SIZE + 1;

  const lastRecord =
    firstRecord + payments.length - 1;

  return (
    <section className="payment-history">

      {/* HEADER */}

      <div className="ph-header">

        <div className="ph-heading">

          <div className="ph-heading-icon">
            <ReceiptText size={24} />
          </div>

          <div>
            <h2>Payment History</h2>

            <p>
              Track your subscription payments
              and renewals.
            </p>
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
            className={
              loading ? "billing-spinner" : ""
            }
          />

          Refresh
        </button>

      </div>

      {/* LOADING */}

      {loading ? (
        <div className="ph-state">

          <LoaderCircle
            size={30}
            className="billing-spinner"
          />

          <p>Loading payment history...</p>

        </div>

      ) : error ? (

        /* ERROR */

        <div className="ph-state ph-error">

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

          {/* SUMMARY CARDS */}

          <div className="ph-summary-grid">

            <div className="ph-summary-card">

              <div className="ph-summary-icon">
                <Wallet size={22} />
              </div>

              <div>
                <span>Total Amount Paid</span>

                <strong>
                  {formatAmount(summary.totalAmount)}
                </strong>
              </div>

            </div>

            <div className="ph-summary-card">

              <div className="ph-summary-icon">
                <ReceiptText size={22} />
              </div>

              <div>
                <span>Successful Payments</span>

                <strong>
                  {summary.totalPayments}
                </strong>
              </div>

            </div>

          </div>

          {/* EMPTY STATE */}

          {payments.length === 0 ? (

            <div className="ph-state ph-empty">

              <div className="ph-empty-icon">
                <ReceiptText size={32} />
              </div>

              <h3>No payments yet</h3>

              <p>
                Your successful subscription
                payments will appear here.
              </p>

            </div>

          ) : (

            <>

              {/* PAYMENT RECORDS */}

              <div className="ph-list">

                {payments.map((payment) => (

                  <article
                    key={payment._id}
                    className="ph-payment-card"
                  >

                    <div className="ph-payment-top">

                      <div className="ph-payment-identity">

                        <div className="ph-payment-icon">
                          <CreditCard size={23} />
                        </div>

                        <div>
                          <h3>BizUp Pro</h3>

                          <p>
                            {payment.durationDays}-day
                            subscription
                          </p>
                        </div>

                      </div>

                      <div className="ph-payment-amount">

                        <strong>
                          {formatAmount(payment.amount)}
                        </strong>

                        <span className="ph-paid-status">
                          <CheckCircle2 size={13} />
                          Paid
                        </span>

                      </div>

                    </div>

                    <div className="ph-payment-details">

                      <div className="ph-detail">

                        <span>
                          <CalendarDays size={14} />
                          Payment Date
                        </span>

                        <strong>
                          {formatDate(payment.paidAt)}
                        </strong>

                      </div>

                      <div className="ph-detail">

                        <span>
                          <CalendarDays size={14} />
                          Period Start
                        </span>

                        <strong>
                          {formatDate(
                            payment.subscriptionStart
                          )}
                        </strong>

                      </div>

                      <div className="ph-detail">

                        <span>
                          <CalendarDays size={14} />
                          Valid Until
                        </span>

                        <strong>
                          {formatDate(
                            payment.subscriptionEnd
                          )}
                        </strong>

                      </div>

                    </div>

                    <div className="ph-reference">

                      <span>Payment Reference</span>

                      <code>
                        {payment.razorpayPaymentId ||
                          "Not available"}
                      </code>

                    </div>

                  </article>

                ))}

              </div>

              {/* PAGINATION */}

              <div className="ph-pagination">

                <p>
                  Showing {firstRecord}–{lastRecord} of{" "}
                  {summary.totalPayments} payments
                </p>

                <div className="ph-pagination-controls">

                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={
                      loading ||
                      !pagination.hasPreviousPage
                    }
                    onClick={() =>
                      setPage((previous) =>
                        Math.max(1, previous - 1)
                      )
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
                    disabled={
                      loading ||
                      !pagination.hasNextPage
                    }
                    onClick={() =>
                      setPage((previous) => previous + 1)
                    }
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
