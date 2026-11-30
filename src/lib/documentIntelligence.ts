import "server-only";
import { GoogleGenAI } from "@google/genai";
import JSZip from "jszip";
import ExcelJS from "exceljs";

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

export const PPTX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
export const XLSX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

// PPTX slides are plain XML inside the zip (ppt/slides/slideN.xml) — a slide's
// text lives in <a:t> runs grouped into <a:p> paragraphs, so no OOXML parser
// is needed, just the zip reader to get at the XML.
async function extractPptxText(bytes: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const numOf = (n: string) => Number(n.match(/slide(\d+)\.xml$/)![1]);
      return numOf(a) - numOf(b);
    });

  if (slideFiles.length === 0) return "[No readable text found in this document].";

  const slideTexts = await Promise.all(
    slideFiles.map(async (name) => {
      const xml = await zip.files[name].async("string");
      const paragraphs = xml.match(/<a:p>[\s\S]*?<\/a:p>/g) ?? [];
      const lines = paragraphs
        .map((p) => {
          const runs = p.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) ?? [];
          return runs.map((r) => decodeXmlEntities(r.replace(/<a:t[^>]*>/, "").replace(/<\/a:t>/, ""))).join("");
        })
        .filter((line) => line.length > 0);
      return lines.join("\n");
    }),
  );

  return slideTexts
    .map((text, i) => `--- Slide ${i + 1} ---\n${text || "(no text on this slide)"}`)
    .join("\n\n")
    .trim();
}

async function extractXlsxText(bytes: Buffer): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  // exceljs's bundled types predate @types/node's generic Buffer<ArrayBufferLike>.
  await workbook.xlsx.load(bytes as unknown as Parameters<typeof workbook.xlsx.load>[0]);

  const sheetTexts = workbook.worksheets.map((sheet) => {
    const rows: string[] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const cells = (row.values as unknown[]).slice(1).map((v) => (v === null || v === undefined ? "" : String(v)));
      rows.push(cells.join(" | "));
    });
    return `--- Sheet: ${sheet.name} ---\n${rows.join("\n") || "(empty sheet)"}`;
  });

  return sheetTexts.join("\n\n").trim() || "[No readable text found in this document].";
}

const EXTRACT_SYSTEM_PROMPT =
  "You transcribe documents. Given an image or PDF, output ONLY the text content " +
  "you can actually read in it, transcribed as plain text, preserving its structure " +
  "(paragraphs, lists, line breaks) where sensible. Do not summarize, interpret, " +
  "translate, or add any commentary, headings, or notes of your own. If the " +
  "document is blank, unreadable, or contains no text, output exactly: " +
  "[No readable text found in this document].";

export async function extractDocumentText(bytes: Buffer, mimeType: string): Promise<string> {
  // PPTX/XLSX are already structured text, not scanned pages — parsed
  // directly rather than sent to Gemini, which only accepts PDF/image bytes
  // as inlineData.
  if (mimeType === PPTX_MIME_TYPE) return extractPptxText(bytes);
  if (mimeType === XLSX_MIME_TYPE) return extractXlsxText(bytes);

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
