"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

// Shared by the desktop sidebar (LearningSidebar.tsx) and this file's own
// mobile drawer — one source of truth for the grouping, copied verbatim
// from the brief's own §4 group names, not reinterpreted.
export const NAV_GROUPS = [
  {
    label: "LEARNING",
    items: [
      { href: "/learning/dashboard", label: "Overview", icon: "🏠" },
      { href: "/learning/courses", label: "My Courses", icon: "📘" },
      { href: "/learning/notes", label: "My Notes", icon: "📝" },
      { href: "/learning/documents", label: "My Documents", icon: "📄" },
      { href: "/learning/lectures", label: "My Lectures", icon: "🎙" },
    ],
  },
  {
    label: "AI TOOLS",
    items: [
      { href: "/learning/research", label: "AI Research & PDF", icon: "🔎" },
      { href: "/learning/tutor", label: "AI Tutor", icon: "🤖" },
    ],
  },
  {
    label: "PRODUCTIVITY",
    items: [
      { href: "/learning/planner", label: "Study Planner", icon: "🗓" },
      { href: "/learning/tasks", label: "Assignments", icon: "✅" },
      { href: "/learning/calendar", label: "Calendar", icon: "📅" },
      { href: "/learning/goals", label: "Personal Goals", icon: "🎯" },
      { href: "/learning/habits", label: "Habits", icon: "🔁" },
      { href: "/learning/budget", label: "Budget", icon: "💰" },
    ],
  },
  {
    label: "INSTITUTION",
    items: [
      { href: "/learning/classes", label: "Classes", icon: "🏫" },
      { href: "/learning/institution", label: "Institution", icon: "🏛" },
    ],
  },
  {
    label: "ACCOUNT",
    items: [{ href: "/learning/profile", label: "Settings", icon: "⚙" }],
  },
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

// The >=lg pill row is gone — replaced by LearningSidebar.tsx (a real
// left sidebar, per the UI/UX consolidation brief's own §4). This
// component now only renders the phone/tablet-portrait nav: a drawer
// trigger, the drawer itself (grouped, same data as the sidebar), and
// the fixed bottom bar — all unchanged in mechanics from Phase M1.
export default function LearningNav() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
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
            <div className="mt-4 flex flex-col gap-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="px-3 text-xs font-semibold tracking-wide text-white/40">{group.label}</p>
                  <div className="mt-1 flex flex-col gap-1">
                    {group.items.map((item) => {
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setDrawerOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium transition ${
                            active ? "bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 text-white" : "text-white/80 hover:bg-white/10"
                          }`}
                        >
                          <span aria-hidden="true">{item.icon}</span>
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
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
