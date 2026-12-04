"use client";

import Link from "next/link";
import { useEffect } from "react";
import { House, Phone, RotateCw, TriangleAlert } from "lucide-react";

/** Shown when a page fails to load (server or network trouble), inside the normal header and footer. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE;
  return (
    <div className="container-x py-12 sm:py-20">
      <div className="mx-auto max-w-xl rounded-3xl bg-white p-8 shadow-[var(--shadow-lift)] ring-1 ring-slate-200/70 sm:p-12">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-light text-accent">
          <TriangleAlert className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold text-ink">Something went wrong</h1>
        <p className="mt-2 text-slate-500">
          This page could not load. Please try again in a moment. Your bookings and payments are safe.
          {error.digest ? <span className="mt-1 block text-xs text-slate-400">Reference: {error.digest}</span> : null}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={reset} className="btn-primary">
            <RotateCw className="h-4 w-4" aria-hidden /> Try again
          </button>
          <Link href="/" className="btn-ghost">
            <House className="h-4 w-4" aria-hidden /> Go home
          </Link>
          {phone && (
            <a href={`tel:${phone.replace(/\s/g, "")}`} className="btn-ghost">
              <Phone className="h-4 w-4" aria-hidden /> Call {phone}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
