import type { NextConfig } from "next";

// This app uses Cache Components + Partial Prefetching (below), which is
// explicitly incompatible with a nonce-based CSP (Next's own docs: "PPR is
// incompatible with nonce-based CSP since static shell scripts won't have
// access to the nonce") — so this is the static, non-nonce CSP Next.js
// itself documents as the alternative, not a weaker stand-in for one.
//
// Every allowance below comes from actually reading this app's own code,
// not a generic template:
// - 'unsafe-inline' (script+style): Next.js injects inline hydration
//   scripts on every page; this app also sets inline `style={{...}}`
//   attributes directly (progress bars, dynamic colors) in several
//   components. Avoiding this needs the nonce-based CSP above, which this
//   app's own rendering strategy rules out.
// - 'wasm-unsafe-eval': the free client-side Background Removal tool
//   (@imgly/background-removal, onnxruntime-web) compiles and runs a WASM
//   module in the browser.
// - https://staticimgly.com: the same tool downloads its ONNX model/WASM
//   assets from imgly's own CDN at runtime on first use (confirmed by
//   reading node_modules/@imgly/background-removal's own source for its
//   base URL, not guessed).
// - the Supabase project URL (from NEXT_PUBLIC_SUPABASE_URL, already a
//   public env var): the browser talks to Supabase Auth/REST/Storage
//   directly from the client SDK, and several pages render images
//   (<img src=...>) and lecture audio (<audio src=...>) straight from
//   signed/public Supabase Storage URLs.
// Paystack is NOT in this CSP at all — checkout is a full top-level
// `window.location.href` redirect to Paystack's own hosted page (confirmed
// by reading src/app/checkout/CheckoutForm.tsx), never an embedded iframe
// or inline script widget, so it needs no CSP allowance on this origin.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

function buildCsp(): string {
  // React's dev-mode debugging (reconstructing server-side error stacks in
  // the browser) uses eval() — confirmed live, this throws a real console
  // error in dev without 'unsafe-eval'. React never uses eval() in
  // production (per Next.js's own CSP docs), so this is dev-only.
  const isDev = process.env.NODE_ENV === "development";
  const directives = [
    `default-src 'self'`,
    // blob: confirmed live-necessary, not guessed: the background-removal
    // tool's WASM backend dynamically imports a worker script it constructs
    // as a blob: URL at runtime — without this, it fails with "no available
    // backend found" / a blocked blob: script load.
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:${supabaseUrl ? ` ${supabaseUrl}` : ""}`,
    // blob: confirmed live-necessary, not guessed: LectureRecorder.tsx's
    // getMediaDuration() and its recording-preview <audio> both play back a
    // local blob: URL (via URL.createObjectURL) before/without ever
    // touching Supabase Storage — without this, every uploaded-file
    // lecture silently got duration_seconds: null (the browser's own CSP
    // violation is swallowed by the <audio> element's error event, not
    // thrown where application code would see it) and the mic-recording
    // preview itself would fail the same way during playback.
    `media-src 'self' blob:${supabaseUrl ? ` ${supabaseUrl}` : ""}`,
    `font-src 'self'`,
    // blob: here too — same worker, confirmed live: it fetches its own
    // wasm binary via a blob: URL after the worker script itself loads.
    `connect-src 'self' blob: https://staticimgly.com${supabaseUrl ? ` ${supabaseUrl}` : ""}`,
    `worker-src 'self' blob:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
  ];
  return directives.join("; ");
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: buildCsp() },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // microphone=(self): My Lectures' recorder (LectureRecorder.tsx)
          // genuinely uses navigator.mediaDevices.getUserMedia({ audio: true })
          // — the original "no feature uses this" claim here was wrong and
          // broke that real, already-shipped feature outright. camera and
          // geolocation really are unused anywhere in this app (checked via
          // grep for getUserMedia/navigator.geolocation), so those stay off.
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
