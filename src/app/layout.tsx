import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SerwistProvider } from "@serwist/next/react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LearningBottomNavSpacer from "@/components/LearningBottomNavSpacer";
import WhatsAppButton from "@/components/WhatsAppButton";
import ChatWidget from "@/components/ChatWidget";
import { siteConfig } from "@/lib/content";
import { isAiConfigured } from "@/lib/ai";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Lets Next.js resolve relative Open Graph/Twitter image URLs to absolute
// ones. Falls back to localhost for local dev; set NEXT_PUBLIC_SITE_URL to
// the real domain once deployed (same "read from env, don't hardcode a
// domain" pattern the Paystack callback URL already uses).
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `${siteConfig.name} — ${siteConfig.tagline}`,
  description:
    "AI video production, chatbot development, graphic design and digital products — built for churches, schools and businesses in Ghana.",
  appleWebApp: { title: siteConfig.name },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#050b1f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-brand-navy-950 text-white">
        <Navbar />
        <main className="flex-1">
          <SerwistProvider swUrl="/sw.js">{children}</SerwistProvider>
        </main>
        <Footer />
        {/* After the Footer, not before it — at max scroll, the viewport's
            bottom edge aligns with the very end of the document, so a
            spacer placed before the Footer doesn't change how close the
            Footer's OWN last pixel sits to the viewport bottom. One placed
            after it does. */}
        <LearningBottomNavSpacer />
        <WhatsAppButton />
        <ChatWidget aiEnabled={isAiConfigured()} />
      </body>
    </html>
  );
}
