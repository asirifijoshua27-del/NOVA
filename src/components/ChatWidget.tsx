"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getFallbackReply } from "@/lib/chatFallback";

type Message = { role: "user" | "assistant"; content: string };

const DISMISS_KEY = "nova-chat-dismissed";

export default function ChatWidget({ aiEnabled }: { aiEnabled: boolean }) {
  const pathname = usePathname();
  // Same reasoning as WhatsAppButton.tsx — clear the Learning Studio's fixed
  // bottom nav AND the WhatsApp button's own shifted position on those routes.
  const isLearningMobile = pathname.startsWith("/learning");
  const [open, setOpen] = useState(false);
  // Same session-only dismissal as WhatsAppButton.tsx — see its own comment
  // for why sessionStorage, not localStorage.
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      // ignore
    }
  }, []);

  function dismiss(e: React.MouseEvent) {
    e.stopPropagation();
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi! Ask me about our services, pricing, or how ordering works." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const nextMessages: Message[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    if (!aiEnabled) {
      const reply = getFallbackReply(text);
      setMessages((m) => [...m, { role: "assistant", content: reply.text }]);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: nextMessages.slice(-8) }),
      });
      const json = await res.json();
      const replyText: string = res.ok ? json.text : getFallbackReply(text).text;
      setMessages((m) => [...m, { role: "assistant", content: replyText }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: getFallbackReply(text).text }]);
    } finally {
      setLoading(false);
    }
  }

  if (dismissed) return null;

  return (
    <div className={`fixed right-5 z-50 ${isLearningMobile ? "bottom-40 lg:bottom-24" : "bottom-24"}`}>
      {open && (
        <div className="card-surface mb-3 flex h-96 w-80 flex-col overflow-hidden rounded-2xl shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <p className="text-sm font-semibold">Ask Nova</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="text-white/60 hover:text-white">
              ✕
            </button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                  m.role === "user" ? "ml-auto bg-brand-blue-500/30 text-white" : "bg-white/10 text-white/85"
                }`}
              >
                {m.content}
              </div>
            ))}
            {loading && <div className="max-w-[85%] rounded-xl bg-white/10 px-3 py-2 text-sm text-white/50">…</div>}
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t border-white/10 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a question…"
              maxLength={500}
              className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              Send
            </button>
          </form>
        </div>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Open chat"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 text-xl shadow-lg shadow-brand-purple-500/30"
        >
          {open ? "✕" : "🤖"}
        </button>
        {!open && (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss chat button"
            className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand-navy-900 text-xs text-white/70 shadow ring-1 ring-white/20 hover:text-white"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
