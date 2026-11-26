import type { Metadata } from "next";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

export const metadata: Metadata = { title: "You're offline" };

// Shown by the service worker's fallback (src/app/sw.ts) when a page
// navigation fails with no network — honest about what's actually cached
// (the static app shell) vs. what isn't (any real lecture/document/
// dashboard data, which always needs a live connection).
export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-4">
      <Card padding="lg" className="text-center">
        <h1 className="text-2xl font-bold">You&apos;re offline</h1>
        <p className="mt-3 text-sm text-white/60">
          This page needs an internet connection to load. Your lectures, documents, and
          other saved data aren&apos;t available offline — reconnect and try again.
        </p>
        <Button className="mt-6" href="/">Try again</Button>
      </Card>
    </div>
  );
}
