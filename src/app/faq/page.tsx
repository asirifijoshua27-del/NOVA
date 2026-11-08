import type { Metadata } from "next";
import { faqs } from "@/lib/content";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Frequently Asked Questions</h1>

      <div className="mt-10 space-y-4">
        {faqs.map((item) => (
          <details key={item.q} className="card-surface group rounded-xl p-5">
            <summary className="cursor-pointer list-none text-sm font-semibold text-white">
              {item.q}
            </summary>
            <p className="mt-3 text-sm text-white/65">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
