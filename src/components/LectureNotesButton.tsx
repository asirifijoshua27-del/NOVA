"use client";

import { useState } from "react";

export default function LectureNotesButton({ lectureId, initialNotes }: { lectureId: string; initialNotes: string | null }) {
  const [notes, setNotes] = useState(initialNotes);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/learning/lectures/${lectureId}/notes`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not generate notes.");
        setLoading(false);
        return;
      }
      setNotes(data.notes);
    } catch {
      setError("Could not generate notes. Please try again.");
    }
    setLoading(false);
  }

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">AI Notes</h2>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Generating…" : notes ? "Regenerate notes" : "Generate notes"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
      {notes && (
        <div className="card-surface mt-3 rounded-2xl p-5 text-sm text-white/80">
          {notes.split("\n").map((line, i) => {
            const trimmed = line.trim();
            if (trimmed.startsWith("## ")) {
              return (
                <p key={i} className="mt-4 text-base font-semibold text-white first:mt-0">
                  {trimmed.slice(3)}
                </p>
              );
            }
            if (trimmed.startsWith("- ")) {
              return (
                <p key={i} className="mt-1 pl-4">
                  • {trimmed.slice(2)}
                </p>
              );
            }
            if (!trimmed) return null;
            return <p key={i} className="mt-1">{trimmed}</p>;
          })}
        </div>
      )}
    </div>
  );
}
