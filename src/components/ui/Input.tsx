import type { InputHTMLAttributes } from "react";

export default function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`h-control-md rounded-control border border-white/15 bg-white/5 px-3 text-sm outline-none placeholder:text-white/30 focus:border-brand-blue-400 disabled:opacity-60 ${className}`}
      {...rest}
    />
  );
}
