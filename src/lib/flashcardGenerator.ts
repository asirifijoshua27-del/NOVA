import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — never import this file from a Client Component.
//
// Mirrors quizGenerator.ts: generic, ephemeral (never persisted — regenerated
// fresh on request, same as the quiz), same free model.

export function isFlashcardGenerationConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const FLASHCARD_SYSTEM_PROMPT =
  "You write flashcards to help students memorize and review material. Given " +
  "a piece of text, write 6-10 flashcards covering its key facts, terms, and " +
  "concepts. ONLY use what the text actually says — never invent facts, " +
  "terms, or topics not present in it. Each flashcard has a short 'front' " +
  "(a term or question) and a 'back' (its definition or answer). Respond " +
  "with ONLY a JSON array, no markdown code fences, no commentary, matching " +
  'exactly this shape: [{"front": "string", "back": "string"}]. If the text ' +
  "is too short or unclear to write meaningful flashcards from, respond with " +
  "exactly: [].";

export type Flashcard = {
  front: string;
  back: string;
};

function parseFlashcardResponse(raw: string): Flashcard[] {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("The AI didn't return valid flashcards. Please try again.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("The AI didn't return valid flashcards. Please try again.");
  }

  const cards: Flashcard[] = [];
  for (const item of parsed) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).front === "string" &&
      typeof (item as Record<string, unknown>).back === "string" &&
      (item as { front: string }).front.trim() &&
      (item as { back: string }).back.trim()
    ) {
      cards.push(item as Flashcard);
    }
  }

  if (cards.length === 0) {
    throw new Error("Couldn't generate flashcards from this text — it may be too short or unclear.");
  }

  return cards;
}

export async function generateFlashcards(sourceText: string): Promise<Flashcard[]> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: sourceText,
    config: { systemInstruction: FLASHCARD_SYSTEM_PROMPT },
  });

  return parseFlashcardResponse(response.text ?? "");
}
