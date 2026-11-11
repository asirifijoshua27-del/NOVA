"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Course } from "@/lib/learning";

export default function CourseEditForm({ course }: { course: Course }) {
  const router = useRouter();
  const [name, setName] = useState(course.name);
  const [code, setCode] = useState(course.code ?? "");
  const [description, setDescription] = useState(course.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give this course a name first.");
      return;
    }
    setSaving(true);
    setError("");

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("courses")
      .update({ name: name.trim(), code: code.trim() || null, description: description.trim() || null })
      .eq("id", course.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    router.refresh();
    setSaving(false);
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${course.name}"? This also removes its subjects and un-links any notes or tasks. This can't be undone.`)) {
      return;
    }
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("courses").delete().eq("id", course.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    router.push("/learning/courses");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface mt-4 space-y-4 rounded-2xl p-6">
      <div>
        <label htmlFor="courseName" className="text-sm font-medium text-white/80">Course name</label>
        <input
          id="courseName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div>
        <label htmlFor="courseCode" className="text-sm font-medium text-white/80">Code (optional)</label>
        <input
          id="courseCode"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div>
        <label htmlFor="courseDescription" className="text-sm font-medium text-white/80">Description (optional)</label>
        <textarea
          id="courseDescription"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={handleDelete}
          className="rounded-full border border-red-400/40 px-6 py-3 text-sm font-semibold text-red-300 hover:bg-red-400/10"
        >
          Delete course
        </button>
      </div>
    </form>
  );
}
