import { siteConfig } from "@/lib/content";

export default function WhatsAppButton() {
  const message = encodeURIComponent("Hi! I'd like to know more about your services.");
  const href = `https://wa.me/${siteConfig.whatsappNumber}?text=${message}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-black/30 transition hover:scale-105"
    >
      <span className="text-lg">💬</span>
      <span className="hidden sm:inline">WhatsApp Us</span>
    </a>
  );
}
