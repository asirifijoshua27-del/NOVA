"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { uploadPreviewImage, uploadProductFile, validatePreviewImage, validateProductFile } from "@/lib/uploadProductFile";
import type { Product } from "@/lib/products";
import AiAssistButton from "@/components/AiAssistButton";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function ProductForm({ product, aiEnabled = false }: { product?: Product; aiEnabled?: boolean }) {
  const router = useRouter();
  const isEditing = Boolean(product);

  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(isEditing);
  const [description, setDescription] = useState(product?.description ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [price, setPrice] = useState(product != null ? String(product.price) : "");
  const [isPublished, setIsPublished] = useState(product?.is_published ?? false);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [productFile, setProductFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) setSlug(slugify(value));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    if (previewFile) {
      const invalid = validatePreviewImage(previewFile);
      if (invalid) { setError(invalid); setSaving(false); return; }
    }
    if (productFile) {
      const invalid = validateProductFile(productFile);
      if (invalid) { setError(invalid); setSaving(false); return; }
    }

    const supabase = createClient();
    const fields = { name, slug, description, category, price: Number(price), is_published: isPublished };

    let productId = product?.id;

    if (isEditing && productId) {
      const { error: updateError } = await supabase.from("products").update(fields).eq("id", productId);
      if (updateError) { setError(updateError.message); setSaving(false); return; }
    } else {
      const { data: created, error: insertError } = await supabase.from("products").insert(fields).select("id").single();
      if (insertError || !created) { setError(insertError?.message ?? "Could not create product."); setSaving(false); return; }
      productId = created.id;
    }

    if (previewFile && productId) {
      const { path, error: uploadErr } = await uploadPreviewImage(productId, previewFile);
      if (uploadErr) { setError(`Saved, but preview image failed: ${uploadErr}`); setSaving(false); return; }
      await supabase.from("products").update({ preview_image_path: path }).eq("id", productId);
    }

    if (productFile && productId) {
      const { path, error: uploadErr } = await uploadProductFile(productId, productFile);
      if (uploadErr) { setError(`Saved, but file upload failed: ${uploadErr}`); setSaving(false); return; }
      await supabase.from("products").update({ file_path: path }).eq("id", productId);
    }

    setSaving(false);
    router.push("/admin/products");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface space-y-4 rounded-2xl p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="text-sm font-medium text-white/80">Name</label>
          <input
            id="name"
            required
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
        <div>
          <label htmlFor="slug" className="text-sm font-medium text-white/80">URL slug</label>
          <input
            id="slug"
            required
            value={slug}
            onChange={(e) => { setSlug(slugify(e.target.value)); setSlugEdited(true); }}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="text-sm font-medium text-white/80">Category</label>
          <input
            id="category"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. CV Templates"
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
        <div>
          <label htmlFor="price" className="text-sm font-medium text-white/80">Price (GH₵)</label>
          <input
            id="price"
            type="number"
            min="0"
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="description" className="text-sm font-medium text-white/80">Description</label>
          {aiEnabled && (
            <AiAssistButton
              task="product-description"
              getInput={() => `Product: ${name}. Category: ${category}. Notes: ${description}`}
              onResult={setDescription}
            />
          )}
        </div>
        <textarea
          id="description"
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={aiEnabled ? "Fill in name/category above, add a quick note here, then click “Help me write this”" : undefined}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="previewFile" className="text-sm font-medium text-white/80">
            Preview image {product?.preview_image_path && "(replace)"}
          </label>
          <input
            id="previewFile"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setPreviewFile(e.target.files?.[0] ?? null)}
            className="mt-1 w-full text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:text-white"
          />
        </div>
        <div>
          <label htmlFor="productFile" className="text-sm font-medium text-white/80">
            Downloadable file {product?.file_path && "(replace)"}
          </label>
          <input
            id="productFile"
            type="file"
            onChange={(e) => setProductFile(e.target.files?.[0] ?? null)}
            className="mt-1 w-full text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:text-white"
          />
          <p className="mt-1 text-xs text-white/40">Up to 20MB — PDF, Word, Excel, PowerPoint, image, CSV or zip.</p>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-white/80">
        <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
        Published (visible in the public marketplace)
      </label>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : isEditing ? "Save changes" : "Create product"}
      </button>
    </form>
  );
}
