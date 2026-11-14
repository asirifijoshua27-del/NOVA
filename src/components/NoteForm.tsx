"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Course, StudentNote } from "@/lib/learning";

export default function NoteForm({ note, courses }: { note?: StudentNote; courses: Course[] }) {
  const router = useRouter();
  const isEditing = Boolean(note);
  const [title, setTitle] = useState(note?.title ?? "");
  const [courseId, setCourseId] = useState(note?.course_id ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Give this note a title first.");
      return;
    }
    setSaving(true);
    setError("");

    const supabase = createClient();
    const fields = { title: title.trim(), body, course_id: courseId || null };

    if (isEditing && note) {
      const { error: updateError } = await supabase.from("student_notes").update(fields).eq("id", note.id);
      if (updateError) { setError(updateError.message); setSaving(false); return; }
      fetch(`/api/learning/notes/${note.id}/reindex`, { method: "POST" }).catch(() => {});
      router.push(`/learning/notes/${note.id}`);
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) { setError("Your session expired — please log in again."); setSaving(false); return; }

      const { data: created, error: insertError } = await supabase
        .from("student_notes")
        .insert({ customer_id: user.id, ...fields })
        .select("id")
        .single();
      if (insertError || !created) { setError(insertError?.message ?? "Could not create note."); setSaving(false); return; }
      fetch(`/api/learning/notes/${created.id}/reindex`, { method: "POST" }).catch(() => {});
      router.push(`/learning/notes/${created.id}`);
    }
    router.refresh();
  }

  async function handleDelete() {
    if (!note) return;
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("student_notes").delete().eq("id", note.id);
    if (deleteError) { setError(deleteError.message); return; }
    await supabase.from("content_chunks").delete().eq("source_type", "note").eq("source_id", note.id);
    router.push("/learning/notes");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface mt-6 space-y-4 rounded-2xl p-6">
      <div>
        <label htmlFor="title" className="text-sm font-medium text-white/80">Title</label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      {courses.length > 0 && (
        <div>
          <label htmlFor="course" className="text-sm font-medium text-white/80">Course (optional)</label>
          <select
            id="course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          >
            <option value="">No course</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="body" className="text-sm font-medium text-white/80">Notes</label>
        <textarea
          id="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={12}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Saving…" : isEditing ? "Save changes" : "Create note"}
        </button>
        {isEditing && (
          <button
            type="button"
            onClick={handleDelete}
            className="rounded-full border border-red-400/40 px-6 py-3 text-sm font-semibold text-red-300 hover:bg-red-400/10"
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
