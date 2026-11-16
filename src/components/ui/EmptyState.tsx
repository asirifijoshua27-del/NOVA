import type { ReactNode } from "react";

export default function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="py-2 text-center">
      <p className="text-sm text-white/50">{message}</p>
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}
