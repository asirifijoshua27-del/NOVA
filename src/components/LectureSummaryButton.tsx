"use client";

import { useState } from "react";

export default function LectureSummaryButton({ lectureId, initialSummary }: { lectureId: string; initialSummary: string | null }) {
  const [summary, setSummary] = useState(initialSummary);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/learning/lectures/${lectureId}/summarize`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not generate a summary.");
        setLoading(false);
        return;
      }
      setSummary(data.summary);
    } catch {
      setError("Could not generate a summary. Please try again.");
    }
    setLoading(false);
  }

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Summary</h2>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Generating…" : summary ? "Regenerate summary" : "Generate summary"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
      {summary && (
        <div className="card-surface mt-3 whitespace-pre-wrap rounded-2xl p-5 text-sm text-white/80">{summary}</div>
      )}
    </div>
  );
}
