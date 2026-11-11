"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { TASK_PRIORITY_COLORS, type Course, type PersonalTask, type TaskPriority } from "@/lib/learning";

export default function TasksManager({
  initialTasks,
  courses = [],
}: {
  initialTasks: PersonalTask[];
  courses?: Course[];
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [courseId, setCourseId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showDone, setShowDone] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("normal");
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
      .from("personal_tasks")
      .insert({
        customer_id: user.id,
        title: title.trim(),
        due_date: dueDate || null,
        priority,
        course_id: courseId || null,
      })
      .select("*")
      .single<PersonalTask>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create task.");
      setSaving(false);
      return;
    }

    setTasks((prev) => [data, ...prev]);
    setTitle("");
    setDueDate("");
    setPriority("normal");
    setCourseId("");
    setSaving(false);
  }

  async function toggleStatus(task: PersonalTask) {
    const supabase = createClient();
    const newStatus = task.status === "open" ? "done" : "open";
    const { error: updateError } = await supabase.from("personal_tasks").update({ status: newStatus }).eq("id", task.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)));
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("personal_tasks").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }

  function startEdit(task: PersonalTask) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDueDate(task.due_date ?? "");
    setEditPriority(task.priority);
    setEditCourseId(task.course_id ?? "");
  }

  async function handleSaveEdit(id: string) {
    if (!editTitle.trim()) return;
    const supabase = createClient();
    const fields = {
      title: editTitle.trim(),
      due_date: editDueDate || null,
      priority: editPriority,
      course_id: editCourseId || null,
    };
    const { error: updateError } = await supabase.from("personal_tasks").update(fields).eq("id", id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...fields } : t)));
    setEditingId(null);
  }

  const visibleTasks = tasks.filter((t) => showDone || t.status === "open");

  return (
    <div className="mt-8">
      <form onSubmit={handleAdd} className="card-surface grid gap-3 rounded-2xl p-5 sm:grid-cols-5">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Task title"
          aria-label="Task title"
          required
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="Due date"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as TaskPriority)}
          aria-label="Priority"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        >
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
        </select>
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Adding…" : "+ Add task"}
        </button>
        {courses.length > 0 && (
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            aria-label="Course (optional)"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-5"
          >
            <option value="">No course (general task)</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
      </form>

      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}

      <label className="mt-4 flex items-center gap-2 text-xs text-white/60">
        <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
        Show completed tasks
      </label>

      <div className="mt-4 space-y-2">
        {visibleTasks.length === 0 && <p className="text-sm text-white/50">No tasks to show.</p>}
        {visibleTasks.map((t) =>
          editingId === t.id ? (
            <div key={t.id} className="card-surface grid gap-2 rounded-xl p-4 sm:grid-cols-5">
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                aria-label="Edit task title"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
              />
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                aria-label="Edit due date"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
              />
              <select
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                aria-label="Edit priority"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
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
              <div className="flex gap-2 sm:col-span-5">
                <button
                  type="button"
                  onClick={() => handleSaveEdit(t.id)}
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
            <div key={t.id} className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={t.status === "done"}
                  onChange={() => toggleStatus(t)}
                  aria-label={`Mark "${t.title}" as ${t.status === "open" ? "done" : "not done"}`}
                  className="h-4 w-4"
                />
                <div>
                  <p className={`font-semibold ${t.status === "done" ? "text-white/40 line-through" : ""}`}>{t.title}</p>
                  <p className="text-xs text-white/40">
                    {t.due_date ? new Date(t.due_date).toLocaleDateString() : "No due date"}
                    {courseName(t.course_id) && ` · ${courseName(t.course_id)}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TASK_PRIORITY_COLORS[t.priority]}`}>{t.priority}</span>
                <button type="button" onClick={() => startEdit(t)} className="text-xs font-semibold text-brand-blue-400 hover:underline">
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t.id)}
                  aria-label={`Delete "${t.title}"`}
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
