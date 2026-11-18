import Link from "next/link";
import { db } from "@/lib/db";
import { bookingStartTime } from "@/lib/booking";
import { fmtDateTime, inr } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import Flash from "@/components/Flash";
import { rejectUpi, verifyUpi } from "../actions";

export const metadata = { title: "UPI payments" };

const KIND = { FULL: "Full fare", ADVANCE: "Advance", BALANCE: "Balance" } as const;
const REASONS = ["Payment not received", "Amount is different", "UTR number is wrong"];

/**
 * UPI payments customers reported with a UTR. The office finds each one in its bank app (same amount and UTR) and
 * verifies it, which confirms the booking, or rejects it, which releases a held booking.
 */
export default async function UpiPaymentsAdmin({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { error, done } = await searchParams;
  const include = { booking: { include: { trip: { include: { route: true } } } } } as const;
  const [pending, recent, settings, reviewers] = await Promise.all([
    db.upiPayment.findMany({ where: { status: "SUBMITTED" }, include, orderBy: { createdAt: "asc" } }),
    db.upiPayment.findMany({ where: { status: { not: "SUBMITTED" } }, include, orderBy: { reviewedAt: "desc" }, take: 50 }),
    getSettings(),
    db.user.findMany({ where: { role: "ADMIN" }, select: { id: true, name: true } }),
  ]);
  const who = new Map(reviewers.map((u) => [u.id, u.name]));
  // Soonest trip first: those passengers need their ticket first.
  const start = (p: (typeof pending)[number]) => bookingStartTime(p.booking)?.getTime() ?? Infinity;
  pending.sort((a, b) => start(a) - start(b));
  const route = (p: (typeof pending)[number]) => (p.booking.trip ? `${p.booking.trip.route.fromCity} → ${p.booking.trip.route.toCity}` : `Full cab · ${p.booking.pickupCity}${p.booking.dropCity ? ` → ${p.booking.dropCity}` : ""}`);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">UPI payments</h1>
        <p className="mt-1 text-sm text-slate-500">
          Customers paid <b className="font-mono">{settings.upiId}</b> and sent the UTR. Open the bank / PhonePe app, find a payment with the <b>same UTR and amount</b>, then verify it.
          Verifying confirms the booking and sends the ticket. Rejecting releases the seats.
        </p>
      </div>
      <Flash error={error} success={done === "verified" ? "Payment verified. The customer gets the ticket." : done === "rejected" ? "Payment rejected. The customer was told." : undefined} />

      <div className="card overflow-x-auto">
        <h2 className="px-4 pt-3 font-bold">To check ({pending.length})</h2>
        <table className="table mt-2">
          <thead>
            <tr>
              <th>Amount · UTR</th>
              <th>Booking</th>
              <th>Trip</th>
              <th>Sent</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pending.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-400">Nothing to check.</td>
              </tr>
            )}
            {pending.map((p) => {
              const s = start(p);
              const urgent = s - Date.now() < 3 * 3600_000;
              return (
                <tr key={p.id} className="align-top">
                  <td>
                    <p className="text-lg font-extrabold text-ink">{inr(p.amount)}</p>
                    <p className="font-mono text-sm tracking-wider">{p.utr}</p>
                    <p className="text-xs text-slate-500">{KIND[p.kind as keyof typeof KIND] ?? p.kind}</p>
                  </td>
                  <td className="text-sm">
                    <Link href={`/admin/bookings?q=${p.booking.code}`} className="font-mono font-semibold text-brand">
                      {p.booking.code}
                    </Link>
                    <p>{p.booking.passengerName}</p>
                    <a href={`tel:${p.booking.passengerPhone}`} className="text-xs text-brand">
                      {p.booking.passengerPhone}
                    </a>
                    <p className="text-xs text-slate-500">Fare {inr(p.booking.totalAmount)}</p>
                  </td>
                  <td className="text-sm">
                    <p>{route(p)}</p>
                    {Number.isFinite(s) && <p className={`text-xs ${urgent ? "font-bold text-red-600" : "text-slate-500"}`}>{fmtDateTime(new Date(s))}{urgent ? " · urgent" : ""}</p>}
                  </td>
                  <td className="text-xs whitespace-nowrap text-slate-500">{fmtDateTime(p.createdAt)}</td>
                  <td className="space-y-2">
                    <form action={verifyUpi}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-700">Verify · received</button>
                    </form>
                    <form action={rejectUpi} className="flex gap-1.5">
                      <input type="hidden" name="id" value={p.id} />
                      <select name="reason" className="input py-1.5 text-xs" defaultValue={REASONS[0]} aria-label="Reason">
                        {REASONS.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                      <button className="btn-danger px-3 py-1.5 text-xs">Reject</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto">
        <h2 className="px-4 pt-3 font-bold">Recently checked</h2>
        <table className="table mt-2">
          <thead>
            <tr>
              <th>Amount · UTR</th>
              <th>Booking</th>
              <th>Result</th>
              <th>Checked</th>
            </tr>
          </thead>
          <tbody>
            {recent.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-400">No payments checked yet.</td>
              </tr>
            )}
            {recent.map((p) => (
              <tr key={p.id}>
                <td>
                  <span className="font-semibold">{inr(p.amount)}</span> <span className="font-mono text-xs">{p.utr}</span>
                  <span className="block text-xs text-slate-500">{KIND[p.kind as keyof typeof KIND] ?? p.kind}</span>
                </td>
                <td className="text-sm">
                  <span className="font-mono">{p.booking.code}</span> · {p.booking.passengerName}
                </td>
                <td className="text-sm">
                  {p.status === "VERIFIED" ? <span className="font-semibold text-green-700">Verified</span> : <span className="font-semibold text-red-600">Rejected</span>}
                  {p.note && <span className="block text-xs text-slate-500">{p.note}</span>}
                </td>
                <td className="text-xs text-slate-500">
                  {p.reviewedAt ? fmtDateTime(p.reviewedAt) : "—"}
                  {p.reviewedBy && <span className="block">{who.get(p.reviewedBy) ?? ""}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
