"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Textarea from "@/components/ui/Textarea";
import type { LectureExamAttempt, LectureExamAttemptAnswer } from "@/lib/learning";

type Stage = "start" | "in_progress" | "submitting" | "results";

type LocalAnswer = {
  selectedIndex?: number;
  studentAnswer?: string;
  revealed?: boolean;
  selfGradedCorrect?: boolean;
  aiGrade?: { score: number; feedback: string };
  grading?: boolean;
};

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

function localFromAnswer(a: LectureExamAttemptAnswer): LocalAnswer {
  if (a.question_type === "mcq") {
    return { selectedIndex: a.selected_index ?? undefined };
  }
  const base: LocalAnswer = { studentAnswer: a.student_answer ?? undefined };
  if (a.grading_mode === "self") base.selfGradedCorrect = a.is_correct ?? undefined;
  if (a.grading_mode === "ai" && a.ai_score != null) base.aiGrade = { score: a.ai_score, feedback: a.ai_feedback ?? "" };
  return base;
}

export default function MockExam({ lectureId }: { lectureId: string }) {
  const [stage, setStage] = useState<Stage>("start");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState<LectureExamAttempt | null>(null);
  const [questions, setQuestions] = useState<LectureExamAttemptAnswer[]>([]);
  const [local, setLocal] = useState<Record<number, LocalAnswer>>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [results, setResults] = useState<{ attempt: LectureExamAttempt; answers: LectureExamAttemptAnswer[] } | null>(null);
  const [resuming, setResuming] = useState(true);
  const submittingRef = useRef(false);

  const submit = useCallback(async () => {
    if (!attempt || submittingRef.current) return;
    submittingRef.current = true;
    setStage("submitting");

    const answers = questions.map((q) => {
      const la = local[q.question_index];
      if (q.question_type === "mcq") {
        return { questionIndex: q.question_index, selectedIndex: la?.selectedIndex };
      }
      return {
        questionIndex: q.question_index,
        studentAnswer: la?.studentAnswer ?? "",
        selfGradedCorrect: la?.aiGrade ? undefined : la?.selfGradedCorrect,
      };
    });

    try {
      const res = await fetch(`/api/learning/lectures/${lectureId}/exam/${attempt.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not submit the exam.");
        setStage("in_progress");
        submittingRef.current = false;
        return;
      }
      setResults(data);
      setStage("results");
    } catch {
      setError("Could not submit the exam. Please try again.");
      setStage("in_progress");
      submittingRef.current = false;
    }
  }, [attempt, local, questions, lectureId]);

  useEffect(() => {
    if (stage !== "in_progress" || !attempt) return;
    const deadline = new Date(attempt.started_at).getTime() + attempt.time_limit_seconds * 1000;
    const tick = () => {
      const remaining = Math.round((deadline - Date.now()) / 1000);
      setSecondsLeft(remaining);
      if (remaining <= 0) submit();
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [stage, attempt, submit]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/learning/lectures/${lectureId}/exam/current`);
        const data = await res.json();
        if (cancelled || !data.attempt) return;
        const sorted = [...data.answers].sort((a: LectureExamAttemptAnswer, b: LectureExamAttemptAnswer) => a.question_index - b.question_index);
        const rebuilt: Record<number, LocalAnswer> = {};
        for (const a of sorted) rebuilt[a.question_index] = localFromAnswer(a);
        setAttempt(data.attempt);
        setQuestions(sorted);
        setLocal(rebuilt);
        setIndex(0);
        setStage("in_progress");
      } finally {
        if (!cancelled) setResuming(false);
      }
    })();
    return () => { cancelled = true; };
  }, [lectureId]);

  async function start() {
    setError("");
    setStage("submitting");
    try {
      const res = await fetch(`/api/learning/lectures/${lectureId}/exam/start`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not start the exam.");
        setStage("start");
        return;
      }
      const sorted = [...data.answers].sort((a, b) => a.question_index - b.question_index);
      setAttempt(data.attempt);
      setQuestions(sorted);
      setIndex(0);
      setLocal({});
      submittingRef.current = false;
      setStage("in_progress");
    } catch {
      setError("Could not start the exam. Please try again.");
      setStage("start");
    }
  }

  async function gradeWithAi(q: LectureExamAttemptAnswer) {
    if (!attempt) return;
    setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], grading: true } }));
    try {
      const res = await fetch(`/api/learning/lectures/${lectureId}/exam/${attempt.id}/grade-answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionIndex: q.question_index, studentAnswer: local[q.question_index]?.studentAnswer ?? "" }),
      });
      const data = await res.json();
      if (res.ok) {
        setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], aiGrade: data, grading: false } }));
      } else {
        setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], grading: false } }));
      }
    } catch {
      setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], grading: false } }));
    }
  }

  if (stage === "start" && resuming) {
    return (
      <Card padding="lg" className="mt-6">
        <p className="text-sm text-white/60">Checking for an exam in progress…</p>
      </Card>
    );
  }

  if (stage === "start") {
    return (
      <Card padding="lg" className="mt-6">
        <h3 className="text-lg font-bold">Mock Exam</h3>
        <p className="mt-2 text-sm text-white/60">
          10 questions (6 multiple-choice, 4 short-answer) drawn from this lecture's
          transcript, with a 15-minute countdown. You can submit early, and the exam
          auto-submits whatever you've answered if time runs out.
        </p>
        {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
        <Button className="mt-4" onClick={start}>Start mock exam</Button>
      </Card>
    );
  }

  if (stage === "submitting" && !results) {
    return (
      <Card padding="lg" className="mt-6">
        <p className="text-sm text-white/60">Preparing your exam…</p>
      </Card>
    );
  }

  if (stage === "results" && results) {
    const pct = results.attempt.max_score ? Math.round(((results.attempt.score ?? 0) / results.attempt.max_score) * 100) : 0;
    return (
      <Card padding="lg" className="mt-6">
        <h3 className="text-lg font-bold">Results</h3>
        <p className="mt-2 text-3xl font-bold text-white">
          {results.attempt.score?.toFixed(1)} / {results.attempt.max_score} <span className="text-base font-normal text-white/50">({pct}%)</span>
        </p>
        <p className="text-xs text-white/40">Completed in {formatClock(results.attempt.duration_seconds ?? 0)}</p>

        <div className="mt-4 space-y-3">
          {[...results.answers].sort((a, b) => a.question_index - b.question_index).map((a) => (
            <div key={a.id} className={`rounded-control border p-3 text-sm ${a.points_awarded > 0 ? "border-green-400/30 bg-green-500/5" : "border-red-400/30 bg-red-500/5"}`}>
              <p className="font-semibold">{a.question_index + 1}. {a.question_text}</p>
              {a.question_type === "mcq" ? (
                <p className="mt-1 text-white/70">
                  Your answer: {a.selected_index != null ? a.options?.[a.selected_index] : "(none)"} ·
                  Correct: {a.correct_index != null ? a.options?.[a.correct_index] : "—"}
                </p>
              ) : (
                <>
                  <p className="mt-1 text-white/70">Your answer: {a.student_answer || "(none)"}</p>
                  <p className="mt-1 text-white/50">Model answer: {a.model_answer}</p>
                  {a.ai_feedback && <p className="mt-1 text-white/50">AI feedback: {a.ai_feedback}</p>}
                </>
              )}
              <p className="mt-1 text-xs text-white/40">{a.points_awarded.toFixed(2)} pt{a.points_awarded === 1 ? "" : "s"}</p>
            </div>
          ))}
        </div>

        <Button variant="secondary" className="mt-4" onClick={() => { setStage("start"); setResults(null); setAttempt(null); }}>
          Take another attempt
        </Button>
      </Card>
    );
  }

  const q = questions[index];
  const la = local[q.question_index] ?? {};
  const answeredCount = questions.filter((qq) => {
    const a = local[qq.question_index];
    return qq.question_type === "mcq" ? a?.selectedIndex != null : !!a?.studentAnswer;
  }).length;

  return (
    <Card padding="lg" className="mt-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-white/60">Question {index + 1} of {questions.length} · {answeredCount} answered</p>
        <p className={`font-mono text-sm font-semibold ${secondsLeft < 60 ? "text-red-300" : "text-white/80"}`}>{formatClock(secondsLeft)}</p>
      </div>

      <p className="mt-4 font-semibold">{q.question_text}</p>

      {q.question_type === "mcq" ? (
        <div className="mt-3 space-y-2">
          {q.options?.map((opt, oi) => (
            <label key={oi} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${la.selectedIndex === oi ? "border-brand-blue-400 bg-brand-blue-500/10" : "border-white/15 hover:bg-white/5"}`}>
              <input
                type="radio"
                name={`exam-q-${q.question_index}`}
                checked={la.selectedIndex === oi}
                onChange={() => setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], selectedIndex: oi } }))}
                className="h-4 w-4"
              />
              {opt}
            </label>
          ))}
        </div>
      ) : (
        <div className="mt-3">
          <Textarea
            value={la.studentAnswer ?? ""}
            onChange={(e) => setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], studentAnswer: e.target.value } }))}
            rows={4}
            placeholder="Type your answer…"
            className="w-full"
            disabled={la.selfGradedCorrect != null || !!la.aiGrade}
          />
          {la.selfGradedCorrect == null && !la.aiGrade && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], revealed: true } }))}>
                Reveal answer
              </Button>
              <Button variant="secondary" size="sm" onClick={() => gradeWithAi(q)} disabled={!!la.grading}>
                {la.grading ? "Grading…" : "Grade with AI"}
              </Button>
            </div>
          )}
          {la.revealed && la.selfGradedCorrect == null && !la.aiGrade && (
            <div className="mt-3 rounded-control border border-white/10 bg-white/[0.02] p-3 text-sm">
              <p className="text-white/60">Model answer: <span className="text-white/90">{q.model_answer}</span></p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={() => setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], selfGradedCorrect: true } }))}>I got it right</Button>
                <Button variant="secondary" size="sm" onClick={() => setLocal((l) => ({ ...l, [q.question_index]: { ...l[q.question_index], selfGradedCorrect: false } }))}>I got it wrong</Button>
              </div>
            </div>
          )}
          {la.selfGradedCorrect != null && (
            <p className={`mt-2 text-sm font-semibold ${la.selfGradedCorrect ? "text-green-400" : "text-red-300"}`}>
              {la.selfGradedCorrect ? "Marked correct" : "Marked incorrect"}
            </p>
          )}
          {la.aiGrade && (
            <div className="mt-3 rounded-control border border-white/10 bg-white/[0.02] p-3 text-sm">
              <p className="font-semibold text-white/90">AI score: {la.aiGrade.score}/100</p>
              <p className="mt-1 text-white/70">{la.aiGrade.feedback}</p>
            </div>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}

      <div className="mt-5 flex items-center justify-between">
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>Previous</Button>
          <Button variant="secondary" size="sm" onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))} disabled={index === questions.length - 1}>Next</Button>
        </div>
        <Button
          onClick={() => {
            if (answeredCount < questions.length && !window.confirm(`${questions.length - answeredCount} question(s) are unanswered. Submit anyway?`)) return;
            submit();
          }}
        >
          Submit exam
        </Button>
      </div>
    </Card>
  );
}
