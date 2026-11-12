"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Course } from "@/lib/learning";

async function uploadLecture(file: Blob, fileName: string, mimeType: string, courseId: string) {
  const formData = new FormData();
  formData.append("file", file, fileName);
  formData.append("fileName", fileName);
  if (courseId) formData.append("courseId", courseId);

  const res = await fetch("/api/learning/lectures", { method: "POST", body: formData });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Could not upload this recording.");
  return data.id as string;
}

export default function LectureRecorder({ courses }: { courses: Course[] }) {
  const router = useRouter();
  const [courseId, setCourseId] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function startRecording() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setUploading(true);
        try {
          const id = await uploadLecture(blob, `recording-${Date.now()}.webm`, blob.type, courseId);
          router.push(`/learning/lectures/${id}`);
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not upload this recording.");
          setUploading(false);
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError("Couldn't access your microphone — check your browser's permission for this site.");
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const id = await uploadLecture(file, file.name, file.type, courseId);
      router.push(`/learning/lectures/${id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload this recording.");
      setUploading(false);
    }
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="card-surface rounded-2xl p-5">
      <div className="flex flex-wrap items-center gap-3">
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={uploading}
            className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            ● Start recording
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="rounded-full border border-red-400/40 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-400/10"
          >
            ■ Stop ({mm}:{ss})
          </button>
        )}

        {courses.length > 0 && (
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            disabled={recording}
            aria-label="Course (optional)"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 disabled:opacity-60"
          >
            <option value="">No course</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}

        <span className="text-sm text-white/40">or</span>

        <label className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10">
          Upload a file
          <input
            type="file"
            accept="audio/webm,audio/mp4,audio/mpeg,audio/wav,audio/ogg"
            onChange={handleFileUpload}
            disabled={recording || uploading}
            className="hidden"
          />
        </label>
      </div>

      {uploading && <p className="mt-3 text-sm text-white/60">Uploading and transcribing — this can take a few seconds…</p>}
      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
      <p className="mt-3 text-xs text-white/40">
        Recordings are capped at 20MB (about 20-30 minutes in the browser's own compressed
        format). Longer lectures need splitting for now.
      </p>
    </div>
  );
}
