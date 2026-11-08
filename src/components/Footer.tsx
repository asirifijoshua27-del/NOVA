import Link from "next/link";
import { divisions, siteConfig } from "@/lib/content";
import CurrentYear from "./CurrentYear";

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-brand-navy-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <p className="gradient-text text-lg font-bold">{siteConfig.name}</p>
            <p className="mt-2 text-sm text-white/60">{siteConfig.tagline}</p>
            <p className="mt-4 text-sm text-white/60">{siteConfig.city}</p>
          </div>

          <div>
            <p className="text-sm font-semibold text-white">Services</p>
            <ul className="mt-3 space-y-2">
              {divisions.map((d) => (
                <li key={d.slug}>
                  <Link href={`/services/${d.slug}`} className="text-sm text-white/60 hover:text-white">
                    {d.shortName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-white">Company</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/about" className="text-sm text-white/60 hover:text-white">About us</Link></li>
              <li><Link href="/portfolio" className="text-sm text-white/60 hover:text-white">Portfolio</Link></li>
              <li><Link href="/pricing" className="text-sm text-white/60 hover:text-white">Pricing</Link></li>
              <li><Link href="/faq" className="text-sm text-white/60 hover:text-white">FAQ</Link></li>
              <li><Link href="/contact" className="text-sm text-white/60 hover:text-white">Contact</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-white">Legal</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/terms" className="text-sm text-white/60 hover:text-white">Terms &amp; Conditions</Link></li>
              <li><Link href="/privacy" className="text-sm text-white/60 hover:text-white">Privacy Policy</Link></li>
            </ul>
            <p className="mt-4 text-sm text-white/60">{siteConfig.contactEmail}</p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row">
          <p>© <CurrentYear /> {siteConfig.name}. All rights reserved.</p>
          <div className="flex gap-4">
            <a href="#" className="hover:text-white/70">Facebook</a>
            <a href="#" className="hover:text-white/70">Instagram</a>
            <a href="#" className="hover:text-white/70">TikTok</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
