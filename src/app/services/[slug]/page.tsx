import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { divisions } from "@/lib/content";

export function generateStaticParams() {
  return divisions.map((d) => ({ slug: d.slug }));
}

// This page's content depends entirely on `params`, so it can't produce a
// useful instant shell before that resolves — opt out of instant-nav validation.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const division = divisions.find((d) => d.slug === slug);
  return { title: division ? division.name : "Service" };
}

export default async function DivisionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const division = divisions.find((d) => d.slug === slug);
  if (!division) return notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <Link href="/services" className="text-sm text-brand-blue-400 hover:underline">
        ← All services
      </Link>

      <div className="mt-6 flex items-center gap-4">
        <span className="text-5xl">{division.icon}</span>
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{division.name}</h1>
          <p className="mt-1 text-white/60">{division.tagline}</p>
        </div>
      </div>

      <p className="mt-6 max-w-2xl text-white/70">{division.description}</p>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">What&apos;s included</h2>
          <ul className="mt-4 space-y-2">
            {division.offerings.map((o) => (
              <li key={o} className="flex gap-2 text-sm text-white/75">
                <span className="text-brand-blue-400">✓</span>
                {o}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-lg font-bold">How it works</h2>
          <ol className="mt-4 space-y-3">
            {division.workflow.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm text-white/75">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-purple-500/20 text-xs font-semibold text-brand-purple-300">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="card-surface mt-14 rounded-2xl p-8 text-center">
        {division.slug === "digital-products" ? (
          <>
            <h2 className="text-xl font-bold">Ready to browse?</h2>
            <p className="mt-2 text-sm text-white/60">
              These are ready-made files — pick one, pay, and download. No brief needed.
            </p>
            <div className="mt-6">
              <Link
                href="/marketplace"
                className="inline-block rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white"
              >
                Browse Products
              </Link>
            </div>
          </>
        ) : division.slug === "ai-studio" ? (
          <>
            <h2 className="text-xl font-bold">Ready to create?</h2>
            <p className="mt-2 text-sm text-white/60">
              This is self-serve — no brief needed. Buy credits, then generate instantly.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/dashboard/studio"
                className="inline-block rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white"
              >
                Open AI Studio
              </Link>
              <Link href="/credits" className="inline-block text-sm font-medium text-brand-blue-400 hover:underline">
                Or buy credits first →
              </Link>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold">Ready to order {division.shortName.toLowerCase()}?</h2>
            <p className="mt-2 text-sm text-white/60">
              Create an account to submit a brief and track its progress, or just send us a
              quick question first.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <Link
                href={`/dashboard/orders/new?division=${division.slug}`}
                className="inline-block rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white"
              >
                Start an Order
              </Link>
              <Link
                href={`/contact?service=${division.slug}`}
                className="inline-block text-sm font-medium text-brand-blue-400 hover:underline"
              >
                Or just ask a question →
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
