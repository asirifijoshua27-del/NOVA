"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ResearchProject } from "@/lib/research";

export default function ResearchProjectActions({ project }: { project: ResearchProject }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleDuplicate() {
    setBusy(true);
    setError("");
    const supabase = createClient();

    const { data, error: insertError } = await supabase
      .from("research_projects")
      .insert({
        customer_id: project.customer_id,
        title: `${project.title} (copy)`,
        topic: project.topic,
        assignment_question: project.assignment_question,
        subject: project.subject,
        academic_level: project.academic_level,
        objectives: project.objectives,
        required_word_count: project.required_word_count,
        required_page_count: project.required_page_count,
        formatting_instructions: project.formatting_instructions,
        referencing_style: project.referencing_style,
        lecturer_instructions: project.lecturer_instructions,
        status: "draft",
      })
      .select("id")
      .single();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not duplicate this project.");
      setBusy(false);
      return;
    }
    router.push(`/learning/research/${data.id}`);
    router.refresh();
  }

  async function handleArchiveToggle() {
    setBusy(true);
    setError("");
    const supabase = createClient();
    const newStatus = project.status === "archived" ? "draft" : "archived";
    const { error: updateError } = await supabase.from("research_projects").update({ status: newStatus }).eq("id", project.id);
    if (updateError) {
      setError(updateError.message);
      setBusy(false);
      return;
    }
    router.refresh();
    setBusy(false);
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${project.title}"? This also removes its uploaded supporting materials. This can't be undone.`)) {
      return;
    }
    setBusy(true);
    setError("");
    const supabase = createClient();

    const { data: docs } = await supabase.from("research_documents").select("storage_path").eq("project_id", project.id);
    if (docs && docs.length > 0) {
      await supabase.storage.from("research-documents").remove(docs.map((d) => d.storage_path));
    }

    const { error: deleteError } = await supabase.from("research_projects").delete().eq("id", project.id);
    if (deleteError) {
      setError(deleteError.message);
      setBusy(false);
      return;
    }
    router.push("/learning/research");
    router.refresh();
  }

  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <button
        type="button"
        onClick={handleDuplicate}
        disabled={busy}
        className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-60"
      >
        Duplicate
      </button>
      <button
        type="button"
        onClick={handleArchiveToggle}
        disabled={busy}
        className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-60"
      >
        {project.status === "archived" ? "Unarchive" : "Archive"}
      </button>
      <button
        type="button"
        onClick={handleDelete}
        disabled={busy}
        className="rounded-full border border-red-400/40 px-5 py-2 text-sm font-semibold text-red-300 hover:bg-red-400/10 disabled:opacity-60"
      >
        Delete
      </button>
      {error && <p className="w-full text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}
