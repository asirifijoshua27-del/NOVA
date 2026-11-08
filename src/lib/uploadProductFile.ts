import { createClient } from "@/lib/supabase/client";
import {
  ALLOWED_PREVIEW_IMAGE_TYPES,
  ALLOWED_PRODUCT_FILE_TYPES,
  MAX_PREVIEW_IMAGE_SIZE_BYTES,
  MAX_PRODUCT_FILE_SIZE_BYTES,
} from "@/lib/products";

function validate(file: File, allowed: string[], maxBytes: number): string | null {
  if (file.size > maxBytes) return `${file.name} is larger than ${Math.round(maxBytes / 1024 / 1024)}MB.`;
  if (!allowed.includes(file.type)) return `${file.name} is not an accepted file type.`;
  return null;
}

export function validatePreviewImage(file: File): string | null {
  return validate(file, ALLOWED_PREVIEW_IMAGE_TYPES, MAX_PREVIEW_IMAGE_SIZE_BYTES);
}

export function validateProductFile(file: File): string | null {
  return validate(file, ALLOWED_PRODUCT_FILE_TYPES, MAX_PRODUCT_FILE_SIZE_BYTES);
}

// Uploads to the given bucket under "<productId>/<random>-<filename>" (the
// path convention the RLS policies in schema.sql check against), then
// returns the stored path to save on the product row.
async function uploadToBucket(bucket: string, productId: string, file: File): Promise<{ path: string | null; error: string | null }> {
  const supabase = createClient();
  const path = `${productId}/${crypto.randomUUID()}-${file.name}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true });
  if (error) return { path: null, error: error.message };
  return { path, error: null };
}

export async function uploadPreviewImage(productId: string, file: File) {
  const invalid = validatePreviewImage(file);
  if (invalid) return { path: null, error: invalid };
  return uploadToBucket("product-previews", productId, file);
}

export async function uploadProductFile(productId: string, file: File) {
  const invalid = validateProductFile(file);
  if (invalid) return { path: null, error: invalid };
  return uploadToBucket("product-files", productId, file);
}
