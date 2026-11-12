"use client";

import { useState } from "react";

type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
};

export default function QuizGenerator({ sourceText }: { sourceText: string }) {
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setLoading(true);
    setError("");
    setChecked(false);
    setAnswers({});
    try {
      const res = await fetch("/api/learning/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not generate a quiz.");
        setLoading(false);
        return;
      }
      setQuestions(data.questions);
    } catch {
      setError("Could not generate a quiz. Please try again.");
    }
    setLoading(false);
  }

  const score = questions
    ? questions.reduce((n, q, i) => n + (answers[i] === q.correctIndex ? 1 : 0), 0)
    : 0;

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Quiz</h2>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Generating…" : questions ? "Regenerate quiz" : "Generate quiz"}
        </button>
      </div>

      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      {questions && (
        <div className="mt-3 space-y-4">
          {questions.map((q, qi) => (
            <div key={qi} className="card-surface rounded-2xl p-5">
              <p className="font-semibold">{qi + 1}. {q.question}</p>
              <div className="mt-3 space-y-2">
                {q.options.map((opt, oi) => {
                  const selected = answers[qi] === oi;
                  const isCorrect = oi === q.correctIndex;
                  let style = "border-white/15 hover:bg-white/5";
                  if (checked && selected && isCorrect) style = "border-green-400/60 bg-green-500/10";
                  else if (checked && selected && !isCorrect) style = "border-red-400/60 bg-red-500/10";
                  else if (checked && isCorrect) style = "border-green-400/60 bg-green-500/5";
                  else if (selected) style = "border-brand-blue-400 bg-brand-blue-500/10";

                  return (
                    <label key={oi} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${style}`}>
                      <input
                        type="radio"
                        name={`q-${qi}`}
                        checked={selected}
                        onChange={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        disabled={checked}
                        className="h-4 w-4"
                      />
                      {opt}
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          {!checked ? (
            <button
              type="button"
              onClick={() => setChecked(true)}
              disabled={Object.keys(answers).length < questions.length}
              className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-40"
            >
              Check answers
            </button>
          ) : (
            <p className="text-sm font-semibold text-white/80">
              Score: {score} / {questions.length}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
