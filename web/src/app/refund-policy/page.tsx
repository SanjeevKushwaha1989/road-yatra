import Link from "next/link";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Refund & cancellation policy" };

/** Refunds and cancellations. The table comes from Admin → Settings, so it always matches what the app charges. */
export default async function RefundPolicyPage() {
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME || "Jai Shree Shyam Tour & Travels";
  const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE || "";
  const { cancellationSlabs, advancePercent } = await getSettings();

  const rules = [
    "Cancel from My trips on the website or app, or call us. The refund shown before you confirm is what you get back.",
    `The refund is a share of what you paid, by how long before departure (or pickup, for a full cab) you cancel, as in the table above.${advancePercent > 0 ? " If you paid only the advance, the same share of the advance is refunded." : ""}`,
    "Tolls and parking on a full-cab booking are refunded in full, because they were not spent.",
    "If we cancel a trip or cannot send a vehicle, you get a full refund.",
    "No refund if you do not board by the time the trip leaves (no-show), or after the trip has started.",
    "If your UPI payment could not be matched to a booking, or reached us after the booking expired, the full amount is refunded.",
    "Refunds go back to the bank account or UPI ID you paid from, within 5–7 working days of the cancellation.",
  ];

  return (
    <div className="container-x max-w-3xl py-10">
      <h1 className="page-title mb-2">Refund &amp; cancellation policy</h1>
      <p className="mb-6 text-sm text-slate-500">For bookings with {brand} on the website and the app.</p>

      <section className="card mb-6 p-5">
        <h2 className="mb-3 font-bold">How much is refunded</h2>
        <table className="table">
          <thead>
            <tr>
              <th>When you cancel</th>
              <th>Refund</th>
            </tr>
          </thead>
          <tbody>
            {cancellationSlabs.map((s) => (
              <tr key={s.minHoursBefore}>
                <td>{s.minHoursBefore > 0 ? `${s.minHoursBefore}+ hours before departure` : "Less than that / after departure"}</td>
                <td>{s.refundPercent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card p-5">
        <h2 className="mb-2 font-bold">Rules</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
          {rules.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-slate-600">
          Questions about a refund? {phone ? `Call or WhatsApp ${phone}, or ` : ""}see <Link href="/contact" className="font-semibold text-brand">Contact us</Link>. Full booking terms are on{" "}
          <Link href="/terms" className="font-semibold text-brand">Terms &amp; cancellation</Link>.
        </p>
      </section>
    </div>
  );
}
