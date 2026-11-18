"use client";

import { useEffect, useRef, useState } from "react";
import type { LectureChatMessage } from "@/lib/learning";

type Message = { role: "user" | "assistant"; content: string };

export default function LectureChat({ lectureId }: { lectureId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/learning/lectures/${lectureId}/chat`);
        const data = await res.json();
        if (cancelled) return;
        const loaded: Message[] = (data.messages ?? []).map((m: LectureChatMessage) => ({ role: m.role, content: m.content }));
        setMessages(loaded);
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();
    return () => { cancelled = true; };
  }, [lectureId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    setMessages((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setInput("");
    setSending(true);
    setError("");

    try {
      const res = await fetch(`/api/learning/lectures/${lectureId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not reach the AI. Please try again.");
        setMessages((m) => m.slice(0, -1));
        setSending(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.delta) {
            setMessages((m) => {
              const next = [...m];
              next[next.length - 1] = { role: "assistant", content: next[next.length - 1].content + event.delta };
              return next;
            });
          } else if (event.error) {
            setError(event.error);
          }
        }
      }
    } catch {
      setError("Could not reach the AI. Please try again.");
    }
    setSending(false);
  }

  return (
    <div>
      <div ref={scrollRef} className="card-surface flex h-[28rem] flex-col overflow-y-auto rounded-2xl p-4">
        {loadingHistory ? (
          <p className="text-sm text-white/40">Loading conversation…</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-white/40">Ask me anything about this lecture.</p>
        ) : (
          <div className="space-y-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap ${
                  m.role === "user" ? "ml-auto bg-brand-blue-500/30 text-white" : "bg-white/10 text-white/85"
                }`}
              >
                {m.content || (sending && i === messages.length - 1 ? "…" : "")}
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="mt-3 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this lecture…"
          maxLength={2000}
          aria-label="Your question"
          disabled={sending || loadingHistory}
          className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || loadingHistory}
          className="rounded-lg bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          Send
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}
