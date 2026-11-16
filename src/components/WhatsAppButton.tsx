"use client";

import { usePathname } from "next/navigation";
import { siteConfig } from "@/lib/content";

export default function WhatsAppButton() {
  const pathname = usePathname();
  // The Learning Studio's fixed bottom nav (LearningNav.tsx, <lg screens
  // only) occupies the bottom ~64px of the viewport on those routes — shift
  // this button up to clear it there; everywhere else, and at >=lg where
  // that nav is hidden, it stays at its original bottom-5.
  const isLearningMobile = pathname.startsWith("/learning");
  const message = encodeURIComponent("Hi! I'd like to know more about your services.");
  const href = `https://wa.me/${siteConfig.whatsappNumber}?text=${message}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className={`fixed right-5 z-50 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-black/30 transition hover:scale-105 ${
        isLearningMobile ? "bottom-20 lg:bottom-5" : "bottom-5"
      }`}
    >
      <span className="text-lg">💬</span>
      <span className="hidden sm:inline">WhatsApp Us</span>
    </a>
  );
}
