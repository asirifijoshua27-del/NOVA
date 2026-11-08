import type { Metadata } from "next";
import { siteConfig } from "@/lib/content";
import LastUpdated from "@/components/LastUpdated";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Privacy Policy</h1>
      <p className="mt-4 text-sm text-white/40">Last updated: <LastUpdated /></p>

      <div className="mt-8 space-y-6 text-white/70">
        <section>
          <h2 className="text-lg font-bold text-white">Information we collect</h2>
          <p className="mt-2">
            We collect the information you give us directly: your name, contact details,
            order briefs, uploaded files, and payment confirmation references. We never
            ask for or store your full card number.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-white">How we use it</h2>
          <p className="mt-2">
            To deliver your order, respond to enquiries, and — only with your consent — to
            share updates about new services. We do not sell your information to third
            parties.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-white">Your files</h2>
          <p className="mt-2">
            Files you upload are only accessible to you and authorised studio staff, and
            are never published without your permission.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-white">Contact</h2>
          <p className="mt-2">
            To request a copy or deletion of your data, email {siteConfig.contactEmail}.
          </p>
        </section>
      </div>
    </div>
  );
}
