"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Textarea from "@/components/ui/Textarea";
import type { LectureTranscriptSegment } from "@/lib/learning";

function formatTimestamp(totalSeconds: number): string {
  const mm = Math.floor(totalSeconds / 60);
  const ss = Math.floor(totalSeconds % 60);
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

// Owns the <audio> element itself (not just the segment list) so a
// timestamp click can seek it directly via a ref — the two have to live in
// one client component for that to work, since the audio element is no
// longer rendered by the server page once segments replace the old plain
// transcript block.
export default function TranscriptSegments({
  lectureId,
  signedUrl,
  initialSegments,
  fallbackText,
}: {
  lectureId: string;
  signedUrl: string | null;
  initialSegments: LectureTranscriptSegment[];
  fallbackText: string | null;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [segments, setSegments] = useState(initialSegments);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [saving, setSaving] = useState(false);

  function seekTo(seconds: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    audio.play().catch(() => {
      // Autoplay can be blocked — the seek itself still worked, the
      // student just needs to press play themselves.
    });
  }

  function startEdit(segment: LectureTranscriptSegment) {
    setEditingId(segment.id);
    setDraftText(segment.text);
  }

  async function saveEdit(segmentId: string) {
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("lecture_transcript_segments").update({ text: draftText }).eq("id", segmentId);
    if (!error) {
      const updated = segments.map((s) => (s.id === segmentId ? { ...s, text: draftText } : s));
      setSegments(updated);
      setEditingId(null);

      // Keep the parent transcript column in sync with the edit (summary/
      // quiz generation both read it) and re-embed for RAG search — neither
      // failing should block the edit itself from having saved.
      const fullText = updated.map((s) => s.text).join(" ").trim();
      await supabase.from("lecture_recordings").update({ transcript: fullText }).eq("id", lectureId);
      fetch(`/api/learning/lectures/${lectureId}/reindex`, { method: "POST" }).catch(() => {});
    }
    setSaving(false);
  }

  return (
    <div>
      {signedUrl && (
        <audio ref={audioRef} controls src={signedUrl} className="w-full">
          Your browser doesn&apos;t support audio playback.
        </audio>
      )}

      {segments.length > 0 ? (
        <div className="mt-6 space-y-2">
          {segments.map((segment) => (
            <Card key={segment.id} padding="sm">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => seekTo(segment.start_seconds)}
                  className="shrink-0 font-mono text-xs text-brand-blue-400 hover:underline"
                  aria-label={`Jump to ${formatTimestamp(segment.start_seconds)}`}
                >
                  [{formatTimestamp(segment.start_seconds)}]
                </button>
                <div className="min-w-0 flex-1">
                  {segment.speaker && <p className="text-xs font-semibold text-white/40">{segment.speaker}</p>}
                  {editingId === segment.id ? (
                    <div>
                      <Textarea
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        rows={3}
                        className="w-full"
                      />
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" onClick={() => saveEdit(segment.id)} disabled={saving}>
                          {saving ? "Saving…" : "Save"}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setEditingId(null)} disabled={saving}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-white/80">{segment.text}</p>
                  )}
                </div>
                {editingId !== segment.id && (
                  <button
                    type="button"
                    onClick={() => startEdit(segment)}
                    className="shrink-0 text-xs text-white/40 hover:text-white"
                  >
                    Edit
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        fallbackText && (
          <div className="card-surface mt-6 whitespace-pre-wrap rounded-card p-6 text-sm text-white/80">{fallbackText}</div>
        )
      )}
    </div>
  );
}
