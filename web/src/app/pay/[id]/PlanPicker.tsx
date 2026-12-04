"use client";

import { inr } from "@/lib/format";

export type PlanOption = { plan: "FULL" | "ADVANCE" | "BALANCE"; amount: number };

/** "Pay the full fare" or "Pay the advance now, the rest later". Hidden when there is only one way to pay. */
export default function PlanPicker({ options, value, onChange, totalAmount }: { options: PlanOption[]; value: PlanOption["plan"]; onChange: (p: PlanOption["plan"]) => void; totalAmount: number }) {
  if (options.length < 2) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="label">How much do you want to pay now?</legend>
      {options.map((o) => {
        const active = o.plan === value;
        const [title, sub] =
          o.plan === "ADVANCE"
            ? [`Pay ${inr(o.amount)} now`, `Advance. Pay the other ${inr(totalAmount - o.amount)} online before your trip.`]
            : [`Pay ${inr(o.amount)}`, "Full fare. Nothing more to pay."];
        return (
          <label
            key={o.plan}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 text-sm transition focus-within:ring-2 focus-within:ring-brand/50 ${active ? "border-brand bg-brand-light/60" : "border-slate-200 hover:border-slate-300"}`}
          >
            <input type="radio" name="plan" className="sr-only" checked={active} onChange={() => onChange(o.plan)} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{title}</span>
              <span className="text-xs text-slate-500">{sub}</span>
            </span>
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${active ? "border-brand" : "border-slate-300"}`} aria-hidden>
              {active && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
