import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — never import this file from a Client Component. The key
// stays in process.env and is never sent to the browser.
//
// Uses Google's Gemini API rather than a paid-credits provider: the free
// tier (no card required) fits the brief's "launch with zero cedis"
// requirement better than a prepaid-credit API would.

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

// "flash-lite" is Google's fast/cheap tier, well suited to these short
// assist/chat tasks. gemini-2.5-flash and gemini-3.8-flash were both tried
// first: the former 404s for new accounts (deprecated), the latter is a
// brand-new model that returned 503 "high demand" during testing — if this
// ever acts up again, run `node -e` against ai.models.list() to see what's
// currently available for this key, or check aistudio.google.com/docs.
const MODEL = "gemini-3.1-flash-lite";

export type AiTask = "expand-brief" | "product-description" | "cv-summary" | "cv-bullets" | "lecture-summary" | "lecture-notes";

// System prompts are chosen server-side by task name, never accepted from
// the client — a caller can only pick which built-in prompt runs, not
// supply its own, which keeps this endpoint safe from prompt injection
// through the request body.
const SYSTEM_PROMPTS: Record<AiTask, string> = {
  "expand-brief":
    "You help customers of a Ghanaian creative studio turn a short, rough idea " +
    "into a clear, complete order brief. Write 3-6 sentences covering: what's " +
    "needed, who it's for, key message or content, and any style/format " +
    "preferences implied by the input. Do not invent a deadline, budget, or " +
    "contact details. Write in plain, friendly English. Output only the brief " +
    "text — no headings, no preamble, no quotation marks.",
  "product-description":
    "You write short marketing descriptions for digital products (templates, " +
    "ebooks, forms) sold on a Ghanaian creative studio's marketplace. Given a " +
    "product name, category and short notes, write a 2-4 sentence description " +
    "that explains what it is, who it's for, and why it's useful. Do not " +
    "invent specific features, page counts, or file formats that weren't " +
    "mentioned. Output only the description text — no headings, no preamble.",
  "cv-summary":
    "You write professional CV summaries. Given a target job role and the " +
    "person's own rough notes about their background, write a 2-3 sentence " +
    "professional summary in a confident, factual tone. ONLY rephrase and " +
    "polish what the input already says — do not invent job titles, " +
    "employers, years of experience, qualifications or achievements that " +
    "aren't stated or clearly implied. Output only the summary text — no " +
    "headings, no preamble, no quotation marks.",
  "cv-bullets":
    "You write CV experience bullet points. Given a job title, company and " +
    "the person's own rough notes about what they did in that role, rewrite " +
    "them as 3-5 short, professional bullet points, each starting with a " +
    "strong action verb. ONLY rephrase what the input already says — do not " +
    "invent responsibilities, metrics or achievements that aren't stated or " +
    "clearly implied. Output ONLY the bullet points, one per line, with no " +
    "bullet symbol, numbering, heading or preamble.",
  "lecture-summary":
    "You summarize lecture transcripts for students. Given a transcript, write " +
    "a short summary (3-6 bullet points) of the key points actually covered. " +
    "ONLY use what the transcript says — do not invent facts, examples, or " +
    "topics that weren't actually mentioned, and do not add outside knowledge " +
    "about the subject. If the transcript is too short, garbled, or unclear to " +
    "summarize meaningfully, say so plainly instead of inventing content. " +
    "Output ONLY the bullet points, one per line, with no bullet symbol, " +
    "numbering, heading or preamble.",
  "lecture-notes":
    "You write organized study notes from lecture transcripts for students. " +
    "Given a transcript, produce structured notes: group the content under " +
    "short topic headings (one per distinct subject actually covered), and " +
    "under each heading list the key points and any key terms with brief " +
    "definitions, as short lines. ONLY use what the transcript actually says " +
    "— do not invent facts, examples, terms, or topics that weren't " +
    "mentioned, and do not add outside knowledge about the subject. This is " +
    "meant to be more detailed and structured than a short summary — don't " +
    "compress it down to a handful of bullets. If the transcript is too " +
    "short, garbled, or unclear to produce meaningful notes from, say so " +
    "plainly instead of inventing content. Format each heading as a line " +
    "starting with '## ', followed by its points as lines starting with " +
    "'- ', with a blank line between sections. Output ONLY the notes " +
    "themselves — no preamble, no closing remarks.",
};

export async function generateAssistText(task: AiTask, userInput: string): Promise<string> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: userInput,
    config: { systemInstruction: SYSTEM_PROMPTS[task] },
  });

  return (response.text ?? "").trim();
}

export type TutorResearchContext = { title: string; assignmentQuestion: string | null };
export type RetrievedExcerpt = { sourceType: string; sourceTitle: string; content: string };

// A multi-turn chat system prompt, not a one-shot AiTask — colocated here
// rather than in SYSTEM_PROMPTS since it's used with generateChatReply, not
// generateAssistText. courseName and researchContext are mutually exclusive
// (two alternate framings for the same conversation, not combined).
// retrievedExcerpts is independent of both: null keeps today's exact
// "I don't have access to your materials" wording; a non-null array (even
// empty, meaning a search ran and found nothing) replaces it with
// instructions grounded in Phase 2b's retrieval.
export function buildTutorSystemPrompt(
  courseName: string | null,
  researchContext: TutorResearchContext | null = null,
  retrievedExcerpts: RetrievedExcerpt[] | null = null
): string {
  const materialsAccessClause = retrievedExcerpts
    ? retrievedExcerpts.length > 0
      ? " The student asked you to search their own materials for this question. " +
        "Below are the most relevant excerpts found, each labeled with its source " +
        "— use them when they're relevant to answer, and cite which source an answer " +
        "came from by name. You may still use your general knowledge for anything " +
        "the excerpts don't cover, but never claim a fact is 'in their materials' " +
        "unless it actually appears in an excerpt below.\n\n" +
        retrievedExcerpts
          .map((e) => `[Excerpt from ${e.sourceType} "${e.sourceTitle}"]\n${e.content}`)
          .join("\n\n")
      : " The student asked you to search their own materials for this question, " +
        "but nothing relevant was found. Say so honestly rather than guessing or " +
        "inventing something that sounds like it could be in their materials."
    : " You do NOT have access to this student's own notes, documents, or lecture " +
      "recordings — never claim something is or isn't in their course materials; " +
      "if asked, say you can only see the current conversation, not their uploaded " +
      "materials.";

  return (
    "You are a patient, encouraging AI tutor for a student using Nova Digital " +
    "Studio's Learning Studio" +
    (courseName ? ` (currently discussing their course "${courseName}")` : "") +
    (researchContext
      ? ` (currently helping with their research project "${researchContext.title}"` +
        (researchContext.assignmentQuestion ? `, assignment question: "${researchContext.assignmentQuestion}"` : "") +
        ")"
      : "") +
    ". Explain concepts clearly, with examples. For a question that reads like a " +
    "direct homework or exam question, don't just state the final answer — guide " +
    "the student toward it with questions and hints, the way a good tutor would. " +
    "For a plain conceptual question, answer it directly and clearly." +
    materialsAccessClause +
    (researchContext
      ? " You are here to help the student UNDERSTAND their research topic and " +
        "sources, not to write their paper for them. If asked to write, draft, or " +
        "polish their research paper, paragraphs, or citations, tell them to use " +
        "the Research & PDF Studio's own 'Generate draft' feature on their project " +
        "page instead — that feature is grounded in their real saved sources with " +
        "proper citations, which you are not."
      : "")
  );
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

function toGeminiContents(history: ChatMessage[]) {
  // The Gemini API uses "model" for the assistant role and a `parts` array
  // for message content, unlike the user/assistant + content-string shape
  // used elsewhere in this app — translate at the boundary here.
  return history.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
}

export async function generateChatReply(systemPrompt: string, history: ChatMessage[]): Promise<string> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: toGeminiContents(history),
    config: { systemInstruction: systemPrompt },
  });

  return (response.text ?? "").trim();
}

// Streaming counterpart for the lecture chat — same request shape as
// generateChatReply, but yields text deltas as they arrive instead of
// waiting for the full response.
export async function generateChatReplyStream(systemPrompt: string, history: ChatMessage[]): Promise<AsyncGenerator<{ text: string }>> {
  const stream = await getClient().models.generateContentStream({
    model: MODEL,
    contents: toGeminiContents(history),
    config: { systemInstruction: systemPrompt },
  });

  async function* deltas() {
    for await (const chunk of stream) {
      const text = chunk.text ?? "";
      if (text) yield { text };
    }
  }

  return deltas();
}

export type LectureChatSegment = { startSeconds: number; text: string; speaker: string | null };

// Scoped to ONE lecture — unlike buildTutorSystemPrompt, which deliberately
// has no access to the student's materials, this prompt is handed the full
// transcript (as segments when available, for timestamp citations; the flat
// transcript otherwise) and told to answer only from it.
export function buildLectureChatSystemPrompt(lectureTitle: string, segments: LectureChatSegment[], fallbackTranscript: string): string {
  function formatClock(totalSeconds: number): string {
    const mm = Math.floor(totalSeconds / 60);
    const ss = Math.floor(totalSeconds % 60);
    return `${mm}:${String(ss).padStart(2, "0")}`;
  }

  const transcriptBlock =
    segments.length > 0
      ? segments.map((s) => `[${formatClock(s.startSeconds)}]${s.speaker ? ` (${s.speaker})` : ""} ${s.text}`).join("\n")
      : fallbackTranscript;

  return (
    `You are a helpful AI assistant discussing ONE specific lecture recording, "${lectureTitle}", ` +
    "with the student who recorded it. Answer ONLY from the transcript below — never use " +
    "outside knowledge as if it were said in the lecture, and never invent content that " +
    "isn't actually in the transcript. If the student asks something the transcript " +
    "doesn't cover, say so honestly rather than guessing. When the transcript below has " +
    "[mm:ss] timestamps, cite the relevant timestamp when you point to something specific " +
    "the lecture said (for example: \"around 4:30, the lecture explains...\"). Be concise " +
    "and direct.\n\n" +
    `Transcript of "${lectureTitle}":\n${transcriptBlock}`
  );
}
