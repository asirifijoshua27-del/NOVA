"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV_GROUPS } from "./LearningNav";

const COLLAPSE_KEY = "learning-sidebar-collapsed";

// Desktop (>=lg) only — replaces the old horizontal pill row. Collapsed
// state is a per-browser convenience (not account data, so plain
// localStorage, no new table). It's mirrored onto <html data-learning-
// sidebar="collapsed|expanded"> so the separate content column
// (LearningContentColumn.tsx, a different component in a different part of
// the tree) can react to it through a few plain CSS rules in globals.css —
// simpler and more predictable than threading this through React state
// across the server/client layout boundary, or relying on Tailwind's more
// obscure arbitrary-ancestor-selector syntax for every individual utility.
export default function LearningSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(COLLAPSE_KEY) === "1";
      setCollapsed(stored);
      document.documentElement.setAttribute("data-learning-sidebar", stored ? "collapsed" : "expanded");
    } catch {
      // ignore — collapse state is a convenience, not required to function
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      document.documentElement.setAttribute("data-learning-sidebar", next ? "collapsed" : "expanded");
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <nav
      aria-label="Learning Studio sections"
      className={`fixed top-16 bottom-0 left-0 z-30 hidden flex-col overflow-y-auto border-r border-white/10 bg-brand-navy-950 p-3 lg:flex ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
        className="mb-2 flex h-control-sm w-control-sm items-center justify-center self-end rounded-control text-white/60 hover:bg-white/10"
      >
        <span aria-hidden="true" className={collapsed ? "rotate-180" : ""}>◀</span>
      </button>

      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="mb-4">
          {!collapsed && <p className="px-2 text-xs font-semibold tracking-wide text-white/40">{group.label}</p>}
          <div className="mt-1 flex flex-col gap-1">
            {group.items.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-control-sm items-center gap-2 rounded-control px-2 text-sm font-medium transition ${
                    active ? "bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 text-white" : "text-white/80 hover:bg-white/10"
                  }`}
                >
                  <span aria-hidden="true" className="w-5 shrink-0 text-center">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
