import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — never import this file from a Client Component.
//
// Uses the SAME model as src/lib/ai.ts and src/lib/documentIntelligence.ts
// (gemini-3.1-flash-lite), live-verified this session: a real spoken
// sentence (generated locally with Windows' own text-to-speech, zero cost)
// was transcribed character-for-character correctly, with zero billing/
// quota error — so this needs no *_ENABLED flag and no credit-wallet cost.

export function isLectureIntelligenceConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const TRANSCRIBE_SYSTEM_PROMPT =
  "You transcribe spoken audio. Given an audio clip, output ONLY the words " +
  "actually spoken, transcribed as plain text. Do not summarize, interpret, " +
  "translate, or add any commentary, headings, or notes of your own. If " +
  "there is no intelligible speech in the audio, output exactly: " +
  "[No speech detected in this recording].";

export async function transcribeAudio(bytes: Buffer, mimeType: string): Promise<string> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: "Transcribe the speech in this audio." },
          { inlineData: { mimeType, data: bytes.toString("base64") } },
        ],
      },
    ],
    config: { systemInstruction: TRANSCRIBE_SYSTEM_PROMPT },
  });

  return (response.text ?? "").trim();
}
