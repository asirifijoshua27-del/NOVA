import { describe, expect, test } from "vitest";
import { formatBibliography, formatCitation } from "./citations";
import type { ResearchSource } from "./research";

function makeSource(overrides: Partial<ResearchSource> = {}): ResearchSource {
  return {
    id: "1",
    project_id: "p1",
    title: "A Study of Things",
    url: "https://www.example.com/article",
    snippet: null,
    published_date: "2024-03-15",
    search_query: null,
    author: null,
    created_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("formatCitation", () => {
  test("APA with author and date", () => {
    const result = formatCitation(makeSource({ author: "J. Smith" }), "APA");
    expect(result).toBe("J. Smith. (2024). A Study of Things. example.com. https://www.example.com/article");
  });

  test("APA omits author when absent, never guesses one", () => {
    const result = formatCitation(makeSource({ author: null }), "APA");
    expect(result).toBe("(2024). A Study of Things. example.com. https://www.example.com/article");
  });

  test("falls back to n.d. when published_date is absent", () => {
    const result = formatCitation(makeSource({ published_date: null }), "APA");
    expect(result).toContain("(n.d.)");
  });

  test("MLA style", () => {
    const result = formatCitation(makeSource({ author: "J. Smith" }), "MLA");
    expect(result).toBe('J. Smith. "A Study of Things." example.com, 2024, https://www.example.com/article.');
  });

  test("Harvard style includes the source and a viewed-on date", () => {
    const result = formatCitation(makeSource({ author: "J. Smith" }), "Harvard");
    expect(result).toContain("J. Smith 2024, A Study of Things, example.com, viewed");
    expect(result).toContain("<https://www.example.com/article>");
  });

  test("IEEE style with a known year does not double the period", () => {
    const result = formatCitation(makeSource({ author: "J. Smith" }), "IEEE");
    expect(result).toContain('2024. [Online]');
    expect(result).not.toContain("2024..");
  });

  // Regression test for a real bug found and fixed this session: IEEE's
  // year fallback produced "n.d.." (double period) when published_date
  // was absent, before a conditional check was added.
  test("IEEE style with no date (n.d.) does not double the period", () => {
    const result = formatCitation(makeSource({ published_date: null }), "IEEE");
    expect(result).toContain("n.d. [Online]");
    expect(result).not.toContain("n.d..");
  });

  test("strips a leading www. from the site name (the raw URL is printed separately and keeps its own www.)", () => {
    const result = formatCitation(makeSource({ url: "https://www.gov.example/page" }), "APA");
    // The site name appears right after the year, before the URL — check that
    // specific occurrence lacks "www.", not the whole string (which still
    // legitimately contains the untouched raw URL with its own "www.").
    expect(result).toBe("(2024). A Study of Things. gov.example. https://www.gov.example/page");
  });
});

describe("formatBibliography", () => {
  test("returns citations in the same order as the input sources", () => {
    const sources = [
      makeSource({ id: "1", title: "First" }),
      makeSource({ id: "2", title: "Second" }),
      makeSource({ id: "3", title: "Third" }),
    ];
    const result = formatBibliography(sources, "APA");
    expect(result).toHaveLength(3);
    expect(result[0]).toContain("First");
    expect(result[1]).toContain("Second");
    expect(result[2]).toContain("Third");
  });

  test("returns an empty array for no sources", () => {
    expect(formatBibliography([], "APA")).toEqual([]);
  });
});
