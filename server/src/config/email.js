import nodemailer from "nodemailer";

const isProduction =
  process.env.NODE_ENV === "production";

  console.log("EMAIL SERVICE CONFIG:", {
  production: isProduction,
  provider: isProduction ? "BREVO" : "GMAIL",
  apiKeyAvailable: Boolean(process.env.BREVO_API_KEY),
  senderAvailable: Boolean(process.env.EMAIL_USER),
});
// LOCAL DEVELOPMENT - GMAIL SMTP
const localTransporter = !isProduction
  ? nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    })
  : null;

// PRODUCTION - BREVO HTTPS API
const sendBrevoEmail = async ({
  to,
  subject,
  text,
  html,
}) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_USER;

  // VALIDATE CONFIGURATION
  if (!apiKey || !senderEmail) {
    console.error("Email configuration missing.");

    throw new Error(
      "Email service is not configured."
    );
  }

  // VALIDATE EMAIL CONTENT
  if (
    typeof to !== "string" ||
    !to.trim() ||
    typeof subject !== "string" ||
    !subject.trim() ||
    !(
      (typeof text === "string" && text.trim()) ||
      (typeof html === "string" && html.trim())
    )
  ) {
    throw new Error("Invalid email details.");
  }

  const payload = {
    sender: {
      name: "BizUp",
      email: senderEmail.trim(),
    },

    to: [
      {
        email: to.trim(),
      },
    ],

    subject: subject.trim(),
  };

  if (typeof text === "string" && text.trim()) {
    payload.textContent = text;
  }

  if (typeof html === "string" && html.trim()) {
    payload.htmlContent = html;
  }

  let response;

  try {
    response = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",

        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          "api-key": apiKey.trim(),
        },

        body: JSON.stringify(payload),

        signal: AbortSignal.timeout(15000),
      }
    );
  } catch (error) {
    console.error(
      "Email network error:",
      error.name
    );

    throw new Error(
      "Unable to contact email service."
    );
  }

  const data = await response.json().catch(
    () => null
  );

  if (!response.ok || !data?.messageId) {
    console.error("Brevo email rejected:", {
      status: response.status,
      code: data?.code || "UNKNOWN",
    });

    throw new Error("Email delivery failed.");
  }

  console.log("Email accepted by Brevo.");

  return {
    messageId: data.messageId,
    accepted: [to],
  };
};

// SHARED EMAIL TRANSPORTER
const transporter = {
  async sendMail(options) {
    console.log("Email sending started...");
    if (isProduction) {
      return sendBrevoEmail(options);
    }

    return localTransporter.sendMail(options);
  },
};

export default transporter;