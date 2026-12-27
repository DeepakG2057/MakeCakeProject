
import { useEffect, useRef, useState } from "react";
import { RefreshCw, LoaderCircle } from "lucide-react";
import API from "../services/api";

function PaymentRecovery({
  busy,
  onStart,
  onFinish,
  onRecovered,
}) {
  const [orders, setOrders] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  const controllerRef = useRef(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  const runTask = async (task) => {
    if (busy || loading || !onStart()) return;

    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setMessage("");

    try {
      await task(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;

      setMessage(
        error.response?.data?.message ||
          "Unable to check payment. Please try again."
      );

      setMessageType("error");
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        onFinish();
      }
    }
  };

  // FETCH UNCONFIRMED ORDERS
  const loadOrders = (cursor = null) => {
    return runTask(async (signal) => {
      const response = await API.get(
        "/payments/pending",
        {
          params: cursor ? { cursor } : {},
          signal,
        }
      );

      if (signal.aborted) return;

      const data = response.data;

      if (
        !data.success ||
        !Array.isArray(data.orders)
      ) {
        throw new Error("Invalid response.");
      }

      setOrders(
        cursor
          ? (previous) => [
              ...previous,
              ...data.orders,
            ]
          : data.orders
      );

      setNextCursor(data.nextCursor || null);
      setLoaded(true);

      if (!cursor && data.orders.length === 0) {
        setMessage(
          "No unconfirmed orders found. Check your payment history for recorded payments."
        );

        setMessageType("info");
      }
    });
  };

  // RECOVER EXISTING PAYMENT
  const recoverPayment = (orderId) => {
    return runTask(async (signal) => {
      const response = await API.post(
        "/payments/reconcile",
        { orderId },
        { signal }
      );

      if (signal.aborted) return;

      const data = response.data;

      setMessage(data.message || "Payment checked.");

      if (data.status === "confirmed") {
        setMessageType("success");

        setOrders((previous) =>
          previous.filter(
            (order) =>
              order.razorpayOrderId !== orderId
          )
        );

        await onRecovered(orderId);
      } else {
        setMessageType("warning");
      }
    });
  };

  const formatAmount = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(amount / 100);

  return (
    <section className="payment-history">
      <div className="ph-header">
        <div className="ph-heading">
          <div>
            <h2>Recover a payment</h2>

            <p>
              Paid but your subscription was not updated?
              Check an existing order without paying again.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="ph-refresh-button"
          disabled={busy || loading}
          onClick={() => loadOrders()}
        >
          {loading ? (
            <LoaderCircle
              size={17}
              className="billing-spinner"
            />
          ) : (
            <RefreshCw size={17} />
          )}

          Check Pending Orders
        </button>
      </div>

      {message && (
        <div
          className={`billing-payment-message billing-message-${messageType}`}
          role="status"
        >
          {message}
        </div>
      )}

      {loaded && orders.length > 0 && (
        <div className="ph-list">
          {orders.map((order) => (
            <article
              key={order._id}
              className="ph-payment-card"
            >
              <div className="ph-payment-top">
                <div>
                  <h3>
                    {formatAmount(order.amount)}
                  </h3>

                  <p>
                    {new Date(
                      order.createdAt
                    ).toLocaleString("en-IN")}
                  </p>
                </div>

                <button
                  type="button"
                  className="ph-refresh-button"
                  disabled={busy || loading}
                  onClick={() =>
                    recoverPayment(
                      order.razorpayOrderId
                    )
                  }
                >
                  Check Payment
                </button>
              </div>

              <div className="ph-reference">
                <span>Order Reference</span>

                <code>
                  {order.razorpayOrderId}
                </code>
              </div>
            </article>
          ))}
        </div>
      )}

      {nextCursor && (
        <button
          type="button"
          className="ph-refresh-button"
          disabled={busy || loading}
          onClick={() => loadOrders(nextCursor)}
        >
          Show Older Orders
        </button>
      )}
    </section>
  );
}

export default PaymentRecovery;
