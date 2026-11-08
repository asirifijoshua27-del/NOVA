import { createClient } from "@/lib/supabase/client";
import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE_BYTES } from "@/lib/orders";

export function validateFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE_BYTES) return `${file.name} is larger than 10MB.`;
  if (!ALLOWED_FILE_TYPES.includes(file.type)) return `${file.name} is not an accepted file type.`;
  return null;
}

// Uploads to Storage then records the row in order_files. Path convention
// "<order_id>/<random>-<filename>" is what the RLS policies in schema.sql
// check against to decide who can read/write a file.
export async function uploadOrderFile(params: {
  orderId: string;
  uploaderId: string;
  file: File;
  kind: "brief" | "deliverable";
}): Promise<{ error: string | null }> {
  const { orderId, uploaderId, file, kind } = params;

  const invalid = validateFile(file);
  if (invalid) return { error: invalid };

  const supabase = createClient();
  const path = `${orderId}/${crypto.randomUUID()}-${file.name}`;

  const { error: uploadError } = await supabase.storage.from("order-files").upload(path, file);
  if (uploadError) return { error: uploadError.message };

  const { error: insertError } = await supabase
    .from("order_files")
    .insert({ order_id: orderId, uploaded_by: uploaderId, file_path: path, file_name: file.name, kind });

  if (insertError) return { error: insertError.message };
  return { error: null };
}
