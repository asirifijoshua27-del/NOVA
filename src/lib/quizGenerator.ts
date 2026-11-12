import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — never import this file from a Client Component.
//
// Separate from ai.ts because this needs STRUCTURED output (several
// questions, each with options and a correct index), not a single string —
// same reason documentIntelligence.ts/lectureIntelligence.ts are their own
// files rather than more exports on ai.ts. Reuses the same free model.

export function isQuizGenerationConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const QUIZ_SYSTEM_PROMPT =
  "You write short multiple-choice quizzes to help students study. Given a " +
  "piece of text, write 4-6 questions testing understanding of it. ONLY use " +
  "facts actually stated in the text — never invent details, numbers, or " +
  "topics not present in it. Each question has exactly 4 answer options with " +
  "exactly one correct. Respond with ONLY a JSON array, no markdown code " +
  "fences, no commentary, matching exactly this shape: " +
  '[{"question": "string", "options": ["string", "string", "string", "string"], "correctIndex": 0}]. ' +
  "If the text is too short or unclear to write a meaningful quiz from, " +
  'respond with exactly: [].';

export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
};

function parseQuizResponse(raw: string): QuizQuestion[] {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("The AI didn't return a valid quiz. Please try again.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("The AI didn't return a valid quiz. Please try again.");
  }

  const questions: QuizQuestion[] = [];
  for (const item of parsed) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).question === "string" &&
      Array.isArray((item as Record<string, unknown>).options) &&
      (item as { options: unknown[] }).options.length === 4 &&
      (item as { options: unknown[] }).options.every((o) => typeof o === "string") &&
      typeof (item as Record<string, unknown>).correctIndex === "number" &&
      (item as { correctIndex: number }).correctIndex >= 0 &&
      (item as { correctIndex: number }).correctIndex <= 3
    ) {
      questions.push(item as QuizQuestion);
    }
  }

  if (questions.length === 0) {
    throw new Error("Couldn't generate a quiz from this text — it may be too short or unclear.");
  }

  return questions;
}

export async function generateQuiz(sourceText: string): Promise<QuizQuestion[]> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: sourceText,
    config: { systemInstruction: QUIZ_SYSTEM_PROMPT },
  });

  return parseQuizResponse(response.text ?? "");
}
