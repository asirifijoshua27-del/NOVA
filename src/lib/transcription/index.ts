import "server-only";
import { geminiTranscriptionProvider, isGeminiTranscriptionConfigured } from "./geminiProvider";
import type { TranscriptionProvider } from "./types";

export type { TranscriptionProvider, TranscriptionResult, TranscriptionSegment } from "./types";

// The single switch point for swapping transcription providers later (e.g. a
// dedicated ASR provider with real word-level timestamps/diarization) — that
// would be its own approved phase (its own signup, its own live cost
// verification), not a change here plus a new file implementing
// TranscriptionProvider, with this function updated to return it.

export function isTranscriptionConfigured(): boolean {
  return isGeminiTranscriptionConfigured();
}

export function getTranscriptionProvider(): TranscriptionProvider {
  return geminiTranscriptionProvider;
}
