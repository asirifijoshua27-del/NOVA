"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import ErrorMessage from "@/components/ui/ErrorMessage";

// Re-runs transcription against the lecture's existing recording — the same
// route handles both "the student wants another attempt" (status: ready)
// and "it failed, try again" (status: failed), so this one button covers
// both cases. Triggering it flips the lecture back to 'processing' server-
// side; router.refresh() re-renders this page with that new status, which
// is what makes LectureStatusPoller.tsx (Phase 2a, reused as-is here) start
// polling again — no separate polling logic needed.
export default function LectureRetranscribeButton({ lectureId }: { lectureId: string }) {
  const router = useRouter();
  const [showHint, setShowHint] = useState(false);
  const [languageHint, setLanguageHint] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRetranscribe() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/learning/lectures/${lectureId}/retranscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageHint: languageHint.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not start retranscription.");
        setLoading(false);
        return;
      }
      setShowHint(false);
      router.refresh();
    } catch {
      setError("Could not start retranscription. Please try again.");
      setLoading(false);
    }
  }

  if (!showHint) {
    return (
      <div className="mt-2">
        <Button variant="secondary" size="sm" onClick={() => setShowHint(true)} disabled={loading}>
          Retranscribe
        </Button>
        {error && <div className="mt-2"><ErrorMessage>{error}</ErrorMessage></div>}
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Input
        value={languageHint}
        onChange={(e) => setLanguageHint(e.target.value)}
        placeholder="Language hint (optional, e.g. French)"
        className="w-56"
      />
      <Button size="sm" onClick={handleRetranscribe} disabled={loading}>
        {loading ? "Starting…" : "Start retranscribe"}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => setShowHint(false)} disabled={loading}>
        Cancel
      </Button>
      {error && <div className="w-full"><ErrorMessage>{error}</ErrorMessage></div>}
    </div>
  );
}
