"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client";
import { inr } from "@/lib/format";

/** "Cancel booking", confirmed in place (with the charge and refund) instead of a browser dialog. */
export default function CancelButton({ bookingId, refund, charge, paid }: { bookingId: string; refund: number; charge: number; paid: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (!asking)
    return (
      <button type="button" className="btn-ghost text-red-600" onClick={() => setAsking(true)}>
        Cancel booking
      </button>
    );

  // Money changed hands (full fare or an advance): show what is kept and what comes back.
  const money = paid || refund > 0 || charge > 0;
  return (
    <div role="alertdialog" aria-label="Cancel this booking?" className="w-full rounded-xl border border-red-200 bg-red-50 p-4 text-sm">
      <p className="font-bold text-red-800">Cancel this booking?</p>
      {money ? (
        <p className="mt-1 text-red-700">
          Cancellation charge {inr(charge)} · refund {inr(refund)} to your account in 5–7 working days.
        </p>
      ) : (
        <p className="mt-1 text-red-700">Your seats or cab will be released.</p>
      )}
      {error && <p className="mt-2 rounded-lg bg-white p-2 text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={cancel} disabled={busy} className="btn-danger">
          {busy ? "Cancelling…" : "Yes, cancel"}
        </button>
        <button type="button" onClick={() => setAsking(false)} disabled={busy} className="btn-ghost">
          Keep booking
        </button>
      </div>
    </div>
  );
}
