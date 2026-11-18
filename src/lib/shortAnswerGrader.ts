import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — never import this file from a Client Component.
//
// A separate Gemini call from shortAnswerGenerator.ts on purpose: generating
// a question and grading a student's free-text answer to it are different
// capabilities (and different prompts) even though both use the same model.

export function isShortAnswerGradingConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const GRADE_SYSTEM_PROMPT =
  "You grade a student's short-answer response for a study app. You will be " +
  "given the source text the question was drawn from, the question, a model " +
  "answer, and the student's own answer. Score strictly based on whether the " +
  "student's answer captures the same substance as the model answer AND is " +
  "actually supported by the source text — never award credit for content " +
  "that sounds plausible but isn't in the source text, and never penalize " +
  "the student for phrasing it differently than the model answer if the " +
  "substance is the same. Give a score from 0 to 100 (100 = fully correct, " +
  "0 = entirely wrong or blank) and brief feedback (1-2 sentences, direct " +
  "and specific about what was right or missing). Respond with ONLY a JSON " +
  'object, no markdown code fences, no commentary, matching exactly this ' +
  'shape: {"score": 0, "feedback": "string"}.';

export type ShortAnswerGrade = {
  score: number;
  feedback: string;
};

function parseGradeResponse(raw: string): ShortAnswerGrade {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("The AI didn't return a valid grade. Please try again.");
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof (parsed as Record<string, unknown>).score !== "number" ||
    typeof (parsed as Record<string, unknown>).feedback !== "string"
  ) {
    throw new Error("The AI didn't return a valid grade. Please try again.");
  }

  const score = Math.max(0, Math.min(100, (parsed as { score: number }).score));
  const feedback = (parsed as { feedback: string }).feedback.trim();
  return { score, feedback };
}

export async function gradeShortAnswer(
  sourceText: string,
  question: string,
  modelAnswer: string,
  studentAnswer: string
): Promise<ShortAnswerGrade> {
  const prompt =
    `Source text:\n"""\n${sourceText}\n"""\n\n` +
    `Question: ${question}\n\n` +
    `Model answer: ${modelAnswer}\n\n` +
    `Student's answer: ${studentAnswer || "(left blank)"}`;

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: { systemInstruction: GRADE_SYSTEM_PROMPT },
  });

  return parseGradeResponse(response.text ?? "");
}
