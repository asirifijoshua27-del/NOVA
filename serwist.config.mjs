// @ts-check
import { spawnSync } from "node:child_process";
import { serwist } from "@serwist/next/config";

// precachePrerendered defaults to true, which turned out to be a real bug,
// caught live via curl-checking every precached URL against the actual
// server: it auto-detected 48 bogus entries — literal "/learning/[id]"-style
// dynamic-route TEMPLATES (never real, fetchable URLs) and auth-gated pages
// like /dashboard and /admin/* (redirect 307 without a session). Precaching
// is all-or-nothing: any one failing cache.add() rejects the whole install,
// which is why registration kept failing with Chrome's generic "unknown
// error occurred when fetching the script" in both dev and production,
// across every other variable tried. It would also have violated this
// phase's own plan ("not offline access to any actual lecture/document/
// dashboard data... caching API routes explicitly excluded") by precaching
// exactly those authenticated pages. Precaching only /~offline explicitly
// below avoids both problems; genuinely static assets (fonts/images/
// _next/static JS+CSS) are still cached, but via src/app/sw.ts's own
// runtime-caching rules, not precaching.
const revision = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() || crypto.randomUUID();

export default serwist({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  precachePrerendered: false,
  additionalPrecacheEntries: [{ url: "/~offline", revision }],
});
