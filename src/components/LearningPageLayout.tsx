import type { ReactNode } from "react";
import SectionHeader from "./ui/SectionHeader";

// Standardizes the title+description+content shape every Learning Studio
// page already hand-writes (e.g. src/app/learning/goals/page.tsx) — same
// mt-6 gap before content already used by most of them. `action` covers the
// handful of pages that pair their title with a single call-to-action
// button (e.g. "+ New note") instead of a description — already a real,
// repeated shape in the app, not a new one invented here.
export default function LearningPageLayout({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      {action ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeader title={title} description={description} />
          {action}
        </div>
      ) : (
        <SectionHeader title={title} description={description} />
      )}
      <div className="mt-6">{children}</div>
    </div>
  );
}
