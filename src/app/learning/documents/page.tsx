import type { Metadata } from "next";
import ComingSoonNotice from "@/components/ComingSoonNotice";

export const metadata: Metadata = { title: "My Documents" };

export default function DocumentsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">My Documents</h1>
      <p className="mt-2 text-sm text-white/60">
        Upload lecture slides, textbook chapters and past papers, and have AI pull out key
        points and answer questions about them.
      </p>
      <div className="mt-6">
        <ComingSoonNotice
          phase="Phase 2"
          title="Document upload & AI understanding"
          description="This needs a live cost-verification pass for Gemini's document/image understanding before it's built for real — the same check that caught AI image generation not actually being free on this project's plan."
        />
      </div>
    </div>
  );
}
