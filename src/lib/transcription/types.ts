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
  // Gemini's own best-effort guess at a speaker change ("Speaker 1" etc.),
  // set only when it judges multiple voices plausible — never real
  // (voice-fingerprinting) diarization. Always surfaced alongside the
  // TranscriptionResult.warnings line that says so, never silently
  // presented as more certain than it is.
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
  // languageHint: an optional student-supplied hint ("French", "Twi", ...),
  // used only on an explicit retranscribe request — never guessed up front.
  // The provider must still transcribe what it actually hears if the audio
  // doesn't match the hint, not force a mismatched language onto it.
  transcribe(bytes: Buffer, mimeType: string, languageHint?: string): Promise<TranscriptionResult>;
}
