
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSubscription } from "../context/SubscriptionContext";

import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Receipt,
  Users,
  Wallet,
  Settings,
  LogOut,
  ArrowUpRight,
  Crown,
  Clock,
  Zap,
  CreditCard,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import "../styles/Layout.css";

function Layout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const {
    subscription,
    loading,
    error,
    isActive,
    isTrial,
    isPro,
    remainingDays,
    refreshSubscription,
  } = useSubscription();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleBilling = () => {
    navigate("/billing");
  };

  const trialProgress = Math.min(
    100,
    Math.max(0, (remainingDays / 14) * 100)
  );

  const navItems = [
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/products", label: "My Products", icon: ShoppingBag },
    { path: "/inventory", label: "Inventory", icon: Package },
    { path: "/sales", label: "Sales", icon: Receipt },
    { path: "/customers", label: "Customers", icon: Users },
    { path: "/expenses", label: "Expenses", icon: Wallet },
    { path: "/settings", label: "Settings", icon: Settings },
  ];

  const renderSubscriptionCard = () => {
    // LOADING STATE
    if (loading) {
      return (
        <div className="subscription-card">
          <div className="subscription-loading">
            <LoaderCircle
              size={18}
              className="subscription-spinner"
            />
            <span>Checking subscription...</span>
          </div>
        </div>
      );
    }

    // ERROR STATE
    if (error || !subscription) {
      return (
        <div className="subscription-card subscription-warning">
          <div className="subscription-label">
            <AlertCircle size={15} />
            <span>STATUS UNAVAILABLE</span>
          </div>

          <p className="subscription-description">
            Unable to verify your subscription.
          </p>

          <button
            type="button"
            className="subscription-secondary-button"
            onClick={refreshSubscription}
          >
            <RefreshCw size={15} />
            Try Again
          </button>
        </div>
      );
    }

    // ACTIVE FREE TRIAL
    if (isTrial && isActive) {
      return (
        <div className="subscription-card">
          <div className="subscription-label">
            <Crown size={16} />
            <span>FREE TRIAL</span>
          </div>

          <h3 className="subscription-title">
            {remainingDays} {remainingDays === 1 ? "day" : "days"} left
          </h3>

          <div
            className="subscription-progress"
            role="progressbar"
            aria-label="Trial time remaining"
            aria-valuenow={Math.round(trialProgress)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="subscription-progress-fill"
              style={{ width: `${trialProgress}%` }}
            />
          </div>

          <p className="subscription-description">
            Enjoy full access to all BizUp features.
          </p>

          <button
            type="button"
            className="subscription-upgrade-button"
            onClick={handleBilling}
          >
            <Zap size={15} />
            <span>Upgrade to Pro</span>
            <ArrowUpRight size={15} />
          </button>
        </div>
      );
    }

    // ACTIVE PRO PLAN
    if (isPro && isActive) {
      return (
        <div className="subscription-card subscription-pro">
          <div className="subscription-label">
            <Crown size={16} />
            <span>BIZUP PRO</span>
          </div>

          <h3 className="subscription-title">
            Plan active
          </h3>

          <p className="subscription-description">
            {remainingDays} {remainingDays === 1 ? "day" : "days"} remaining
            in your current plan.
          </p>

          <button
            type="button"
            className="subscription-secondary-button"
            onClick={handleBilling}
          >
            <CreditCard size={15} />
            Manage Subscription
          </button>
        </div>
      );
    }

    // EXPIRED OR INACTIVE SUBSCRIPTION
    return (
      <div className="subscription-card subscription-warning">
        <div className="subscription-label">
          <Clock size={16} />
          <span>
            {subscription.status === "cancelled"
              ? "PLAN CANCELLED"
              : isTrial
              ? "TRIAL EXPIRED"
              : "PLAN EXPIRED"}
          </span>
        </div>

        <h3 className="subscription-title">
          Read-only mode
        </h3>

        <p className="subscription-description">
          Your business data is accessible. Activate a plan
          to continue managing your business.
        </p>

        <button
          type="button"
          className="subscription-upgrade-button"
          onClick={handleBilling}
        >
          <Zap size={15} />
          <span>
            {isTrial ? "Upgrade to Pro" : "Renew Subscription"}
          </span>
          <ArrowUpRight size={15} />
        </button>
      </div>
    );
  };

  return (
    <div className="layout-container">
      <aside className="sidebar">

        {/* BRANDING */}

        <h2 className="sidebar-brand">
          Biz<span className="brand-up">Up</span>

          <ArrowUpRight
            className="brand-arrow"
            size={25}
            strokeWidth={3}
            aria-hidden="true"
          />
        </h2>

        <p className="sidebar-subtitle">
          Manage Better. Grow Bigger.
        </p>

        <div className="sidebar-divider" />

        {/* NAVIGATION */}

        <span className="sidebar-nav-label">
          WORKSPACE
        </span>

        <nav className="sidebar-nav">
          {navItems.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                isActive
                  ? "sidebar-link active"
                  : "sidebar-link"
              }
            >
              <Icon
                size={19}
                strokeWidth={1.8}
                className="sidebar-icon"
                aria-hidden="true"
              />

              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* SUBSCRIPTION AND LOGOUT */}

        <div className="sidebar-bottom">

          {renderSubscriptionCard()}

          <div className="sidebar-divider" />

          <button
            type="button"
            className="sidebar-logout"
            onClick={handleLogout}
          >
            <LogOut
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
            />

            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
