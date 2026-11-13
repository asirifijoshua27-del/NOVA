"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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

export default function LearningNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Learning Studio sections"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0"
    >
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
  );
}
