"use client";

import { useState } from "react";

export default function DocumentQA({ documentId }: { documentId: string }) {
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<{ question: string; answer: string }[]>([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setError("");

    const q = question.trim();
    try {
      const res = await fetch(`/api/learning/documents/${documentId}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not answer that question.");
        setAsking(false);
        return;
      }
      setHistory((prev) => [...prev, { question: q, answer: data.answer }]);
      setQuestion("");
    } catch {
      setError("Could not answer that question. Please try again.");
    }
    setAsking(false);
  }

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold">Ask about this document</h2>

      {history.length > 0 && (
        <div className="mt-3 space-y-3">
          {history.map((h, i) => (
            <div key={i} className="card-surface rounded-xl p-4">
              <p className="text-sm font-semibold text-brand-blue-300">{h.question}</p>
              <p className="mt-2 text-sm text-white/80">{h.answer}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAsk} className="mt-3 flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. What's the total due?"
          aria-label="Ask a question about this document"
          className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <button
          type="submit"
          disabled={asking}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {asking ? "Thinking…" : "Ask"}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}
