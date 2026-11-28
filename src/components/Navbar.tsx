"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navGroups, pricingLink, siteConfig } from "@/lib/content";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { getCartCount } from "@/lib/cart";

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [openMobileGroup, setOpenMobileGroup] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const navRef = useRef<HTMLElement>(null);

  // Navbar lives in the root layout and never remounts across navigations,
  // so a sign-out via the server action in lib/supabase/actions.ts (which
  // clears the session cookie, then does a client-side route transition to
  // "/") never re-runs this effect on its own — re-checking on every
  // pathname change is what catches that redirect.
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setLoggedIn(Boolean(data.user)));
  }, [pathname]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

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

  // Closes an open dropdown when a click lands outside the nav (the dropdown
  // itself has no backdrop, so without this it would stay open until the
  // user clicked its own trigger again).
  useEffect(() => {
    if (!openGroup) return;
    function handleClick(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [openGroup]);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-brand-navy-950/90 backdrop-blur">
      {/* An explicit 3-column grid at >=lg (logo / centered links / actions)
          instead of a flex row keeps each zone's content from ever bleeding
          into the others as the viewport narrows toward lg — the concrete
          fix for links wrapping unpredictably at in-between widths. Below
          lg there are only two visible children (logo, menu button), so a
          plain flex row is simplest there. */}
      <nav
        ref={navRef}
        className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:grid lg:grid-cols-[auto_1fr_auto]"
      >
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap text-lg font-bold tracking-tight">
          <span className="gradient-text">{siteConfig.name}</span>
        </Link>

        <div className="hidden items-center justify-center gap-6 lg:flex">
          {navGroups.map((group) => (
            <div key={group.label} className="relative">
              <button
                type="button"
                onClick={() => setOpenGroup((g) => (g === group.label ? null : group.label))}
                aria-expanded={openGroup === group.label}
                className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-white/80 transition hover:text-white"
              >
                {group.label}
                <span className={`text-xs transition ${openGroup === group.label ? "rotate-180" : ""}`}>▾</span>
              </button>
              {openGroup === group.label && (
                <div className="absolute left-1/2 top-full z-10 mt-3 w-44 -translate-x-1/2 rounded-xl border border-white/10 bg-brand-navy-900 p-2 shadow-xl">
                  {group.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setOpenGroup(null)}
                      className="block rounded-lg px-3 py-2 text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-white"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          <Link
            href={pricingLink.href}
            className="whitespace-nowrap text-sm font-medium text-white/80 transition hover:text-white"
          >
            {pricingLink.label}
          </Link>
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
          {loggedIn ? (
            <Link href="/dashboard" className="whitespace-nowrap text-sm font-medium text-white/80 transition hover:text-white">
              Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="whitespace-nowrap text-sm font-medium text-white/80 transition hover:text-white">
                Log in
              </Link>
              <Link href="/register" className="whitespace-nowrap text-sm font-medium text-white/80 transition hover:text-white">
                Sign up
              </Link>
            </>
          )}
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
            {navGroups.map((group) => (
              <div key={group.label}>
                <button
                  type="button"
                  onClick={() => setOpenMobileGroup((g) => (g === group.label ? null : group.label))}
                  aria-expanded={openMobileGroup === group.label}
                  className="flex w-full items-center justify-between text-sm font-medium text-white/85"
                >
                  {group.label}
                  <span className={`text-xs transition ${openMobileGroup === group.label ? "rotate-180" : ""}`}>▾</span>
                </button>
                {openMobileGroup === group.label && (
                  <div className="mt-3 flex flex-col gap-3 border-l border-white/10 pl-4">
                    {group.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setOpen(false)}
                        className="text-sm text-white/70"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <Link href={pricingLink.href} onClick={() => setOpen(false)} className="text-sm font-medium text-white/85">
              {pricingLink.label}
            </Link>
            <Link
              href="/cart"
              onClick={() => setOpen(false)}
              className="text-sm font-medium text-white/85"
            >
              🛒 Cart{cartCount > 0 ? ` (${cartCount})` : ""}
            </Link>
            {loggedIn ? (
              <Link href="/dashboard" onClick={() => setOpen(false)} className="text-sm font-medium text-white/85">
                Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="text-sm font-medium text-white/85">
                  Log in
                </Link>
                <Link href="/register" onClick={() => setOpen(false)} className="text-sm font-medium text-white/85">
                  Sign up
                </Link>
              </>
            )}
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
