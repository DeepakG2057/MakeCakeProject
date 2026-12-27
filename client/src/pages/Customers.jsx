
import { useEffect, useState } from "react";
import {
  LockKeyhole,
  LoaderCircle,
  Trash2,
} from "lucide-react";

import API from "../services/api";
import { useSubscription } from "../context/SubscriptionContext";
import SubscriptionNotice from "../components/SubscriptionNotice";
import "../styles/Customers.css";

function Customers() {
  // SUBSCRIPTION CONTEXT
  const {
    canWrite,
    refreshSubscription,
  } = useSubscription();

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");

  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(true);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSales, setCustomerSales] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [resetting, setResetting] = useState(false);

  const resetDisabled = resetting || !canWrite;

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

  // FETCH DATA ON PAGE LOAD
  useEffect(() => {
    fetchCustomers();
    fetchCustomerInsights();
  }, []);

  // FETCH CUSTOMERS
  const fetchCustomers = async () => {
    try {
      const response = await API.get("/sales/customers");

      setCustomers(response.data.customers || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Unable to load customers."
      );
    } finally {
      setLoading(false);
    }
  };

  // FETCH CUSTOMER INSIGHTS
  const fetchCustomerInsights = async () => {
    try {
      const response = await API.get(
        "/sales/customer-insights"
      );

      setInsights(response.data);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Unable to load customer insights."
      );
    } finally {
      setInsightsLoading(false);
    }
  };

  // RESET ALL SALES
  const handleResetSales = async () => {
    if (resetDisabled) return;

    const confirmed = window.confirm(
      "WARNING: This will permanently delete ALL your sales and customer purchase history. Product stock will be restored. Expenses and products will remain safe. Are you sure?"
    );

    if (!confirmed) return;

    try {
      setResetting(true);
      setMessage("");

      const response = await API.delete("/sales/reset");

      setSelectedCustomer(null);
      setCustomerSales([]);
      setSearch("");

      // Clear old data after successful reset
      setCustomers([]);
      setInsights(null);
      setInsightsLoading(true);

      try {
        const [customersResponse, insightsResponse] =
          await Promise.all([
            API.get("/sales/customers"),
            API.get("/sales/customer-insights"),
          ]);

        setCustomers(
          customersResponse.data.customers || []
        );

        setInsights(insightsResponse.data);

        setMessage(
          `${response.data.message} Deleted sales: ${response.data.deletedSalesCount}. Restored products: ${response.data.restoredProductsCount}.`
        );
      } catch (refreshError) {
        setMessage(
          "Sales were reset successfully, but the customer data could not be refreshed. Please reload the page."
        );
      } finally {
        setInsightsLoading(false);
      }
    } catch (error) {
      await handleSubscriptionError(error);

      setMessage(
        error.response?.data?.message ||
          "Unable to reset sales."
      );
    } finally {
      setResetting(false);
    }
  };

  // FETCH CUSTOMER PURCHASE HISTORY
  const fetchCustomerHistory = async (customer) => {
    if (resetting || historyLoading) return;

    setSelectedCustomer(customer);
    setCustomerSales([]);
    setHistoryLoading(true);
    setMessage("");

    try {
      const response = await API.get(
        `/sales/customers/${encodeURIComponent(customer._id)}`
      );

      setCustomerSales(response.data.sales || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Unable to load customer purchase history."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  // SEARCH CUSTOMERS
  const filteredCustomers = customers.filter((customer) => {
    const name = customer.customerName || "";
    const phone = customer.customerPhone || "";

    return (
      name.toLowerCase().includes(search.toLowerCase()) ||
      phone.includes(search)
    );
  });

  // FORMAT CURRENCY
  const formatCurrency = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  // LOADING STATE
  if (loading) {
    return (
      <div className="customers-page">
        Loading customers...
      </div>
    );
  }

  // CUSTOMER ANALYTICS
  const overview = insights?.overview;

  const topSpending =
    insights?.topSpendingCustomers || [];

  const frequentCustomers =
    insights?.frequentCustomers || [];

  const revenueDistribution =
    insights?.revenueDistribution || [];

  const maxRevenue = Math.max(
    ...revenueDistribution.map((item) =>
      Number(item.totalSpent || 0)
    ),
    1
  );

  return (
    <div className="customers-page">

      {/* PAGE HEADER */}

      <div className="customers-header">

        <div>
          <h1>Customer Management</h1>

          <p>
            Manage your customers and understand their behaviour.
          </p>
        </div>

        <div className="customers-header-actions">

          <div className="customers-count">
            {customers.length} Customers
          </div>

          <button
            type="button"
            className="customers-reset-btn"
            onClick={handleResetSales}
            disabled={resetDisabled || historyLoading}
            title={
              !canWrite
                ? "Active subscription required"
                : "Reset all sales and customer purchase history"
            }
          >
            {resetting ? (
              <>
                <LoaderCircle
                  size={16}
                  className="customers-reset-spinner"
                />
                Resetting...
              </>
            ) : !canWrite ? (
              <>
                <LockKeyhole size={16} />
                Reset All Sales
              </>
            ) : (
              <>
                <Trash2 size={16} />
                Reset All Sales
              </>
            )}
          </button>

        </div>

      </div>

      {/* SUBSCRIPTION NOTICE */}

      <SubscriptionNotice feature="your customer and sales records" />

      {message && (
        <p className="customers-message" role="status">
          {message}
        </p>
      )}

      {selectedCustomer ? (

        /* CUSTOMER DETAIL VIEW */

        <div className="customers-card">

          <button
            type="button"
            className="customer-back-button"
            disabled={historyLoading || resetting}
            onClick={() => {
              setSelectedCustomer(null);
              setCustomerSales([]);
              setMessage("");
            }}
          >
            ← Back to Customers
          </button>

          <div className="customer-detail-header">
            <div>
              <h2>
                {selectedCustomer.customerName}
              </h2>

              <p>
                {selectedCustomer.customerPhone ||
                  "Phone not provided"}
              </p>
            </div>
          </div>

          <div className="customers-stats">

            <div className="customer-stat-card">
              <h3>Total Orders</h3>

              <h2>
                {selectedCustomer.totalOrders}
              </h2>
            </div>

            <div className="customer-stat-card">
              <h3>Total Spent</h3>

              <h2>
                {formatCurrency(
                  selectedCustomer.totalSpent
                )}
              </h2>
            </div>

            <div className="customer-stat-card">
              <h3>Last Purchase</h3>

              <h2>
                {selectedCustomer.lastPurchase
                  ? new Date(
                      selectedCustomer.lastPurchase
                    ).toLocaleDateString("en-IN")
                  : "-"}
              </h2>
            </div>

          </div>

          <h2 className="customer-history-title">
            Purchase History
          </h2>

          {historyLoading ? (
            <p>Loading purchase history...</p>
          ) : customerSales.length === 0 ? (
            <p className="customers-empty">
              No purchase history found.
            </p>
          ) : (
            <div className="customer-orders-list">

              {customerSales.map((sale) => (
                <div
                  className="customer-order-card"
                  key={sale._id}
                >

                  <div className="customer-order-header">

                    <div>
                      <h3>
                        Order #
                        {sale._id.slice(-6).toUpperCase()}
                      </h3>

                      <p>
                        {new Date(
                          sale.createdAt
                        ).toLocaleString("en-IN")}
                      </p>
                    </div>

                    <strong>
                      {formatCurrency(sale.totalAmount)}
                    </strong>

                  </div>

                  <div className="customer-order-items">

                    {sale.items.map((item, index) => (
                      <div
                        className="customer-order-item"
                        key={item._id || index}
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>

                        <span>
                          {formatCurrency(item.subtotal)}
                        </span>
                      </div>
                    ))}

                  </div>

                  <div className="customer-order-footer">

                    <span>
                      Payment: {sale.paymentMethod}
                    </span>

                    {sale.notes && (
                      <span>
                        Notes: {sale.notes}
                      </span>
                    )}

                  </div>

                </div>
              ))}

            </div>
          )}

        </div>

      ) : (

        <>

          {/* CUSTOMER INSIGHTS */}

          <section className="customer-insights">

            <div className="insights-heading">

              <div>
                <h2>Customer Insights</h2>

                <p>
                  Understand your customers and their spending patterns.
                </p>
              </div>

            </div>

            {insightsLoading ? (

              <div className="customers-card">
                Loading customer insights...
              </div>

            ) : insights ? (

              <>

                <div className="customers-stats insights-stats">

                  <div className="customer-stat-card">
                    <h3>Average Order Value</h3>

                    <h2>
                      {formatCurrency(
                        overview?.averageOrderValue
                      )}
                    </h2>
                  </div>

                  <div className="customer-stat-card">
                    <h3>New Customers</h3>

                    <h2>
                      {overview?.newCustomers || 0}
                    </h2>

                    <p>Only one order so far</p>
                  </div>

                  <div className="customer-stat-card">
                    <h3>Repeat Customers</h3>

                    <h2>
                      {overview?.repeatCustomers || 0}
                    </h2>

                    <p>
                      {Number(
                        overview?.repeatCustomerRate || 0
                      ).toFixed(1)}
                      % of all customers
                    </p>
                  </div>

                </div>

                <div className="insights-grid">

                  {/* TOP SPENDING CUSTOMERS */}

                  <div className="customers-card insight-panel">

                    <h2>Top Spending Customers</h2>

                    {topSpending.length === 0 ? (

                      <p className="customers-empty">
                        No customer data yet.
                      </p>

                    ) : (

                      <div className="insight-list">

                        {topSpending.map((customer, index) => (
                          <div
                            className="insight-list-item"
                            key={customer._id}
                          >

                            <div className="insight-rank">
                              {index + 1}
                            </div>

                            <div className="insight-customer-info">

                              <strong>
                                {customer.customerName ||
                                  "Walk-in Customer"}
                              </strong>

                              <span>
                                {customer.totalOrders} orders
                              </span>

                            </div>

                            <strong className="insight-value">
                              {formatCurrency(
                                customer.totalSpent
                              )}
                            </strong>

                          </div>
                        ))}

                      </div>

                    )}

                  </div>

                  {/* FREQUENT CUSTOMERS */}

                  <div className="customers-card insight-panel">

                    <h2>Frequent Customers</h2>

                    {frequentCustomers.length === 0 ? (

                      <p className="customers-empty">
                        No customer data yet.
                      </p>

                    ) : (

                      <div className="insight-list">

                        {frequentCustomers.map((customer, index) => (
                          <div
                            className="insight-list-item"
                            key={customer._id}
                          >

                            <div className="insight-rank">
                              {index + 1}
                            </div>

                            <div className="insight-customer-info">

                              <strong>
                                {customer.customerName ||
                                  "Walk-in Customer"}
                              </strong>

                              <span>
                                Spent{" "}
                                {formatCurrency(
                                  customer.totalSpent
                                )}
                              </span>

                            </div>

                            <strong className="insight-value">
                              {customer.totalOrders} orders
                            </strong>

                          </div>
                        ))}

                      </div>

                    )}

                  </div>

                </div>

                {/* REVENUE DISTRIBUTION */}

                <div className="customers-card revenue-distribution">

                  <h2>Revenue Distribution</h2>

                  <p>
                    Revenue contribution from your top customers.
                  </p>

                  {revenueDistribution.length === 0 ? (

                    <p className="customers-empty">
                      No revenue data yet.
                    </p>

                  ) : (

                    <div className="revenue-bars">

                      {revenueDistribution.map((item, index) => (
                        <div
                          className="revenue-bar-item"
                          key={`${item.name}-${index}`}
                        >

                          <div className="revenue-bar-label">

                            <strong>{item.name}</strong>

                            <span>
                              {formatCurrency(item.totalSpent)}
                            </span>

                          </div>

                          <div className="revenue-bar-track">

                            <div
                              className="revenue-bar-fill"
                              style={{
                                width: `${
                                  (Number(item.totalSpent || 0) /
                                    maxRevenue) *
                                  100
                                }%`,
                              }}
                            />

                          </div>

                        </div>
                      ))}

                    </div>

                  )}

                </div>

              </>

            ) : (

              <div className="customers-card">

                <p className="customers-message">
                  Customer insights could not be loaded.
                </p>

              </div>

            )}

          </section>

          {/* CUSTOMER MANAGEMENT */}

          <div className="customers-stats">

            <div className="customer-stat-card">

              <h3>Total Customers</h3>

              <h2>{customers.length}</h2>

            </div>

            <div className="customer-stat-card">

              <h3>Total Customer Revenue</h3>

              <h2>
                {formatCurrency(
                  customers.reduce(
                    (total, customer) =>
                      total + Number(customer.totalSpent || 0),
                    0
                  )
                )}
              </h2>

            </div>

            <div className="customer-stat-card">

              <h3>Total Orders</h3>

              <h2>
                {customers.reduce(
                  (total, customer) =>
                    total + Number(customer.totalOrders || 0),
                  0
                )}
              </h2>

            </div>

          </div>

          {/* CUSTOMER LIST */}

          <div className="customers-card">

            <div className="customers-toolbar">

              <h2>All Customers</h2>

              {/* SEARCH REMAINS AVAILABLE */}

              <input
                type="text"
                placeholder="Search by name or phone..."
                aria-label="Search customers by name or phone"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

            </div>

            {filteredCustomers.length === 0 ? (

              <p className="customers-empty">
                No customers found.
              </p>

            ) : (

              <div className="customers-table-wrapper">

                <table className="customers-table">

                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th>Total Orders</th>
                      <th>Total Spent</th>
                      <th>Last Purchase</th>
                    </tr>
                  </thead>

                  <tbody>

                    {filteredCustomers.map((customer) => (
                      <tr
                        key={customer._id}
                        onClick={() =>
                          fetchCustomerHistory(customer)
                        }
                        className="customer-clickable-row"
                      >

                        <td>
                          {customer.customerName}
                        </td>

                        <td>
                          {customer.customerPhone ||
                            "Not provided"}
                        </td>

                        <td>
                          {customer.totalOrders}
                        </td>

                        <td>
                          {formatCurrency(customer.totalSpent)}
                        </td>

                        <td>
                          {customer.lastPurchase
                            ? new Date(
                                customer.lastPurchase
                              ).toLocaleDateString("en-IN")
                            : "-"}
                        </td>

                      </tr>
                    ))}

                  </tbody>

                </table>

              </div>

            )}

          </div>

        </>

      )}

    </div>
  );
}

export default Customers;
