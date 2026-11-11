"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Course } from "@/lib/learning";

type Progress = { done: number; total: number };

export default function CoursesManager({
  initialCourses,
  progressByCourse = {},
}: {
  initialCourses: Course[];
  progressByCourse?: Record<string, Progress>;
}) {
  const [courses, setCourses] = useState(initialCourses);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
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
      .from("courses")
      .insert({ customer_id: user.id, name: name.trim(), code: code.trim() || null, description: description.trim() || null })
      .select("*")
      .single<Course>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create course.");
      setSaving(false);
      return;
    }

    setCourses((prev) => [data, ...prev]);
    setName("");
    setCode("");
    setDescription("");
    setSaving(false);
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete "${name}"? This also removes its subjects and un-links any notes or tasks. This can't be undone.`)) {
      return;
    }
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("courses").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setCourses((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <div className="mt-8">
      <form onSubmit={handleAdd} className="card-surface grid gap-3 rounded-2xl p-5 sm:grid-cols-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Course name (e.g. Biology)"
          aria-label="Course name"
          required
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
        />
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code (optional)"
          aria-label="Course code"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Adding…" : "+ Add course"}
        </button>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          aria-label="Course description"
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-4"
        />
      </form>

      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.length === 0 && (
          <p className="text-sm text-white/50">No courses yet — add your first one above.</p>
        )}
        {courses.map((c) => {
          const progress = progressByCourse[c.id];
          const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : null;
          return (
            <div key={c.id} className="card-surface flex flex-col justify-between gap-3 rounded-2xl p-4">
              <Link href={`/learning/courses/${c.id}`} className="flex-1">
                <p className="font-semibold">{c.name} {c.code && <span className="text-white/40">({c.code})</span>}</p>
                {c.description && <p className="mt-1 text-xs text-white/50">{c.description}</p>}
              </Link>

              <div>
                {pct === null ? (
                  <p className="text-xs text-white/40">No assignments yet</p>
                ) : (
                  <>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-white/50">
                      {pct}% complete · {progress!.done}/{progress!.total} assignments
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleDelete(c.id, c.name)}
                aria-label={`Delete ${c.name}`}
                className="self-start text-xs font-semibold text-red-400 hover:underline"
              >
                Delete
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
