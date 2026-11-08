import type { Metadata } from "next";
import { siteConfig } from "@/lib/content";

export const metadata: Metadata = { title: "About Us" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">About {siteConfig.name}</h1>
      <p className="mt-6 text-white/70">
        {siteConfig.name} is an AI-powered digital solutions and creative studio based in{" "}
        {siteConfig.city}. We help churches, schools, entrepreneurs and small businesses
        produce professional video, chatbots, graphic design and digital products —
        without the cost of hiring a full in-house creative team.
      </p>
      <p className="mt-4 text-white/70">
        We combine AI-assisted production tools with human review on every order, so you
        get speed and affordability without losing quality. The studio started with zero
        upfront investment, reinvesting every cedi of revenue into better tools and faster
        turnaround for our customers.
      </p>
      <p className="mt-4 text-white/70">
        Our goal is simple: make it easy for any organisation in Ghana — and soon,
        anywhere — to look and sound as professional online as a company ten times its
        size.
      </p>

      <div className="mt-12 grid gap-6 sm:grid-cols-3">
        {[
          { label: "Divisions", value: "4" },
          { label: "Starting price", value: "GH₵10" },
          { label: "Typical turnaround", value: "24–72h" },
        ].map((stat) => (
          <div key={stat.label} className="card-surface rounded-2xl p-6 text-center">
            <p className="gradient-text text-3xl font-extrabold">{stat.value}</p>
            <p className="mt-1 text-sm text-white/60">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
