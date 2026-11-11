import type { Metadata } from "next";
import ComingSoonNotice from "@/components/ComingSoonNotice";

export const metadata: Metadata = { title: "AI Tutor" };

export default function TutorPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">AI Tutor</h1>
      <p className="mt-2 text-sm text-white/60">
        Ask questions, get quizzes, and prep for exams using your own courses and notes.
      </p>
      <div className="mt-6">
        <ComingSoonNotice
          phase="Phase 4"
          title="AI tutoring & exam prep"
          description="Built on top of your courses, subjects and notes from this phase. Scoped as its own phase since it needs a credit-wallet pricing decision, same as the AI Image & Video Studio."
        />
      </div>
    </div>
  );
}
