"use client";

import { usePathname } from "next/navigation";

// The Learning Studio's fixed bottom nav (LearningNav.tsx, <lg screens only)
// sits in the root layout's document flow, outside the Learning Studio's own
// `<main>` content — so it would otherwise sit on top of the site-wide
// Footer that renders right after `{children}` once a student scrolls past
// the bottom of a Learning Studio page. This spacer reserves exactly that
// much room, only on /learning routes, only below `lg` (where the bar is
// actually shown) — zero effect on any other route or at desktop width.
export default function LearningBottomNavSpacer() {
  const pathname = usePathname();
  if (!pathname.startsWith("/learning")) return null;
  return <div aria-hidden="true" className="h-20 pb-[env(safe-area-inset-bottom)] lg:hidden" />;
}
