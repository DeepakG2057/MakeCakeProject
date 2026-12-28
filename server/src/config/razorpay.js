import Razorpay from "razorpay";

import {
  PAYMENT_MODE,
  validateRazorpayConfiguration,
} from "./paymentEnvironment.js";

// VALIDATE PAYMENT CONFIGURATION

validateRazorpayConfiguration();

// INITIALIZE RAZORPAY

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,

  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// SAFE STARTUP LOG

console.log(
  `[razorpay] ${PAYMENT_MODE.toUpperCase()} mode configured.`
);

export default razorpay;