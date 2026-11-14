import type { MetadataRoute } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { divisions } from "@/lib/content";
import type { Product } from "@/lib/products";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Public marketing/catalogue pages only — never /dashboard, /admin,
// /learning, or /checkout, which are already login-gated (see robots.ts).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    "",
    "/about",
    "/services",
    "/portfolio",
    "/pricing",
    "/faq",
    "/contact",
    "/marketplace",
    "/terms",
    "/privacy",
  ].map((route) => ({ url: `${siteUrl}${route}` }));

  const serviceRoutes = divisions.map((d) => ({ url: `${siteUrl}/services/${d.slug}` }));

  let productRoutes: MetadataRoute.Sitemap = [];
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data: products } = await supabase
      .from("products")
      .select("slug")
      .eq("is_published", true)
      .returns<Pick<Product, "slug">[]>();
    productRoutes = (products ?? []).map((p) => ({ url: `${siteUrl}/marketplace/${p.slug}` }));
  }

  return [...staticRoutes, ...serviceRoutes, ...productRoutes];
}
