import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import type { Product } from "@/lib/products";
import MarketplaceGrid, { type DisplayProduct } from "./MarketplaceGrid";

export const metadata: Metadata = { title: "Marketplace" };
export const instant = false;

export default async function MarketplacePage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: products } = await supabase
    .from("products")
    .select("*")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .returns<Product[]>();

  const display: DisplayProduct[] = (products ?? []).map((p) => {
    const previewUrl = p.preview_image_path
      ? supabase.storage.from("product-previews").getPublicUrl(p.preview_image_path).data.publicUrl
      : null;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      category: p.category,
      price: p.price,
      previewUrl,
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-extrabold">Digital Products Marketplace</h1>
      <p className="mt-3 max-w-2xl text-white/60">
        Templates, ebooks and forms you can download instantly after checkout.
      </p>

      <div className="mt-10">
        {display.length === 0 ? (
          <p className="text-sm text-white/50">No products published yet — check back soon.</p>
        ) : (
          <MarketplaceGrid products={display} />
        )}
      </div>
    </div>
  );
}
