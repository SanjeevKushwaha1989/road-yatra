import Link from "next/link";
import { BadgeCheck, Mail, MapPin, UserRound } from "lucide-react";
import { CallIcon, WhatsAppIcon } from "@/components/BrandIcons";
import { getSettings } from "@/lib/settings";
import { whatsappLink } from "@/lib/media";

export const metadata = { title: "Contact us", description: "Phone, WhatsApp, email and address of Jai Shree Shyam Tour & Travels, Khatima." };

/** Business contact details (from Admin → Settings), linked from the footer. */
export default async function ContactPage() {
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME || "Jai Shree Shyam Tour & Travels";
  const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE || "";
  const { business } = await getSettings();
  const email = business.email || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const row = "flex items-start gap-3 rounded-xl p-3 transition hover:bg-slate-50";

  return (
    <div className="container-x max-w-3xl py-10">
      <h1 className="page-title mb-2">Contact us</h1>
      <p className="mb-6 text-sm text-slate-500">Bookings, changes, refunds and complaints. We answer day and night.</p>

      <section className="card space-y-1 p-3 sm:p-4">
        <p className="px-3 pt-2 text-lg font-bold text-ink">{business.legalName || brand}</p>
        {phone && (
          <a href={`tel:${phone.replace(/\s/g, "")}`} className={row}>
            <CallIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
            <span>
              <span className="block font-semibold text-ink">{phone}</span>
              <span className="text-sm text-slate-500">Call for bookings and help</span>
            </span>
          </a>
        )}
        {phone && (
          <a href={whatsappLink(phone)} target="_blank" rel="noopener" className={row}>
            <WhatsAppIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#25D366]" />
            <span>
              <span className="block font-semibold text-ink">WhatsApp</span>
              <span className="text-sm text-slate-500">Send your booking ID for the quickest answer</span>
            </span>
          </a>
        )}
        {email && (
          <a href={`mailto:${email}`} className={row}>
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
            <span className="font-semibold break-all text-ink">{email}</span>
          </a>
        )}
        {business.address && (
          <p className={row}>
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
            <span className="whitespace-pre-line text-slate-700">{business.address}</span>
          </p>
        )}
        <p className={row}>
          <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
          <span className="text-slate-700">Proprietor: Sanjeev Singh Kushwaha</span>
        </p>
        {business.gstin && (
          <p className={row}>
            <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
            <span className="text-slate-700">GSTIN: {business.gstin}</span>
          </p>
        )}
      </section>

      <p className="mt-6 text-sm text-slate-600">
        See also our <Link href="/refund-policy" className="font-semibold text-brand">Refund policy</Link>,{" "}
        <Link href="/terms" className="font-semibold text-brand">Terms</Link> and <Link href="/privacy" className="font-semibold text-brand">Privacy policy</Link>.
      </p>
    </div>
  );
}
