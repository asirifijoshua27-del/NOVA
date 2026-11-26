import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LectureSummaryButton from "@/components/LectureSummaryButton";
import LectureNotesButton from "@/components/LectureNotesButton";
import QuizGenerator from "@/components/QuizGenerator";
import FlashcardDeck from "@/components/FlashcardDeck";
import ShortAnswerPractice from "@/components/ShortAnswerPractice";
import LectureDeleteButton from "@/components/LectureDeleteButton";
import LectureStatusPoller from "@/components/LectureStatusPoller";
import LectureRetranscribeButton from "@/components/LectureRetranscribeButton";
import TranscriptSegments from "@/components/TranscriptSegments";
import StatusBadge from "@/components/ui/StatusBadge";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { DOCUMENT_STATUS_LABELS, type LectureExamAttempt, type LectureRecording, type LectureTranscriptSegment } from "@/lib/learning";

function formatDuration(totalSeconds: number): string {
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)}GB`;
  return `${Math.round(bytes / 1024 / 1024)}MB`;
}

export const metadata: Metadata = { title: "Lecture" };
export const instant = false;

export default async function LectureDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: lecture } = await supabase.from("lecture_recordings").select("*").eq("id", id).single<LectureRecording>();
  if (!lecture || lecture.customer_id !== user.id) return notFound();

  const [{ data: signed }, { data: segments }, { data: examAttempts }] = await Promise.all([
    supabase.storage.from("lecture-recordings").createSignedUrl(lecture.storage_path, 3600),
    supabase
      .from("lecture_transcript_segments")
      .select("*")
      .eq("lecture_id", lecture.id)
      .order("segment_index", { ascending: true })
      .returns<LectureTranscriptSegment[]>(),
    supabase
      .from("lecture_exam_attempts")
      .select("*")
      .eq("lecture_id", lecture.id)
      .eq("status", "completed")
      .order("finished_at", { ascending: false })
      .returns<LectureExamAttempt[]>(),
  ]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/lectures" className="text-sm text-brand-blue-400 hover:underline">← Your lectures</Link>

      <LectureStatusPoller lectureId={lecture.id} status={lecture.status} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{lecture.file_name}</h2>
        <div className="flex items-center gap-2">
          {lecture.language && <StatusBadge label={lecture.language} colorClassName="bg-white/10 text-white/70" />}
          <StatusBadge label={DOCUMENT_STATUS_LABELS[lecture.status].label} colorClassName={DOCUMENT_STATUS_LABELS[lecture.status].color} />
        </div>
      </div>

      <p className="mt-1 text-xs text-white/50">
        {lecture.lecturer_name && `${lecture.lecturer_name} · `}
        {lecture.duration_seconds != null && `${formatDuration(lecture.duration_seconds)} · `}
        {lecture.file_size_bytes != null && formatFileSize(lecture.file_size_bytes)}
      </p>

      {/* The student can listen to their upload even while transcription is
          still processing or failed — only the `ready` branch below needs
          its own audio element (TranscriptSegments.tsx owns one, so a
          timestamp click can seek it directly via a ref). */}
      {lecture.status !== "ready" && signed?.signedUrl && (
        <audio controls src={signed.signedUrl} className="mt-6 w-full">
          Your browser doesn&apos;t support audio playback.
        </audio>
      )}

      {lecture.status === "processing" && (
        <Card padding="md" className="mt-6 text-sm text-white/60">
          Still transcribing this recording — refresh in a few seconds.
        </Card>
      )}

      {lecture.status === "failed" && (
        <Card padding="md" className="mt-6 text-sm text-red-300">
          <p>Transcription failed: {lecture.error ?? "Unknown error."}</p>
          <LectureRetranscribeButton lectureId={lecture.id} />
        </Card>
      )}

      {lecture.status === "ready" && (
        <>
          {lecture.transcript_warnings && lecture.transcript_warnings.length > 0 && (
            <div className="mt-4 rounded-control border border-white/10 bg-white/[0.02] p-3 text-xs text-white/40">
              {lecture.transcript_warnings.map((w, i) => (
                <p key={i} className={i > 0 ? "mt-1" : ""}>ℹ {w}</p>
              ))}
            </div>
          )}

          {/* pr-16 below lg on this and the next three header rows: live
              testing found the wrapped button can land inside the floating
              WhatsApp/chat widgets' fixed screen footprint at some scroll
              positions (same root cause as LectureRecorder.tsx's info-panel
              fix — those widgets are viewport-fixed, not page-position-fixed,
              so any right-aligned row can coincide with them depending on
              scroll offset, not just this one). */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pr-16 lg:pr-0">
            <h2 className="text-lg font-bold">Transcript</h2>
            <LectureRetranscribeButton lectureId={lecture.id} />
          </div>
          <TranscriptSegments
            lectureId={lecture.id}
            signedUrl={signed?.signedUrl ?? null}
            initialSegments={segments ?? []}
            fallbackText={lecture.transcript}
          />

          <LectureSummaryButton lectureId={lecture.id} initialSummary={lecture.summary} />
          <LectureNotesButton lectureId={lecture.id} initialNotes={lecture.notes} />
          {lecture.transcript && (
            <>
              <QuizGenerator sourceText={lecture.transcript} />
              <FlashcardDeck sourceText={lecture.transcript} />
              <ShortAnswerPractice sourceText={lecture.transcript} />
            </>
          )}

          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-16 lg:pr-0">
              <h2 className="text-lg font-bold">Chat about this lecture</h2>
              <Button size="sm" href={`/learning/lectures/${lecture.id}/chat`}>Open chat</Button>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-16 lg:pr-0">
              <h2 className="text-lg font-bold">Export</h2>
              {/* A plain <a>, not <Button href=...> — Button's href renders a
                  Next.js <Link>, which does client-side soft-navigation and
                  would try to treat this byte-stream download as a page/RSC
                  payload instead of triggering a native download (same
                  reasoning as researchExport's own download links). */}
              <a
                href={`/api/learning/lectures/${lecture.id}/export/pdf`}
                className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10"
              >
                Download PDF
              </a>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-16 lg:pr-0">
              <h2 className="text-lg font-bold">Mock Exam</h2>
              <Button size="sm" href={`/learning/lectures/${lecture.id}/exam`}>Start mock exam</Button>
            </div>
            {examAttempts && examAttempts.length > 0 ? (
              <div className="mt-3 space-y-2">
                {examAttempts.map((a) => {
                  const pct = a.max_score ? Math.round(((a.score ?? 0) / a.max_score) * 100) : 0;
                  return (
                    <Card key={a.id} padding="sm" className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-white/60">{a.finished_at && new Date(a.finished_at).toLocaleString()}</span>
                      <span className="font-semibold">{a.score?.toFixed(1)} / {a.max_score} ({pct}%)</span>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/40">No attempts yet.</p>
            )}
          </div>
        </>
      )}

      <div className="mt-8">
        <LectureDeleteButton lectureId={lecture.id} storagePath={lecture.storage_path} fileName={lecture.file_name} />
      </div>
    </div>
  );
}
