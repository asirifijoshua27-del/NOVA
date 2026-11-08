import Link from "next/link";
import type { Metadata } from "next";
import { packages, servicePricing } from "@/lib/content";

export const metadata: Metadata = { title: "Pricing" };

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Pricing</h1>
      <p className="mt-3 max-w-2xl text-white/60">
        Pay once per project, or subscribe monthly. All prices are in Ghanaian cedis (GH₵)
        and are starting prices — final quotes depend on complexity.
      </p>

      <h2 className="mt-12 text-xl font-bold">One-time services</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {servicePricing.map((p) => (
          <div key={p.service} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-5 py-4">
            <div>
              <p className="text-sm text-white/80">{p.service}</p>
              {p.note && <p className="text-xs text-white/40">{p.note}</p>}
            </div>
            <span className="text-sm font-semibold text-brand-gold-400">{p.price}</span>
          </div>
        ))}
      </div>

      <h2 className="mt-14 text-xl font-bold">Monthly packages</h2>
      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        {packages.map((pkg) => (
          <div
            key={pkg.name}
            className={`rounded-2xl p-7 ${pkg.highlight ? "card-surface border-2 border-brand-purple-400/60" : "card-surface"}`}
          >
            {pkg.highlight && (
              <span className="mb-3 inline-block rounded-full bg-brand-purple-500/20 px-3 py-1 text-xs font-semibold text-brand-purple-300">
                Most popular
              </span>
            )}
            <h3 className="text-xl font-bold">{pkg.name}</h3>
            <p className="mt-1 text-sm text-white/60">{pkg.description}</p>
            <p className="mt-4 text-3xl font-extrabold">
              {pkg.price}
              <span className="text-sm font-medium text-white/50">{pkg.period}</span>
            </p>
            <ul className="mt-5 space-y-2">
              {pkg.features.map((f) => (
                <li key={f} className="flex gap-2 text-sm text-white/75">
                  <span className="text-brand-blue-400">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/contact"
              className="mt-6 block rounded-full border border-white/20 px-5 py-2.5 text-center text-sm font-semibold hover:bg-white/10"
            >
              Choose {pkg.name}
            </Link>
          </div>
        ))}
      </div>

      <p className="mt-10 text-sm text-white/50">
        Need digital templates instead? Prices there range from GH₵10 to GH₵100 per item —
        see the <Link href="/services/digital-products" className="text-brand-blue-400 hover:underline">Digital Products</Link> page.
      </p>
    </div>
  );
}
