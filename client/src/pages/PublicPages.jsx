import { useEffect } from "react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Mail,
  Phone,
  CheckCircle2,
  ShieldCheck,
  FileText,
  RefreshCw,
  Store,
  CreditCard,
  Headphones,
} from "lucide-react";

import PublicFooter from "../components/PublicFooter";

import "../styles/PublicPages.css";

const SUPPORT_EMAIL = "bizupsupport@gmail.com";
const SUPPORT_PHONE = "+919484604966";

const pages = {
  "/about": {
    title: "About BizUp",
    subtitle:
      "Business management made simpler.",
    icon: Store,

    sections: [
      {
        title: "Who we are",
        content:
          "BizUp is a web-based business management platform designed for small businesses that want to organise their day-to-day operations in one place.",
      },
      {
        title: "What we do",
        content:
          "BizUp helps businesses manage products, monitor inventory, record sales, generate invoices, track expenses and understand customer purchasing behaviour.",
      },
      {
        title: "Our mission",
        content:
          "Our mission is to make business management accessible, affordable and easy to understand for small business owners.",
      },
      {
        title: "Who can use BizUp?",
        content:
          "BizUp is designed for retailers, home-based businesses, independent sellers and other small businesses that manage products and sales.",
      },
      {
        title: "Digital service",
        content:
          "BizUp is delivered online through a web browser. No physical product or shipping is involved in a BizUp subscription.",
      },
    ],
  },

  "/privacy-policy": {
    title: "Privacy Policy",
    subtitle:
      "How BizUp collects and uses information.",
    icon: ShieldCheck,

    sections: [
      {
        title: "Information we collect",
        content:
          "We collect information you provide when creating an account, including your name, email address and account credentials. We also process business profile information, product records, inventory, sales, expenses, customer details and images you upload.",
      },
      {
        title: "How we use information",
        content:
          "We use this information to authenticate users, provide business management features, generate insights and invoices, manage subscriptions, process payments, provide account recovery and respond to support requests.",
      },
      {
        title: "Business and customer records",
        content:
          "When you enter customer information into BizUp, you are responsible for ensuring that you are authorised to collect and use that information. Please enter only the information necessary for your business activities.",
      },
      {
        title: "Payment information",
        content:
          "Subscription payments are processed through Razorpay. BizUp records transaction references, payment amounts, payment status, subscription periods and refund information. Payment card details are handled by the payment provider.",
      },
      {
        title: "Service providers",
        content:
          "BizUp uses third-party providers including Render for hosting, MongoDB Atlas for database services, Cloudinary for image storage, Brevo for transactional emails and Razorpay for payment processing. Relevant information may be shared with these providers to deliver the service.",
      },
      {
        title: "Browser storage",
        content:
          "BizUp uses browser storage to maintain your authenticated session. You should log out after using a shared device and avoid sharing your account credentials.",
      },
      {
        title: "Data security",
        content:
          "BizUp uses measures including password hashing, authenticated access and encrypted HTTPS connections on the deployed website. No online service can guarantee complete protection against every security risk.",
      },
      {
        title: "Data retention",
        content:
          "Business records remain available after subscription expiry in read-only mode. You may contact us to request account or data deletion. Certain records may need to be retained for payment reconciliation, dispute resolution or applicable legal obligations.",
      },
      {
        title: "Your choices and requests",
        content:
          "You may update your available account and business details or contact support to request access, correction or deletion of your personal information. We may need to verify your identity before processing a request.",
      },
      {
        title: "Contact and privacy concerns",
        content:
          "For privacy-related questions, complaints or requests, contact us at bizupsupport@gmail.com.",
      },
    ],
  },

  "/terms": {
    title: "Terms & Conditions",
    subtitle:
      "The terms governing your use of BizUp.",
    icon: FileText,

    sections: [
      {
        title: "Use of BizUp",
        content:
          "These terms describe the conditions for accessing and using BizUp's online business management services. Please review them before using the platform.",
      },
      {
        title: "Account responsibilities",
        content:
          "You are responsible for providing accurate account information, maintaining the confidentiality of your credentials and reporting suspected unauthorised access.",
      },
      {
        title: "Free trial",
        content:
          "New accounts receive a one-time 14-day free trial. After the trial expires, existing business records remain available in read-only mode until a paid subscription is activated.",
      },
      {
        title: "Paid subscription",
        content:
          "BizUp Pro is currently priced at INR 149 for 30 days of access. Subscription activation is subject to successful payment verification.",
      },
      {
        title: "Renewals",
        content:
          "Subscriptions are renewed manually. Renewing an active Pro subscription extends the existing expiry date. Upgrading during a free trial starts the paid subscription immediately and replaces the remaining trial period.",
      },
      {
        title: "Acceptable use",
        content:
          "You must not use BizUp for unlawful activities, unauthorised access, distributing harmful content or interfering with the operation of the platform.",
      },
      {
        title: "Your business data",
        content:
          "You retain your rights to the business information and content you upload. You authorise BizUp to process this information as necessary to provide the service.",
      },
      {
        title: "Reports and calculations",
        content:
          "Reports and financial insights depend on the accuracy of the information you enter. You should independently verify business records before relying on them for accounting, taxation or other financial decisions.",
      },
      {
        title: "Service availability",
        content:
          "The service may occasionally be unavailable due to maintenance, infrastructure interruptions, updates or third-party service issues.",
      },
      {
        title: "Cancellation and refunds",
        content:
          "Cancellation and refund requests are handled in accordance with our Refund and Cancellation Policy and applicable law.",
      },
      {
        title: "Contact",
        content:
          "For questions about these terms, contact bizupsupport@gmail.com.",
      },
    ],
  },

  "/refund-policy": {
    title: "Refund & Cancellation Policy",
    subtitle:
      "Information about subscription payments and refunds.",
    icon: RefreshCw,

    sections: [
      {
        title: "Subscription cancellation",
        content:
          "BizUp Pro uses manual renewal. You may discontinue your subscription by choosing not to renew. Your paid access normally continues until the end of your subscription period.",
      },
      {
        title: "Requesting a refund",
        content:
          "If you experience a duplicate charge, a successful payment without subscription activation or another payment-related issue, contact BizUp support for assistance.",
      },
      {
        title: "Information required",
        content:
          "Include your registered email address, payment reference, transaction date, amount and a description of the issue. Never share your password, card PIN, CVV or OTP with support.",
      },
      {
        title: "Refund review",
        content:
          "Support will review your request using the available payment and subscription records. Applicable consumer rights remain unaffected.",
      },
      {
        title: "Approved refunds",
        content:
          "Approved refunds are processed through the payment provider to the original payment method. The time taken for the credit to appear may depend on the payment provider and your bank.",
      },
      {
        title: "Subscription adjustments",
        content:
          "A full refund may result in removal of unused subscription access associated with the refunded payment. Partial refunds may require individual review.",
      },
      {
        title: "Free trial",
        content:
          "The free trial does not involve a subscription charge and therefore has no paid amount to refund.",
      },
      {
        title: "Contact support",
        content:
          "For refund or cancellation assistance, email bizupsupport@gmail.com or call +91 9484604966.",
      },
    ],
  },

  "/contact": {
    title: "Contact Us",
    subtitle:
      "We're here to help you with BizUp.",
    icon: Headphones,
    sections: [],
  },

  "/pricing": {
    title: "Simple, transparent pricing.",
    subtitle:
      "Start with a free trial and upgrade when you're ready.",
    icon: CreditCard,
    sections: [],
  },
};

const features = [
  "Product management",
  "Inventory and stock tracking",
  "Sales management",
  "Professional invoices",
  "Customer insights",
  "Expense management",
  "Revenue and profit analytics",
  "Business branding",
  "Product and logo uploads",
];

function PricingContent() {
  return (
    <>
      <div className="biz-price-grid">
        {[
          {
            title: "Free Trial",
            price: 0,
            duration: 14,
            description: "One-time trial for new accounts.",
          },
          {
            title: "BizUp Pro",
            price: 149,
            duration: 30,
            description: "Manual renewal. No automatic charges.",
          },
        ].map((plan) => (
          <article
            key={plan.title}
            className={
              plan.price
                ? "biz-price-card biz-price-pro"
                : "biz-price-card"
            }
          >
            <h2>{plan.title}</h2>

            <div className="biz-price-value">
              <strong>&#8377;{plan.price}</strong>
              <span>/ {plan.duration} days</span>
            </div>

            <p>{plan.description}</p>

            <ul>
              {features.map((feature) => (
                <li key={feature}>
                  <CheckCircle2 size={17} />
                  {feature}
                </li>
              ))}
            </ul>

            <Link
              to={plan.price ? "/login" : "/register"}
              className="biz-public-button"
            >
              {plan.price
                ? "Log in to manage your plan"
                : "Start Free Trial"}

              <ArrowRight size={17} />
            </Link>
          </article>
        ))}
      </div>

      <div className="biz-public-section">
        <h2>How subscriptions work</h2>

        <p>
          Both plans provide access to the current
          business management features. After expiry,
          your account switches to read-only mode.
          Early Pro renewals preserve your remaining
          paid subscription time.
        </p>
      </div>

      <div className="biz-public-section">
        <h2>Payment availability</h2>

        <p>
          Online payments are currently in test mode.
          Real subscription payments are not yet available.
        </p>
      </div>
    </>
  );
}

function ContactContent() {
  return (
    <>
      <div className="biz-contact-grid">
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="biz-contact-card"
        >
          <Mail size={27} />

          <h2>Email Support</h2>

          <p>{SUPPORT_EMAIL}</p>

          <span>
            Send an email
            <ArrowUpRight size={16} />
          </span>
        </a>

        <a
          href={`tel:${SUPPORT_PHONE}`}
          className="biz-contact-card"
        >
          <Phone size={27} />

          <h2>Phone Support</h2>

          <p>+91 9484604966</p>

          <span>
            Call us
            <ArrowUpRight size={16} />
          </span>
        </a>
      </div>

      <div className="biz-public-section">
        <h2>How can we help?</h2>

        <p>
          Contact us for assistance with account access,
          business records, subscriptions, payment issues,
          refunds and technical problems.
        </p>
      </div>

      <div className="biz-public-section">
        <h2>Keep your account secure</h2>

        <p>
          Never share your password, OTP, card PIN,
          CVV or password reset link with anyone,
          including BizUp support.
        </p>
      </div>
    </>
  );
}

export default function PublicPages() {
  const { pathname } = useLocation();

  const path = pathname
    .toLowerCase()
    .replace(/\/+$/, "");

  const page = pages[path];

  useEffect(() => {
    const previousTitle = document.title;

    window.scrollTo(0, 0);

    if (page) {
      document.title = `${page.title} | BizUp`;
    }

    return () => {
      document.title = previousTitle;
    };
  }, [page]);

  if (!page) return null;

  const Icon = page.icon;

  return (
    <div className="biz-public-page">

      <header className="biz-public-header">
        <div className="biz-public-nav">

          <Link to="/" className="biz-public-brand">
            Biz<span>Up</span>
            <ArrowUpRight size={23} strokeWidth={3} />
          </Link>

          <Link
            to="/register"
            className="biz-public-button"
          >
            Get Started
            <ArrowRight size={16} />
          </Link>

        </div>
      </header>

      <main className="biz-public-main">

        <Link to="/" className="biz-public-back">
          <ArrowLeft size={16} />
          Back to home
        </Link>

        <div className="biz-public-heading">

          <div className="biz-public-icon">
            <Icon size={28} />
          </div>

          <h1>{page.title}</h1>

          <p>{page.subtitle}</p>
        </div>

        {path === "/pricing" && <PricingContent />}

        {path === "/contact" && <ContactContent />}

        {page.sections.map((section, index) => (
          <article
            className="biz-public-section"
            key={section.title}
          >
            <h2>
              <span>
                {String(index + 1).padStart(2, "0")}
              </span>

              {section.title}
            </h2>

            <p>{section.content}</p>
          </article>
        ))}

        {path !== "/contact" && (
          <div className="biz-public-help">
            <h2>Have a question?</h2>

            <p>
              Get in touch with BizUp support.
            </p>

            <Link
              to="/contact"
              className="biz-public-button"
            >
              Contact Us
              <ArrowRight size={17} />
            </Link>
          </div>
        )}

      </main>

      <PublicFooter />
    </div>
  );
}