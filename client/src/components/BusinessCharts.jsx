
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

function BusinessCharts({ data }) {
  const formatCurrency = (value) =>
    `₹${Number(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  const chartTooltipStyle = {
    background: "var(--bg-secondary)",
    border: "1px solid var(--border)",
    borderRadius: "10px",
    color: "var(--text-primary)",
    padding: "12px 16px",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.2)",
    fontSize: "13px",
  };

  const axisTickStyle = {
    fill: "var(--text-secondary)",
    fontSize: 12,
  };

  const tooltipLabelStyle = {
    color: "var(--text-primary)",
    fontWeight: 700,
    marginBottom: "8px",
  };

  const chartMargin = {
    top: 10,
    right: 12,
    left: 8,
    bottom: 10,
  };

  return (
    <div className="dashboard-charts">
      {/* Revenue vs Expenses */}

      <div className="dashboard-chart-card">
        <h3>Revenue vs Expenses</h3>
        <p>Monthly business performance</p>

        <ResponsiveContainer width="100%" height={320}>
          <BarChart
            data={data}
            margin={chartMargin}
            barGap={6}
            barCategoryGap="25%"
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              vertical={false}
            />

            <XAxis
              dataKey="month"
              tick={axisTickStyle}
              axisLine={false}
              tickLine={false}
              tickMargin={12}
            />

            <YAxis
              tick={axisTickStyle}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatCurrency}
              width={90}
            />

            <Tooltip
              formatter={(value) => formatCurrency(value)}
              contentStyle={chartTooltipStyle}
              labelStyle={tooltipLabelStyle}
              cursor={{
                fill: "rgba(148, 163, 184, 0.06)",
              }}
            />

            <Legend
              iconType="circle"
              iconSize={9}
              wrapperStyle={{
                paddingTop: "18px",
                fontSize: "12px",
              }}
            />

            <Bar
              dataKey="revenue"
              name="Revenue"
              fill="#10B981"
              radius={[5, 5, 0, 0]}
              maxBarSize={38}
              animationDuration={700}
            />

            <Bar
              dataKey="expenses"
              name="Expenses"
              fill="#F87171"
              radius={[5, 5, 0, 0]}
              maxBarSize={38}
              animationDuration={700}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Gross Profit vs Net Profit */}

      <div className="dashboard-chart-card">
        <h3>Profit Trend</h3>
        <p>Monthly gross profit vs net profit</p>

        <ResponsiveContainer width="100%" height={320}>
          <BarChart
            data={data}
            margin={chartMargin}
            barGap={6}
            barCategoryGap="25%"
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              vertical={false}
            />

            <XAxis
              dataKey="month"
              tick={axisTickStyle}
              axisLine={false}
              tickLine={false}
              tickMargin={12}
            />

            <YAxis
              tick={axisTickStyle}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatCurrency}
              width={90}
            />

            <Tooltip
              formatter={(value) =>
                value == null
                  ? "Not available"
                  : formatCurrency(value)
              }
              filterNull={false}
              contentStyle={chartTooltipStyle}
              labelStyle={tooltipLabelStyle}
              cursor={{
                fill: "rgba(148, 163, 184, 0.06)",
              }}
            />

            <Legend
              iconType="circle"
              iconSize={9}
              wrapperStyle={{
                paddingTop: "18px",
                fontSize: "12px",
              }}
            />

            <Bar
              dataKey="grossProfit"
              name="Gross Profit"
              fill="#34D399"
              radius={[5, 5, 0, 0]}
              maxBarSize={38}
              animationDuration={700}
            />

            <Bar
              dataKey="netProfit"
              name="Net Profit"
              fill="#38BDF8"
              radius={[5, 5, 0, 0]}
              maxBarSize={38}
              animationDuration={700}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default BusinessCharts;
