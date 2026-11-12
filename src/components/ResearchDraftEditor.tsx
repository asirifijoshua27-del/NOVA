"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatBibliography } from "@/lib/citations";
import type { ResearchProject, ResearchSource } from "@/lib/research";

export default function ResearchDraftEditor({
  project,
  sources,
  isConfigured,
}: {
  project: ResearchProject;
  sources: ResearchSource[];
  isConfigured: boolean;
}) {
  const [draft, setDraft] = useState(project.draft_content ?? "");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  async function handleGenerate() {
    if (draft.trim() && !window.confirm("This will replace your current draft text. Continue?")) {
      return;
    }
    setGenerating(true);
    setError("");
    setSavedMessage("");

    try {
      const res = await fetch(`/api/learning/research/${project.id}/draft`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not generate a draft.");
        setGenerating(false);
        return;
      }
      setDraft(data.draft);
    } catch {
      setError("Could not generate a draft. Please try again.");
    }
    setGenerating(false);
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setSavedMessage("");

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("research_projects")
      .update({ draft_content: draft })
      .eq("id", project.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }
    setSavedMessage("Saved.");
    setSaving(false);
  }

  // Same order the draft API route uses to number its [1] [2] [3] markers
  // (created_at ascending) — this list may arrive in a different order from
  // its parent, so it's re-sorted here rather than assumed.
  const orderedSources = [...sources].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
  const bibliography = project.referencing_style ? formatBibliography(orderedSources, project.referencing_style) : null;

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold">Draft</h2>
      <p className="mt-1 text-xs text-white/40">
        AI writing is grounded only in this project&apos;s own details and its saved sources —
        every claim from a source is marked with its number, e.g. [1], matching the
        References list below. Nothing is invented beyond that.
      </p>

      {!isConfigured && (
        <p className="mt-2 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/50">
          AI writing isn&apos;t configured yet — you can still write and save your draft by hand
          below.
        </p>
      )}

      {isConfigured && sources.length === 0 && (
        <p className="mt-2 text-sm text-white/50">
          Add some sources from the Research assistant above before generating a draft.
        </p>
      )}

      {isConfigured && (
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating || sources.length === 0}
          className="mt-3 rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {generating ? "Writing…" : draft.trim() ? "Regenerate draft" : "Generate draft"}
        </button>
      )}

      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={16}
        placeholder="Your draft will appear here, or write it yourself."
        className="mt-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
      />

      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {savedMessage && <span className="text-xs text-green-400">{savedMessage}</span>}
      </div>

      <h3 className="mt-5 text-sm font-bold text-white/80">References</h3>
      {!project.referencing_style && (
        <p className="mt-1 text-sm text-white/50">Pick a referencing style above to format your bibliography.</p>
      )}
      {bibliography && bibliography.length === 0 && (
        <p className="mt-1 text-sm text-white/50">No sources saved yet.</p>
      )}
      {bibliography && bibliography.length > 0 && (
        <ol className="mt-2 space-y-2 text-sm text-white/70">
          {bibliography.map((entry, i) => (
            <li key={orderedSources[i].id} className="break-words">{entry}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
