import type { Metadata } from "next";
import { portfolioItems } from "@/lib/content";

export const metadata: Metadata = { title: "Portfolio" };

export default function PortfolioPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Portfolio</h1>
      <p className="mt-3 max-w-2xl text-white/60">
        A sample of recent work across all four divisions. Real project thumbnails will
        replace these placeholders as orders are delivered.
      </p>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {portfolioItems.map((item) => (
          <div key={item.title} className="card-surface rounded-2xl p-8 text-center">
            <span className="text-5xl">{item.emoji}</span>
            <p className="mt-4 font-semibold">{item.title}</p>
            <p className="mt-1 text-xs text-white/50">{item.division}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
