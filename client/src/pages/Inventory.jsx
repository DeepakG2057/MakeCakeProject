import useSubmission from "../services/useSubmission";

import { useEffect, useState, useRef } from "react";
import {
  Trash2,
  AlertTriangle,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";

import API from "../services/api";
import { useSubscription } from "../context/SubscriptionContext";
import SubscriptionNotice from "../components/SubscriptionNotice";
import "../styles/Inventory.css";

function Inventory() {
  const submission = useSubmission();

  // SUBSCRIPTION CONTEXT
  const {
    canWrite,
    refreshSubscription,
  } = useSubscription();

  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  // RESET HISTORY STATES
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [resetMessageType, setResetMessageType] = useState("");

  const resetDialogRef = useRef(null);

  const [form, setForm] = useState({
    productId: "",
    type: "IN",
    quantity: "",
    reason: "",
  });

  const busy = saving || resetting;

  const writeDisabled =
    busy || !canWrite || showResetModal;

  const resetDisabled =
    busy || !canWrite || history.length === 0;

  // HANDLE SUBSCRIPTION ERRORS
  const handleSubscriptionError = async (error) => {
    const code = error.response?.data?.code;

    if (
      code === "SUBSCRIPTION_EXPIRED" ||
      code === "SUBSCRIPTION_REQUIRED"
    ) {
      await refreshSubscription();
    }
  };

  // FETCH INVENTORY ON PAGE LOAD
  useEffect(() => {
    fetchInventory();
  }, []);

  // RESET MODAL CONTROL
  useEffect(() => {
    const dialog = resetDialogRef.current;

    if (showResetModal && dialog && !dialog.open) {
      dialog.showModal();
    }

    if (!showResetModal && dialog?.open) {
      dialog.close();
    }
  }, [showResetModal]);

  // CLOSE RESET MODAL IF WRITE ACCESS IS LOST
  useEffect(() => {
    if (!canWrite && !resetting) {
      setShowResetModal(false);
    }
  }, [canWrite, resetting]);

  // FETCH PRODUCTS AND STOCK HISTORY
  const fetchInventory = async () => {
    try {
      const [productsResponse, historyResponse] =
        await Promise.all([
          API.get("/products"),
          API.get("/stock/history"),
        ]);

      const fetchedProducts =
        productsResponse.data.products || [];

      setProducts(fetchedProducts);
      setHistory(historyResponse.data.history || []);

      setForm((prev) => ({
        ...prev,
        productId: fetchedProducts.some(
          (product) => product._id === prev.productId
        )
          ? prev.productId
          : fetchedProducts[0]?._id || "",
      }));
    } catch (error) {
      console.error("Error fetching inventory:", error.name);

      setMessage(
        error.response?.data?.message ||
          "Unable to load inventory."
      );

      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  // HANDLE FORM INPUT
  const handleChange = (e) => {
    if (writeDisabled) return;

    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  // UPDATE STOCK
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (writeDisabled) return;

    setMessage("");
    setMessageType("");

    const quantity = Number(form.quantity);

    if (
      !form.productId ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) {
      setMessage(
        "Please select a product and enter a valid whole-number quantity."
      );

      setMessageType("error");
      return;
    }

    const product = products.find(x => x._id === form.productId);
    if (!product || !["IN","OUT"].includes(form.type) ||
        (form.type === "OUT" && quantity > product.stock) ||
        (form.type === "IN" && !Number.isSafeInteger(product.stock + quantity))) {
      setMessage("Check product and available stock. Refresh if another sale was made.");
      setMessageType("error");
      return;
    }
    if (!submission.start()) return;

    try {
      setSaving(true);

      const endpoint =
        form.type === "IN"
          ? "/stock/in"
          : "/stock/out";

      const response = await API.post(endpoint, submission.payload(endpoint, {
        productId: form.productId,
        quantity,
        reason: form.reason,
      }));
      submission.clear();

      setMessage(
        response.data.message ||
          "Stock updated successfully!"
      );

      setMessageType("success");

      setForm((prev) => ({
        ...prev,
        quantity: "",
        reason: "",
      }));

      await fetchInventory();
    } catch (error) {
      await handleSubscriptionError(error);

      setMessage(
        error.response?.data?.message ||
          "Update unconfirmed. Check history before retrying. Retry unchanged in this tab to reuse the request."
      );

      setMessageType("error");
    } finally {
      submission.end();
      setSaving(false);
    }
  };

  // OPEN RESET CONFIRMATION POPUP
  const openResetModal = () => {
    if (resetDisabled || showResetModal) return;

    setResetMessage("");
    setResetMessageType("");
    setShowResetModal(true);
  };

  // CLOSE CONFIRMATION POPUP
  const closeResetModal = () => {
    if (resetting) return;

    setShowResetModal(false);
  };

  // RESET STOCK TRANSACTION HISTORY
  const handleResetHistory = async () => {
    if (resetDisabled || !showResetModal || !submission.start()) return;

    try {
      setResetting(true);
      setResetMessage("");
      setResetMessageType("");

      const response = await API.delete(
        "/stock/history/reset"
      );

      const deletedCount =
        response.data.deletedTransactionsCount ?? 0;

      setHistory([]);
      setShowResetModal(false);

      setResetMessage(
        `Stock history reset successfully. ${deletedCount} transaction(s) deleted.`
      );

      setResetMessageType("success");

      await fetchInventory();
    } catch (error) {
      await handleSubscriptionError(error);

      setResetMessage(
        error.response?.data?.message ||
          "Unable to reset stock history."
      );

      setResetMessageType("error");

      const code = error.response?.data?.code;

      if (
        code === "SUBSCRIPTION_EXPIRED" ||
        code === "SUBSCRIPTION_REQUIRED"
      ) {
        setShowResetModal(false);
      }
    } finally {
      submission.end();
      setResetting(false);
    }
  };

  // LOADING STATE
  if (loading) {
    return (
      <div className="inventory-page">
        Loading inventory...
      </div>
    );
  }

  return (
    <div className="inventory-page">

      {/* PAGE HEADER */}

      <h1>Inventory Management</h1>

      <p>
        Manage your stock and track inventory movements.
      </p>

      {/* SUBSCRIPTION NOTICE */}

      <SubscriptionNotice feature="your inventory" />

      {/* STOCK UPDATE FORM */}

      <div
        className={`inventory-section ${
          !canWrite ? "inventory-section-readonly" : ""
        }`}
      >
        <div className="inventory-form-heading">
          <h2>Update Stock</h2>

          {!canWrite && (
            <span className="inventory-locked-label">
              <LockKeyhole size={14} />
              Editing Disabled
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit}>

          <div>
            <label htmlFor="inventory-product">
              Select Product
            </label>

            <select
              id="inventory-product"
              name="productId"
              value={form.productId}
              onChange={handleChange}
              disabled={writeDisabled}
              required
            >
              <option value="">
                Choose a product
              </option>

              {products.map((product) => (
                <option
                  key={product._id}
                  value={product._id}
                >
                  {product.name} (Stock: {product.stock})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="inventory-type">
              Transaction Type
            </label>

            <select
              id="inventory-type"
              name="type"
              value={form.type}
              onChange={handleChange}
              disabled={writeDisabled}
            >
              <option value="IN">
                Stock IN (+)
              </option>

              <option value="OUT">
                Stock OUT (-)
              </option>
            </select>
          </div>

          <div>
            <label htmlFor="inventory-quantity">
              Quantity
            </label>

            <input
              id="inventory-quantity"
              type="number"
              name="quantity"
              min="1"
              step="1"
              value={form.quantity}
              onChange={handleChange}
              placeholder="Enter quantity"
              disabled={writeDisabled}
              required
            />
          </div>

          <div>
            <label htmlFor="inventory-reason">
              Reason
            </label>

            <input
              id="inventory-reason"
              type="text"
              name="reason" maxLength={500}
              value={form.reason}
              onChange={handleChange}
              placeholder="e.g. New stock received"
              disabled={writeDisabled}
            />
          </div>

          <button
            type="submit"
            className="inventory-update-btn"
            disabled={
              writeDisabled ||
              products.length === 0
            }
          >
            {saving ? (
              <>
                <LoaderCircle
                  size={17}
                  className="inventory-reset-spinner"
                />
                Updating...
              </>
            ) : !canWrite ? (
              <>
                <LockKeyhole size={16} />
                Subscription Required
              </>
            ) : (
              "Update Stock"
            )}
          </button>

        </form>

        {message && (
          <p
            className={`inventory-message ${messageType}`}
            role={
              messageType === "error"
                ? "alert"
                : "status"
            }
          >
            {message}
          </p>
        )}

        {products.length === 0 && (
          <p>
            {canWrite
              ? "Add products first before updating stock."
              : "No products available."}
          </p>
        )}

      </div>

      {/* CURRENT STOCK */}

      <div className="inventory-section">

        <h2>Current Stock</h2>

        {products.length === 0 ? (
          <p>No products found.</p>
        ) : (
          <div className="inventory-table-wrapper">

            <table className="inventory-table">

              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Stock</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>

                {products.map((product) => {
                  const isLowStock =
                    product.stock <=
                    (product.lowStockThreshold ?? 5);

                  return (
                    <tr key={product._id}>

                      <td>{product.name}</td>

                      <td>
                        {product.category || "-"}
                      </td>

                      <td>{product.stock}</td>

                      <td>
                        <span
                          className={
                            isLowStock
                              ? "stock-low"
                              : "stock-good"
                          }
                        >
                          {isLowStock
                            ? "Low Stock"
                            : "In Stock"}
                        </span>
                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>
        )}

      </div>

      {/* STOCK HISTORY */}

      <div className="inventory-section">

        <div className="inventory-history-header">

          <div>
            <h2>Stock History</h2>

            <p className="inventory-history-count">
              {history.length} transaction(s)
            </p>
          </div>

          <button
            type="button"
            className="inventory-reset-btn"
            onClick={openResetModal}
            disabled={resetDisabled || showResetModal}
            title={
              !canWrite
                ? "Active subscription required"
                : "Reset stock history"
            }
          >
            {!canWrite ? (
              <LockKeyhole size={16} />
            ) : (
              <Trash2
                size={16}
                strokeWidth={1.8}
              />
            )}

            Reset History
          </button>

        </div>

        {resetMessage && !showResetModal && (
          <p
            className={`inventory-message ${resetMessageType}`}
            role={
              resetMessageType === "error"
                ? "alert"
                : "status"
            }
          >
            {resetMessage}
          </p>
        )}

        {history.length === 0 ? (
          <p>No stock transactions yet.</p>
        ) : (
          <div className="inventory-table-wrapper">

            <table className="inventory-table">

              <thead>
                <tr>
                  <th>Product</th>
                  <th>Type</th>
                  <th>Quantity</th>
                  <th>Previous Stock</th>
                  <th>New Stock</th>
                  <th>Reason</th>
                  <th>Date &amp; time</th>
                </tr>
              </thead>

              <tbody>

                {history.map((transaction) => (
                  <tr key={transaction._id}>

                    <td>
                      {transaction.productName || transaction.product?.name || "Deleted product"}
                    </td>

                    <td>
                      <span
                        className={
                          transaction.type === "IN"
                            ? "stock-in"
                            : "stock-out"
                        }
                      >
                        {transaction.type}
                      </span>
                    </td>

                    <td>
                      {transaction.quantity}
                    </td>

                    <td>
                      {transaction.previousStock}
                    </td>

                    <td>
                      {transaction.newStock}
                    </td>

                    <td>
                      {transaction.reason || "-"}
                    </td>
                    <td>{transaction.createdAt ? new Date(transaction.createdAt).toLocaleString("en-IN") : "-"}</td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

      </div>

      {/* RESET CONFIRMATION MODAL */}

      <dialog
        ref={resetDialogRef}
        className="inventory-reset-modal"
        aria-labelledby="inventory-reset-title"
        aria-describedby="inventory-reset-description"
        onCancel={(e) => {
          e.preventDefault();
          closeResetModal();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            closeResetModal();
          }
        }}
      >

        <div className="inventory-modal-content">

          <div className="inventory-modal-icon">
            <AlertTriangle
              size={28}
              strokeWidth={1.8}
            />
          </div>

          <h2 id="inventory-reset-title">
            Reset stock history?
          </h2>

          <p id="inventory-reset-description">
            This will permanently delete all{" "}
            <strong>{history.length}</strong>{" "}
            stock transaction records.
          </p>

          <div className="inventory-modal-info">

            <p>
              The following data will remain unchanged:
            </p>

            <ul>
              <li>Current stock quantities</li>
              <li>Products and prices</li>
              <li>Sales and invoices</li>
              <li>Customer purchase history</li>
            </ul>

          </div>

          <p className="inventory-modal-warning">
            This action cannot be undone.
          </p>

          {resetMessage &&
            resetMessageType === "error" && (
              <p
                className="inventory-message error"
                role="alert"
              >
                {resetMessage}
              </p>
            )}

          <div className="inventory-modal-actions">

            <button
              type="button"
              className="inventory-modal-cancel"
              onClick={closeResetModal}
              disabled={resetting}
              autoFocus
            >
              Cancel
            </button>

            <button
              type="button"
              className="inventory-modal-confirm"
              onClick={handleResetHistory}
              disabled={resetDisabled}
            >
              {resetting ? (
                <>
                  <LoaderCircle
                    size={17}
                    className="inventory-reset-spinner"
                  />
                  Resetting...
                </>
              ) : !canWrite ? (
                <>
                  <LockKeyhole size={17} />
                  Subscription Required
                </>
              ) : (
                <>
                  <Trash2 size={17} />
                  Reset History
                </>
              )}
            </button>

          </div>

        </div>

      </dialog>

    </div>
  );
}

export default Inventory;
