import "server-only";
import { GoogleGenAI } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";

// Server-only, same "own isConfigured() + own client" convention as every
// sibling AI-feature file (documentIntelligence.ts, lectureIntelligence.ts).

export function isEmbeddingsConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const EMBEDDING_MODEL = "gemini-embedding-001";
const MAX_INPUT_CHARS = 40000; // same "cap a pathological input" judgment as quizGenerator.ts's 20,000-char cap

export type SourceType = "document" | "note" | "lecture";

// Pure, paragraph-aware splitting with a small overlap for continuity across
// chunk boundaries — no AI needed for this step, it's deterministic.
export function chunkText(text: string, { chunkSize = 800, overlap = 100 } = {}): string[] {
  const trimmed = text.trim().slice(0, MAX_INPUT_CHARS);
  if (!trimmed) return [];

  const paragraphs = trimmed.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    if (current && current.length + paragraph.length + 1 > chunkSize) {
      chunks.push(current);
      current = current.slice(Math.max(0, current.length - overlap));
    }
    current = current ? `${current}\n\n${paragraph}` : paragraph;

    while (current.length > chunkSize) {
      chunks.push(current.slice(0, chunkSize));
      current = current.slice(chunkSize - overlap);
    }
  }
  if (current.trim()) chunks.push(current);

  return chunks;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const response = await getClient().models.embedContent({
    model: EMBEDDING_MODEL,
    contents: texts,
  });
  return (response.embeddings ?? []).map((e) => e.values ?? []);
}

// The one function every write path (document/lecture ingest, note save)
// calls — deletes this source's existing chunks, chunks the text, embeds
// the whole batch in one call, inserts the new rows.
export async function reindexContent({
  supabase,
  customerId,
  sourceType,
  sourceId,
  sourceTitle,
  text,
}: {
  supabase: SupabaseClient;
  customerId: string;
  sourceType: SourceType;
  sourceId: string;
  sourceTitle: string;
  text: string;
}): Promise<void> {
  await supabase.from("content_chunks").delete().eq("source_type", sourceType).eq("source_id", sourceId);

  const chunks = chunkText(text);
  if (chunks.length === 0) return;

  const embeddings = await embedTexts(chunks);
  const rows = chunks.map((content, i) => ({
    customer_id: customerId,
    source_type: sourceType,
    source_id: sourceId,
    source_title: sourceTitle,
    chunk_index: i,
    content,
    embedding: `[${embeddings[i].join(",")}]`,
  }));

  await supabase.from("content_chunks").insert(rows);
}
