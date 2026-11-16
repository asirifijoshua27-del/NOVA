import type { TextareaHTMLAttributes } from "react";

// No fixed h-control-md here, unlike Input/Select — a textarea's height is
// driven by its `rows` prop, not the single-line control-height scale.
export default function Textarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`rounded-control border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none placeholder:text-white/30 focus:border-brand-blue-400 disabled:opacity-60 ${className}`}
      {...rest}
    />
  );
}
