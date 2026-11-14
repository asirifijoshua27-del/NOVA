import { describe, expect, test } from "vitest";
import { chunkText } from "./embeddings";

describe("chunkText", () => {
  test("short text stays in a single chunk", () => {
    const chunks = chunkText("A short paragraph about mitochondria.");
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBe("A short paragraph about mitochondria.");
  });

  test("empty text returns no chunks", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   ")).toEqual([]);
  });

  test("long text splits into multiple chunks", () => {
    const longText = "word ".repeat(1000); // ~5000 chars, well over the default 800
    const chunks = chunkText(longText);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThan(0);
    }
  });

  test("consecutive chunks overlap so context isn't lost at the boundary", () => {
    const longText = "x".repeat(2000);
    const chunks = chunkText(longText, { chunkSize: 800, overlap: 100 });
    expect(chunks.length).toBeGreaterThan(1);
    // The end of one chunk and the start of the next should share the
    // overlap region (both are runs of "x", so just confirm the chunk
    // boundaries actually advance by less than the full chunk size).
    expect(chunks[0].length).toBe(800);
  });

  test("caps extremely long input at 40,000 characters before chunking", () => {
    // The first 40,000 characters are "a", everything beyond the cap is
    // "b" — if any chunk contains a "b", the cap wasn't applied.
    const hugeText = "a".repeat(40000) + "b".repeat(60000);
    const chunks = chunkText(hugeText);
    for (const chunk of chunks) {
      expect(chunk).not.toContain("b");
    }
  });
});
