/// <reference lib="esnext" />
/// <reference lib="webworker" />

import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist, StaleWhileRevalidate } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Deliberately NOT `@serwist/next/worker`'s own `defaultCache` — read its
// source and found it includes a NetworkFirst rule that caches every
// same-origin `/api/*` GET response for 24h (plus RSC/page-HTML caching),
// which would mean stale per-user API responses could get served after a
// brief network hiccup — directly against the design goal here of never
// caching any real lecture/document/dashboard data. This is a hand-picked
// subset: only genuinely static, non-personalized build assets get a real
// cache; every navigation/API/data request stays network-only, so the only
// thing the fallback below ever replaces is a page that couldn't load at
// all, never a page that loaded with stale data.
const staticAssetCache: RuntimeCaching[] = [
  {
    matcher: /\.(?:eot|otf|ttc|ttf|woff|woff2|font\.css)$/i,
    handler: new StaleWhileRevalidate({
      cacheName: "static-font-assets",
      plugins: [new ExpirationPlugin({ maxEntries: 4, maxAgeSeconds: 604800, maxAgeFrom: "last-used" })],
    }),
  },
  {
    matcher: /\.(?:jpg|jpeg|gif|png|svg|ico|webp)$/i,
    handler: new StaleWhileRevalidate({
      cacheName: "static-image-assets",
      plugins: [new ExpirationPlugin({ maxEntries: 64, maxAgeSeconds: 2592000, maxAgeFrom: "last-used" })],
    }),
  },
  {
    matcher: /\/_next\/static\/.+\.js$/i,
    handler: new CacheFirst({
      cacheName: "next-static-js-assets",
      plugins: [new ExpirationPlugin({ maxEntries: 64, maxAgeSeconds: 86400, maxAgeFrom: "last-used" })],
    }),
  },
  {
    matcher: /\/_next\/static\/.+\.css$/i,
    handler: new CacheFirst({
      cacheName: "next-static-css-assets",
      plugins: [new ExpirationPlugin({ maxEntries: 32, maxAgeSeconds: 86400, maxAgeFrom: "last-used" })],
    }),
  },
  // Document/navigation requests: NetworkOnly, not NetworkFirst — pages are
  // never served from a stale cache, but NetworkOnly still supports the
  // fallback plugin below, so a navigation that genuinely fails (no
  // network) falls back to /~offline instead of a raw browser error.
  {
    matcher: ({ request }) => request.mode === "navigate",
    handler: new NetworkOnly(),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: staticAssetCache,
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();

