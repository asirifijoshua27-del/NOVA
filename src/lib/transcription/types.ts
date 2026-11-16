// The one interface every transcription call in this app goes through.
// Today only geminiProvider.ts implements it (free, zero signup, already
// live-verified this session). A dedicated ASR provider (Groq/AssemblyAI/
// Deepgram — true word-level timestamps, real speaker diarization) can be
// added later as its own file implementing this same interface, swapped in
// at getTranscriptionProvider() in index.ts, without touching any caller.

export type TranscriptionSegment = {
  startSeconds: number;
  endSeconds: number;
  text: string;
  // Only ever set by a provider that does real diarization (none does yet) —
  // never invented from the free Gemini pipeline's own prompting.
  speaker?: string;
};

export type TranscriptionResult = {
  text: string;
  segments: TranscriptionSegment[];
  language: string | null;
  // Honest caveats surfaced up to the UI — e.g. "timestamps are AI estimates,
  // not frame-accurate" — never silently dropped or presented as more
  // precise than the provider actually guarantees.
  warnings: string[];
};

export interface TranscriptionProvider {
  transcribe(bytes: Buffer, mimeType: string): Promise<TranscriptionResult>;
}
