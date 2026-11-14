"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ClassAssignment } from "@/lib/classroom";

export default function AssignmentsManager({
  classId,
  initialAssignments,
  submissionCounts,
  enrolledCount,
}: {
  classId: string;
  initialAssignments: ClassAssignment[];
  submissionCounts: Record<string, number>;
  enrolledCount: number;
}) {
  const [assignments, setAssignments] = useState(initialAssignments);
  const [counts, setCounts] = useState(submissionCounts);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [points, setPoints] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError("");

    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("class_assignments")
      .insert({
        class_id: classId,
        title: title.trim(),
        description: description.trim() || null,
        due_date: dueDate || null,
        points: points ? Number(points) : null,
      })
      .select("*")
      .single<ClassAssignment>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create assignment.");
      setSaving(false);
      return;
    }

    setAssignments((prev) => [data, ...prev]);
    setCounts((prev) => ({ ...prev, [data.id]: 0 }));
    setTitle("");
    setDescription("");
    setDueDate("");
    setPoints("");
    setSaving(false);
  }

  return (
    <div className="mt-8">
      <form onSubmit={handleCreate} className="card-surface grid gap-3 rounded-2xl p-5 sm:grid-cols-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Assignment title"
          aria-label="Assignment title"
          required
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="Due date (optional)"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <input
          type="number"
          min="0"
          step="0.5"
          value={points}
          onChange={(e) => setPoints(e.target.value)}
          placeholder="Points (optional)"
          aria-label="Points (optional)"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          aria-label="Description"
          rows={2}
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-3"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Creating…" : "+ Create assignment"}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      <div className="mt-4 space-y-2">
        {assignments.length === 0 ? (
          <p className="text-sm text-white/50">No assignments yet.</p>
        ) : (
          assignments.map((a) => (
            <Link
              key={a.id}
              href={`/learning/classes/${classId}/assignments/${a.id}`}
              className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
            >
              <div>
                <p className="font-semibold">
                  {a.title}
                  {a.points !== null && <span className="ml-2 text-xs text-white/40">{a.points} pts</span>}
                </p>
                {a.due_date && <p className="text-xs text-white/40">Due {new Date(a.due_date).toLocaleDateString()}</p>}
              </div>
              <span className="shrink-0 text-xs text-white/50">
                {counts[a.id] ?? 0} of {enrolledCount} submitted
              </span>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
