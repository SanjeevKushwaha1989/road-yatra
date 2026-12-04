"use client";

/** Last resort when the root layout itself fails: plain HTML, no app styles or components. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE;
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f4f7fb", color: "#0f172a", margin: 0, padding: "64px 16px", textAlign: "center" }}>
        <h1 style={{ fontSize: 28, margin: 0 }}>Something went wrong</h1>
        <p style={{ color: "#64748b" }}>Please try again in a moment. Your bookings and payments are safe.</p>
        <button type="button" onClick={reset} style={{ background: "#1e4fd8", color: "#fff", border: 0, borderRadius: 12, padding: "12px 20px", fontSize: 16, cursor: "pointer" }}>
          Try again
        </button>
        {phone && (
          <p>
            <a href={`tel:${phone.replace(/\s/g, "")}`} style={{ color: "#1e4fd8" }}>
              Call {phone}
            </a>
          </p>
        )}
      </body>
    </html>
  );
}
