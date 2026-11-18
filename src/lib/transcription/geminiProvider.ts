import { GoogleGenAI } from "@google/genai";
import type { TranscriptionProvider, TranscriptionResult, TranscriptionSegment } from "./types";

// Uses the Gemini File API (ai.files.upload/get/delete), NOT inline base64
// data — live-verified this session with a real multi-segment synthetic
// lecture: upload -> ACTIVE -> generateContent(fileData) -> accurate,
// well-aligned [mm:ss] segments -> delete, zero billing/quota error. This is
// what removes the old 20MB inline-data ceiling (File API: 2GB/file, free,
// same model/key already used everywhere else in this app). Uploaded files
// are a 48h processing scratch space, not persistent storage — Supabase
// Storage remains the permanent copy, and this provider deletes its own
// upload once done rather than relying on that expiry.
//
// Timestamps here are the model's own best-effort estimate from context, NOT
// frame-accurate ASR alignment. Segments MAY get a best-effort `speaker` tag
// when Gemini judges multiple voices plausible (Phase 2b) — this is still
// not real (voice-fingerprinting) diarization, just the model's own guess
// from context/tone, and is always paired with an honest warning line, never
// silently presented as more certain than it is.

export function isGeminiTranscriptionConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";
const NO_SPEECH_MARKER = "[No speech detected in this recording]";
const INAUDIBLE_MARKER = "[inaudible]";

function buildSystemPrompt(languageHint?: string): string {
  return `You transcribe spoken (or video) audio. Output ONLY the following, nothing else:
1. One line: "LANGUAGE: <language name>" — your best guess at the primary spoken language.
2. Then one line per segment, each formatted exactly as "[mm:ss] text", OR, only when you
   judge multiple distinct speakers are plausible, "[mm:ss] (Speaker 1) text" (increment
   the number per distinct voice you notice) — break into a new segment roughly every
   10-20 seconds of speech, at a natural pause, or whenever the speaker changes. Base
   [mm:ss] on your own best estimate of elapsed time from the start of the recording —
   this is an estimate, not frame-accurate, and the speaker tag is your own best guess
   from context/tone, not verified voice identification.
Rules:
- Transcribe the actual words spoken. Do not summarize, interpret, translate, or add
  commentary, headings, or notes of your own.
- Only add a (Speaker N) tag when you are reasonably confident multiple people are
  speaking — when in doubt, omit it rather than guess.
- If a short stretch is unclear or inaudible, write "${INAUDIBLE_MARKER}" for that
  segment's text instead of guessing what was said.
- If there is no intelligible speech anywhere in the recording, output exactly:
  LANGUAGE: unknown
  [00:00] ${NO_SPEECH_MARKER}${
    languageHint
      ? `\nThe speaker is likely using ${languageHint} — but transcribe what you actually hear if the recording turns out to be in a different language; never force words from the hinted language onto audio that doesn't match it.`
      : ""
  }`;
}

function parseTimestamp(mm: string, ss: string): number {
  return Number(mm) * 60 + Number(ss);
}

function parseResponse(raw: string): { language: string | null; segments: TranscriptionSegment[] } {
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  let language: string | null = null;
  const parsed: { start: number; text: string; speaker?: string }[] = [];

  for (const line of lines) {
    const langMatch = line.match(/^LANGUAGE:\s*(.+)$/i);
    if (langMatch) {
      const value = langMatch[1].trim();
      language = value.toLowerCase() === "unknown" ? null : value;
      continue;
    }
    // Optional "(Speaker N)" tag right after the timestamp — Gemini's own
    // best-effort guess, only present when it judged multiple voices likely.
    const segMatch = line.match(/^\[(\d{1,3}):(\d{2})\]\s*(?:\((Speaker\s*\d+)\)\s*)?(.*)$/i);
    if (segMatch) {
      parsed.push({
        start: parseTimestamp(segMatch[1], segMatch[2]),
        speaker: segMatch[3] ? segMatch[3].replace(/\s+/g, " ").trim() : undefined,
        text: segMatch[4].trim(),
      });
    }
  }

  const segments: TranscriptionSegment[] = parsed.map((seg, i) => ({
    startSeconds: seg.start,
    endSeconds: i + 1 < parsed.length ? parsed[i + 1].start : seg.start,
    text: seg.text,
    speaker: seg.speaker,
  }));

  return { language, segments };
}

async function transcribe(bytes: Buffer, mimeType: string, languageHint?: string): Promise<TranscriptionResult> {
  const ai = getClient();
  const uploaded = await ai.files.upload({
    file: new Blob([new Uint8Array(bytes)], { type: mimeType }),
    config: { mimeType },
  });

  let file = uploaded;
  let attempts = 0;
  while (file.state === "PROCESSING" && attempts < 30) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    file = await ai.files.get({ name: file.name! });
    attempts++;
  }

  try {
    if (file.state !== "ACTIVE") {
      throw new Error(`Uploaded file never became ready for transcription (state: ${file.state}).`);
    }

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { text: "Transcribe the speech in this recording." },
            { fileData: { fileUri: file.uri!, mimeType: file.mimeType ?? mimeType } },
          ],
        },
      ],
      config: { systemInstruction: buildSystemPrompt(languageHint) },
    });

    const raw = (response.text ?? "").trim();
    const { language, segments } = parseResponse(raw);

    const warnings = ["Timestamps are the AI's own best-effort estimate, not frame-accurate audio alignment."];

    const hasSpeakerTags = segments.some((s) => s.speaker);
    warnings.push(
      hasSpeakerTags
        ? "Speaker labels are the AI's own best-effort guess from context, not verified (voice-fingerprinting) diarization."
        : "Speaker turns are not identified — this provider has no real (voice-fingerprinting) diarization.",
    );

    const noSpeech = segments.length === 1 && segments[0].text === NO_SPEECH_MARKER;
    const text = noSpeech ? "" : segments.map((s) => s.text).filter((t) => t !== INAUDIBLE_MARKER).join(" ").trim();

    if (noSpeech) warnings.unshift("No intelligible speech was detected in this recording.");
    const inaudibleCount = segments.filter((s) => s.text === INAUDIBLE_MARKER).length;
    if (inaudibleCount > 0) warnings.unshift(`${inaudibleCount} segment(s) were flagged as inaudible and omitted from the transcript text.`);

    return { text, segments: noSpeech ? [] : segments, language, warnings };
  } finally {
    // Clean habit, not a correctness fix — uploaded files expire in 48h
    // regardless — but don't let a cleanup failure fail the whole job.
    try {
      await ai.files.delete({ name: file.name! });
    } catch {
      // ignore
    }
  }
}

export const geminiTranscriptionProvider: TranscriptionProvider = { transcribe };
