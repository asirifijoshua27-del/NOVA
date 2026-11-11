import type { Metadata } from "next";
import ComingSoonNotice from "@/components/ComingSoonNotice";

export const metadata: Metadata = { title: "Personal Goals" };

export default function GoalsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Personal Goals</h1>
      <p className="mt-2 text-sm text-white/60">
        Set longer-term learning goals and habits, separate from day-to-day assignments.
      </p>
      <div className="mt-6">
        <ComingSoonNotice
          phase="Phase 5"
          title="Goals & habit tracking"
          description="Planned alongside the Study Planner and Calendar, once personal life management is scoped as its own phase."
        />
      </div>
    </div>
  );
}
