import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — never import this file from a Client Component.
//
// Uses the SAME model as src/lib/ai.ts (gemini-3.1-flash-lite), live-verified
// this session: document/image UNDERSTANDING (input) succeeds with zero
// billing/quota error against the real configured key — a different
// capability from image GENERATION (src/lib/imageGeneration.ts), which does
// require Google Cloud Billing. So this feature needs no *_ENABLED flag and
// no credit-wallet cost — it costs nothing to run.

export function isDocumentIntelligenceConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const MODEL = "gemini-3.1-flash-lite";

const EXTRACT_SYSTEM_PROMPT =
  "You transcribe documents. Given an image or PDF, output ONLY the text content " +
  "you can actually read in it, transcribed as plain text, preserving its structure " +
  "(paragraphs, lists, line breaks) where sensible. Do not summarize, interpret, " +
  "translate, or add any commentary, headings, or notes of your own. If the " +
  "document is blank, unreadable, or contains no text, output exactly: " +
  "[No readable text found in this document].";

export async function extractDocumentText(bytes: Buffer, mimeType: string): Promise<string> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: "Transcribe this document." },
          { inlineData: { mimeType, data: bytes.toString("base64") } },
        ],
      },
    ],
    config: { systemInstruction: EXTRACT_SYSTEM_PROMPT },
  });

  return (response.text ?? "").trim();
}

const ASK_SYSTEM_PROMPT =
  "You answer questions about ONE document, using only the document text the " +
  "user gives you. Answer strictly from that text — never invent, assume, or " +
  "bring in outside knowledge. If the answer genuinely isn't in the document, " +
  "say so plainly (e.g. \"That isn't in this document.\") rather than guessing. " +
  "Keep answers short and direct.";

export async function answerDocumentQuestion(documentText: string, question: string): Promise<string> {
  const prompt = `Document text:\n"""\n${documentText}\n"""\n\nQuestion: ${question}`;

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: { systemInstruction: ASK_SYSTEM_PROMPT },
  });

  return (response.text ?? "").trim();
}
