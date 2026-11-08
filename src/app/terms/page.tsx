import type { Metadata } from "next";
import { siteConfig } from "@/lib/content";
import LastUpdated from "@/components/LastUpdated";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 prose-invert">
      <h1 className="text-4xl font-extrabold">Terms &amp; Conditions</h1>
      <p className="mt-4 text-sm text-white/40">Last updated: <LastUpdated /></p>

      <div className="mt-8 space-y-6 text-white/70">
        <section>
          <h2 className="text-lg font-bold text-white">1. Orders</h2>
          <p className="mt-2">
            An order is confirmed once the agreed price has been paid or a manual payment
            confirmation has been approved by an administrator. Each order includes a
            defined number of revision rounds, shown before you confirm your order.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-white">2. Delivery</h2>
          <p className="mt-2">
            Turnaround times are estimates and may vary with order volume and complexity.
            We will notify you of any delay before your deadline.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-white">3. Payments &amp; Refunds</h2>
          <p className="mt-2">
            We do not store your card details. Refunds are considered on a case-by-case
            basis where work has not yet begun, or where delivered work does not match the
            agreed brief.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-white">4. Digital Products</h2>
          <p className="mt-2">
            Digital products are licensed for the buyer&apos;s own use. Reselling or
            redistributing purchased templates without permission is not allowed.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-white">5. Contact</h2>
          <p className="mt-2">Questions about these terms? Reach us at {siteConfig.contactEmail}.</p>
        </section>
      </div>
    </div>
  );
}
