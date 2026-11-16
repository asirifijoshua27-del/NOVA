"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV_ITEMS = [
  { href: "/learning/dashboard", label: "Overview" },
  { href: "/learning/courses", label: "My Courses" },
  { href: "/learning/notes", label: "My Notes" },
  { href: "/learning/documents", label: "My Documents" },
  { href: "/learning/lectures", label: "My Lectures" },
  { href: "/learning/research", label: "AI Research & PDF" },
  { href: "/learning/tutor", label: "AI Tutor" },
  { href: "/learning/planner", label: "Study Planner" },
  { href: "/learning/tasks", label: "Assignments" },
  { href: "/learning/calendar", label: "Calendar" },
  { href: "/learning/goals", label: "Personal Goals" },
  { href: "/learning/habits", label: "Habits" },
  { href: "/learning/budget", label: "Budget" },
  { href: "/learning/classes", label: "Classes" },
  { href: "/learning/institution", label: "Institution" },
  { href: "/learning/profile", label: "Settings" },
] as const;

// The 5 most-used sections, shown in a fixed bottom bar on phones/tablet-portrait —
// every other section is still one tap away via the drawer below.
const PRIMARY_ITEMS = [
  { href: "/learning/dashboard", label: "Overview", icon: "🏠" },
  { href: "/learning/lectures", label: "Lectures", icon: "🎙" },
  { href: "/learning/documents", label: "Documents", icon: "📄" },
  { href: "/learning/tutor", label: "AI Tutor", icon: "🤖" },
  { href: "/learning/profile", label: "Settings", icon: "⚙" },
] as const;

export default function LearningNav() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      {/* Tablet-landscape and desktop: the original pill row, unchanged. */}
      <nav aria-label="Learning Studio sections" className="hidden flex-wrap gap-2 lg:flex">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                active
                  ? "bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 text-white"
                  : "border border-white/15 text-white/70 hover:bg-white/10"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Phone / tablet-portrait: a drawer trigger in place of the pill row. */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-11 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-medium text-white/80 active:bg-white/10"
        >
          <span aria-hidden="true">☰</span> Menu
        </button>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Learning Studio sections">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[80%] overflow-y-auto bg-brand-navy-950 p-4 pb-24">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white/60">Learning Studio</p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-full text-lg text-white/70 hover:bg-white/10"
              >
                ✕
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-11 items-center rounded-lg px-3 text-sm font-medium transition ${
                      active ? "bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 text-white" : "text-white/80 hover:bg-white/10"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fixed bottom nav, phone / tablet-portrait only — matched by bottom
          padding on the layout's own content wrapper so it never covers page
          content (src/app/learning/layout.tsx). */}
      <nav
        aria-label="Primary Learning Studio sections"
        className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-white/10 bg-brand-navy-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {PRIMARY_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? "text-brand-blue-300" : "text-white/60"
              }`}
            >
              <span aria-hidden="true" className="text-lg leading-none">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
