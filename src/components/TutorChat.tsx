"use client";

import { useState } from "react";
import type { Course } from "@/lib/learning";

type Message = { role: "user" | "assistant"; content: string };
type ResearchContext = { title: string; assignmentQuestion: string | null };

export default function TutorChat({
  courses,
  researchContext = null,
}: {
  courses: Course[];
  researchContext?: ResearchContext | null;
}) {
  const [courseId, setCourseId] = useState("");
  const [searchMaterials, setSearchMaterials] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi! What would you like to study or get help with today?" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const courseName = courses.find((c) => c.id === courseId)?.name ?? null;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const nextMessages: Message[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/learning/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: nextMessages.slice(-8),
          ...(researchContext ? { researchContext } : { courseName }),
          searchMaterials,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "The tutor is temporarily unavailable.");
        setLoading(false);
        return;
      }
      setMessages((m) => [...m, { role: "assistant", content: data.text }]);
    } catch {
      setError("The tutor is temporarily unavailable. Please try again.");
    }
    setLoading(false);
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        {researchContext ? (
          <p className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/80">
            Discussing: {researchContext.title}
          </p>
        ) : courses.length > 0 && (
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            aria-label="Course (optional)"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          >
            <option value="">General (no specific course)</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-2 text-sm text-white/70">
          <input type="checkbox" checked={searchMaterials} onChange={(e) => setSearchMaterials(e.target.checked)} />
          Search my materials
        </label>
      </div>

      <div className="card-surface mt-3 flex h-[28rem] flex-col overflow-hidden rounded-2xl">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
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
            placeholder="Ask your tutor a question…"
            maxLength={500}
            aria-label="Your question"
            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            Send
          </button>
        </form>
      </div>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}
