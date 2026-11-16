import type { ButtonHTMLAttributes, ReactNode } from "react";

export default function IconButton({
  size = "sm",
  className = "",
  children,
  ...rest
}: {
  size?: "sm" | "md";
  className?: string;
  children: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">) {
  const sizeClass = size === "sm" ? "h-control-sm w-control-sm" : "h-control-md w-control-md";
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center rounded-control text-white/70 transition hover:bg-white/10 ${sizeClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
