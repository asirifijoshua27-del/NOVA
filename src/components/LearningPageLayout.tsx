import type { ReactNode } from "react";
import SectionHeader from "./ui/SectionHeader";

// Standardizes the title+description+content shape every Learning Studio
// page already hand-writes (e.g. src/app/learning/goals/page.tsx) — same
// mt-6 gap before content already used by most of them.
export default function LearningPageLayout({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <SectionHeader title={title} description={description} />
      <div className="mt-6">{children}</div>
    </div>
  );
}
