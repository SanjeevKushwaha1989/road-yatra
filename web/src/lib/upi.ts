import type { Booking, UpiPayment } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./http";
import { assignInvoiceNo, balanceDue, bookingStartTime, expireStaleHolds, onBookingConfirmed } from "./booking";
import { notify, officePhone } from "./notify";
import { advanceAmount } from "./payment";
import { paymentGateway } from "./payment-mode";
import { getSettings } from "./settings";
import { inr } from "./format";

/**
 * Online payment without a gateway: the customer pays the office UPI ID (QR / UPI app link with the amount filled in)
 * and types the 12-digit UTR from their payment app. The booking stays held until the office finds the money in its
 * bank app and verifies it (Admin → UPI payments); only then is it counted. Used while Razorpay is not set up.
 */

export type UpiPlan = "FULL" | "ADVANCE" | "BALANCE";

const MAX_ATTEMPTS = 5; // UTRs one booking may report, rejected ones included

/** UPI app link to pay `amount` to the office, with the booking code as the note. */
export async function upiPayLink(amount: number, code: string) {
  const s = await getSettings();
  return `upi://pay?${new URLSearchParams({ pa: s.upiId, pn: s.upiName, am: amount.toFixed(2), cu: "INR", tn: `Booking ${code}` })}`;
}

/** What the customer pays for each plan the booking allows right now (amounts are always the server's). */
export async function upiPlans(b: Booking & { trip?: { departAt: Date; status: string } | null }): Promise<{ plan: UpiPlan; amount: number }[]> {
  if (b.status === "PENDING") {
    const pct = (await getSettings()).advancePercent;
    const full = { plan: "FULL" as const, amount: b.totalAmount };
    const advance = advanceAmount(b.totalAmount, pct);
    return pct > 0 && advance < b.totalAmount ? [full, { plan: "ADVANCE", amount: advance }] : [full];
  }
  const due = balanceDue(b);
  return due > 0 ? [{ plan: "BALANCE", amount: due }] : [];
}

const whatFor = (kind: string) => (kind === "BALANCE" ? "balance" : kind === "ADVANCE" ? "advance" : "full fare");

/** The customer reports a UPI payment for a booking (pay page). */
export async function submitUpiPayment(bookingId: string, input: { plan: UpiPlan; utr: string }) {
  if (paymentGateway() !== "UPI") throw new HttpError(400, "Please pay with the online payment button.");
  const utr = input.utr.replace(/\D/g, "");
  if (!/^\d{12}$/.test(utr)) throw new HttpError(400, "Enter the 12-digit UTR / UPI reference number from your payment app.");
  await expireStaleHolds();
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { trip: true, upiPayments: true } });
  if (!b) throw new HttpError(404, "Booking not found.");
  if (b.upiPayments.some((p) => p.status === "SUBMITTED")) throw new HttpError(409, "We are already checking a payment for this booking.");
  if (b.upiPayments.length >= MAX_ATTEMPTS) throw new HttpError(429, "Too many payment attempts on this booking. Please call us.");
  if (b.status === "EXPIRED" || b.status === "CANCELLED")
    throw new HttpError(400, "This booking has expired and its seats were released. If you have already paid, please call us with the UTR number.");
  const plan = (await upiPlans(b)).find((p) => p.plan === input.plan);
  if (!plan) throw new HttpError(400, b.status === "PENDING" ? "This payment option is not available." : "Nothing is due on this booking.");
  // One bank payment can only pay for one booking.
  if (await db.upiPayment.count({ where: { utr, status: { in: ["SUBMITTED", "VERIFIED"] } } })) throw new HttpError(409, "This UTR number has already been used for a payment.");

  const payment = await db.$transaction(async (tx) => {
    if (plan.plan !== "BALANCE") {
      // Still held: an expired booking has lost its seats, so the payment can't be taken for it.
      const { count } = await tx.booking.updateMany({ where: { id: b.id, status: "PENDING" }, data: { paymentMode: plan.plan === "ADVANCE" ? "ADVANCE" : "UPI" } });
      if (!count) throw new HttpError(400, "This booking has expired and its seats were released. If you have already paid, please call us with the UTR number.");
    }
    return tx.upiPayment.create({ data: { bookingId: b.id, kind: plan.plan, amount: plan.amount, utr } });
  });

  const start = bookingStartTime(b);
  const office = officePhone();
  const body = `UPI payment to check: ${inr(plan.amount)} (${whatFor(plan.plan)}) for booking ${b.code}, UTR ${utr}.${start ? ` Trip ${start.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}.` : ""} Verify in Admin → UPI payments.`;
  if (office) await notify(office, "PAYMENT_SUBMITTED", [body], body);
  return payment;
}

/** The office found the money in its bank account: count it on the booking (confirming a held booking). */
export async function verifyUpiPayment(paymentId: string, reviewerId: string) {
  const p = await db.upiPayment.findUnique({ where: { id: paymentId }, include: { booking: true } });
  if (!p || p.status !== "SUBMITTED") throw new HttpError(400, "This payment was already checked.");
  const b = p.booking;
  // A held booking has nothing counted yet (amountPaid may hold an old gateway attempt); a balance adds to the advance.
  const paid = (b.status === "PENDING" ? 0 : b.amountPaid) + p.amount;
  const full = paid >= b.totalAmount;
  let confirmed = false;
  await db.$transaction(async (tx) => {
    const { count } = await tx.upiPayment.updateMany({ where: { id: p.id, status: "SUBMITTED" }, data: { status: "VERIFIED", reviewedBy: reviewerId, reviewedAt: new Date() } });
    if (!count) throw new HttpError(400, "This payment was already checked.");
    const money = { amountPaid: paid, paymentStatus: full ? "PAID" : "PARTIAL", paidAt: new Date(), paymentId: `UPI ${p.utr}` };
    if (b.status === "PENDING") {
      confirmed = (await tx.booking.updateMany({ where: { id: b.id, status: "PENDING" }, data: { status: "CONFIRMED", ...money } })).count > 0;
    } else if (b.status === "CONFIRMED" || b.status === "COMPLETED") {
      await tx.booking.update({ where: { id: b.id }, data: money });
    }
    if (!confirmed && b.status !== "CONFIRMED" && b.status !== "COMPLETED") {
      // Cancelled meanwhile: the money goes back.
      await tx.booking.update({
        where: { id: b.id },
        data: { refundAmount: (b.refundAmount ?? 0) + p.amount, paymentStatus: "REFUND_PENDING", adminNote: [b.adminNote, `UPI ${p.utr} (${inr(p.amount)}) received after the booking was ${b.status.toLowerCase()}: refund it.`].filter(Boolean).join(" ") },
      });
    }
  });
  if (confirmed) await onBookingConfirmed(b.id);
  else if (full) {
    await assignInvoiceNo(b.id);
    if (b.status === "CONFIRMED") await notify(b.passengerPhone, "PAYMENT_RECEIVED", [b.code, String(p.amount)], `Booking ${b.code}: payment of Rs ${p.amount} received. Your booking is fully paid.`);
  }
}

/** The office could not find the money: release a held booking, or ask again for a balance. */
export async function rejectUpiPayment(paymentId: string, reviewerId: string, reason: string) {
  const p: (UpiPayment & { booking: Booking }) | null = await db.upiPayment.findUnique({ where: { id: paymentId }, include: { booking: true } });
  if (!p || p.status !== "SUBMITTED") throw new HttpError(400, "This payment was already checked.");
  const note = reason.trim() || "Payment not received";
  await db.$transaction(async (tx) => {
    const { count } = await tx.upiPayment.updateMany({ where: { id: p.id, status: "SUBMITTED" }, data: { status: "REJECTED", note, reviewedBy: reviewerId, reviewedAt: new Date() } });
    if (!count) throw new HttpError(400, "This payment was already checked.");
    if (p.kind !== "BALANCE") {
      const { count: released } = await tx.booking.updateMany({ where: { id: p.bookingId, status: "PENDING" }, data: { status: "EXPIRED" } });
      if (released) await tx.bookedSeat.deleteMany({ where: { bookingId: p.bookingId } });
    }
  });
  const b = p.booking;
  await notify(
    b.passengerPhone,
    "PAYMENT_REJECTED",
    [b.code, p.utr, note],
    p.kind === "BALANCE"
      ? `Booking ${b.code}: we could not find your UPI payment (UTR ${p.utr}): ${note}. Please pay the balance again from your booking page or call us.`
      : `Booking ${b.code}: we could not find your UPI payment (UTR ${p.utr}): ${note}. The booking was released. If money left your account, please call us.`,
  );
}
