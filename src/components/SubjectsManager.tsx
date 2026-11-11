"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Subject } from "@/lib/learning";

export default function SubjectsManager({ courseId, initialSubjects }: { courseId: string; initialSubjects: Subject[] }) {
  const [subjects, setSubjects] = useState(initialSubjects);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");

    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("subjects")
      .insert({ course_id: courseId, name: name.trim() })
      .select("*")
      .single<Subject>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not add subject.");
      setSaving(false);
      return;
    }

    setSubjects((prev) => [...prev, data]);
    setName("");
    setSaving(false);
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("subjects").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setSubjects((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold">Subjects / topics</h2>
      <form onSubmit={handleAdd} className="mt-3 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Cell biology"
          className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          + Add
        </button>
      </form>

      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {subjects.length === 0 && <p className="text-sm text-white/50">No subjects yet.</p>}
        {subjects.map((s) => (
          <span key={s.id} className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm">
            {s.name}
            <button type="button" onClick={() => handleDelete(s.id)} className="text-white/40 hover:text-red-400">×</button>
          </span>
        ))}
      </div>
    </div>
  );
}
