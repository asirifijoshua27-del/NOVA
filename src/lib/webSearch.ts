import "server-only";

// Server-only — never import this file from a Client Component.
//
// Real web search via Tavily, NOT Gemini. Live-tested this session: Gemini's
// built-in Google Search grounding (`tools: [{ googleSearch: {} }]`) 429s
// with RESOURCE_EXHAUSTED on the free tier for the entire Gemini 3.x family
// (confirmed against Google's own pricing page — paid-only), the same shape
// as the earlier image-generation discovery. Tavily's free "Researcher" plan
// needs no card: 1,000 API credits/month, confirmed directly against
// tavily.com/pricing. `search_depth: "basic"` costs 1 credit/call (vs. 2 for
// "advanced"), so this always uses "basic" to make the free allowance last.

export function isWebSearchConfigured(): boolean {
  return Boolean(process.env.TAVILY_API_KEY);
}

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
  publishedDate: string | null;
};

type TavilyResult = {
  title: string;
  url: string;
  content: string;
  published_date?: string | null;
};

type TavilyResponse = {
  results: TavilyResult[];
};

export async function searchWeb(query: string, maxResults = 5): Promise<SearchResult[]> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.TAVILY_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      search_depth: "basic",
      max_results: maxResults,
      include_published_date: true,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Tavily search failed (${response.status}): ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as TavilyResponse;
  return (data.results ?? []).map((r) => ({
    title: r.title,
    url: r.url,
    snippet: r.content,
    publishedDate: r.published_date ?? null,
  }));
}
