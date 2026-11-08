import Link from "next/link";
import type { Metadata } from "next";
import { divisions } from "@/lib/content";

export const metadata: Metadata = { title: "Our Services" };

export default function ServicesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Our Services</h1>
      <p className="mt-3 max-w-2xl text-white/60">
        Four divisions, one studio — pick what you need, or combine them.
      </p>

      <div className="mt-12 space-y-6">
        {divisions.map((d) => (
          <div key={d.slug} className="card-surface flex flex-col gap-6 rounded-2xl p-7 sm:flex-row sm:items-center">
            <div className="text-4xl">{d.icon}</div>
            <div className="flex-1">
              <h2 className="text-xl font-bold">{d.name}</h2>
              <p className="mt-1 text-sm text-white/60">{d.description}</p>
            </div>
            <Link
              href={`/services/${d.slug}`}
              className="shrink-0 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold hover:bg-white/10"
            >
              View details →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
