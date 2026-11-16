// Generic — reads whichever { label, color } shape the caller already has
// (DOCUMENT_STATUS_LABELS, GOAL_STATUS_COLORS, etc. in src/lib/learning.ts),
// rather than this component owning its own duplicate status vocabulary.
export default function StatusBadge({ label, colorClassName }: { label: string; colorClassName: string }) {
  return <span className={`rounded-pill px-2.5 py-1 text-xs font-semibold ${colorClassName}`}>{label}</span>;
}
