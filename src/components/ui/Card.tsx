import type { ReactNode } from "react";

const PADDING_CLASSES = { sm: "p-3", md: "p-5", lg: "p-6" } as const;

export default function Card({
  padding = "md",
  className = "",
  children,
}: {
  padding?: keyof typeof PADDING_CLASSES;
  className?: string;
  children: ReactNode;
}) {
  // card-surface + rounded-card are identical to the "rounded-2xl p-5"
  // card-surface combination already used 77 times across the app — this
  // wraps that existing look, it doesn't change it.
  return <div className={`card-surface rounded-card ${PADDING_CLASSES[padding]} ${className}`}>{children}</div>;
}
