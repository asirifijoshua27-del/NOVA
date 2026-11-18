import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — never import this file from a Client Component.
//
// Mirrors quizGenerator.ts: generic, ephemeral — questions are regenerated
// fresh on request, never persisted (grading them is a separate concern,
// see shortAnswerGrader.ts).

export function isShortAnswerGenerationConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const SHORT_ANSWER_SYSTEM_PROMPT =
  "You write short-answer practice questions to help students study. Given a " +
  "piece of text, write 4-6 open-ended questions (not multiple-choice) " +
  "testing understanding of it, each with a concise model answer (1-3 " +
  "sentences). ONLY use what the text actually says — never invent facts, " +
  "examples, or topics not present in it. Respond with ONLY a JSON array, " +
  "no markdown code fences, no commentary, matching exactly this shape: " +
  '[{"question": "string", "modelAnswer": "string"}]. If the text is too ' +
  "short or unclear to write meaningful questions from, respond with " +
  "exactly: [].";

export type ShortAnswerQuestion = {
  question: string;
  modelAnswer: string;
};

function parseShortAnswerResponse(raw: string): ShortAnswerQuestion[] {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("The AI didn't return valid questions. Please try again.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("The AI didn't return valid questions. Please try again.");
  }

  const questions: ShortAnswerQuestion[] = [];
  for (const item of parsed) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).question === "string" &&
      typeof (item as Record<string, unknown>).modelAnswer === "string" &&
      (item as { question: string }).question.trim() &&
      (item as { modelAnswer: string }).modelAnswer.trim()
    ) {
      questions.push(item as ShortAnswerQuestion);
    }
  }

  if (questions.length === 0) {
    throw new Error("Couldn't generate questions from this text — it may be too short or unclear.");
  }

  return questions;
}

export async function generateShortAnswerQuestions(sourceText: string): Promise<ShortAnswerQuestion[]> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: sourceText,
    config: { systemInstruction: SHORT_ANSWER_SYSTEM_PROMPT },
  });

  return parseShortAnswerResponse(response.text ?? "");
}
