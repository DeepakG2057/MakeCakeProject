import useSubmission from "../services/useSubmission";

import { useEffect, useState } from "react";
import {
  LockKeyhole,
  LoaderCircle,
} from "lucide-react";

import API from "../services/api";
import { useSubscription } from "../context/SubscriptionContext";
import SubscriptionNotice from "../components/SubscriptionNotice";
import "../styles/Expenses.css";

const categories = [
  "Electricity",
  "Rent",
  "Salary",
  "Marketing",
  "Other",
];

const isOperatingExpense = (expense) =>
  categories.includes(expense.category);

// BizUp uses India business days. Expense dates are stored as UTC calendar dates.
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
function sumExpenses(rows) {
  let paise = 0;
  for (const row of rows) {
    const value = Math.round(row.amount * 100);
    if (!Number.isSafeInteger(value) || value < 0 || !Number.isSafeInteger(paise + value)) return null;
    paise += value;
  }
  return paise / 100;
}

function Expenses() {
  const submission = useSubmission();
  // SUBSCRIPTION CONTEXT
  const {
    canWrite,
    refreshSubscription,
  } = useSubscription();

  const [expenses, setExpenses] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [editingId, setEditingId] = useState(null);

  const busy = saving || deletingId !== null;
  const writeDisabled = busy || !canWrite;

  const initialForm = {
    title: "",
    amount: "",
    category: "Electricity",
    date: today(),
    notes: "",
  };

  const [form, setForm] = useState(initialForm);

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

  // FETCH EXPENSES AND ANALYTICS
  const fetchExpenses = async () => {
    try {
      setLoading(true);

      const [expensesResponse, analyticsResponse] =
        await Promise.all([
          API.get("/expenses"),
          API.get("/expenses/analytics"),
        ]);

      setExpenses(
        expensesResponse.data.expenses || []
      );

      setAnalytics(analyticsResponse.data);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Failed to load expenses."
      );

      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  // OPERATING EXPENSES ONLY
  const operatingExpenses =
    expenses.filter(isOperatingExpense);

  const totalExpenses = sumExpenses(operatingExpenses);
  const month = today().slice(0, 7);
  const thisMonthExpenses = sumExpenses(
    operatingExpenses.filter(row => row.date?.slice(0, 7) === month)
  );

  // HANDLE FORM INPUT
  const handleChange = (e) => {
    if (writeDisabled) return;

    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // RESET FORM
  const resetForm = () => {
    setForm({
      ...initialForm,
      date: today(),
    });

    setEditingId(null);
  };

  // ADD OR UPDATE EXPENSE
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (writeDisabled) return;

    setMessage("");
    setMessageType("");

    if (!form.title.trim()) {
      setMessage("Please enter an expense title.");
      setMessageType("error");
      return;
    }

    const amount = Number(form.amount);

    if (
      !form.amount ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !/^\d+(?:\.\d{1,2})?$/.test(String(form.amount).trim()) ||
      !Number.isSafeInteger(Math.round(amount * 100)) ||
      Math.round(amount * 100) / 100 !== amount
    ) {
      setMessage("Please enter a valid expense amount.");
      setMessageType("error");
      return;
    }

    if (!categories.includes(form.category)) {
      setMessage(
        "Please select a valid expense category."
      );

      setMessageType("error");
      return;
    }

    if (!submission.start()) return;
    try {
      setSaving(true);

      const payload = {
        ...form,
        title: form.title.trim(),
        amount: String(form.amount).trim(),
      };

      if (editingId) {
        await API.put(
          `/expenses/${editingId}`,
          payload
        );

        setMessage(
          "Expense updated successfully."
        );
      } else {
        await API.post("/expenses", submission.payload("expense", payload));
        submission.clear();

        setMessage(
          "Expense added successfully."
        );
      }

      setMessageType("success");

      resetForm();

      await fetchExpenses();
    } catch (error) {
      await handleSubscriptionError(error);

      setMessage(
        error.response?.data?.message ||
          (!editingId && (!error.response || error.response.status >= 500)
            ? "Save unconfirmed. Retry without editing this form, or check history before entering it again."
            : "Failed to save expense.")
      );

      setMessageType("error");
    } finally {
      submission.end();
      setSaving(false);
    }
  };

  // EDIT EXPENSE
  const handleEdit = (expense) => {
    if (
      writeDisabled ||
      !isOperatingExpense(expense)
    ) {
      return;
    }

    setEditingId(expense._id);

    setForm({
      title: expense.title || "",
      amount: expense.amount || "",
      category: expense.category,
      date: expense.date?.slice(0, 10) || today(),
      notes: expense.notes || "",
    });

    setMessage("");
    setMessageType("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // DELETE EXPENSE
  const handleDelete = async (id) => {
    if (writeDisabled) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this expense?"
    );

    if (!confirmed || !submission.start()) return;

    try {
      setDeletingId(id);
      setMessage("");
      setMessageType("");

      await API.delete(`/expenses/${id}`);

      setMessage(
        "Expense deleted successfully."
      );

      setMessageType("success");

      if (editingId === id) {
        resetForm();
      }

      await fetchExpenses();
    } catch (error) {
      await handleSubscriptionError(error);

      setMessage(
        error.response?.data?.message ||
          "Failed to delete expense."
      );

      setMessageType("error");
    } finally {
      submission.end();
      setDeletingId(null);
    }
  };

  // FORMAT CURRENCY
  const formatCurrency = (amount) => amount == null ? "Unavailable" :
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  const categoryExpenses =
    analytics?.categoryExpenses || [];

  // LOADING STATE
  if (loading) {
    return (
      <div className="expenses-page">
        <p className="loading-text">
          Loading expenses...
        </p>
      </div>
    );
  }

  return (
    <div className="expenses-page">

      {/* PAGE HEADER */}

      <div className="expenses-header">
        <div>
          <h1>Expenses</h1>

          <p>
            Track and manage your business operating expenses.
          </p>
        </div>
      </div>

      {/* SUBSCRIPTION NOTICE */}

      <SubscriptionNotice feature="your expenses" />

      {/* STATUS MESSAGE */}

      {message && (
        <div
          className={`expense-message ${messageType}`}
          role={
            messageType === "error"
              ? "alert"
              : "status"
          }
        >
          {message}
        </div>
      )}

      {/* EXPENSE STATISTICS */}

      <div className="expense-stats">

        <div className="expense-stat-card">
          <span>Total Operating Expenses</span>

          <h2>
            {formatCurrency(totalExpenses)}
          </h2>
        </div>

        <div className="expense-stat-card">
          <span>This Month</span>

          <h2>
            {formatCurrency(thisMonthExpenses)}
          </h2>
        </div>

        <div className="expense-stat-card">
          <span>Expense Records</span>

          <h2>
            {operatingExpenses.length}
          </h2>
        </div>

      </div>

      <div className="expense-content">

        {/* EXPENSE FORM */}

        <div
          className={`expense-form-card ${
            !canWrite
              ? "expense-form-readonly"
              : ""
          }`}
        >

          <div className="expense-form-heading">

            <h2>
              {editingId
                ? "Update Expense"
                : "Add New Expense"}
            </h2>

            {!canWrite && (
              <span className="expense-locked-label">
                <LockKeyhole size={14} />
                Editing Disabled
              </span>
            )}

          </div>

          <form onSubmit={handleSubmit}>

            <div className="form-group">

              <label htmlFor="expense-title">
                Expense Title
              </label>

              <input
                id="expense-title"
                type="text"
                name="title" maxLength={150}
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Electricity bill"
                disabled={writeDisabled}
                required
              />

            </div>

            <div className="form-group">

              <label htmlFor="expense-amount">
                Amount (₹)
              </label>

              <input
                id="expense-amount"
                type="number"
                name="amount"
                value={form.amount}
                onChange={handleChange}
                placeholder="Enter amount"
                min="0.01"
                step="0.01"
                disabled={writeDisabled}
                required
              />

            </div>

            <div className="form-group">

              <label htmlFor="expense-category">
                Category
              </label>

              <select
                id="expense-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                disabled={writeDisabled}
                required
              >
                {categories.map((category) => (
                  <option
                    key={category}
                    value={category}
                  >
                    {category}
                  </option>
                ))}
              </select>

            </div>

            <div className="form-group">

              <label htmlFor="expense-date">
                Date
              </label>

              <input
                id="expense-date"
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
                disabled={writeDisabled}
                required
              />

            </div>

            <div className="form-group">

              <label htmlFor="expense-notes">
                Notes (Optional)
              </label>

              <textarea
                id="expense-notes"
                name="notes" maxLength={2000}
                value={form.notes}
                onChange={handleChange}
                placeholder="Add any additional details..."
                rows="3"
                disabled={writeDisabled}
              />

            </div>

            {/* FORM ACTIONS */}

            <div className="expense-form-actions">

              <button
                type="submit"
                className="expense-submit-btn"
                disabled={writeDisabled}
              >
                {saving ? (
                  <>
                    <LoaderCircle
                      size={17}
                      className="expense-spinner"
                    />
                    Saving...
                  </>
                ) : !canWrite ? (
                  <>
                    <LockKeyhole size={16} />
                    Subscription Required
                  </>
                ) : editingId ? (
                  "Update Expense"
                ) : (
                  "Add Expense"
                )}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={resetForm}
                  disabled={busy}
                >
                  Cancel
                </button>
              )}

            </div>

          </form>

        </div>

        {/* CATEGORY-WISE EXPENSE ANALYTICS */}

        <div className="expense-analytics-card">

          <h2>Category-wise Expenses</h2>

          <p>
            Understand where your operating costs go.
          </p>

          {categoryExpenses.length === 0 ? (

            <p className="empty-text">
              No expense data available yet.
            </p>

          ) : (

            <div className="category-expense-list">

              {categoryExpenses.map((item) => (
                <div
                  className="category-expense-item"
                  key={item.category}
                >

                  <div className="category-expense-info">

                    <span>{item.category}</span>

                    <strong>
                      {formatCurrency(item.totalAmount)}
                    </strong>

                  </div>

                  <div className="category-expense-bar">

                    <div
                      className="category-expense-fill"
                      style={{
                        width: Math.max(0, Math.min(100, item.percentage || 0)) + "%",
                      }}
                    />

                  </div>

                </div>
              ))}

            </div>

          )}

        </div>

      </div>

      {/* EXPENSE HISTORY */}

      <div className="expense-history-card">

        <div className="expense-history-header">

          <div>
            <h2>Expense History</h2>

            <p>
              All recorded expenses, including older entries.
            </p>
          </div>

          <span>
            {expenses.length} Records
          </span>

        </div>

        {expenses.length === 0 ? (

          <p className="empty-text">
            No expenses added yet.
          </p>

        ) : (

          <div className="expense-table-wrapper">

            <table className="expense-table">

              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {expenses.map((expense) => {
                  const isIncluded =
                    isOperatingExpense(expense);

                  return (
                    <tr key={expense._id}>

                      <td>
                        {expense.title}
                      </td>

                      <td>
                        {isIncluded ? (
                          expense.category
                        ) : (
                          <span>
                            {expense.category} (Excluded)
                          </span>
                        )}
                      </td>

                      <td>
                        {formatCurrency(expense.amount)}
                      </td>

                      <td>
                        {new Date(
                          expense.date
                        ).toLocaleDateString("en-IN", { timeZone: "UTC" })}
                      </td>

                      <td>
                        {expense.notes || "-"}
                      </td>

                      <td>

                        <div className="expense-actions">

                          {isIncluded && (
                            <button
                              type="button"
                              className="edit-btn"
                              onClick={() =>
                                handleEdit(expense)
                              }
                              disabled={writeDisabled}
                              title={
                                !canWrite
                                  ? "Active subscription required"
                                  : "Edit expense"
                              }
                            >
                              {!canWrite && (
                                <LockKeyhole size={13} />
                              )}

                              Edit
                            </button>
                          )}

                          <button
                            type="button"
                            className="delete-btn"
                            onClick={() =>
                              handleDelete(expense._id)
                            }
                            disabled={writeDisabled}
                            title={
                              !canWrite
                                ? "Active subscription required"
                                : "Delete expense"
                            }
                          >
                            {deletingId === expense._id ? (
                              <>
                                <LoaderCircle
                                  size={14}
                                  className="expense-spinner"
                                />
                                Deleting...
                              </>
                            ) : (
                              <>
                                {!canWrite && (
                                  <LockKeyhole size={13} />
                                )}

                                Delete
                              </>
                            )}
                          </button>

                        </div>

                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>
  );
}

export default Expenses;
