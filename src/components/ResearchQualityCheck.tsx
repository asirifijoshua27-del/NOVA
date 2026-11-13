"use client";

import { useState } from "react";
import type { QualityIssue } from "@/lib/researchQualityCheck";

const SEVERITY_STYLES: Record<QualityIssue["severity"], string> = {
  warning: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  info: "border-white/10 bg-white/5 text-white/70",
};

export default function ResearchQualityCheck({ projectId, hasDraft }: { projectId: string; hasDraft: boolean }) {
  const [issues, setIssues] = useState<QualityIssue[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function handleCheck() {
    setChecking(true);
    setError("");
    setIssues(null);

    try {
      const res = await fetch(`/api/learning/research/${projectId}/quality-check`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not run the quality check.");
        setChecking(false);
        return;
      }
      setIssues(data.issues);
    } catch {
      setError("Could not run the quality check. Please try again.");
    }
    setChecking(false);
  }

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold">Quality check</h2>
      <p className="mt-1 text-xs text-white/40">
        Checks whether your citation markers match your saved sources, whether the length is
        roughly on target, and flags claims or structure worth a second look — suggestions
        only, not a verdict on your writing.
      </p>

      {!hasDraft ? (
        <p className="mt-2 text-sm text-white/40">Write or generate a draft first to run a check.</p>
      ) : (
        <button
          type="button"
          onClick={handleCheck}
          disabled={checking}
          className="mt-3 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 disabled:opacity-60"
        >
          {checking ? "Checking…" : "Check quality"}
        </button>
      )}

      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      {issues && (
        <div className="mt-3 space-y-2">
          {issues.length === 0 ? (
            <p className="text-sm text-green-400">No issues found.</p>
          ) : (
            issues.map((issue, i) => (
              <div key={i} className={`rounded-lg border px-3 py-2 text-sm ${SEVERITY_STYLES[issue.severity]}`}>
                {issue.note}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
