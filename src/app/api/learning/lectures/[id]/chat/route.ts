import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { buildLectureChatSystemPrompt, generateChatReplyStream, type ChatMessage } from "@/lib/ai";
import type { LectureChatMessage, LectureRecording, LectureTranscriptSegment } from "@/lib/learning";

const MAX_HISTORY = 20;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: lecture } = await supabase.from("lecture_recordings").select("customer_id").eq("id", id).single<Pick<LectureRecording, "customer_id">>();
  if (!lecture || lecture.customer_id !== user.id) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  const { data: messages } = await supabase
    .from("lecture_chat_messages")
    .select("*")
    .eq("lecture_id", id)
    .order("created_at", { ascending: true })
    .returns<LectureChatMessage[]>();

  return NextResponse.json({ messages: messages ?? [] });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: lecture } = await supabase.from("lecture_recordings").select("*").eq("id", id).single<LectureRecording>();
  if (!lecture || lecture.customer_id !== user.id) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }
  if (lecture.status !== "ready" || !lecture.transcript) {
    return NextResponse.json({ error: "This recording isn't transcribed yet." }, { status: 409 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Message can't be empty." }, { status: 400 });
  }
  if (message.length > 2000) {
    return NextResponse.json({ error: "Message is too long." }, { status: 400 });
  }

  // Persist the student's own message immediately, before generation, so the
  // question is never lost even if the model call below fails.
  const { error: insertUserErr } = await supabase
    .from("lecture_chat_messages")
    .insert({ lecture_id: id, customer_id: user.id, role: "user", content: message });
  if (insertUserErr) {
    console.error(`Could not persist chat message for lecture ${id}:`, insertUserErr.message);
    return NextResponse.json({ error: "Could not send your message. Please try again." }, { status: 500 });
  }

  const { data: priorMessages } = await supabase
    .from("lecture_chat_messages")
    .select("role, content")
    .eq("lecture_id", id)
    .order("created_at", { ascending: true })
    .returns<Pick<LectureChatMessage, "role" | "content">[]>();

  const history: ChatMessage[] = (priorMessages ?? []).slice(-MAX_HISTORY).map((m) => ({ role: m.role, content: m.content }));

  const { data: segmentRows } = await supabase
    .from("lecture_transcript_segments")
    .select("start_seconds, text, speaker")
    .eq("lecture_id", id)
    .order("segment_index", { ascending: true })
    .returns<Pick<LectureTranscriptSegment, "start_seconds" | "text" | "speaker">[]>();

  const segments = (segmentRows ?? []).map((s) => ({ startSeconds: s.start_seconds, text: s.text, speaker: s.speaker }));
  const systemPrompt = buildLectureChatSystemPrompt(lecture.file_name, segments, lecture.transcript);

  let stream: AsyncGenerator<{ text: string }>;
  try {
    stream = await generateChatReplyStream(systemPrompt, history);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not reach the AI.";
    console.error(`Lecture chat generation failed for lecture ${id}:`, message);
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const body2 = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        for await (const chunk of stream) {
          full += chunk.text;
          controller.enqueue(encoder.encode(JSON.stringify({ delta: chunk.text }) + "\n"));
        }
        if (full.trim()) {
          await supabase.from("lecture_chat_messages").insert({ lecture_id: id, customer_id: user.id, role: "assistant", content: full.trim() });
        }
        controller.enqueue(encoder.encode(JSON.stringify({ done: true }) + "\n"));
      } catch (err) {
        const message = err instanceof Error ? err.message : "The AI stopped responding mid-reply.";
        console.error(`Lecture chat stream failed for lecture ${id}:`, message);
        controller.enqueue(encoder.encode(JSON.stringify({ error: message }) + "\n"));
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(body2, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } });
}
