"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Course } from "@/lib/learning";

export default function DocumentUploadForm({ courses }: { courses: Course[] }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [courseId, setCourseId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function removeFile(index: number) {
    setFiles((f) => f.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) {
      setError("Choose at least one file first.");
      return;
    }
    setUploading(true);
    setError("");

    const formData = new FormData();
    for (const f of files) formData.append("file", f);
    if (courseId) formData.append("courseId", courseId);

    try {
      const res = await fetch("/api/learning/documents", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not upload this document.");
        setUploading(false);
        return;
      }
      router.push(`/learning/documents/${data.id}`);
      router.refresh();
    } catch {
      setError("Could not upload this document. Please try again.");
      setUploading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface grid gap-3 rounded-2xl p-5 sm:grid-cols-3">
      <input
        type="file"
        multiple
        accept="application/pdf,image/png,image/jpeg,image/webp,image/heic,image/heif,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.pptx,.xlsx"
        onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        aria-label="Choose a document to upload"
        className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:text-white sm:col-span-2"
      />
      {courses.length > 0 && (
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          aria-label="Course (optional)"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        >
          <option value="">No course</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      )}

      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2 sm:col-span-3">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">
              {f.name}
              <button
                type="button"
                onClick={() => removeFile(i)}
                aria-label={`Remove ${f.name}`}
                className="text-white/50 hover:text-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="submit"
        disabled={uploading}
        className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-3"
      >
        {uploading ? "Uploading and extracting text…" : "+ Upload document"}
      </button>
      {error && <p className="text-sm text-red-400 sm:col-span-3" role="alert">{error}</p>}
      <p className="text-xs text-white/40 sm:col-span-3">
        PDF, PNG, JPEG, WEBP, HEIC, HEIF, PowerPoint (.pptx), or Excel (.xlsx), up to 10MB
        each. Select multiple pages/photos in order to combine them into one document
        (up to 10). Text is extracted automatically — this can take a few seconds for
        longer documents.
      </p>
    </form>
  );
}
