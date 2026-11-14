import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import {
  buildTutorSystemPrompt,
  generateChatReply,
  isAiConfigured,
  type ChatMessage,
  type RetrievedExcerpt,
  type TutorResearchContext,
} from "@/lib/ai";
import { embedTexts, isEmbeddingsConfigured } from "@/lib/embeddings";

const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY = 8;

// Unlike /api/ai/chat (public, needs its own per-IP rate limit), this
// requires login — same guard as every other /api/learning/* route — so no
// separate abuse guard is needed here.
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isAiConfigured()) {
    return NextResponse.json({ error: "AI tutor isn't configured yet." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const message = String(body.message ?? "").trim();
  const historyInput = Array.isArray(body.history) ? body.history : [];
  const courseName = typeof body.courseName === "string" && body.courseName ? body.courseName : null;
  const researchContextInput = body.researchContext as Record<string, unknown> | undefined;
  const researchContext: TutorResearchContext | null =
    researchContextInput && typeof researchContextInput.title === "string"
      ? {
          title: researchContextInput.title,
          assignmentQuestion: typeof researchContextInput.assignmentQuestion === "string" ? researchContextInput.assignmentQuestion : null,
        }
      : null;

  const searchMaterials = body.searchMaterials === true;

  if (!message) {
    return NextResponse.json({ error: "Type a question first." }, { status: 400 });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: "Message is too long." }, { status: 400 });
  }

  const history: ChatMessage[] = historyInput
    .slice(-MAX_HISTORY)
    .filter((m): m is ChatMessage => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .concat([{ role: "user", content: message }]);

  let retrievedExcerpts: RetrievedExcerpt[] | null = null;
  if (searchMaterials && isEmbeddingsConfigured()) {
    try {
      const [queryEmbedding] = await embedTexts([message]);
      const supabase = await createClient();
      const { data: matches } = await supabase.rpc("match_content_chunks", {
        p_query_embedding: `[${queryEmbedding.join(",")}]`,
        p_match_count: 6,
      });
      retrievedExcerpts = (matches ?? []).map((m: { source_type: string; source_title: string; content: string }) => ({
        sourceType: m.source_type,
        sourceTitle: m.source_title,
        content: m.content,
      }));
    } catch (err) {
      console.error("Materials search failed, falling back to no-search tutor behavior:", err);
      retrievedExcerpts = null;
    }
  }

  try {
    const text = await generateChatReply(buildTutorSystemPrompt(courseName, researchContext, retrievedExcerpts), history);
    if (!text) {
      return NextResponse.json({ error: "The tutor didn't return a reply. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ text });
  } catch (err) {
    console.error("AI tutor failed:", err);
    return NextResponse.json({ error: "The tutor is temporarily unavailable. Please try again shortly." }, { status: 502 });
  }
}
