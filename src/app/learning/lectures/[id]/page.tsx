import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LectureSummaryButton from "@/components/LectureSummaryButton";
import QuizGenerator from "@/components/QuizGenerator";
import LectureDeleteButton from "@/components/LectureDeleteButton";
import LectureStatusPoller from "@/components/LectureStatusPoller";
import { DOCUMENT_STATUS_LABELS, type LectureRecording } from "@/lib/learning";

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

  const { data: signed } = await supabase.storage.from("lecture-recordings").createSignedUrl(lecture.storage_path, 3600);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/learning/lectures" className="text-sm text-brand-blue-400 hover:underline">← Your lectures</Link>

      <LectureStatusPoller lectureId={lecture.id} status={lecture.status} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{lecture.file_name}</h2>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${DOCUMENT_STATUS_LABELS[lecture.status].color}`}>
          {DOCUMENT_STATUS_LABELS[lecture.status].label}
        </span>
      </div>

      <p className="mt-1 text-xs text-white/50">
        {lecture.lecturer_name && `${lecture.lecturer_name} · `}
        {lecture.duration_seconds != null && `${formatDuration(lecture.duration_seconds)} · `}
        {lecture.file_size_bytes != null && formatFileSize(lecture.file_size_bytes)}
      </p>

      {signed?.signedUrl && (
        <audio controls src={signed.signedUrl} className="mt-6 w-full">
          Your browser doesn&apos;t support audio playback.
        </audio>
      )}

      {lecture.status === "processing" && (
        <p className="card-surface mt-6 rounded-2xl p-6 text-sm text-white/60">
          Still transcribing this recording — refresh in a few seconds.
        </p>
      )}

      {lecture.status === "failed" && (
        <p className="card-surface mt-6 rounded-2xl p-6 text-sm text-red-300">
          Transcription failed: {lecture.error ?? "Unknown error."}
        </p>
      )}

      {lecture.status === "ready" && (
        <>
          <h2 className="mt-6 text-lg font-bold">Transcript</h2>
          <div className="card-surface mt-3 whitespace-pre-wrap rounded-2xl p-6 text-sm text-white/80">
            {lecture.transcript}
          </div>
          <LectureSummaryButton lectureId={lecture.id} initialSummary={lecture.summary} />
          {lecture.transcript && <QuizGenerator sourceText={lecture.transcript} />}
        </>
      )}

      <div className="mt-8">
        <LectureDeleteButton lectureId={lecture.id} storagePath={lecture.storage_path} fileName={lecture.file_name} />
      </div>
    </div>
  );
}
