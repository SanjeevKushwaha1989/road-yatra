"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Smartphone, Timer } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { inr } from "@/lib/format";
import PlanPicker, { type PlanOption } from "./PlanPicker";

type Option = PlanOption & { link: string; qrSvg: string };

type Props = {
  bookingId: string;
  payToken?: string;
  code: string;
  options: Option[];
  totalAmount: number;
  upiId: string;
  upiName: string;
  /** End of the hold for a new booking; null when paying the balance of a confirmed one. */
  expiresAt: string | null;
  supportPhone?: string;
};

/**
 * Pay the office UPI ID (QR, or the UPI app with the amount filled in), then report the UTR. The page reloads into
 * "we are checking your payment" until the office verifies it.
 */
export default function UpiPayPanel({ bookingId, payToken, code, options, totalAmount, upiId, upiName, expiresAt, supportPhone }: Props) {
  const [plan, setPlan] = useState(options[0].plan);
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState(() => (expiresAt ? Math.max(0, new Date(expiresAt).getTime() - Date.now()) : null));
  const option = options.find((o) => o.plan === plan)!;

  useEffect(() => {
    if (!expiresAt) return;
    const t = setInterval(() => setLeft(Math.max(0, new Date(expiresAt).getTime() - Date.now())), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  const digits = utr.replace(/\D/g, "");
  const timeUp = left === 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (digits.length !== 12) return setError("The UTR number has 12 digits. You find it in your UPI app under the payment details.");
    setBusy(true);
    try {
      await apiFetch(`/api/bookings/${bookingId}/upi`, { body: { payToken, plan, utr: digits } });
      window.location.reload();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (old browser / in-app view): the ID is on screen to type.
    }
  }

  return (
    <div className="space-y-4">
      <PlanPicker options={options} value={plan} onChange={setPlan} totalAmount={totalAmount} />

      <div>
        <p className="text-sm text-slate-500">{plan === "BALANCE" ? "Balance to pay" : "Amount to pay"}</p>
        <p className="text-3xl font-extrabold text-ink">{inr(option.amount)}</p>
      </div>

      {left !== null && (
        <p className={`flex items-center gap-2 rounded-xl p-3 text-sm ${left < 120000 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
          <Timer className="h-4 w-4 shrink-0" aria-hidden />
          <span>
            {timeUp ? (
              "Time is up. Refresh the page to check the booking status."
            ) : (
              <>
                Pay and enter the UTR within{" "}
                <b className="tabular-nums">
                  {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}
                </b>{" "}
                or the booking is released.
              </>
            )}
          </span>
        </p>
      )}

      <section className="rounded-xl border border-slate-200 p-4">
        <p className="font-bold text-ink">1. Pay {inr(option.amount)} by UPI</p>
        <div
          className="mx-auto mt-3 h-44 w-44 rounded-xl bg-white p-1.5 ring-1 ring-slate-200 [&_svg]:h-full [&_svg]:w-full"
          role="img"
          aria-label={`UPI QR code to pay ${inr(option.amount)}`}
          dangerouslySetInnerHTML={{ __html: option.qrSvg }}
        />
        {/* UPI apps open only on a phone; on a computer the QR is scanned instead. */}
        <a href={option.link} className="btn-accent mt-3 w-full md:hidden">
          <Smartphone className="h-4 w-4" aria-hidden /> Open UPI app
        </a>
        <p className="mt-3 text-xs text-slate-500">
          Scan the QR or tap the button to open PhonePe, Google Pay, Paytm or BHIM. The amount and the note “{code}” are filled in. Or pay manually to:
        </p>
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span className="min-w-0 flex-1">
            <span className="block font-mono font-semibold break-all text-ink">{upiId}</span>
            <span className="text-xs text-slate-500">{upiName}</span>
          </span>
          <button type="button" onClick={copyUpiId} className="btn-ghost px-2.5 py-1.5 text-xs">
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>

      <form onSubmit={submit} className="rounded-xl border border-slate-200 p-4">
        <label htmlFor="utr" className="font-bold text-ink">
          2. Enter the UTR number
        </label>
        <p className="mt-1 text-xs text-slate-500">After paying, open the payment in your UPI app and copy the 12-digit UTR / UPI reference / transaction ID.</p>
        <input
          id="utr"
          value={utr}
          onChange={(e) => setUtr(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          placeholder="e.g. 4123 4567 8901"
          maxLength={20}
          className="input mt-2 font-mono tracking-wider"
        />
        {error && <p className="mt-2 rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{error}</p>}
        <button disabled={busy || timeUp} className="btn-primary btn-lg mt-3 w-full">
          {busy ? "Sending…" : "I have paid, submit UTR"}
        </button>
        <p className="mt-2 text-xs text-slate-500">
          The office checks every payment in its bank account, then your booking is confirmed and the ticket comes on WhatsApp.
          {supportPhone ? ` Problem paying? Call ${supportPhone}.` : ""}
        </p>
      </form>
    </div>
  );
}
