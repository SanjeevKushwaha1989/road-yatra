import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { Hourglass, Lock, SearchCheck } from "lucide-react";
import { loadBookingForPage } from "@/lib/booking-access";
import { expireStaleHolds, serializeBooking } from "@/lib/booking";
import { isDemoPayments } from "@/lib/payment";
import { paymentGateway } from "@/lib/payment-mode";
import { getSettings } from "@/lib/settings";
import { upiPayLink, upiPlans } from "@/lib/upi";
import { fmtDateTime, inr } from "@/lib/format";
import BookingSummary from "@/components/BookingSummary";
import PayPanel from "./PayPanel";
import UpiPayPanel from "./UpiPayPanel";

export const metadata = { title: "Payment" };

export default async function PayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  await expireStaleHolds();
  const access = await loadBookingForPage(id, t);
  if (!access) notFound();
  const b = serializeBooking(access.booking);
  const confirmUrl = `/booking/${b.code}${t ? `?t=${encodeURIComponent(t)}` : ""}`;
  const gateway = paymentGateway();
  // Full fare or advance for a held booking; with UPI also the balance of a confirmed one.
  const plans = (await upiPlans(access.booking)).filter((p) => gateway === "UPI" || p.plan !== "BALANCE");
  if (b.status === "CONFIRMED" && (!plans.length || b.upiReview)) redirect(confirmUrl);
  const settings = await getSettings();
  const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE;

  let panel: React.ReactNode;
  if (b.upiReview) {
    panel = (
      <div className="py-2 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <SearchCheck className="h-7 w-7" aria-hidden />
        </span>
        <p className="mt-3 text-lg font-bold text-ink">We are checking your payment</p>
        <p className="mt-1 text-sm text-slate-600">
          {inr(b.upiReview.amount)} · UTR <span className="font-mono">{b.upiReview.utr}</span>
          <br />
          Sent {fmtDateTime(b.upiReview.submittedAt)}
        </p>
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-left text-sm text-amber-900">
          Your {b.kind === "SEAT" ? "seats are" : "vehicle is"} held for you. Once the office finds the payment in its bank account, the booking is confirmed and your ticket
          comes on WhatsApp.
        </p>
        <Link href={confirmUrl} className="btn-primary mt-4">
          View booking
        </Link>
      </div>
    );
  } else if (plans.length && gateway === "UPI") {
    const options = await Promise.all(
      plans.map(async (p) => {
        const link = await upiPayLink(p.amount, b.code);
        return { ...p, link, qrSvg: await QRCode.toString(link, { type: "svg", margin: 1, width: 200 }) };
      }),
    );
    panel = (
      <UpiPayPanel
        bookingId={b.id}
        payToken={t}
        code={b.code}
        options={options}
        totalAmount={b.totalAmount}
        upiId={settings.upiId}
        upiName={settings.upiName}
        expiresAt={b.status === "PENDING" ? b.holdExpiresAt!.toISOString() : null}
        supportPhone={phone}
      />
    );
  } else if (b.status === "PENDING") {
    panel = (
      <PayPanel
        bookingId={b.id}
        payToken={t}
        plans={plans}
        expiresAt={b.holdExpiresAt!.toISOString()}
        demo={isDemoPayments()}
        confirmUrl={confirmUrl}
        prefill={{ name: b.passengerName, contact: b.passengerPhone }}
      />
    );
  } else {
    panel = (
      <div className="py-4 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
          <Hourglass className="h-7 w-7" aria-hidden />
        </span>
        <p className="mt-3 font-bold text-ink">This booking has {b.status === "CANCELLED" ? "been cancelled" : "expired"}.</p>
        <p className="text-sm text-slate-500">The seats or vehicle were released because the payment was not completed or could not be verified.</p>
        {phone && <p className="mt-2 text-sm text-slate-500">If money left your account, please call us on {phone}.</p>}
        <Link href="/" className="btn-primary mt-4">
          Search again
        </Link>
      </div>
    );
  }

  return (
    <div className="container-x max-w-5xl py-8">
      <div className="mb-5 flex items-center gap-2">
        <Lock className="h-5 w-5 text-green-600" aria-hidden />
        <h1 className="page-title">{b.status === "CONFIRMED" ? "Pay the balance" : "Secure checkout"}</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card p-5 sm:p-6">
          <h2 className="mb-3 text-lg font-bold text-ink">Review your booking</h2>
          <BookingSummary b={b} />
        </div>
        <div className="card h-fit p-5 sm:p-6 lg:sticky lg:top-24">{panel}</div>
      </div>
    </div>
  );
}
