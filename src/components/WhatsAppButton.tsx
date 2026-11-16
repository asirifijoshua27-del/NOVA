"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/lib/content";

const DISMISS_KEY = "nova-whatsapp-dismissed";

// Dismissing hides the button for this browser tab's session only
// (sessionStorage, not localStorage) — a visitor who dismisses it while
// reading one page shouldn't lose the option to reach support entirely on
// a later visit, but it won't keep reappearing while they're actively
// trying to read past it.
export default function WhatsAppButton() {
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      // ignore — dismissal is a convenience, not required to function
    }
  }, []);

  function dismiss(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  if (dismissed) return null;

  // The Learning Studio's fixed bottom nav (LearningNav.tsx, <lg screens
  // only) occupies the bottom ~64px of the viewport on those routes — shift
  // this button up to clear it there; everywhere else, and at >=lg where
  // that nav is hidden, it stays at its original bottom-5.
  const isLearningMobile = pathname.startsWith("/learning");
  const message = encodeURIComponent("Hi! I'd like to know more about your services.");
  const href = `https://wa.me/${siteConfig.whatsappNumber}?text=${message}`;

  return (
    <div className={`fixed right-5 z-50 ${isLearningMobile ? "bottom-20 lg:bottom-5" : "bottom-5"}`}>
      <div className="relative">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          className="flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-black/30 transition hover:scale-105"
        >
          <span className="text-lg">💬</span>
          <span className="hidden sm:inline">WhatsApp Us</span>
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss WhatsApp button"
          className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-navy-900 text-xs text-white/70 shadow ring-1 ring-white/20 hover:text-white"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
