// Vitest runs outside Next.js's own bundler, which is what normally swaps
// "server-only" for a no-op when bundling for the server (and leaves its
// real, throwing implementation in place only for an accidental client
// bundle). Without this alias, importing any file that does `import
// "server-only"` would throw immediately in a test.
export {};
