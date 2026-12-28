import { Link } from "react-router-dom";

import {
  ArrowUpRight,
  ArrowRight,
  Package,
  Receipt,
  Users,
  Wallet,
  BarChart3,
  Store,
  LayoutDashboard,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";

import PublicFooter from "../components/PublicFooter";

import "../styles/Home.css";

// PLATFORM FEATURES

const features = [
  {
    icon: Package,
    title: "Inventory Management",
    description:
      "Track stock levels, manage products and stay informed with low-stock alerts.",
  },
  {
    icon: Receipt,
    title: "Sales & Billing",
    description:
      "Record sales, generate professional invoices and manage transactions effortlessly.",
  },
  {
    icon: Users,
    title: "Customer Insights",
    description:
      "Understand customer behaviour, purchase history and spending patterns.",
  },
  {
    icon: Wallet,
    title: "Expense Tracking",
    description:
      "Track operating expenses and understand where your business spends money.",
  },
  {
    icon: BarChart3,
    title: "Profit Analytics",
    description:
      "Monitor revenue, gross profit, net profit and business performance.",
  },
  {
    icon: Store,
    title: "Business Profile",
    description:
      "Personalise your workspace and invoices with your own business identity.",
  },
];

// SAMPLE DASHBOARD DATA

const previewStats = [
  {
    label: "Total Revenue",
    value: "\u20B984,500",
  },
  {
    label: "Net Profit",
    value: "\u20B924,800",
  },
  {
    label: "Total Sales",
    value: "248",
  },
];

const chartData = [
  { month: "Jul", revenue: 38, profit: 18 },
  { month: "Aug", revenue: 52, profit: 24 },
  { month: "Sep", revenue: 46, profit: 21 },
  { month: "Oct", revenue: 68, profit: 34 },
  { month: "Nov", revenue: 79, profit: 42 },
  { month: "Dec", revenue: 94, profit: 56 },
];

function Home() {
  return (
    <div className="biz-home">

      {/* NAVBAR */}

      <header className="home-navbar">
        <div className="home-container home-nav-inner">

          <Link to="/" className="home-brand">
            Biz<span>Up</span>

            <ArrowUpRight
              size={25}
              strokeWidth={3}
            />
          </Link>

          <nav
            className="home-nav-links"
            aria-label="Main navigation"
          >
            <a href="#features">Features</a>
            <a href="#overview">Overview</a>

            <Link to="/pricing">
              Pricing
            </Link>

            <Link to="/about">
              About
            </Link>

            <Link to="/contact">
              Contact
            </Link>
          </nav>

          <div className="home-nav-actions">

            <Link
              to="/login"
              className="home-login-link"
            >
              Log in
            </Link>

            <Link
              to="/register"
              className="home-primary-btn"
            >
              Get Started
              <ArrowRight size={16} />
            </Link>

          </div>

        </div>
      </header>

      <main>

        {/* HERO SECTION */}

        <section className="home-hero">
          <div className="home-container">

            <div className="home-hero-content">

              <div className="home-eyebrow">
                <span className="home-status-dot" />
                BUILT FOR SMALL BUSINESSES
              </div>

              <h1>
                Your Business.
                <span>Simplified.</span>
              </h1>

              <p className="home-hero-description">
                Manage your inventory, track sales,
                understand your profits and build
                a better business. Everything you
                need, in one powerful workspace.
              </p>

              <div className="home-hero-actions">

                <Link
                  to="/register"
                  className="home-primary-btn home-large-btn"
                >
                  Start Free Trial
                  <ArrowRight size={19} />
                </Link>

                <Link
                  to="/pricing"
                  className="home-secondary-btn home-large-btn"
                >
                  View Pricing
                </Link>

              </div>

              <div className="home-hero-benefits">

                <span>
                  <CheckCircle2 size={16} />
                  14-day free trial
                </span>

                <span>
                  <CheckCircle2 size={16} />
                  No card required
                </span>

                <span>
                  <CheckCircle2 size={16} />
                  No automatic renewal
                </span>

              </div>

            </div>

            {/* DASHBOARD PREVIEW */}

            <div
              className="home-preview"
              id="overview"
            >

              <div className="home-preview-topbar">

                <div className="home-window-controls">
                  <span />
                  <span />
                  <span />
                </div>

                <span>BizUp Workspace</span>

                <div className="home-preview-label">
                  Product Preview
                </div>

              </div>

              <div className="home-preview-body">

                {/* PREVIEW SIDEBAR */}

                <div className="home-preview-sidebar">

                  <div className="home-preview-brand">
                    Biz<span>Up</span>
                    <ArrowUpRight size={17} />
                  </div>

                  <div className="home-preview-nav">

                    <div className="preview-nav-active">
                      <LayoutDashboard size={16} />
                      Dashboard
                    </div>

                    <div>
                      <Package size={16} />
                      Inventory
                    </div>

                    <div>
                      <Receipt size={16} />
                      Sales
                    </div>

                    <div>
                      <Users size={16} />
                      Customers
                    </div>

                    <div>
                      <Wallet size={16} />
                      Expenses
                    </div>

                  </div>

                </div>

                {/* PREVIEW MAIN CONTENT */}

                <div className="home-preview-main">

                  <div className="home-preview-heading">

                    <div>
                      <h2>Business Overview</h2>

                      <p>
                        Understand your business at a glance.
                      </p>
                    </div>

                    <TrendingUp size={24} />

                  </div>

                  {/* SAMPLE STATISTICS */}

                  <div className="home-preview-stats">

                    {previewStats.map((stat) => (
                      <div
                        className="home-preview-stat"
                        key={stat.label}
                      >
                        <span>{stat.label}</span>

                        <strong>
                          {stat.value}
                        </strong>
                      </div>
                    ))}

                  </div>

                  {/* SAMPLE CHART */}

                  <div className="home-preview-chart">

                    <div className="home-chart-header">

                      <h3>Business Performance</h3>

                      <div className="home-chart-legend">

                        <span>
                          <i className="legend-revenue" />
                          Revenue
                        </span>

                        <span>
                          <i className="legend-profit" />
                          Profit
                        </span>

                      </div>

                    </div>

                    <div className="home-chart-bars">

                      {chartData.map((item) => (
                        <div
                          className="home-chart-column"
                          key={item.month}
                        >

                          <div className="home-chart-bar-group">

                            <div
                              className="home-revenue-bar"
                              style={{
                                height: `${item.revenue}%`,
                              }}
                            />

                            <div
                              className="home-profit-bar"
                              style={{
                                height: `${item.profit}%`,
                              }}
                            />

                          </div>

                          <span>{item.month}</span>

                        </div>
                      ))}

                    </div>

                  </div>

                  <p className="home-sample-note">
                    Illustrative dashboard with sample
                    business data.
                  </p>

                </div>

              </div>

            </div>

          </div>
        </section>

        {/* FEATURES */}

        <section
          className="home-features"
          id="features"
        >
          <div className="home-container">

            <div className="home-section-heading">

              <span className="home-section-label">
                ONE PLATFORM. MORE POSSIBILITIES.
              </span>

              <h2>
                Everything your business
                <span> needs to grow.</span>
              </h2>

              <p>
                Spend less time managing your business
                and more time building it.
              </p>

            </div>

            <div className="home-feature-grid">

              {features.map(
                ({ icon: Icon, title, description }) => (
                  <article
                    className="home-feature-card"
                    key={title}
                  >

                    <div className="home-feature-icon">
                      <Icon
                        size={25}
                        strokeWidth={1.8}
                      />
                    </div>

                    <h3>{title}</h3>

                    <p>{description}</p>

                  </article>
                )
              )}

            </div>

          </div>
        </section>

        {/* CALL TO ACTION */}

        <section className="home-cta-section">
          <div className="home-container">

            <div className="home-cta">

              <span className="home-section-label">
                YOUR NEXT STEP
              </span>

              <h2>
                Manage Better.
                <span> Grow Bigger.</span>
              </h2>

              <p>
                Start your 14-day free trial and
                explore everything BizUp has to offer.
                No credit card required.
              </p>

              <Link
                to="/register"
                className="home-primary-btn home-large-btn"
              >
                Get Started with BizUp
                <ArrowRight size={19} />
              </Link>

            </div>

          </div>
        </section>

      </main>

      {/* SHARED PUBLIC FOOTER */}

      <PublicFooter />

    </div>
  );
}

export default Home;