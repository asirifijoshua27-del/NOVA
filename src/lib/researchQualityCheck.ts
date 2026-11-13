import "server-only";
import { GoogleGenAI } from "@google/genai";
import type { ResearchSource } from "./research";

// Server-only — never import this file from a Client Component.
//
// Split deliberately into two kinds of checks. Citation-marker validity and
// word count have a definite right answer, so they're plain code, not an AI
// call — the same reasoning that put citation *formatting* in citations.ts
// rather than the AI's hands in Phase C: asking an LLM to count things
// correctly is strictly worse than just counting them. Only the genuinely
// subjective checks (unsupported-sounding claims, structure) go to the AI,
// framed as suggestions, never a verdict.

export type QualityIssue = {
  category: "citation" | "length" | "claim" | "structure";
  severity: "info" | "warning";
  note: string;
};

export function checkCitationMarkers(draftMarkdown: string, sourceCount: number): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const seen = new Set<number>();
  for (const match of draftMarkdown.matchAll(/\[(\d+)\]/g)) {
    const n = Number(match[1]);
    if (n < 1 || n > sourceCount) seen.add(n);
  }
  for (const n of [...seen].sort((a, b) => a - b)) {
    issues.push({
      category: "citation",
      severity: "warning",
      note:
        sourceCount === 0
          ? `References [${n}] but no sources are saved for this project yet.`
          : `References [${n}], but you only have ${sourceCount} saved source${sourceCount === 1 ? "" : "s"}.`,
    });
  }
  return issues;
}

export function checkWordCount(draftMarkdown: string, requiredWordCount: number | null): QualityIssue[] {
  if (!requiredWordCount) return [];
  const wordCount = draftMarkdown.trim() ? draftMarkdown.trim().split(/\s+/).length : 0;
  const ratio = wordCount / requiredWordCount;
  if (ratio < 0.7) {
    return [{ category: "length", severity: "info", note: `Draft is ${wordCount} words, under your ${requiredWordCount}-word target.` }];
  }
  if (ratio > 1.5) {
    return [{ category: "length", severity: "info", note: `Draft is ${wordCount} words, well over your ${requiredWordCount}-word target.` }];
  }
  return [];
}

export function isQualityCheckAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const SEMANTIC_SYSTEM_PROMPT =
  "You review a student's research draft for two things only: (1) sentences that read " +
  "as factual or statistical claims with no nearby [n] citation marker, and (2) whether " +
  "the draft has a reasonably clear structure (an introduction and a conclusion-style " +
  "close). These are SUGGESTIONS for the student to review, never verdicts — you are " +
  "not confirming whether a claim is true or false, only noting that it looks " +
  "unsupported and worth a second look. Do not invent facts about the draft or the " +
  "sources. Respond with ONLY a JSON array, no markdown code fences, no commentary, " +
  'matching exactly this shape: [{"category": "claim" | "structure", "severity": ' +
  '"info" | "warning", "note": "string"}]. Keep each note to one short sentence. If ' +
  'there is nothing worth flagging, respond with exactly: [].';

function parseSemanticResponse(raw: string): QualityIssue[] {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const issues: QualityIssue[] = [];
  for (const item of parsed) {
    if (
      item &&
      typeof item === "object" &&
      ((item as Record<string, unknown>).category === "claim" || (item as Record<string, unknown>).category === "structure") &&
      ((item as Record<string, unknown>).severity === "info" || (item as Record<string, unknown>).severity === "warning") &&
      typeof (item as Record<string, unknown>).note === "string"
    ) {
      issues.push(item as QualityIssue);
    }
  }
  return issues;
}

export async function checkDraftSemantics(draftMarkdown: string, sources: ResearchSource[]): Promise<QualityIssue[]> {
  const sourceList = sources.map((s, i) => `[${i + 1}] ${s.title}`).join("\n") || "(no sources saved)";
  const prompt = `Saved sources:\n${sourceList}\n\nDraft:\n"""\n${draftMarkdown}\n"""`;

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: { systemInstruction: SEMANTIC_SYSTEM_PROMPT },
  });

  return parseSemanticResponse(response.text ?? "");
}
