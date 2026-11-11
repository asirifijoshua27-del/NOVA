import type { Metadata } from "next";
import ComingSoonNotice from "@/components/ComingSoonNotice";

export const metadata: Metadata = { title: "Study Planner" };

export default function PlannerPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Study Planner</h1>
      <p className="mt-2 text-sm text-white/60">
        An auto-generated study schedule built from your courses, assignments and goals.
      </p>
      <div className="mt-6">
        <ComingSoonNotice
          phase="Phase 5"
          title="Automatic study scheduling"
          description="In the meantime, use Calendar for a simple view of your upcoming due dates, and Assignments to track and complete tasks."
        />
      </div>
    </div>
  );
}
