import { Link } from "react-router-dom";

import {
  ArrowUpRight,
  Mail,
  Phone,
} from "lucide-react";

import "../styles/PublicPages.css";

function PublicFooter() {
  return (
    <footer className="biz-footer">
      <div className="biz-footer-container">
        <div className="biz-footer-grid">

          <div className="biz-footer-brand-section">
            <Link to="/" className="biz-public-brand">
              Biz<span>Up</span>
              <ArrowUpRight size={23} strokeWidth={3} />
            </Link>

            <p>
              Manage inventory, sales, expenses and
              customers from one simple workspace.
            </p>

            <strong>
              Manage Better. Grow Bigger.
            </strong>
          </div>

          <div className="biz-footer-column">
            <h3>Product</h3>

            <Link to="/about">About BizUp</Link>
            <Link to="/pricing">Pricing</Link>
            <Link to="/login">Log in</Link>
            <Link to="/register">Get Started</Link>
          </div>

          <div className="biz-footer-column">
            <h3>Legal</h3>

            <Link to="/privacy-policy">
              Privacy Policy
            </Link>

            <Link to="/terms">
              Terms & Conditions
            </Link>

            <Link to="/refund-policy">
              Refund & Cancellation
            </Link>
          </div>

          <div className="biz-footer-column">
            <h3>Support</h3>

            <Link to="/contact">
              Contact Us
            </Link>

            <a href="mailto:getbizup.support@gmail.com">
              <Mail size={15} />
              getbizup.support@gmail.com
            </a>

            <a href="tel:+919484604966">
              <Phone size={15} />
              +91 9484604966
            </a>
          </div>

        </div>

        <div className="biz-footer-bottom">
          <p>
            &copy; {new Date().getFullYear()} BizUp.
            All rights reserved.
          </p>

          <span>
            Built for small businesses.
          </span>
        </div>
      </div>
    </footer>
  );
}

export default PublicFooter;