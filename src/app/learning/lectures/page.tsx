import type { Metadata } from "next";
import ComingSoonNotice from "@/components/ComingSoonNotice";

export const metadata: Metadata = { title: "My Lectures" };

export default function LecturesPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">My Lectures</h1>
      <p className="mt-2 text-sm text-white/60">
        Record a lecture and get an automatic transcript plus an AI summary afterward.
      </p>
      <div className="mt-6">
        <ComingSoonNotice
          phase="Phase 3"
          title="Lecture recording & transcription"
          description="Live audio transcription needs its own cost-verification pass before it's built for real — it is not assumed free just because text AI is."
        />
      </div>
    </div>
  );
}
