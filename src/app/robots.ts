import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Disallows everything already login-gated by src/lib/supabase/middleware.ts
// (dashboard/admin/learning/checkout) — not a security boundary (RLS/auth
// already handle that), just not inviting crawlers to waste time on pages
// they can't see anyway.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/admin", "/learning", "/checkout", "/cart"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
