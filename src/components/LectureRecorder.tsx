"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Course } from "@/lib/learning";
import { uploadLectureFile, getStorageUsageBytes, FREE_TIER_STORAGE_LIMIT_BYTES, type LectureUploadHandle } from "@/lib/lectureUpload";
import { saveDraft, loadDraft, clearDraft, type LectureDraft } from "@/lib/lectureRecordingDraft";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import Input from "@/components/ui/Input";
import ErrorMessage from "@/components/ui/ErrorMessage";

type PermissionState = "idle" | "requesting" | "granted" | "denied";
type RecordingState = "idle" | "recording" | "paused" | "stopped";

// Matches Button's own secondary/md variant exactly — a <label> wrapping a
// hidden file input can't be a real <Button> (buttons can't wrap native
// file inputs the way labels can), so this is the one deliberate exception,
// kept in lockstep with Button.tsx's own class strings rather than a
// separately-maintained lookalike.
const UPLOAD_LABEL_CLASSES =
  "inline-flex h-control-md items-center justify-center gap-2 rounded-pill border border-white/15 px-4 text-sm font-semibold text-white/80 transition hover:bg-white/10";

async function registerLecture(params: {
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  durationSeconds: number | null;
  courseId: string;
  lecturerName: string;
}) {
  const res = await fetch("/api/learning/lectures", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Could not save this recording.");
  return data.id as string;
}

// Best-effort client-side duration read for an uploaded file (recorded audio
// already tracks its own elapsed seconds via the on-screen timer) — a 5s
// timeout keeps a slow/broken media element from blocking the upload.
function getMediaDuration(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement("audio");
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timeout = setTimeout(() => done(null), 5000);
    el.addEventListener("loadedmetadata", () => {
      clearTimeout(timeout);
      done(Number.isFinite(el.duration) ? Math.round(el.duration) : null);
    });
    el.addEventListener("error", () => {
      clearTimeout(timeout);
      done(null);
    });
    el.src = url;
  });
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)}GB`;
  return `${Math.round(bytes / 1024 / 1024)}MB`;
}

export default function LectureRecorder({ courses, userId }: { courses: Course[]; userId: string }) {
  const router = useRouter();
  const [courseId, setCourseId] = useState("");
  const [lecturerName, setLecturerName] = useState("");

  const [permission, setPermission] = useState<PermissionState>("idle");
  const [permissionError, setPermissionError] = useState("");
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");

  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewMimeType, setPreviewMimeType] = useState("audio/webm");

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");

  const [usageBytes, setUsageBytes] = useState<number | null>(null);
  const [recoverable, setRecoverable] = useState<LectureDraft | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const finalBlobRef = useRef<Blob | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const uploadHandleRef = useRef<LectureUploadHandle | null>(null);

  useEffect(() => {
    getStorageUsageBytes().then(setUsageBytes).catch(() => setUsageBytes(null));
    loadDraft().then((draft) => {
      if (draft && draft.chunks.length > 0) setRecoverable(draft);
    });
    navigator.mediaDevices
      ?.enumerateDevices?.()
      .then((devices) => setMicDevices(devices.filter((d) => d.kind === "audioinput")))
      .catch(() => {});

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function startTimer() {
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  }
  function stopTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }

  async function requestMicAndStart(deviceId?: string) {
    setError("");
    setPermission("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      });
      setPermission("granted");
      streamRef.current = stream;

      // Device labels are only populated after a permission grant — refresh
      // the list now so the <select> shows real names, not blank entries.
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => setMicDevices(devices.filter((d) => d.kind === "audioinput")))
        .catch(() => {});

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
          saveDraft({ chunks: [...chunksRef.current], mimeType: recorder.mimeType || "audio/webm", seconds, savedAt: Date.now() });
        }
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        finalBlobRef.current = blob;
        setPreviewMimeType(recorder.mimeType || "audio/webm");
        setPreviewUrl(URL.createObjectURL(blob));
        setRecordingState("stopped");
      };
      recorder.start(10000); // periodic chunks for the IndexedDB recovery snapshot
      mediaRecorderRef.current = recorder;
      setRecordingState("recording");
      setSeconds(0);
      startTimer();
    } catch (err) {
      setPermission("denied");
      setPermissionError(
        err instanceof Error && err.name === "NotFoundError"
          ? "No microphone was found on this device."
          : "Couldn't access your microphone — check your browser's permission for this site.",
      );
    }
  }

  function pauseRecording() {
    mediaRecorderRef.current?.pause();
    setRecordingState("paused");
    stopTimer();
  }
  function resumeRecording() {
    mediaRecorderRef.current?.resume();
    setRecordingState("recording");
    startTimer();
  }
  function stopRecording() {
    mediaRecorderRef.current?.stop();
    stopTimer();
  }

  function deleteRecording() {
    if (!window.confirm("Delete this recording? This can't be undone.")) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    finalBlobRef.current = null;
    setPreviewUrl("");
    setRecordingState("idle");
    setSeconds(0);
    clearDraft();
  }

  async function discardRecoverable() {
    setRecoverable(null);
    await clearDraft();
  }
  function restoreRecoverable() {
    if (!recoverable) return;
    const blob = new Blob(recoverable.chunks, { type: recoverable.mimeType });
    finalBlobRef.current = blob;
    setPreviewMimeType(recoverable.mimeType);
    setPreviewUrl(URL.createObjectURL(blob));
    setSeconds(recoverable.seconds);
    setRecordingState("stopped");
    setRecoverable(null);
  }

  async function uploadAndRegister(file: Blob, fileName: string, mimeType: string, durationSeconds: number | null) {
    setError("");

    if (usageBytes !== null && usageBytes + file.size > FREE_TIER_STORAGE_LIMIT_BYTES) {
      setError(
        `This would exceed the shared ${formatBytes(FREE_TIER_STORAGE_LIMIT_BYTES)} storage limit (currently using ${formatBytes(usageBytes)}). Delete an old lecture or document first.`,
      );
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const storagePath = await new Promise<string>((resolve, reject) => {
        uploadLectureFile(file, fileName, mimeType, userId, {
          onProgress: setUploadProgress,
          onError: (message) => reject(new Error(message)),
          onSuccess: (path) => resolve(path),
        }).then((handle) => {
          uploadHandleRef.current = handle;
        });
      });

      const id = await registerLecture({
        storagePath,
        fileName,
        mimeType,
        fileSizeBytes: file.size,
        durationSeconds,
        courseId,
        lecturerName,
      });

      await clearDraft();
      router.push(`/learning/lectures/${id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload this recording.");
      setUploading(false);
    }
  }

  function cancelUpload() {
    uploadHandleRef.current?.cancel();
    uploadHandleRef.current = null;
    setUploading(false);
    setUploadProgress(0);
  }

  async function saveRecording() {
    if (!finalBlobRef.current) return;
    await uploadAndRegister(finalBlobRef.current, `recording-${Date.now()}.webm`, previewMimeType, seconds);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const duration = await getMediaDuration(file);
    await uploadAndRegister(file, file.name, file.type, duration);
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  const isIdle = recordingState === "idle";
  const isActive = recordingState === "recording" || recordingState === "paused";

  return (
    <Card>
      {recoverable && (
        <div className="mb-4 rounded-control border border-yellow-400/30 bg-yellow-400/10 p-3 text-sm">
          <p className="text-yellow-200">A recording from an interrupted session was found in this browser.</p>
          <div className="mt-2 flex gap-2">
            {/* A one-off yellow treatment for this specific banner, not one
                of Button's three documented variants — kept as a plain
                button rather than forcing it onto Button via !important
                overrides (the brief's own §10 explicitly warns against
                that). */}
            <button
              type="button"
              onClick={restoreRecoverable}
              className="inline-flex h-control-sm items-center rounded-pill bg-yellow-400/20 px-3 text-xs font-semibold text-yellow-100 hover:bg-yellow-400/30"
            >
              Recover it
            </button>
            <Button variant="secondary" size="sm" onClick={discardRecoverable}>
              Discard
            </Button>
          </div>
        </div>
      )}

      {isIdle && (
        <>
          {/* Row 1: start recording + mic/course selection */}
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => requestMicAndStart(selectedDeviceId || undefined)} disabled={uploading || permission === "requesting"}>
              ● Start recording
            </Button>

            {micDevices.length > 1 && (
              <Select value={selectedDeviceId} onChange={(e) => setSelectedDeviceId(e.target.value)} aria-label="Microphone">
                <option value="">Default microphone</option>
                {micDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || "Microphone"}</option>
                ))}
              </Select>
            )}

            {courses.length > 0 && (
              <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course (optional)">
                <option value="">No course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            )}
          </div>

          {/* Row 2: lecturer field + upload an existing recording */}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Input
              type="text"
              value={lecturerName}
              onChange={(e) => setLecturerName(e.target.value)}
              placeholder="Lecturer (optional)"
            />
            <label className={UPLOAD_LABEL_CLASSES}>
              Upload recording
              <input
                type="file"
                accept="audio/webm,audio/mp4,audio/mpeg,audio/wav,audio/ogg,video/webm,video/mp4"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>
        </>
      )}

      {isActive && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-control-md items-center gap-2 rounded-pill border border-white/15 px-3 text-sm text-white/80">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-pill ${recordingState === "recording" ? "animate-pulse bg-red-400" : "bg-white/40"}`}
            />
            {recordingState === "paused" ? "Paused" : "Recording"} — {mm}:{ss}
          </span>
          {recordingState === "recording" ? (
            <Button variant="secondary" size="sm" onClick={pauseRecording}>❙❙ Pause</Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={resumeRecording}>▶ Resume</Button>
          )}
          <Button variant="danger" size="sm" onClick={stopRecording}>■ Stop</Button>
        </div>
      )}

      {permission === "denied" && (
        <div className="mt-3">
          <ErrorMessage>{permissionError}</ErrorMessage>
        </div>
      )}

      {recordingState === "stopped" && previewUrl && (
        <Card padding="sm" className="mt-4">
          <p className="mb-2 text-sm text-white/60">Preview your recording ({mm}:{ss}) before saving:</p>
          <audio controls src={previewUrl} className="w-full" />
          <div className="mt-3 flex gap-2">
            <Button onClick={saveRecording} disabled={uploading}>Save recording</Button>
            <Button variant="danger" onClick={deleteRecording} disabled={uploading}>Delete recording</Button>
          </div>
        </Card>
      )}

      {uploading && (
        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-pill bg-white/10">
            <div className="h-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <p className="text-sm text-white/60">Uploading — {uploadProgress.toFixed(0)}%</p>
            <button type="button" onClick={cancelUpload} className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-red-300 hover:underline">
              Cancel upload
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-3">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}

      {/* Recording limitations & permissions — one bounded, clearly readable
          section, per the brief's own §6 ask, instead of loose paragraphs. */}
      {/* pr-16 below lg reserves clearance against the floating WhatsApp/chat
          widgets, which reposition specifically on /learning routes below lg
          (WhatsAppButton.tsx/ChatWidget.tsx) — without it, their fixed
          right-5 position overlaps this disclaimer text at narrow widths
          (confirmed live at 360-430px, not 768px+, in Phase C7). */}
      <Card padding="sm" className="mt-4 bg-white/[0.02] pr-16 lg:pr-0">
        <p className="flex items-start gap-2 text-xs text-white/40">
          <span aria-hidden="true">ℹ</span>
          <span>
            This records audio from your selected microphone. To capture a video call or an
            online lecture&apos;s own audio, you&apos;ll need your browser/OS&apos;s own
            screen-and-audio-share permission — plain microphone recording can&apos;t capture
            another app&apos;s sound.
          </span>
        </p>
        <p className="mt-2 text-xs text-white/40">
          Recording continues only while this page stays open and your browser/device allow
          it — it does not continue in the background or while your screen is locked.
        </p>
        <p className="mt-2 text-xs text-white/40">
          Recordings and uploads are capped at 500MB.
          {usageBytes !== null && ` You're using ${formatBytes(usageBytes)} of ${formatBytes(FREE_TIER_STORAGE_LIMIT_BYTES)} shared storage.`}
        </p>
      </Card>
    </Card>
  );
}
