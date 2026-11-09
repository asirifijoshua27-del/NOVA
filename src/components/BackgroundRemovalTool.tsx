"use client";

import { useState } from "react";

export default function BackgroundRemovalTool() {
  const [file, setFile] = useState<File | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRemove() {
    if (!file) {
      setError("Choose an image first.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      // Loaded on demand — this pulls in a WASM model, so it's kept out of
      // the page's initial bundle. Runs fully client-side: the image never
      // leaves the browser, which is why this tool costs no credits at all.
      const { removeBackground } = await import("@imgly/background-removal");
      const blob = await removeBackground(file);
      setResultUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the background.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-surface mt-8 rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Background Removal</h2>
        <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">Free</span>
      </div>
      <p className="mt-1 text-xs text-white/50">
        Runs entirely in your browser — your image is never uploaded, so this never costs credits.
      </p>

      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          setResultUrl(null);
        }}
        className="mt-4 w-full text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:text-white"
      />

      <button
        type="button"
        onClick={handleRemove}
        disabled={!file || loading}
        className="mt-4 w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {loading ? "Removing background… (first use downloads a model, ~30s)" : "Remove background"}
      </button>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      {resultUrl && (
        <div className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resultUrl}
            alt="Background removed"
            className="w-full rounded-lg"
            style={{ background: "repeating-conic-gradient(#2a2a2a 0% 25%, #1a1a1a 0% 50%) 50% / 20px 20px" }}
          />
          <a
            href={resultUrl}
            download="background-removed.png"
            className="mt-3 block rounded-full border border-white/20 px-4 py-2 text-center text-sm font-semibold hover:bg-white/10"
          >
            Download
          </a>
        </div>
      )}
    </div>
  );
}
