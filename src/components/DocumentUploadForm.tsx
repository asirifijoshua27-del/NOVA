"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Course } from "@/lib/learning";

export default function DocumentUploadForm({ courses }: { courses: Course[] }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [courseId, setCourseId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Choose a file first.");
      return;
    }
    setUploading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", file);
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
        accept="application/pdf,image/png,image/jpeg,image/webp"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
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
      <button
        type="submit"
        disabled={uploading}
        className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-3"
      >
        {uploading ? "Uploading and extracting text…" : "+ Upload document"}
      </button>
      {error && <p className="text-sm text-red-400 sm:col-span-3" role="alert">{error}</p>}
      <p className="text-xs text-white/40 sm:col-span-3">
        PDF, PNG, JPEG, or WEBP, up to 10MB. Text is extracted automatically — this can take
        a few seconds for longer documents.
      </p>
    </form>
  );
}
