"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AssignmentSubmission } from "@/lib/classroom";

type RosterEntry = {
  studentId: string;
  studentName: string;
  submission: AssignmentSubmission | null;
};

export default function GradingManager({
  assignmentPoints,
  initialRoster,
}: {
  assignmentPoints: number | null;
  initialRoster: RosterEntry[];
}) {
  const [roster, setRoster] = useState(initialRoster);
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function handleSaveGrade(entry: RosterEntry) {
    if (!entry.submission) return;
    const gradeValue = gradeDrafts[entry.studentId] ?? entry.submission.grade?.toString() ?? "";
    const feedbackValue = feedbackDrafts[entry.studentId] ?? entry.submission.feedback ?? "";
    setSaving(entry.studentId);
    setError("");

    const supabase = createClient();
    const { data, error: updateError } = await supabase
      .from("assignment_submissions")
      .update({
        grade: gradeValue ? Number(gradeValue) : null,
        feedback: feedbackValue.trim() || null,
        graded_at: new Date().toISOString(),
      })
      .eq("id", entry.submission.id)
      .select("*")
      .single<AssignmentSubmission>();

    if (updateError || !data) {
      setError(updateError?.message ?? "Could not save grade.");
      setSaving(null);
      return;
    }

    setRoster((prev) => prev.map((r) => (r.studentId === entry.studentId ? { ...r, submission: data } : r)));
    setSaving(null);
  }

  return (
    <div className="mt-8 space-y-4">
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      {roster.map((entry) => (
        <div key={entry.studentId} className="card-surface rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{entry.studentName}</p>
            {entry.submission?.graded_at && <span className="text-xs text-green-300">Graded</span>}
          </div>
          {entry.submission ? (
            <>
              <p className="mt-2 text-sm text-white/70">{entry.submission.content}</p>
              <p className="mt-1 text-xs text-white/40">
                Submitted {new Date(entry.submission.submitted_at).toLocaleString()}
              </p>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <label className="text-xs text-white/60">Grade{assignmentPoints !== null && ` (/ ${assignmentPoints})`}</label>
                  <input
                    type="number"
                    step="0.5"
                    value={gradeDrafts[entry.studentId] ?? entry.submission.grade?.toString() ?? ""}
                    onChange={(e) => setGradeDrafts((prev) => ({ ...prev, [entry.studentId]: e.target.value }))}
                    className="mt-1 block w-24 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-white/60">Feedback (optional)</label>
                  <input
                    value={feedbackDrafts[entry.studentId] ?? entry.submission.feedback ?? ""}
                    onChange={(e) => setFeedbackDrafts((prev) => ({ ...prev, [entry.studentId]: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveGrade(entry)}
                  disabled={saving === entry.studentId}
                  className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {saving === entry.studentId ? "Saving…" : "Save grade"}
                </button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-white/50">Not submitted yet.</p>
          )}
        </div>
      ))}
    </div>
  );
}
