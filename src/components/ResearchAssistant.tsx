"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ResearchSource } from "@/lib/research";
import type { SearchResult } from "@/lib/webSearch";

export default function ResearchAssistant({
  projectId,
  isConfigured,
  initialSources,
}: {
  projectId: string;
  isConfigured: boolean;
  initialSources: ResearchSource[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [sources, setSources] = useState(initialSources);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [savingUrl, setSavingUrl] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError("");
    setResults([]);

    try {
      const res = await fetch(`/api/learning/research/${projectId}/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Search failed, try again.");
        setSearching(false);
        return;
      }
      setResults(data.results ?? []);
    } catch {
      setError("Search failed, try again.");
    }
    setSearching(false);
  }

  async function handleSave(result: SearchResult) {
    setSavingUrl(result.url);
    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("research_sources")
      .insert({
        project_id: projectId,
        title: result.title,
        url: result.url,
        snippet: result.snippet,
        published_date: result.publishedDate,
        search_query: query.trim(),
      })
      .select("*")
      .single<ResearchSource>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not save this source.");
      setSavingUrl(null);
      return;
    }
    setSources((prev) => [data, ...prev]);
    setSavingUrl(null);
    // Keeps the sibling draft/bibliography section's own copy of this
    // project's sources in sync — it's a separate client component with its
    // own server-passed props, not subscribed to this component's state.
    router.refresh();
  }

  async function handleRemove(source: ResearchSource) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("research_sources").delete().eq("id", source.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setSources((prev) => prev.filter((s) => s.id !== source.id));
    router.refresh();
  }

  async function handleAuthorBlur(source: ResearchSource, author: string) {
    const trimmed = author.trim();
    if (trimmed === (source.author ?? "")) return;
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("research_sources")
      .update({ author: trimmed || null })
      .eq("id", source.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setSources((prev) => prev.map((s) => (s.id === source.id ? { ...s, author: trimmed || null } : s)));
    router.refresh();
  }

  if (!isConfigured) {
    return (
      <div className="mt-6">
        <h2 className="text-lg font-bold">Research assistant</h2>
        <p className="mt-2 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/50">
          Web search isn&apos;t configured yet — this project can still be filled in and saved
          manually.
        </p>
      </div>
    );
  }

  const savedUrls = new Set(sources.map((s) => s.url));

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold">Research assistant</h2>
      <p className="mt-1 text-xs text-white/40">
        Real web search — every result links to its actual source. Nothing here is written
        or invented by AI.
      </p>

      <form onSubmit={handleSearch} className="mt-3 flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. impact of social media on teenage study habits"
          aria-label="Search the web for sources"
          className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <button
          type="submit"
          disabled={searching}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {searching ? "Searching…" : "Search"}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      {results.length > 0 && (
        <div className="mt-3 space-y-2">
          {results.map((r) => (
            <div key={r.url} className="card-surface rounded-xl p-4 text-sm">
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-blue-300 hover:underline">
                {r.title}
              </a>
              {r.publishedDate && <span className="ml-2 text-xs text-white/40">{r.publishedDate}</span>}
              <p className="mt-1 text-white/70">{r.snippet}</p>
              <button
                type="button"
                onClick={() => handleSave(r)}
                disabled={savedUrls.has(r.url) || savingUrl === r.url}
                className="mt-2 text-xs font-semibold text-brand-blue-400 hover:underline disabled:text-white/30"
              >
                {savedUrls.has(r.url) ? "Saved" : savingUrl === r.url ? "Saving…" : "Save as source"}
              </button>
            </div>
          ))}
        </div>
      )}

      <h3 className="mt-5 text-sm font-bold text-white/80">Saved sources</h3>
      <div className="mt-2 space-y-2">
        {sources.length === 0 && <p className="text-sm text-white/50">No sources saved yet.</p>}
        {sources.map((s) => (
          <div key={s.id} className="card-surface flex items-start justify-between gap-3 rounded-xl p-3 text-sm">
            <div className="flex-1">
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-blue-300 hover:underline">
                {s.title}
              </a>
              {s.snippet && <p className="mt-1 text-xs text-white/50">{s.snippet}</p>}
              <input
                defaultValue={s.author ?? ""}
                onBlur={(e) => handleAuthorBlur(s, e.target.value)}
                placeholder="Author (optional — for the citation, type only if you know it)"
                aria-label={`Author of ${s.title}`}
                className="mt-2 w-full max-w-xs rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs outline-none focus:border-brand-blue-400"
              />
            </div>
            <button
              type="button"
              onClick={() => handleRemove(s)}
              aria-label={`Remove ${s.title}`}
              className="shrink-0 text-xs font-semibold text-red-400 hover:underline"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
