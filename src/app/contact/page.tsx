import type { Metadata } from "next";
import { siteConfig } from "@/lib/content";
import ContactForm from "./ContactForm";

export const metadata: Metadata = { title: "Contact Us" };

// Pre-fills the service dropdown from `?service=`, so this page needs that
// value before rendering — opt out of instant-nav validation.
export const instant = false;

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const { service } = await searchParams;

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Contact Us</h1>
      <p className="mt-3 max-w-2xl text-white/60">
        Tell us what you need and we&apos;ll reply within one business day — or message us
        directly on WhatsApp for a faster response.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <div className="card-surface rounded-2xl p-6">
            <p className="text-sm font-semibold text-white">WhatsApp</p>
            <a
              href={`https://wa.me/${siteConfig.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 block text-sm text-brand-blue-400 hover:underline"
            >
              Chat with us instantly →
            </a>
          </div>
          <div className="card-surface rounded-2xl p-6">
            <p className="text-sm font-semibold text-white">Email</p>
            <a href={`mailto:${siteConfig.contactEmail}`} className="mt-1 block text-sm text-brand-blue-400 hover:underline">
              {siteConfig.contactEmail}
            </a>
          </div>
          <div className="card-surface rounded-2xl p-6">
            <p className="text-sm font-semibold text-white">Based in</p>
            <p className="mt-1 text-sm text-white/60">{siteConfig.city}</p>
          </div>
        </div>

        <ContactForm defaultService={service} />
      </div>
    </div>
  );
}
