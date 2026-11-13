import Link from "next/link";

const ACTIONS = [
  { label: "Create course", href: "/learning/courses", functional: true },
  { label: "Create note", href: "/learning/notes/new", functional: true },
  { label: "Create task", href: "/learning/tasks", functional: true },
  { label: "Upload learning document", href: "/learning/documents", functional: true },
  { label: "Start lecture recording", href: "/learning/lectures", functional: true },
  { label: "Ask AI Tutor", href: "/learning/tutor", functional: true },
  { label: "New research project", href: "/learning/research/new", functional: true },
  { label: "Check off a habit", href: "/learning/habits", functional: true },
  { label: "Log a transaction", href: "/learning/budget", functional: true },
  { label: "Join or create a class", href: "/learning/classes", functional: true },
  { label: "View study planner", href: "/learning/planner", functional: false },
] as const;

export default function QuickActions() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {ACTIONS.map((a) => (
        <Link
          key={a.href + a.label}
          href={a.href}
          className={`card-surface flex items-center justify-center rounded-xl px-3 py-4 text-center text-sm font-semibold transition hover:border-brand-purple-400/40 ${
            a.functional ? "" : "text-white/50"
          }`}
        >
          {a.label}
          {!a.functional && <span className="ml-1 text-xs text-white/30">(soon)</span>}
        </Link>
      ))}
    </div>
  );
}
