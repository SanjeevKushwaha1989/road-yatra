/** Razorpay keys are configured, so real online payments are possible. */
export const razorpayConfigured = () => !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET;

/**
 * How online payments are taken:
 * - RAZORPAY: the gateway confirms the payment itself.
 * - DEMO: simulated, no money moves. Only with ALLOW_DEMO_PAYMENTS=true (local development), because on the live
 *   site a customer would get a booking marked paid without paying.
 * - UPI: the customer pays the office UPI ID and reports the UTR; the office verifies it (see lib/upi.ts).
 */
export type PaymentGateway = "RAZORPAY" | "DEMO" | "UPI";

export const paymentGateway = (): PaymentGateway =>
  razorpayConfigured() ? "RAZORPAY" : process.env.ALLOW_DEMO_PAYMENTS === "true" ? "DEMO" : "UPI";
