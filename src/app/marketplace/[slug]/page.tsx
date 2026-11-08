import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import type { Product } from "@/lib/products";
import AddToCartButton from "./AddToCartButton";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return { title: slug };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const { slug } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .single<Product>();

  if (!product) return notFound();

  const previewUrl = product.preview_image_path
    ? supabase.storage.from("product-previews").getPublicUrl(product.preview_image_path).data.publicUrl
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <Link href="/marketplace" className="text-sm text-brand-blue-400 hover:underline">← Marketplace</Link>

      <div className="mt-6 grid gap-8 sm:grid-cols-2">
        <div className="card-surface flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-white/5">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <span className="text-5xl">📄</span>
          )}
        </div>

        <div>
          <p className="text-xs text-white/50">{product.category}</p>
          <h1 className="mt-1 text-2xl font-extrabold">{product.name}</h1>
          <p className="mt-3 text-2xl font-bold text-brand-gold-400">GH₵{product.price}</p>
          <p className="mt-4 whitespace-pre-wrap text-sm text-white/70">{product.description}</p>

          <div className="mt-8">
            <AddToCartButton productId={product.id} />
          </div>
        </div>
      </div>
    </div>
  );
}
