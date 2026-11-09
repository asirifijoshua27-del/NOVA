import { NextResponse } from "next/server";
import { generateChatReply, isAiConfigured, type ChatMessage } from "@/lib/ai";
import { buildChatSystemPrompt, getFallbackReply } from "@/lib/chatFallback";

const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY = 8;

// Public, unauthenticated endpoint (it's a site-wide support widget) — so it
// needs its own abuse guard rather than relying on a login check like the
// other AI endpoints. A simple in-memory per-IP window is enough for a
// single small-business deployment; it resets on every server restart and
// isn't shared across multiple server instances, which is a known
// limitation worth revisiting if this ever runs behind a load balancer.
const RATE_LIMIT = 15;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const message = String(body.message ?? "").trim();
  const historyInput = Array.isArray(body.history) ? body.history : [];

  if (!message) {
    return NextResponse.json({ error: "Message is empty." }, { status: 400 });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: "Message is too long." }, { status: 400 });
  }

  if (!isAiConfigured() || isRateLimited(ip)) {
    return NextResponse.json({ ...getFallbackReply(message), source: "fallback" });
  }

  const history: ChatMessage[] = historyInput
    .slice(-MAX_HISTORY)
    .filter((m): m is ChatMessage => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .concat([{ role: "user", content: message }]);

  try {
    const text = await generateChatReply(buildChatSystemPrompt(), history);
    if (!text) throw new Error("empty response");
    return NextResponse.json({ text, source: "ai" });
  } catch (err) {
    console.error("AI chat failed, using fallback:", err);
    return NextResponse.json({ ...getFallbackReply(message), source: "fallback" });
  }
}
