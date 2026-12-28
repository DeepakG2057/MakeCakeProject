import { useEffect, useRef, useState } from "react";

import {
  NavLink,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";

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
  Menu,
  X,
} from "lucide-react";

import "../styles/Layout.css";

const navItems = [
  {
    path: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    path: "/products",
    label: "My Products",
    icon: ShoppingBag,
  },
  {
    path: "/inventory",
    label: "Inventory",
    icon: Package,
  },
  {
    path: "/sales",
    label: "Sales",
    icon: Receipt,
  },
  {
    path: "/customers",
    label: "Customers",
    icon: Users,
  },
  {
    path: "/expenses",
    label: "Expenses",
    icon: Wallet,
  },
  {
    path: "/settings",
    label: "Settings",
    icon: Settings,
  },
];

function Layout() {
  const { logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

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

  // MOBILE SIDEBAR

  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 768px)").matches
  );

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);

  // HANDLE SCREEN SIZE CHANGES

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(max-width: 768px)"
    );

    const handleResize = (event) => {
      setIsMobile(event.matches);

      if (!event.matches) {
        drawerRef.current?.close();
        setSidebarOpen(false);
      }
    };

    mediaQuery.addEventListener(
      "change",
      handleResize
    );

    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleResize
      );
    };
  }, []);

  // CLOSE DRAWER ON ROUTE CHANGE

  useEffect(() => {
    if (drawerRef.current?.open) {
      drawerRef.current.close();
    }
  }, [location.key]);

  // PREVENT BACKGROUND SCROLLING

  useEffect(() => {
    if (!sidebarOpen || !isMobile) return;

    const previousBodyOverflow =
      document.body.style.overflow;

    const previousHtmlOverflow =
      document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";

    document.documentElement.style.overflow =
      "hidden";

    return () => {
      document.body.style.overflow =
        previousBodyOverflow;

      document.documentElement.style.overflow =
        previousHtmlOverflow;
    };
  }, [sidebarOpen, isMobile]);

  // OPEN SIDEBAR

  const openSidebar = () => {
    const drawer = drawerRef.current;

    if (!drawer || drawer.open) return;

    drawer.showModal();

    drawer.scrollTop = 0;

    setSidebarOpen(true);
  };

  // CLOSE SIDEBAR

  const closeSidebar = () => {
    if (drawerRef.current?.open) {
      drawerRef.current.close();
    }

    setSidebarOpen(false);
  };

  // RESTORE KEYBOARD FOCUS

  const handleDrawerClose = () => {
    if (drawerRef.current?.open) return;

    setSidebarOpen(false);

    menuButtonRef.current?.focus({
      preventScroll: true,
    });
  };

  // CLOSE WHEN CLICKING BACKDROP

  const handleBackdropClick = (event) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    const rect =
      event.currentTarget.getBoundingClientRect();

    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      closeSidebar();
    }
  };

  // LOGOUT

  const handleLogout = () => {
    closeSidebar();

    logout();

    navigate("/login", {
      replace: true,
    });
  };

  // BILLING

  const handleBilling = () => {
    closeSidebar();

    navigate("/billing");
  };

  // TRIAL PROGRESS

  const trialProgress = Math.min(
    100,
    Math.max(0, (remainingDays / 14) * 100)
  );

  // BIZUP BRAND

  const renderBrand = () => (
    <h2 className="sidebar-brand">
      Biz<span className="brand-up">Up</span>

      <ArrowUpRight
        className="brand-arrow"
        size={25}
        strokeWidth={3}
        aria-hidden="true"
      />
    </h2>
  );

  // MOBILE SUBSCRIPTION BADGE

  const renderMobilePlan = () => {
    if (loading) {
      return (
        <LoaderCircle
          size={18}
          className="subscription-spinner"
          aria-label="Checking subscription"
        />
      );
    }

    if (error || !subscription) {
      return (
        <button
          type="button"
          className="mobile-plan-badge mobile-plan-warning"
          onClick={handleBilling}
        >
          <AlertCircle size={14} />
          Status
        </button>
      );
    }

    if (isPro && isActive) {
      return (
        <button
          type="button"
          className="mobile-plan-badge mobile-plan-pro"
          onClick={handleBilling}
        >
          <Crown size={15} />
          PRO
        </button>
      );
    }

    if (isTrial && isActive) {
      return (
        <button
          type="button"
          className="mobile-plan-badge mobile-plan-trial"
          onClick={handleBilling}
        >
          <Clock size={14} />
          Trial · {remainingDays}d
        </button>
      );
    }

    return (
      <button
        type="button"
        className="mobile-plan-badge mobile-plan-warning"
        onClick={handleBilling}
      >
        <Zap size={14} />
        {isTrial ? "Upgrade" : "Renew"}
      </button>
    );
  };

  // SUBSCRIPTION CARD

  const renderSubscriptionCard = () => {
    // LOADING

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
            onClick={() => refreshSubscription()}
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
            {remainingDays}{" "}
            {remainingDays === 1 ? "day" : "days"} left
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
              style={{
                width: `${trialProgress}%`,
              }}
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

    // ACTIVE PRO SUBSCRIPTION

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
            {remainingDays}{" "}
            {remainingDays === 1 ? "day" : "days"}{" "}
            remaining in your current plan.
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

    // EXPIRED OR CANCELLED SUBSCRIPTION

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
          Your business data is accessible. Activate
          a plan to continue managing your business.
        </p>

        <button
          type="button"
          className="subscription-upgrade-button"
          onClick={handleBilling}
        >
          <Zap size={15} />

          <span>
            {isTrial
              ? "Upgrade to Pro"
              : "Renew Subscription"}
          </span>

          <ArrowUpRight size={15} />
        </button>
      </div>
    );
  };

  // SHARED DESKTOP AND MOBILE SIDEBAR

  const renderSidebarContent = () => (
    <>
      {/* BRANDING */}

      <div className="sidebar-brand-row">
        {renderBrand()}

        {isMobile && (
          <button
            type="button"
            className="mobile-close-button"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
          >
            <X size={22} />
          </button>
        )}
      </div>

      <p className="sidebar-subtitle">
        Manage Better. Grow Bigger.
      </p>

      <div className="sidebar-divider" />

      {/* NAVIGATION */}

      <span className="sidebar-nav-label">
        WORKSPACE
      </span>

      <nav
        className="sidebar-nav"
        aria-label="Workspace navigation"
      >
        {navItems.map(
          ({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={closeSidebar}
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
          )
        )}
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
    </>
  );

  return (
    <div className="layout-container">

      {/* MOBILE HEADER */}

      {isMobile && (
        <header className="mobile-header">
          <div className="mobile-header-left">
            <button
              ref={menuButtonRef}
              type="button"
              className="mobile-menu-button"
              onClick={openSidebar}
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
              aria-controls="mobile-navigation"
              aria-haspopup="dialog"
            >
              <Menu size={23} strokeWidth={2} />
            </button>

            {renderBrand()}
          </div>

          <div className="mobile-header-right">
            {renderMobilePlan()}
          </div>
        </header>
      )}

      {/* MOBILE DRAWER */}

      {isMobile ? (
        <dialog
          ref={drawerRef}
          id="mobile-navigation"
          className="mobile-drawer"
          aria-label="BizUp navigation"
          onClose={handleDrawerClose}
          onClick={handleBackdropClick}
        >
          <div className="mobile-drawer-content">
            {renderSidebarContent()}
          </div>
        </dialog>
      ) : (
        /* DESKTOP SIDEBAR */

        <aside className="sidebar">
          {renderSidebarContent()}
        </aside>
      )}

      {/* MAIN CONTENT */}

      <main className="main-content">
        <Outlet />
      </main>

    </div>
  );
}

export default Layout;