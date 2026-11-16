"use client";

import * as tus from "tus-js-client";
import { createClient } from "@/lib/supabase/client";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

// Direct, resumable client-to-storage upload against Supabase Storage's own
// documented TUS (resumable-upload) endpoint — replaces the old single
// FormData POST through our own API route, which also sidesteps Vercel's
// separate ~4.5MB serverless request-body limit (a second, independent
// reason the old design couldn't scale, not just the bucket's old 20MB
// check). The bucket's own RLS (storage.objects insert policy, already keyed
// on auth.uid()) is what actually authorizes this — never a service-role key
// on the client.

export const FREE_TIER_STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024; // Supabase free-tier project-wide ceiling, shared across every bucket this app uses

export async function getStorageUsageBytes(): Promise<number> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("storage_usage_bytes");
  if (error || typeof data !== "number") return 0;
  return data;
}

export type LectureUploadHandle = {
  cancel: () => void;
};

export async function uploadLectureFile(
  file: Blob,
  fileName: string,
  mimeType: string,
  userId: string,
  handlers: {
    onProgress?: (percent: number) => void;
    onError?: (message: string) => void;
    onSuccess?: (storagePath: string) => void;
  },
): Promise<LectureUploadHandle> {
  if (!supabaseUrl || !supabaseAnonKey) throw new Error("Supabase is not configured.");

  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Please log in again.");

  const objectName = `${userId}/${crypto.randomUUID()}-${fileName}`;

  const upload = new tus.Upload(file, {
    endpoint: `${supabaseUrl}/storage/v1/upload/resumable`,
    retryDelays: [0, 3000, 5000, 10000, 20000],
    headers: {
      authorization: `Bearer ${session.access_token}`,
      apikey: supabaseAnonKey,
      "x-upsert": "false",
    },
    uploadDataDuringCreation: true,
    removeFingerprintOnSuccess: true,
    metadata: {
      bucketName: "lecture-recordings",
      objectName,
      contentType: mimeType,
      cacheControl: "3600",
    },
    // Supabase's resumable-upload docs specify this exact chunk size.
    chunkSize: 6 * 1024 * 1024,
    onError: (error) => handlers.onError?.(error.message),
    onProgress: (bytesUploaded, bytesTotal) => {
      handlers.onProgress?.(bytesTotal > 0 ? (bytesUploaded / bytesTotal) * 100 : 0);
    },
    onSuccess: () => handlers.onSuccess?.(objectName),
  });

  const previousUploads = await upload.findPreviousUploads();
  if (previousUploads.length > 0) upload.resumeFromPreviousUpload(previousUploads[0]);
  upload.start();

  return {
    // `true` also tells the server to discard the partial upload, not just
    // stop the client's own transfer — a cancelled upload leaves nothing behind.
    cancel: () => upload.abort(true),
  };
}
