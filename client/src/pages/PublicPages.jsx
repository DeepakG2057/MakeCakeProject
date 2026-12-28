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

// ========================================
// BUSINESS CONFIGURATION
// ========================================

const BUSINESS_NAME = "BizUp";

const SUPPORT_EMAIL = "bizupsupport@gmail.com";

const SUPPORT_PHONE = "+919484604966";

const DISPLAY_PHONE = "+91 9484604966";

const PRO_PRICE = 149;

const PRO_DURATION = 30;

const TRIAL_DURATION = 14;

// Keep false until live payment setup is complete.
const LIVE_PAYMENTS_ENABLED = false;

// ========================================
// PUBLIC PAGE CONTENT
// ========================================

const pages = {

  // ========================================
  // ABOUT US
  // ========================================

  "/about": {
    title: "About BizUp",

    subtitle:
      "Making business management simpler, smarter and more accessible.",

    icon: Store,

    sections: [
      {
        title: "Who we are",

        content:
          "BizUp is a web-based business management platform designed for small businesses, independent sellers and entrepreneurs who want to organise their daily business operations in one convenient workspace.",
      },

      {
        title: "What we do",

        content:
          "BizUp helps businesses manage products, monitor inventory, record sales, generate professional invoices, track expenses and understand customer purchasing behaviour through business analytics.",
      },

      {
        title: "Our mission",

        content:
          "Our mission is to make business management accessible and affordable for small business owners by simplifying everyday operations and helping them make informed business decisions.",
      },

      {
        title: "Who can use BizUp?",

        content:
          "BizUp is designed for retailers, local shops, home-based businesses, independent sellers and other small businesses that manage products, customers, inventory and sales.",
      },

      {
        title: "Our approach",

        content:
          "We bring inventory management, sales tracking, customer management, expense tracking and financial insights together in a single online platform. Businesses can access their workspace through a supported web browser.",
      },

      {
        title: "Subscription model",

        content:
          `BizUp provides a ${TRIAL_DURATION}-day free trial for eligible new accounts. Businesses can upgrade to BizUp Pro for INR ${PRO_PRICE} every ${PRO_DURATION} days once paid subscriptions are available. Subscriptions are renewed manually.`,
      },

      {
        title: "Digital service",

        content:
          "BizUp is an online software service. All features are delivered electronically through the platform. No physical products, shipping or physical installation are involved in a BizUp subscription.",
      },

      {
        title: "Get in touch",

        content:
          `For questions about BizUp, its features or subscription plans, contact us at ${SUPPORT_EMAIL} or call ${DISPLAY_PHONE}.`,
      },
    ],
  },

  // ========================================
  // PRIVACY POLICY
  // ========================================

  "/privacy-policy": {
    title: "Privacy Policy",

    subtitle:
      "Understand how BizUp collects, uses and handles your information.",

    icon: ShieldCheck,

    sections: [
      {
        title: "Introduction",

        content:
          "This Privacy Policy explains how BizUp collects, processes, stores and uses information when you register for an account, access our website or use our business management services.",
      },

      {
        title: "Information we collect",

        content:
          "We collect information you provide during account registration, including your name, email address and account credentials. We may also process business names, owner details, business addresses, contact numbers, business logos and other information you voluntarily provide.",
      },

      {
        title: "Business information",

        content:
          "When you use BizUp, we process business information including product records, inventory quantities, purchase costs, selling prices, sales transactions, invoices, expenses, customer details and uploaded images.",
      },

      {
        title: "Customer information",

        content:
          "BizUp allows you to enter information about your customers, including names, phone numbers and purchase history. You are responsible for ensuring that you have the necessary authority to collect and use this information and that you comply with applicable privacy requirements.",
      },

      {
        title: "How we use information",

        content:
          "We use information to authenticate accounts, provide business management features, generate invoices and analytics, maintain subscription access, process payment records, deliver password recovery emails, investigate technical issues and respond to support requests.",
      },

      {
        title: "Payment information",

        content:
          "Subscription payments are processed through Razorpay. BizUp maintains payment references, transaction amounts, payment status, subscription periods and refund information. Payment card details and banking authentication information are handled through the payment provider's checkout system.",
      },

      {
        title: "Third-party service providers",

        content:
          "BizUp uses external service providers including Render for application hosting, MongoDB Atlas for database services, Cloudinary for image storage, Brevo for transactional emails and Razorpay for payment processing. Relevant information may be shared with these providers as necessary to deliver the service.",
      },

      {
        title: "Technical information",

        content:
          "Technical information such as IP addresses, request timestamps and application error information may be processed to operate the platform, investigate problems, prevent misuse and maintain service security.",
      },

      {
        title: "Cookies and browser storage",

        content:
          "BizUp uses browser storage to maintain authenticated sessions and support application functionality. Clearing browser storage may sign you out of your account. You should log out when using a shared or public device.",
      },

      {
        title: "Data security",

        content:
          "BizUp uses security measures including password hashing, authenticated access, account-based data restrictions and encrypted HTTPS connections on the deployed website. Although we take measures to protect information, no online service can guarantee complete security.",
      },

      {
        title: "Data retention",

        content:
          "Business records remain available in read-only mode following subscription expiry. You may contact us to request account or data deletion. Certain information may need to be retained for payment reconciliation, fraud prevention, dispute resolution or applicable legal obligations.",
      },

      {
        title: "Your choices and rights",

        content:
          "You may update available account and business information through the platform. You may also contact us to request access, correction or deletion of your personal information, raise a privacy concern or withdraw consent where applicable. We may need to verify your identity before processing a request.",
      },

      {
        title: "Account security",

        content:
          "You are responsible for keeping your login credentials confidential. If you suspect unauthorised account access, change your password and contact our support team promptly.",
      },

      {
        title: "Changes to this policy",

        content:
          "We may update this Privacy Policy to reflect changes in our services, technologies or applicable requirements. Updated versions will be available on this page.",
      },

      {
        title: "Contact and privacy concerns",

        content:
          `For privacy-related requests, complaints or questions about how your information is handled, contact ${SUPPORT_EMAIL} or call ${DISPLAY_PHONE}.`,
      },
    ],
  },

  // ========================================
  // TERMS AND CONDITIONS
  // ========================================

  "/terms": {
    title: "Terms & Conditions",

    subtitle:
      "Please review these terms before using BizUp.",

    icon: FileText,

    sections: [
      {
        title: "Introduction",

        content:
          "These Terms and Conditions govern your access to and use of BizUp's website and online business management services. Please review them carefully before creating an account or purchasing a subscription.",
      },

      {
        title: "Description of services",

        content:
          "BizUp provides online tools for product management, inventory tracking, sales recording, invoice generation, customer management, expense tracking, business analytics and subscription management.",
      },

      {
        title: "Account registration",

        content:
          "You are responsible for providing accurate registration information and maintaining the confidentiality of your account credentials. You must notify us if you become aware of unauthorised access to your account.",
      },

      {
        title: "Free trial",

        content:
          `Eligible new accounts receive a one-time ${TRIAL_DURATION}-day free trial. The trial begins when the account is created. After the trial expires, existing business records remain accessible in read-only mode until a paid subscription is activated.`,
      },

      {
        title: "Paid subscription",

        content:
          `BizUp Pro is currently priced at INR ${PRO_PRICE} for ${PRO_DURATION} days of subscription access. Paid subscription activation is subject to successful payment verification and the availability of live payment services.`,
      },

      {
        title: "Subscription activation",

        content:
          "A subscription is activated after successful server-side payment verification. If payment has been deducted but your subscription has not been activated, please contact support before attempting another payment.",
      },

      {
        title: "Manual renewal",

        content:
          "BizUp uses manual subscription renewal. Your payment method will not be automatically charged when your subscription expires. Renewing an active Pro subscription extends its existing expiry date.",
      },

      {
        title: "Upgrading during a free trial",

        content:
          "When you upgrade during an active free trial, your paid subscription begins immediately and replaces the remaining free trial period.",
      },

      {
        title: "Subscription expiry",

        content:
          "After subscription expiry, your account switches to read-only mode. You may continue viewing existing business records, while activities such as adding, updating and deleting business information require an active subscription.",
      },

      {
        title: "Acceptable use",

        content:
          "You must not use BizUp for unlawful activities, fraudulent transactions, unauthorised access, distributing harmful content, interfering with system operations or violating the rights of others.",
      },

      {
        title: "Business data ownership",

        content:
          "You retain your rights to the business information and content you upload. You authorise BizUp to store and process that information as necessary to provide, maintain and support the service.",
      },

      {
        title: "Intellectual property",

        content:
          "The BizUp software, branding, interface and original platform content are protected by applicable intellectual property rights. Third-party components remain subject to their respective licences.",
      },

      {
        title: "Reports and financial calculations",

        content:
          "Business reports, revenue figures, profit calculations and other analytics depend on the accuracy of the information you provide. You should independently verify financial records before relying on them for accounting, taxation or other financial decisions.",
      },

      {
        title: "Service availability",

        content:
          "The service may occasionally be unavailable due to maintenance, technical updates, infrastructure interruptions or third-party service issues. Users are encouraged to maintain independent copies of important business information.",
      },

      {
        title: "Third-party services",

        content:
          "BizUp integrates with third-party services for hosting, database management, image storage, transactional emails and payment processing. These providers may have their own terms and privacy policies.",
      },

      {
        title: "Refunds and cancellation",

        content:
          "Subscription cancellations and refund requests are governed by our Refund and Cancellation Policy and applicable consumer protection laws.",
      },

      {
        title: "Changes to these terms",

        content:
          "These Terms and Conditions may be updated to reflect changes in the platform, subscription offerings or applicable requirements. Updated terms will be published on this page.",
      },

      {
        title: "Contact us",

        content:
          `For questions about these Terms and Conditions, please contact ${SUPPORT_EMAIL} or call ${DISPLAY_PHONE}.`,
      },
    ],
  },

  // ========================================
  // CONDITIONAL REFUND POLICY
  // ========================================

  "/refund-policy": {
    title: "Refund & Cancellation Policy",

    subtitle:
      "Understand how BizUp handles subscription cancellations and refund requests.",

    icon: RefreshCw,

    sections: [
      {
        title: "Subscription cancellation",

        content:
          "BizUp Pro is a prepaid subscription with manual renewal. You can discontinue your subscription by choosing not to renew. Your existing subscription will remain accessible until its expiry date, unless adjusted following a refund.",
      },

      {
        title: "Refund eligibility",

        content:
          "BizUp offers conditional refunds for verified duplicate payments, successful payments where subscription access was not provided and could not be restored, or significant technical issues attributable to BizUp that prevent use of the subscribed service.",
      },

      {
        title: "Duplicate payments",

        content:
          "If you are charged more than once for the same subscription purchase, the verified duplicate amount will be refunded after reviewing the transaction records.",
      },

      {
        title: "Payment successful but subscription inactive",

        content:
          "If your payment is successful but your subscription is not activated, please contact us with your payment reference. We will investigate the transaction and either restore the purchased access or arrange an eligible refund.",
      },

      {
        title: "Technical issues",

        content:
          "Refund requests relating to significant technical issues will be reviewed individually. We may request relevant screenshots, transaction information or a description of the problem to investigate and resolve the issue.",
      },

      {
        title: "Generally non-refundable situations",

        content:
          "Refunds are generally unavailable for a change of mind, voluntary discontinuation, accidental purchases after successful activation or unused subscription time where the service was available as described. This does not limit any rights available under applicable law.",
      },

      {
        title: "How to request a refund",

        content:
          `Email ${SUPPORT_EMAIL} with your registered email address, Razorpay payment reference, transaction date, amount paid and reason for requesting a refund. Do not share passwords, OTPs, card PINs or CVV details.`,
      },

      {
        title: "Refund verification",

        content:
          "Refund requests are reviewed against available payment and subscription records. We may request additional information reasonably necessary to verify the transaction and determine eligibility.",
      },

      {
        title: "Refund processing timeline",

        content:
          "Approved refunds are issued through Razorpay to the original payment method. Normal refund processing typically takes 3 to 5 working days, followed by approximately 5 to 7 additional working days for bank credit. Actual timelines may vary depending on the payment method and bank.",
      },

      {
        title: "Full refunds",

        content:
          "A full refund may result in the removal of unused subscription access associated with the refunded payment. Other valid paid subscription periods will be preserved.",
      },

      {
        title: "Partial refunds",

        content:
          "Partial refunds may be issued where appropriate following a review of the transaction. Any related subscription access adjustment will be evaluated individually.",
      },

      {
        title: "Business data after cancellation",

        content:
          "Subscription cancellation or expiry does not automatically delete your existing business records. Accounts without an active subscription retain read-only access, subject to the applicable account and data retention policies.",
      },

      {
        title: "Free trial",

        content:
          `BizUp provides a ${TRIAL_DURATION}-day free trial to eligible new accounts. Since no subscription payment is collected for the free trial, no refund applies to the trial period.`,
      },

      {
        title: "Digital service and delivery",

        content:
          "BizUp provides an online software service. Subscription access is delivered electronically after successful payment verification. Physical shipping and product returns do not apply.",
      },

      {
        title: "Consumer rights",

        content:
          "Nothing in this policy excludes or restricts any mandatory consumer rights or remedies available under applicable law.",
      },

      {
        title: "Contact us",

        content:
          `For refund requests, cancellation assistance or payment-related complaints, contact ${SUPPORT_EMAIL} or call ${DISPLAY_PHONE}.`,
      },
    ],
  },

  // ========================================
  // CONTACT US
  // ========================================

  "/contact": {
    title: "Contact Us",

    subtitle:
      "We're here to help you with BizUp.",

    icon: Headphones,

    sections: [],
  },

  // ========================================
  // PRICING
  // ========================================

  "/pricing": {
    title: "Simple, transparent pricing.",

    subtitle:
      "Start with a free trial and upgrade when you're ready.",

    icon: CreditCard,

    sections: [],
  },
};

// ========================================
// SUBSCRIPTION FEATURES
// ========================================

const features = [
  "Product management",
  "Inventory and stock tracking",
  "Sales management",
  "Professional invoices",
  "Customer management",
  "Customer purchase history",
  "Expense management",
  "Revenue and profit analytics",
  "Business branding",
  "Product and logo image uploads",
  "Low-stock alerts",
  "Payment history",
];

// ========================================
// PRICING PLANS
// ========================================

const plans = [
  {
    title: "Free Trial",
    price: 0,
    duration: TRIAL_DURATION,
    description:
      "One-time free trial for new accounts.",
    buttonText: "Start Free Trial",
    buttonLink: "/register",
  },

  {
    title: "BizUp Pro",
    price: PRO_PRICE,
    duration: PRO_DURATION,
    description:
      "Manual renewal. No automatic charges.",
    buttonText: LIVE_PAYMENTS_ENABLED
      ? "Log in to Upgrade"
      : "Log in to Manage Plan",
    buttonLink: "/login",
  },
];

// ========================================
// PRICING PAGE
// ========================================

function PricingContent() {
  return (
    <>
      <div className="biz-price-grid">

        {plans.map((plan) => (
          <article
            key={plan.title}
            className={
              plan.price > 0
                ? "biz-price-card biz-price-pro"
                : "biz-price-card"
            }
          >

            <h2>{plan.title}</h2>

            <div className="biz-price-value">

              <strong>
                &#8377;{plan.price}
              </strong>

              <span>
                / {plan.duration} days
              </span>

            </div>

            <p>{plan.description}</p>

            <ul>
              {features.map((feature) => (
                <li key={feature}>

                  <CheckCircle2
                    size={17}
                    aria-hidden="true"
                  />

                  {feature}

                </li>
              ))}
            </ul>

            <Link
              to={plan.buttonLink}
              className="biz-public-button"
            >
              {plan.buttonText}

              <ArrowRight
                size={17}
                aria-hidden="true"
              />
            </Link>

          </article>
        ))}

      </div>

      {/* SUBSCRIPTION INFORMATION */}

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

        <h2>No automatic renewal</h2>

        <p>
          BizUp uses manual subscription renewal.
          You decide when to renew your plan.
          Your payment method will not be
          automatically charged.
        </p>

      </div>

      <div className="biz-public-section">

        <h2>What happens to my business data?</h2>

        <p>
          Your existing business records remain
          accessible in read-only mode after your
          subscription expires. Renew your subscription
          to resume adding, editing and deleting records.
        </p>

      </div>

      <div className="biz-public-section">

        <h2>Digital delivery</h2>

        <p>
          BizUp is an online software service.
          Subscription access is activated electronically
          after successful payment verification.
          No physical delivery or shipping is involved.
        </p>

      </div>

      <div className="biz-public-section">

        <h2>Refunds and cancellation</h2>

        <p>
          BizUp offers conditional refunds for eligible
          payment and service-related issues.
          Please review our{" "}

          <Link
            to="/refund-policy"
            style={{
              color: "#34d399",
              fontWeight: 600,
            }}
          >
            Refund & Cancellation Policy
          </Link>

          {" "}for more information.
        </p>

      </div>

      {/* PAYMENT AVAILABILITY */}

      {!LIVE_PAYMENTS_ENABLED && (
        <div className="biz-public-section">

          <h2>Payment availability</h2>

          <p>
            Online payments are currently in test mode.
            Real subscription payments are not yet
            available. You can still register and
            explore BizUp during your free trial.
          </p>

        </div>
      )}

    </>
  );
}

// ========================================
// CONTACT PAGE
// ========================================

function ContactContent() {
  return (
    <>
      <div className="biz-contact-grid">

        {/* EMAIL SUPPORT */}

        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="biz-contact-card"
        >

          <Mail
            size={27}
            aria-hidden="true"
          />

          <h2>Email Support</h2>

          <p>{SUPPORT_EMAIL}</p>

          <span>
            Send an email

            <ArrowUpRight
              size={16}
              aria-hidden="true"
            />
          </span>

        </a>

        {/* PHONE SUPPORT */}

        <a
          href={`tel:${SUPPORT_PHONE}`}
          className="biz-contact-card"
        >

          <Phone
            size={27}
            aria-hidden="true"
          />

          <h2>Phone Support</h2>

          <p>{DISPLAY_PHONE}</p>

          <span>
            Call us

            <ArrowUpRight
              size={16}
              aria-hidden="true"
            />
          </span>

        </a>

      </div>

      {/* BUSINESS INFORMATION */}

      <div className="biz-public-section">

        <h2>Business information</h2>

        <p>
          Business name — {BUSINESS_NAME}
          <br />

          Service — Online business management software
          <br />

          Email — {SUPPORT_EMAIL}
          <br />

          Phone — {DISPLAY_PHONE}
        </p>

      </div>

      <div className="biz-public-section">

        <h2>How can we help?</h2>

        <p>
          Contact us for assistance with account
          access, password recovery, inventory
          management, sales, business records,
          subscriptions, payments, refunds and
          technical issues.
        </p>

      </div>

      <div className="biz-public-section">

        <h2>Payment and refund assistance</h2>

        <p>
          For payment-related concerns, please
          include your registered email address,
          transaction date, payment amount and
          Razorpay payment reference so we can
          investigate your request.
        </p>

      </div>

      <div className="biz-public-section">

        <h2>Privacy and account requests</h2>

        <p>
          For account deletion, personal information
          correction, privacy-related requests or
          complaints, please contact us through
          our support email.
        </p>

      </div>

      <div className="biz-public-section">

        <h2>Keep your account secure</h2>

        <p>
          Never share your password, OTP, card PIN,
          CVV, banking credentials or password reset
          link with anyone, including BizUp support.
        </p>

      </div>

    </>
  );
}

// ========================================
// MAIN PUBLIC PAGE COMPONENT
// ========================================

export default function PublicPages() {
  const { pathname } = useLocation();

  // NORMALIZE ROUTE

  const path = pathname
    .toLowerCase()
    .replace(/\/+$/, "");

  const page = pages[path];

  // UPDATE PAGE TITLE AND SCROLL POSITION

  useEffect(() => {
    const previousTitle = document.title;

    window.scrollTo(0, 0);

    if (page) {
      document.title =
        `${page.title} | ${BUSINESS_NAME}`;
    }

    return () => {
      document.title = previousTitle;
    };
  }, [page]);

  if (!page) return null;

  const Icon = page.icon;

  return (
    <div className="biz-public-page">

      {/* HEADER */}

      <header className="biz-public-header">

        <div className="biz-public-nav">

          <Link
            to="/"
            className="biz-public-brand"
          >
            Biz<span>Up</span>

            <ArrowUpRight
              size={23}
              strokeWidth={3}
              aria-hidden="true"
            />
          </Link>

          <Link
            to="/register"
            className="biz-public-button"
          >
            Get Started

            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>

        </div>

      </header>

      {/* MAIN CONTENT */}

      <main className="biz-public-main">

        {/* BACK BUTTON */}

        <Link
          to="/"
          className="biz-public-back"
        >
          <ArrowLeft
            size={16}
            aria-hidden="true"
          />

          Back to home
        </Link>

        {/* PAGE HEADING */}

        <div className="biz-public-heading">

          <div className="biz-public-icon">

            <Icon
              size={28}
              aria-hidden="true"
            />

          </div>

          <h1>{page.title}</h1>

          <p>{page.subtitle}</p>

        </div>

        {/* PRICING */}

        {path === "/pricing" && (
          <PricingContent />
        )}

        {/* CONTACT */}

        {path === "/contact" && (
          <ContactContent />
        )}

        {/* POLICY AND ABOUT SECTIONS */}

        {page.sections.map((section, index) => (
          <article
            className="biz-public-section"
            key={section.title}
          >

            <h2>

              <span aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>

              {section.title}

            </h2>

            <p>{section.content}</p>

          </article>
        ))}

        {/* SUPPORT SECTION */}

        {path !== "/contact" && (
          <div className="biz-public-help">

            <h2>Have a question?</h2>

            <p>
              Get in touch with BizUp support.
              We're here to help.
            </p>

            <Link
              to="/contact"
              className="biz-public-button"
            >
              Contact Us

              <ArrowRight
                size={17}
                aria-hidden="true"
              />
            </Link>

          </div>
        )}

      </main>

      {/* FOOTER */}

      <PublicFooter />

    </div>
  );
}