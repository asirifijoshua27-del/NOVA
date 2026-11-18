import type { Metadata } from "next";
import ComingSoonNotice from "@/components/ComingSoonNotice";
import LearningPageLayout from "@/components/LearningPageLayout";

export const metadata: Metadata = { title: "Study Planner" };

export default function PlannerPage() {
  return (
    <LearningPageLayout
      title="Study Planner"
      description="An auto-generated study schedule built from your courses, assignments and goals."
    >
      <ComingSoonNotice
        phase="Phase 5"
        title="Automatic study scheduling"
        description="In the meantime, use Calendar for a simple view of your upcoming due dates, and Assignments to track and complete tasks."
      />
    </LearningPageLayout>
  );
}
