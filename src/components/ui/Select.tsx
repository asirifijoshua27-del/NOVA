import type { SelectHTMLAttributes } from "react";

export default function Select({ className = "", ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`h-control-md rounded-control border border-white/15 bg-white/5 px-3 text-sm outline-none focus:border-brand-blue-400 disabled:opacity-60 ${className}`}
      {...rest}
    />
  );
}
