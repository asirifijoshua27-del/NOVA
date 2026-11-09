"use client";

import { useState } from "react";
import type { AiTask } from "@/lib/ai";

export default function AiAssistButton({
  task,
  label = "✨ Help me write this",
  getInput,
  onResult,
}: {
  task: AiTask;
  label?: string;
  getInput: () => string;
  onResult: (text: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleClick() {
    const input = getInput().trim();
    if (!input) {
      setError("Type a short idea first, then click this.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, input }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Something went wrong.");
        return;
      }
      onResult(json.text);
    } catch {
      setError("Could not reach AI assist. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className="rounded-full border border-brand-purple-400/40 bg-brand-purple-500/10 px-3 py-1.5 text-xs font-semibold text-brand-purple-300 transition hover:bg-brand-purple-500/20 disabled:opacity-60"
      >
        {loading ? "Thinking…" : label}
      </button>
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
