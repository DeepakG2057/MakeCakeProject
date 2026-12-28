
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import BusinessCharts from "../components/LazyBusinessCharts";
import "../styles/Dashboard.css";

const operatingExpenseCategories = [
  "Electricity",
  "Rent",
  "Salary",
  "Marketing",
  "Other",
];

function Dashboard() {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [businessProfile, setBusinessProfile] = useState({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [
          productsResponse,
          lowStockResponse,
          salesResponse,
          expensesResponse,
        ] = await Promise.all([
          API.get("/products"),
          API.get("/products/low-stock"),
          API.get("/sales"),
          API.get("/expenses"),
        ]);

        setProducts(productsResponse.data.products || []);
        setLowStockProducts(lowStockResponse.data.products || []);
        setSales(salesResponse.data.sales || []);
        setExpenses(expensesResponse.data.expenses || []);

        try {
          const profileResponse = await API.get(
            "/auth/business-profile"
          );

          setBusinessProfile(
            profileResponse.data.businessProfile || {}
          );
        } catch (profileError) {
          console.error(
            "Could not fetch business profile:",
            profileError
          );
        }
      } catch (error) {
        setMessage(
          error.response?.data?.message ||
          "Could not fetch dashboard data"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // Product Analytics
  const totalProducts = products.length;

  const totalInventoryValue = products.reduce(
    (total, product) =>
      total + Number(product.price) * Number(product.stock),
    0
  );

  const lowStockCount = lowStockProducts.length;

  // Sales Analytics
  const totalSales = sales.length;

  const totalRevenue = sales.reduce(
    (total, sale) => total + Number(sale.totalAmount || 0),
    0
  );

  const averageOrderValue =
    totalSales > 0 ? totalRevenue / totalSales : 0;

  // Profit Tracking
  const trackedSales = sales.filter(
    (sale) =>
      Array.isArray(sale.items) &&
      sale.items.length > 0 &&
      sale.items.every(
        (item) =>
          item.costPrice !== undefined &&
          item.costPrice !== null &&
          Number.isFinite(Number(item.costPrice))
      )
  );

  const trackedRevenue = trackedSales.reduce(
    (total, sale) => total + Number(sale.totalAmount || 0),
    0
  );

  const costOfGoodsSold = trackedSales.reduce(
    (total, sale) =>
      total +
      sale.items.reduce(
        (itemTotal, item) =>
          itemTotal +
          Number(item.costPrice) * Number(item.quantity),
        0
      ),
    0
  );

  const grossProfit = trackedRevenue - costOfGoodsSold;

  const grossProfitMargin =
    trackedRevenue > 0
      ? (grossProfit / trackedRevenue) * 100
      : 0;

  const profitTrackingCoverage =
    totalSales > 0
      ? (trackedSales.length / totalSales) * 100
      : 0;

  // Operating Expense Analytics
  const operatingExpenses = expenses.filter((expense) =>
    operatingExpenseCategories.includes(expense.category)
  );

  const totalExpenses = operatingExpenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
  );

  // Net Profit Analytics
  const netProfit =
    profitTrackingCoverage === 100 && totalSales > 0
      ? grossProfit - totalExpenses
      : null;

  const netProfitMargin =
    netProfit !== null && trackedRevenue > 0
      ? (netProfit / trackedRevenue) * 100
      : null;

  // Monthly Analytics
  const now = new Date();

  const isThisMonth = (dateValue) => {
    if (!dateValue) return false;

    const date = new Date(dateValue);

    return (
      !Number.isNaN(date.getTime()) &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    );
  };

  const monthlyRevenue = sales
    .filter((sale) => isThisMonth(sale.createdAt))
    .reduce(
      (total, sale) => total + Number(sale.totalAmount || 0),
      0
    );

  const monthlyExpenses = operatingExpenses
    .filter((expense) => isThisMonth(expense.date))
    .reduce(
      (total, expense) => total + Number(expense.amount || 0),
      0
    );

  // Last 6 Months: Revenue, Expenses and Profit
  const monthlyChartData = Array.from(
    { length: 6 },
    (_, index) => {
      const date = new Date(
        now.getFullYear(),
        now.getMonth() - 5 + index,
        1
      );

      const year = date.getFullYear();
      const month = date.getMonth();

      const monthSales = sales.filter((sale) => {
        const saleDate = new Date(sale.createdAt);

        return (
          !Number.isNaN(saleDate.getTime()) &&
          saleDate.getFullYear() === year &&
          saleDate.getMonth() === month
        );
      });

      const monthExpenses = operatingExpenses.filter((expense) => {
        const expenseDate = new Date(expense.date);

        return (
          !Number.isNaN(expenseDate.getTime()) &&
          expenseDate.getFullYear() === year &&
          expenseDate.getMonth() === month
        );
      });

      const revenue = monthSales.reduce(
        (total, sale) =>
          total + Number(sale.totalAmount || 0),
        0
      );

      const expensesAmount = monthExpenses.reduce(
        (total, expense) =>
          total + Number(expense.amount || 0),
        0
      );

      const allSalesTracked =
        monthSales.length > 0 &&
        monthSales.every(
          (sale) =>
            Array.isArray(sale.items) &&
            sale.items.length > 0 &&
            sale.items.every(
              (item) =>
                item.costPrice !== undefined &&
                item.costPrice !== null &&
                Number.isFinite(Number(item.costPrice))
            )
        );

      let monthlyGrossProfit = null;
      let monthlyNetProfit = null;

      if (allSalesTracked) {
        const monthlyCOGS = monthSales.reduce(
          (total, sale) =>
            total +
            sale.items.reduce(
              (itemTotal, item) =>
                itemTotal +
                Number(item.costPrice) * Number(item.quantity),
              0
            ),
          0
        );

        monthlyGrossProfit = revenue - monthlyCOGS;
        monthlyNetProfit = monthlyGrossProfit - expensesAmount;
      }

      return {
        month: date.toLocaleString("en-IN", {
          month: "short",
        }),
        revenue,
        expenses: expensesAmount,
        grossProfit: monthlyGrossProfit,
        netProfit: monthlyNetProfit,
      };
    }
  );

  const formatCurrency = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  // Dynamic Business Branding
  const businessName =
    businessProfile.businessName?.trim() || "BizzUp";

  const dashboardTagline =
    businessProfile.businessTagline?.trim() ||
    "Welcome! Manage your business here.";

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <div>
          <h1>{businessName} Dashboard</h1>
          <p>{dashboardTagline}</p>
        </div>

        <button
          className="dashboard-button"
          onClick={() => navigate("/products")}
        >
          + Manage Products
        </button>
      </div>

      {loading ? (
        <p className="dashboard-message">
          Loading dashboard...
        </p>
      ) : message ? (
        <p className="dashboard-message">{message}</p>
      ) : (
        <>
          {/* BUSINESS OVERVIEW */}
          <h2 className="dashboard-section-title">
            Business Overview
          </h2>

          <div className="dashboard-stats">
            <div className="stat-card">
              <h3>Total Revenue</h3>
              <h2>{formatCurrency(totalRevenue)}</h2>
            </div>

            <div className="stat-card">
              <h3>Total Sales</h3>
              <h2>{totalSales}</h2>
            </div>

            <div className="stat-card">
              <h3>Average Order Value</h3>
              <h2>{formatCurrency(averageOrderValue)}</h2>
            </div>

            <div className="stat-card">
              <h3>Total Products</h3>
              <h2>{totalProducts}</h2>
            </div>

            <div className="stat-card">
              <h3>Inventory Value</h3>
              <h2>{formatCurrency(totalInventoryValue)}</h2>
            </div>

            <div className="stat-card">
              <h3>Low Stock Products</h3>
              <h2>{lowStockCount}</h2>
            </div>
          </div>

          {/* PROFIT ANALYTICS */}
          <h2 className="dashboard-section-title">
            Profit Analytics
          </h2>

          <div className="dashboard-stats">
            <div className="stat-card">
              <h3>Cost of Goods Sold</h3>
              <h2>{formatCurrency(costOfGoodsSold)}</h2>
            </div>

            <div className="stat-card">
              <h3>Gross Profit</h3>
              <h2>{formatCurrency(grossProfit)}</h2>
            </div>

            <div className="stat-card">
              <h3>Gross Profit Margin</h3>
              <h2>{grossProfitMargin.toFixed(2)}%</h2>
            </div>

            <div className="stat-card">
              <h3>Tracked Revenue</h3>
              <h2>{formatCurrency(trackedRevenue)}</h2>
            </div>

            <div className="stat-card">
              <h3>Profit Tracking Coverage</h3>
              <h2>{profitTrackingCoverage.toFixed(1)}%</h2>
              <p>
                {trackedSales.length} of {totalSales} sales tracked
              </p>
            </div>

            <div className="stat-card">
              <h3>Net Profit</h3>
              <h2>
                {netProfit !== null
                  ? formatCurrency(netProfit)
                  : "Not Available"}
              </h2>
            </div>

            <div className="stat-card">
              <h3>Net Profit Margin</h3>
              <h2>
                {netProfitMargin !== null
                  ? `${netProfitMargin.toFixed(2)}%`
                  : "Not Available"}
              </h2>
            </div>
          </div>

          <p className="dashboard-message">
            Profit calculations include only sales with complete
            product cost records. Net Profit is calculated by
            subtracting operating expenses from Gross Profit.
            Ingredients and Packaging are already included in
            Product Cost Price and are excluded from expenses.
            Older sales without saved cost prices are excluded.
          </p>

          {/* FINANCIAL OVERVIEW */}
          <h2 className="dashboard-section-title">
            Financial Overview
          </h2>

          <div className="dashboard-stats">
            <div className="stat-card">
              <h3>Total Expenses</h3>
              <h2>{formatCurrency(totalExpenses)}</h2>
            </div>

            <div className="stat-card">
              <h3>This Month Revenue</h3>
              <h2>{formatCurrency(monthlyRevenue)}</h2>
            </div>

            <div className="stat-card">
              <h3>This Month Expenses</h3>
              <h2>{formatCurrency(monthlyExpenses)}</h2>
            </div>
          </div>

          {/* BUSINESS PERFORMANCE CHARTS */}
          <BusinessCharts data={monthlyChartData} />
        </>
      )}

      {/* LOW STOCK ALERTS */}
      <h2 className="dashboard-section-title">
        Low Stock Alerts
      </h2>

      {loading ? (
        <p className="dashboard-message">
          Checking stock...
        </p>
      ) : message ? (
        <p className="dashboard-message">{message}</p>
      ) : lowStockProducts.length === 0 ? (
        <div className="low-stock-list">
          <p className="dashboard-message">
            All products have sufficient stock!
          </p>
        </div>
      ) : (
        <div className="low-stock-list">
          {lowStockProducts.map((product) => (
            <div className="low-stock-item" key={product._id}>
              <h3>{product.name}</h3>
              <p>Category: {product.category}</p>
              <p>Remaining Stock: {product.stock}</p>
              <p className="low-stock-warning">
                Low Stock!
              </p>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: "24px" }}>
        <button
          className="dashboard-button"
          onClick={() => navigate("/sales")}
        >
          View Sales →
        </button>
      </div>
    </div>
  );
}

export default Dashboard;
