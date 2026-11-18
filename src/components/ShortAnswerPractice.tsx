"use client";

import { useState } from "react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Textarea from "@/components/ui/Textarea";
import type { ShortAnswerQuestion } from "@/lib/shortAnswerGenerator";

type Grade = { mode: "self"; correct: boolean } | { mode: "ai"; score: number; feedback: string };

// Generic, same { sourceText } contract as QuizGenerator/FlashcardDeck.
// Per question, the student can either self-grade (reveal the model answer,
// mark themselves) or ask the AI to grade their typed answer — both paths
// stay available, neither is forced.
export default function ShortAnswerPractice({ sourceText }: { sourceText: string }) {
  const [questions, setQuestions] = useState<ShortAnswerQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [grades, setGrades] = useState<Record<number, Grade>>({});
  const [gradingIndex, setGradingIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setLoading(true);
    setError("");
    setAnswers({});
    setRevealed({});
    setGrades({});
    try {
      const res = await fetch("/api/learning/short-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not generate questions.");
        setLoading(false);
        return;
      }
      setQuestions(data.questions);
    } catch {
      setError("Could not generate questions. Please try again.");
    }
    setLoading(false);
  }

  async function gradeWithAi(index: number) {
    if (!questions) return;
    setGradingIndex(index);
    try {
      const res = await fetch("/api/learning/short-answer/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText,
          question: questions[index].question,
          modelAnswer: questions[index].modelAnswer,
          studentAnswer: answers[index] ?? "",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setGrades((g) => ({ ...g, [index]: { mode: "ai", score: data.score, feedback: data.feedback } }));
      }
    } catch {
      // Leave the question ungraded — the student can retry.
    }
    setGradingIndex(null);
  }

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Short-answer practice</h2>
        <Button size="sm" onClick={handleGenerate} disabled={loading}>
          {loading ? "Generating…" : questions ? "Regenerate" : "Generate questions"}
        </Button>
      </div>

      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      {questions && (
        <div className="mt-3 space-y-4">
          {questions.map((q, i) => {
            const grade = grades[i];
            return (
              <Card key={i} padding="md">
                <p className="font-semibold">{i + 1}. {q.question}</p>
                <Textarea
                  value={answers[i] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))}
                  rows={3}
                  placeholder="Type your answer…"
                  className="mt-3 w-full"
                  disabled={!!grade}
                />

                {!grade && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setRevealed((r) => ({ ...r, [i]: true }))}>
                      Reveal answer
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => gradeWithAi(i)} disabled={gradingIndex === i}>
                      {gradingIndex === i ? "Grading…" : "Grade with AI"}
                    </Button>
                  </div>
                )}

                {revealed[i] && !grade && (
                  <div className="mt-3 rounded-control border border-white/10 bg-white/[0.02] p-3 text-sm">
                    <p className="text-white/60">Model answer: <span className="text-white/90">{q.modelAnswer}</span></p>
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" onClick={() => setGrades((g) => ({ ...g, [i]: { mode: "self", correct: true } }))}>
                        I got it right
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setGrades((g) => ({ ...g, [i]: { mode: "self", correct: false } }))}>
                        I got it wrong
                      </Button>
                    </div>
                  </div>
                )}

                {grade && grade.mode === "self" && (
                  <p className={`mt-3 text-sm font-semibold ${grade.correct ? "text-green-400" : "text-red-300"}`}>
                    {grade.correct ? "Marked correct" : "Marked incorrect"} — model answer: <span className="font-normal text-white/70">{q.modelAnswer}</span>
                  </p>
                )}

                {grade && grade.mode === "ai" && (
                  <div className="mt-3 rounded-control border border-white/10 bg-white/[0.02] p-3 text-sm">
                    <p className="font-semibold text-white/90">AI score: {grade.score}/100</p>
                    <p className="mt-1 text-white/70">{grade.feedback}</p>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
