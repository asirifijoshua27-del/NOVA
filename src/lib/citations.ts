import type { ReferencingStyle, ResearchSource } from "./research";

// Deterministic, code-only citation formatting — never AI-generated, so
// there's nothing here that can be invented. Built only from fields this app
// actually has: title, url, published_date (-> year), a hostname-derived
// site name, and author (always student-entered, never auto-filled — Tavily
// search results don't reliably give one). When author or year is unknown,
// it's correctly omitted rather than guessed. These are simplified,
// best-effort citations, not formally perfect APA/MLA/Harvard/IEEE — real
// academic citation needs more structured data (publisher, access date
// conventions, etc.) than a search result snippet provides.

function siteName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function yearOf(publishedDate: string | null): string {
  if (!publishedDate) return "n.d.";
  const year = new Date(publishedDate).getFullYear();
  return Number.isFinite(year) ? String(year) : "n.d.";
}

export function formatCitation(source: ResearchSource, style: ReferencingStyle): string {
  const author = source.author?.trim() || "";
  const title = source.title;
  const site = siteName(source.url);
  const year = yearOf(source.published_date);
  const url = source.url;

  switch (style) {
    case "APA":
      return `${author ? `${author}. ` : ""}(${year}). ${title}. ${site}. ${url}`;
    case "MLA":
      return `${author ? `${author}. ` : ""}"${title}." ${site}, ${year}, ${url}.`;
    case "Harvard": {
      const accessed = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      return `${author ? `${author} ` : ""}${year}, ${title}, ${site}, viewed ${accessed}, <${url}>.`;
    }
    case "IEEE":
      return `${author ? `${author}, ` : ""}"${title}," ${site}, ${year}${year.endsWith(".") ? "" : "."} [Online]. Available: ${url}`;
  }
}

// Returned in the SAME order as `sources` — callers render these as an
// ordered list so the visual numbering matches a draft's [1] [2] [3]
// in-text markers, without baking a redundant number into the string itself.
export function formatBibliography(sources: ResearchSource[], style: ReferencingStyle): string[] {
  return sources.map((s) => formatCitation(s, style));
}
