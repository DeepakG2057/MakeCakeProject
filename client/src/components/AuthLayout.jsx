
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowLeft,
  Package,
  BarChart3,
  Receipt,
} from "lucide-react";

import "../styles/Login.css";

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">

      <aside className="auth-brand-panel">

        <Link to="/" className="auth-brand">
          Biz<span>Up</span>
          <ArrowUpRight size={30} strokeWidth={3} />
        </Link>

        <div className="auth-brand-content">

          <span className="auth-eyebrow">
            YOUR BUSINESS. SIMPLIFIED.
          </span>

          <h2>
            Manage Better.
            <span>Grow Bigger.</span>
          </h2>

          <p>
            Everything your business needs,
            in one powerful workspace.
          </p>

          <div className="auth-features">

            <div className="auth-feature">
              <div className="auth-feature-icon">
                <Package size={22} strokeWidth={1.8} />
              </div>
              <div>
                <h3>Inventory Management</h3>
                <p>Stay in control of your stock.</p>
              </div>
            </div>

            <div className="auth-feature">
              <div className="auth-feature-icon">
                <BarChart3 size={22} strokeWidth={1.8} />
              </div>
              <div>
                <h3>Business Analytics</h3>
                <p>Understand your revenue and profits.</p>
              </div>
            </div>

            <div className="auth-feature">
              <div className="auth-feature-icon">
                <Receipt size={22} strokeWidth={1.8} />
              </div>
              <div>
                <h3>Sales & Billing</h3>
                <p>Manage transactions effortlessly.</p>
              </div>
            </div>

          </div>

        </div>

        <div className="auth-brand-footer">
          © {new Date().getFullYear()} BizUp.
          All rights reserved.
        </div>

      </aside>

      <main className="auth-form-panel">

        <Link to="/" className="auth-back-link">
          <ArrowLeft size={17} />
          Back to home
        </Link>

        <Link to="/" className="auth-brand auth-mobile-brand">
          Biz<span>Up</span>
          <ArrowUpRight size={25} strokeWidth={3} />
        </Link>

        <div className="auth-card">

          <h1>{title}</h1>

          <p className="auth-subtitle">
            {subtitle}
          </p>

          {children}

          <div className="auth-footer">
            {footer}
          </div>

        </div>

      </main>

    </div>
  );
}

export default AuthLayout;
