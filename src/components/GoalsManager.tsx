"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { GOAL_STATUS_COLORS, type Course, type PersonalGoal } from "@/lib/learning";

export default function GoalsManager({
  initialGoals,
  courses = [],
}: {
  initialGoals: PersonalGoal[];
  courses?: Course[];
}) {
  const [goals, setGoals] = useState(initialGoals);
  const [title, setTitle] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [courseId, setCourseId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTargetDate, setEditTargetDate] = useState("");
  const [editCourseId, setEditCourseId] = useState("");

  const courseName = (id: string | null) => courses.find((c) => c.id === id)?.name;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Your session expired — please log in again.");
      setSaving(false);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("personal_goals")
      .insert({
        customer_id: user.id,
        title: title.trim(),
        target_date: targetDate || null,
        course_id: courseId || null,
      })
      .select("*")
      .single<PersonalGoal>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create goal.");
      setSaving(false);
      return;
    }

    setGoals((prev) => [data, ...prev]);
    setTitle("");
    setTargetDate("");
    setCourseId("");
    setSaving(false);
  }

  async function toggleStatus(goal: PersonalGoal) {
    const supabase = createClient();
    const newStatus = goal.status === "active" ? "completed" : "active";
    const { error: updateError } = await supabase.from("personal_goals").update({ status: newStatus }).eq("id", goal.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? { ...g, status: newStatus } : g)));
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("personal_goals").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }

  function startEdit(goal: PersonalGoal) {
    setEditingId(goal.id);
    setEditTitle(goal.title);
    setEditTargetDate(goal.target_date ?? "");
    setEditCourseId(goal.course_id ?? "");
  }

  async function handleSaveEdit(id: string) {
    if (!editTitle.trim()) return;
    const supabase = createClient();
    const fields = {
      title: editTitle.trim(),
      target_date: editTargetDate || null,
      course_id: editCourseId || null,
    };
    const { error: updateError } = await supabase.from("personal_goals").update(fields).eq("id", id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, ...fields } : g)));
    setEditingId(null);
  }

  const visibleGoals = goals.filter((g) => showCompleted || g.status === "active");

  return (
    <div className="mt-8">
      <form onSubmit={handleAdd} className="card-surface grid gap-3 rounded-2xl p-5 sm:grid-cols-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Goal (e.g. Finish Biology past papers)"
          aria-label="Goal title"
          required
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
        />
        <input
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          aria-label="Target date"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Adding…" : "+ Add goal"}
        </button>
        {courses.length > 0 && (
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            aria-label="Course (optional)"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-4"
          >
            <option value="">No course (general goal)</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
      </form>

      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}

      <label className="mt-4 flex items-center gap-2 text-xs text-white/60">
        <input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} />
        Show completed goals
      </label>

      <div className="mt-4 space-y-2">
        {visibleGoals.length === 0 && <p className="text-sm text-white/50">No goals to show.</p>}
        {visibleGoals.map((g) =>
          editingId === g.id ? (
            <div key={g.id} className="card-surface grid gap-2 rounded-xl p-4 sm:grid-cols-4">
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                aria-label="Edit goal title"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
              />
              <input
                type="date"
                value={editTargetDate}
                onChange={(e) => setEditTargetDate(e.target.value)}
                aria-label="Edit target date"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
              />
              {courses.length > 0 ? (
                <select
                  value={editCourseId}
                  onChange={(e) => setEditCourseId(e.target.value)}
                  aria-label="Edit course"
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
                >
                  <option value="">No course</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              ) : (
                <div />
              )}
              <div className="flex gap-2 sm:col-span-4">
                <button
                  type="button"
                  onClick={() => handleSaveEdit(g.id)}
                  className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-xs font-semibold text-white"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold hover:bg-white/10"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div key={g.id} className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={g.status === "completed"}
                  onChange={() => toggleStatus(g)}
                  aria-label={`Mark "${g.title}" as ${g.status === "active" ? "complete" : "active"}`}
                  className="h-4 w-4"
                />
                <div>
                  <p className={`font-semibold ${g.status === "completed" ? "text-white/40 line-through" : ""}`}>{g.title}</p>
                  <p className="text-xs text-white/40">
                    {g.target_date ? new Date(g.target_date).toLocaleDateString() : "No target date"}
                    {courseName(g.course_id) && ` · ${courseName(g.course_id)}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${GOAL_STATUS_COLORS[g.status]}`}>{g.status}</span>
                <button type="button" onClick={() => startEdit(g)} className="text-xs font-semibold text-brand-blue-400 hover:underline">
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(g.id)}
                  aria-label={`Delete "${g.title}"`}
                  className="text-xs font-semibold text-red-400 hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
