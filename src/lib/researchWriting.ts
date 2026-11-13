import "server-only";
import { GoogleGenAI } from "@google/genai";
import type { ResearchProject, ResearchSource } from "./research";

// Server-only — never import this file from a Client Component.
//
// Separate from ai.ts for the same reason documentIntelligence.ts/
// lectureIntelligence.ts/quizGenerator.ts are — a distinct, longer prompt
// shape. Reuses the same free model (gemini-3.1-flash-lite) — plain text
// generation, already confirmed free, so unlike Phase B's web search this
// needed no new live cost verification.
//
// The model NEVER writes citation details itself — it only cites given
// sources by the bracket number it was given (e.g. [1], [2]), and the real
// citation formatting is done by src/lib/citations.ts from the sources'
// actually-stored fields. This removes the model's only opportunity to
// invent an author, year, or publisher.

export function isResearchWritingConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const SYSTEM_PROMPT =
  "You write academic research drafts for students, from their own project details and a " +
  "numbered list of real sources they've saved. Rules: " +
  "1. Cite a source ONLY by writing its bracket number exactly as given to you (e.g. [1], " +
  "[2]) right after the claim it supports — never invent a number that wasn't given to " +
  "you, and never write an author name, year, or any other citation detail yourself. " +
  "2. Do NOT invent facts, statistics, studies, or quotes that aren't actually in the " +
  "given sources or the student's own project details. " +
  "3. If the given sources don't cover part of the assignment, say so plainly in the " +
  "draft (e.g. \"Further sources are needed on...\") rather than inventing content to " +
  "fill the gap. " +
  "4. Write in a clear academic tone matching the stated academic level, and follow any " +
  "formatting or lecturer instructions given. " +
  "5. Do NOT write a references or bibliography section yourself — one is generated " +
  "separately from the real saved sources. " +
  "6. Structure the draft with Markdown headings (## Introduction, ## [a relevant body " +
  "section], ## Conclusion, etc.) suited to the assignment, and use **bold** sparingly " +
  "for genuinely key terms. Output only the draft body text.";

function describeLength(project: ResearchProject): string {
  if (project.required_word_count) return `${project.required_word_count} words`;
  if (project.required_page_count) return `${project.required_page_count} pages`;
  return "not specified — write a reasonably complete draft covering the assignment";
}

export async function draftResearchText({
  project,
  sources,
}: {
  project: ResearchProject;
  sources: ResearchSource[];
}): Promise<string> {
  const sourceList = sources
    .map((s, i) => `[${i + 1}] ${s.title}\n${s.snippet ?? "(no snippet available)"}`)
    .join("\n\n");

  const prompt = `Project details:
Title: ${project.title}
Topic: ${project.topic ?? "(not given)"}
Assignment question: ${project.assignment_question ?? "(not given)"}
Subject: ${project.subject ?? "(not given)"}
Academic level: ${project.academic_level ?? "(not given)"}
Objectives: ${project.objectives ?? "(not given)"}
Target length: ${describeLength(project)}
Formatting instructions: ${project.formatting_instructions ?? "(none)"}
Lecturer's instructions: ${project.lecturer_instructions ?? "(none)"}

Numbered sources you may cite (cite ONLY these, using their number in brackets):
${sourceList || "(no sources provided yet — write only from the project's own details above, and note in the draft that sources still need to be added)"}

Write the research draft now.`;

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: { systemInstruction: SYSTEM_PROMPT, maxOutputTokens: 8192 },
  });

  return (response.text ?? "").trim();
}
