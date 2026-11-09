import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { generateAssistText, isAiConfigured, type AiTask } from "@/lib/ai";

const VALID_TASKS: AiTask[] = ["expand-brief", "product-description", "cv-summary", "cv-bullets"];
const MAX_INPUT_LENGTH = 1000;

export async function POST(request: Request) {
  if (!isAiConfigured()) {
    return NextResponse.json({ error: "AI features are not configured yet." }, { status: 503 });
  }

  // Requires a signed-in account (customer or admin) — not a sensitive
  // check, just enough to keep this endpoint from being hit anonymously
  // and running up API usage.
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to use AI assist." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const task = String(body.task ?? "");
  const input = String(body.input ?? "").trim();

  if (!VALID_TASKS.includes(task as AiTask)) {
    return NextResponse.json({ error: "Unknown task." }, { status: 400 });
  }
  if (!input) {
    return NextResponse.json({ error: "Please provide some input first." }, { status: 400 });
  }
  if (input.length > MAX_INPUT_LENGTH) {
    return NextResponse.json({ error: "Input is too long." }, { status: 400 });
  }

  try {
    const text = await generateAssistText(task as AiTask, input);
    if (!text) {
      return NextResponse.json({ error: "AI didn't return a result. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ text });
  } catch (err) {
    console.error("AI assist failed:", err);
    return NextResponse.json({ error: "AI assist is temporarily unavailable. Please try again shortly." }, { status: 502 });
  }
}
