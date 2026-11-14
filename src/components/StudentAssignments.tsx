"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AssignmentSubmission, ClassAssignment } from "@/lib/classroom";

export default function StudentAssignments({
  classId,
  assignments,
  initialSubmissions,
}: {
  classId: string;
  assignments: ClassAssignment[];
  initialSubmissions: Record<string, AssignmentSubmission>;
}) {
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");

  function draftFor(assignmentId: string) {
    return drafts[assignmentId] ?? submissions[assignmentId]?.content ?? "";
  }

  async function handleSubmit(assignmentId: string) {
    const content = draftFor(assignmentId).trim();
    if (!content) return;
    setSaving(assignmentId);
    setError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Your session expired — please log in again.");
      setSaving(null);
      return;
    }

    const { data, error: upsertError } = await supabase
      .from("assignment_submissions")
      .upsert({ assignment_id: assignmentId, student_id: user.id, content }, { onConflict: "assignment_id,student_id" })
      .select("*")
      .single<AssignmentSubmission>();

    if (upsertError || !data) {
      setError(upsertError?.message ?? "Could not save your submission.");
      setSaving(null);
      return;
    }

    setSubmissions((prev) => ({ ...prev, [assignmentId]: data }));
    setSaving(null);
  }

  async function handleWithdraw(assignmentId: string) {
    const submission = submissions[assignmentId];
    if (!submission) return;
    setSaving(assignmentId);
    setError("");

    const supabase = createClient();
    const { error: deleteError } = await supabase.from("assignment_submissions").delete().eq("id", submission.id);
    if (deleteError) {
      setError(deleteError.message);
      setSaving(null);
      return;
    }

    setSubmissions((prev) => {
      const next = { ...prev };
      delete next[assignmentId];
      return next;
    });
    setDrafts((prev) => ({ ...prev, [assignmentId]: "" }));
    setSaving(null);
  }

  return (
    <div className="mt-8 space-y-4">
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      {assignments.length === 0 ? (
        <p className="text-sm text-white/50">No assignments posted yet.</p>
      ) : (
        assignments.map((a) => {
          const submission = submissions[a.id];
          const graded = submission?.graded_at != null;
          return (
            <div key={a.id} className="card-surface rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {a.title}
                  {a.points !== null && <span className="ml-2 text-xs text-white/40">{a.points} pts</span>}
                </p>
                {a.due_date && <span className="text-xs text-white/40">Due {new Date(a.due_date).toLocaleDateString()}</span>}
              </div>
              {a.description && <p className="mt-1 text-sm text-white/60">{a.description}</p>}

              {graded ? (
                <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
                  <p className="text-white/80">{submission.content}</p>
                  <p className="mt-2 font-semibold text-brand-blue-300">
                    Grade: {submission.grade ?? "—"}
                    {a.points !== null && ` / ${a.points}`}
                  </p>
                  {submission.feedback && <p className="mt-1 text-white/60">{submission.feedback}</p>}
                </div>
              ) : (
                <>
                  <textarea
                    value={draftFor(a.id)}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [a.id]: e.target.value }))}
                    rows={3}
                    placeholder="Write your answer…"
                    aria-label={`Submission for ${a.title}`}
                    className="mt-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
                  />
                  <div className="mt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={() => handleSubmit(a.id)}
                      disabled={saving === a.id}
                      className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {saving === a.id ? "Saving…" : submission ? "Update submission" : "Submit"}
                    </button>
                    {submission && (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(a.id)}
                        disabled={saving === a.id}
                        className="text-xs font-semibold text-red-400 hover:underline disabled:opacity-60"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
