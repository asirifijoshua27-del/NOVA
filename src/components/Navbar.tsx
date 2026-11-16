"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { navLinks, siteConfig } from "@/lib/content";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { getCartCount } from "@/lib/cart";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => setLoggedIn(Boolean(data.user)));

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(Boolean(session?.user));
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setCartCount(getCartCount());
    const handler = () => setCartCount(getCartCount());
    window.addEventListener("cart-updated", handler);
    return () => window.removeEventListener("cart-updated", handler);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-brand-navy-950/90 backdrop-blur">
      {/* An explicit 3-column grid at >=lg (logo / centered links / actions)
          instead of a flex row keeps each zone's content from ever bleeding
          into the others as the viewport narrows toward lg — the concrete
          fix for links wrapping unpredictably at in-between widths. Below
          lg there are only two visible children (logo, menu button), so a
          plain flex row is simplest there. */}
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:grid lg:grid-cols-[auto_1fr_auto]">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap text-lg font-bold tracking-tight">
          <span className="gradient-text">{siteConfig.name}</span>
        </Link>

        <div className="hidden items-center justify-center gap-6 lg:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap text-sm font-medium text-white/80 transition hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center justify-end gap-3 lg:flex">
          <Link
            href="/cart"
            aria-label="Cart"
            className="relative text-sm font-medium text-white/80 transition hover:text-white"
          >
            🛒
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-brand-purple-500 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>
          <Link
            href={loggedIn ? "/dashboard" : "/login"}
            className="whitespace-nowrap text-sm font-medium text-white/80 transition hover:text-white"
          >
            {loggedIn ? "Dashboard" : "Log in"}
          </Link>
          <Link
            href="/contact"
            className="whitespace-nowrap rounded-pill bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 text-sm font-semibold text-white shadow-lg shadow-brand-purple-500/20 transition hover:opacity-90 h-control-md inline-flex items-center"
          >
            Get Started
          </Link>
        </div>

        <button
          type="button"
          aria-label="Toggle menu"
          onClick={() => setOpen((v) => !v)}
          className="flex h-control-md w-control-md items-center justify-center rounded-control border border-white/15 text-white lg:hidden"
        >
          <span className="text-xl">{open ? "✕" : "☰"}</span>
        </button>
      </nav>

      {open && (
        <div className="border-t border-white/10 bg-brand-navy-950 px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-4">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-white/85"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/cart"
              onClick={() => setOpen(false)}
              className="text-sm font-medium text-white/85"
            >
              🛒 Cart{cartCount > 0 ? ` (${cartCount})` : ""}
            </Link>
            <Link
              href={loggedIn ? "/dashboard" : "/login"}
              onClick={() => setOpen(false)}
              className="text-sm font-medium text-white/85"
            >
              {loggedIn ? "Dashboard" : "Log in"}
            </Link>
            <Link
              href="/contact"
              onClick={() => setOpen(false)}
              className="w-fit rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
