"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { uploadOrderFile, validateFile } from "@/lib/uploadOrderFile";

export default function DeliverableUpload({ orderId, adminId }: { orderId: string; adminId: string }) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const invalid = validateFile(file);
    if (invalid) {
      setError(invalid);
      return;
    }

    setUploading(true);
    setError("");
    const { error: uploadError } = await uploadOrderFile({ orderId, uploaderId: adminId, file, kind: "deliverable" });
    setUploading(false);

    if (uploadError) {
      setError(uploadError);
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <label htmlFor="deliverable" className="text-xs font-medium text-white/60">Upload completed work</label>
      <input
        id="deliverable"
        type="file"
        onChange={handleChange}
        disabled={uploading}
        className="mt-1 block w-full text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:text-white"
      />
      {uploading && <p className="mt-1 text-xs text-white/50">Uploading…</p>}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
