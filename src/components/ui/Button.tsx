import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

// Consolidates three button looks that already exist verbatim, copy-pasted,
// across dozens of call sites (confirmed by audit) — not a new visual
// design. Renders a <Link> when given an href, a <button> otherwise, since
// both are already used interchangeably for "things that look like
// buttons" throughout the app (e.g. LectureRecorder.tsx's upload label).

export type ButtonVariant = "primary" | "secondary" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 text-white hover:opacity-90",
  secondary: "border border-white/15 text-white/80 hover:bg-white/10",
  danger: "border border-red-400/40 text-red-300 hover:bg-red-400/10",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-control-sm px-3 text-xs",
  md: "h-control-md px-4 text-sm",
  lg: "h-control-lg px-6 text-base",
};

type BaseProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
};

type ButtonAsButton = BaseProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type ButtonAsLink = BaseProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href"> & { href: string };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

export default function Button({ variant = "primary", size = "md", className = "", children, ...rest }: ButtonProps) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-pill font-semibold transition disabled:opacity-60 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`;

  if (rest.href) {
    const { href, ...linkRest } = rest;
    return (
      <Link href={href} className={classes} {...linkRest}>
        {children}
      </Link>
    );
  }

  return (
    <button type="button" className={classes} {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}>
      {children}
    </button>
  );
}
