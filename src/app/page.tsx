import Link from "next/link";
import {
  divisions,
  packages,
  portfolioItems,
  servicePricing,
  siteConfig,
  testimonials,
} from "@/lib/content";

export default function Home() {
  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden px-4 pt-20 pb-24 sm:px-6">
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(60% 50% at 50% 0%, rgba(124,92,255,0.18), transparent 70%)",
          }}
        />
        <div className="mx-auto max-w-4xl text-center">
          <p className="mx-auto mb-5 w-fit rounded-full border border-white/15 bg-white/5 px-4 py-1 text-xs font-medium text-white/70">
            Based in {siteConfig.city} · Serving customers everywhere
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
            Video, chatbots, design &amp;{" "}
            <span className="gradient-text">digital products</span> — in one studio
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/70">
            {siteConfig.name} helps churches, schools and businesses in Ghana look
            professional online — without hiring a full creative team.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/contact"
              className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-purple-500/25 transition hover:opacity-90"
            >
              Get Started
            </Link>
            <Link
              href="/portfolio"
              className="rounded-full border border-white/20 px-7 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              View Our Work
            </Link>
          </div>
        </div>
      </section>

      {/* SERVICE CARDS */}
      <section className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold">Four services. One studio.</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-white/60">
            Everything you need to look and sound professional online.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {divisions.map((d) => (
              <Link
                key={d.slug}
                href={`/services/${d.slug}`}
                className="card-surface group rounded-2xl p-6 transition hover:-translate-y-1 hover:border-brand-purple-400/40"
              >
                <div className="text-3xl">{d.icon}</div>
                <h3 className="mt-4 text-lg font-semibold">{d.name}</h3>
                <p className="mt-2 text-sm text-white/60">{d.tagline}</p>
                <span className="mt-4 inline-block text-sm font-medium text-brand-blue-400 group-hover:underline">
                  Learn more →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* PORTFOLIO PREVIEW */}
      <section className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-end justify-between">
            <h2 className="text-3xl font-bold">Recent work</h2>
            <Link href="/portfolio" className="text-sm font-medium text-brand-blue-400 hover:underline">
              See full portfolio →
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {portfolioItems.map((item) => (
              <div key={item.title} className="card-surface flex aspect-[4/3] flex-col items-center justify-center rounded-2xl p-6 text-center">
                <span className="text-4xl">{item.emoji}</span>
                <p className="mt-3 text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs text-white/50">{item.division}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DIGITAL PRODUCTS TEASER */}
      <section className="px-4 py-16 sm:px-6">
        <div className="card-surface mx-auto max-w-6xl rounded-3xl p-8 sm:p-12">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">Need something ready-made?</h2>
              <p className="mt-2 max-w-lg text-white/60">
                Browse our marketplace of CV templates, business plans, church presentation
                decks, ebooks and more — download instantly after payment.
              </p>
            </div>
            <Link
              href="/services/digital-products"
              className="shrink-0 rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white"
            >
              Browse Products
            </Link>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold">Simple, transparent pricing</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-white/60">
            Pay per project, or subscribe to a monthly package. All prices in Ghanaian cedis.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {servicePricing.map((p) => (
              <div key={p.service} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-5 py-4">
                <span className="text-sm text-white/80">{p.service}</span>
                <span className="text-sm font-semibold text-brand-gold-400">{p.price}</span>
              </div>
            ))}
          </div>

          <div className="mt-14 grid gap-6 lg:grid-cols-3">
            {packages.map((pkg) => (
              <div
                key={pkg.name}
                className={`rounded-2xl p-7 ${
                  pkg.highlight
                    ? "card-surface border-2 border-brand-purple-400/60"
                    : "card-surface"
                }`}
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
          <p className="mx-auto mt-6 max-w-2xl text-center text-xs text-white/40">
            Package limits and prices are configurable and may be adjusted by the studio admin.
          </p>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold">What customers say</h2>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {testimonials.map((t) => (
              <div key={t.name} className="card-surface rounded-2xl p-6">
                <p className="text-sm text-white/80">&ldquo;{t.quote}&rdquo;</p>
                <p className="mt-4 text-sm font-semibold">{t.name}</p>
                <p className="text-xs text-white/50">{t.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACT CTA */}
      <section className="px-4 py-16 sm:px-6">
        <div className="card-surface mx-auto max-w-4xl rounded-3xl p-10 text-center">
          <h2 className="text-3xl font-bold">Ready to get started?</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/60">
            Tell us what you need and we&apos;ll reply within one business day.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/contact"
              className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-7 py-3 text-sm font-semibold text-white"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
