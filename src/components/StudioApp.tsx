"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Link from "next/link";
import type { GenerationPricing } from "@/lib/credits";

type Tab = "text-to-image" | "custom" | "variation" | "enhance" | "video";

const TAB_SERVICE: Record<Tab, string> = {
  "text-to-image": "image_standard",
  custom: "image_custom",
  variation: "image_variation",
  enhance: "image_enhance",
  video: "video_short",
};

const TABS: { key: Tab; label: string }[] = [
  { key: "text-to-image", label: "Text to Image" },
  { key: "custom", label: "Flyer / Design with Your Photo" },
  { key: "variation", label: "Image Variation" },
  { key: "enhance", label: "Enhance Image" },
  { key: "video", label: "Text / Image to Video" },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function StudioApp({
  balance,
  pricing,
  imageEnabled,
  videoEnabled,
}: {
  balance: number;
  pricing: GenerationPricing[];
  imageEnabled: boolean;
  videoEnabled: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [hq, setHq] = useState(false);
  const [videoLength, setVideoLength] = useState<"video_short" | "video_medium" | "video_long">("video_short");
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<{ path: string; dataUrl: string }[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const serviceKey =
    tab === "text-to-image" ? (hq ? "image_hq" : "image_standard") : tab === "video" ? videoLength : TAB_SERVICE[tab];
  const cost = pricing.find((p) => p.service_key === serviceKey)?.credit_cost ?? 0;
  const canAfford = balance >= cost;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResults(null);

    if ((tab === "text-to-image" || tab === "video" || tab === "custom") && !prompt.trim()) {
      setError(tab === "custom" ? "Describe what you want made first." : "Describe what you want first.");
      return;
    }
    if ((tab === "variation" || tab === "enhance" || tab === "custom") && !sourceFile) {
      setError("Upload a photo or logo first.");
      return;
    }

    setSubmitting(true);
    try {
      let sourceImageBase64: string | undefined;
      if (sourceFile) sourceImageBase64 = await fileToBase64(sourceFile);

      const res = await fetch("/api/generation/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceKey,
          prompt: prompt.trim(),
          sourceImageBase64,
          sourceImageMimeType: sourceFile?.type,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Generation failed.");

      if (json.images) setResults(json.images);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-8">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => { setTab(t.key); setResults(null); setError(""); }}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              tab === t.key ? "bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 text-white" : "border border-white/20 hover:bg-white/10"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "video" && !videoEnabled && (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Video generation isn&apos;t enabled on this deployment yet. You can still try it below — if it fails,
          any credits spent are refunded automatically.
        </div>
      )}
      {tab !== "video" && !imageEnabled && (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          AI image generation isn&apos;t enabled on this deployment yet — no credits will be charged if you try.
        </div>
      )}

      <form onSubmit={handleSubmit} className="card-surface mt-5 space-y-4 rounded-2xl p-6">
        {(tab === "text-to-image" || tab === "video" || tab === "custom") && (
          <div>
            <label className="text-sm font-medium text-white/80">
              {tab === "video"
                ? "Describe the video you want"
                : tab === "custom"
                  ? "Describe what to make with your photo/logo"
                  : "Describe the image you want"}
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder={
                tab === "video"
                  ? "e.g. A drone shot flying over Accra at sunset"
                  : tab === "custom"
                    ? "e.g. Turn this into a wedding invitation flyer, gold and navy, include the text “Save the Date”"
                    : "e.g. A logo for a church anniversary, gold and navy, modern"
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
            />
          </div>
        )}

        {tab === "text-to-image" && (
          <label className="flex items-center gap-2 text-sm text-white/80">
            <input type="checkbox" checked={hq} onChange={(e) => setHq(e.target.checked)} />
            High quality (costs more credits)
          </label>
        )}

        {tab === "video" && (
          <div>
            <label className="text-sm font-medium text-white/80">Length</label>
            <select
              value={videoLength}
              onChange={(e) => setVideoLength(e.target.value as typeof videoLength)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
            >
              <option value="video_short">Short (~5s)</option>
              <option value="video_medium">Medium (~10s)</option>
              <option value="video_long">Long (~20s)</option>
            </select>
          </div>
        )}

        {(tab === "variation" || tab === "enhance" || tab === "custom" || tab === "video") && (
          <div>
            <label className="text-sm font-medium text-white/80">
              {tab === "video"
                ? "Source image (optional, for image-to-video)"
                : tab === "custom"
                  ? "Upload your photo or logo"
                  : "Upload image"}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setSourceFile(e.target.files?.[0] ?? null)}
              className="mt-1 w-full text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:text-white"
            />
          </div>
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
          <span className="text-white/60">
            Balance: <strong className="text-white">{balance}</strong> → after: <strong className="text-white">{Math.max(balance - cost, 0)}</strong>
          </span>
          {!canAfford && (
            <Link href="/credits" className="text-brand-blue-400 hover:underline">Buy credits →</Link>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || !canAfford}
          className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? "Generating…" : `Generate for ${cost} credits`}
        </button>
      </form>

      {results && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {results.map((img) => (
            <div key={img.path} className="card-surface rounded-xl p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.dataUrl} alt="Generated" className="w-full rounded-lg" />
              <a
                href={img.dataUrl}
                download={img.path.split("/").pop()}
                className="mt-3 block rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-center text-sm font-semibold text-white"
              >
                Download
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
