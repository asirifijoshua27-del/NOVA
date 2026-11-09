// A simple keyword-matching chatbot that needs no AI service at all. Used
// whenever ANTHROPIC_API_KEY isn't set, and as the automatic fallback if a
// live AI call fails at runtime — the brief requires the chatbot to keep
// working when AI is unavailable, not just show an error.

import { divisions, faqs, servicePricing, siteConfig } from "@/lib/content";

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "do", "does", "can", "i", "you", "to", "for",
  "of", "in", "on", "and", "or", "what", "how", "my", "me", "your", "it",
  "with", "about", "this", "that", "will", "be", "have", "has", "need",
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
  );
}

function overlapScore(a: Set<string>, b: Set<string>): number {
  let score = 0;
  for (const word of a) if (b.has(word)) score += 1;
  return score;
}

export type FallbackReply = { text: string; matchedQuestion?: string };

export function getFallbackReply(message: string): FallbackReply {
  const userWords = tokenize(message);

  let best: { score: number; q: string; a: string } | null = null;
  for (const faq of faqs) {
    const score = overlapScore(userWords, tokenize(`${faq.q} ${faq.a}`));
    if (!best || score > best.score) best = { score, q: faq.q, a: faq.a };
  }

  for (const d of divisions) {
    const score = overlapScore(
      userWords,
      tokenize(`${d.name} ${d.shortName} ${d.description} ${d.offerings.join(" ")}`),
    );
    const a = `${d.name} — ${d.description} You can see full details and start an order at /services/${d.slug}.`;
    if (!best || score > best.score) best = { score, q: d.name, a };
  }

  // Pricing questions ("how much does X cost") are common enough to deserve
  // their own match pass against the actual price list, not just FAQ text.
  for (const p of servicePricing) {
    const score = overlapScore(userWords, tokenize(p.service)) + (userWords.has("cost") || userWords.has("price") || userWords.has("much") ? 1 : 0);
    const a = `${p.service}: ${p.price}${p.note ? ` (${p.note})` : ""}. See /pricing for the full list — exact quotes depend on complexity.`;
    if (!best || score > best.score) best = { score, q: p.service, a };
  }

  if (best && best.score >= 2) {
    return { text: best.a, matchedQuestion: best.q };
  }

  return {
    text:
      `I'm not fully sure about that one. You can browse our services at /services, check pricing at /pricing, ` +
      `or reach a real person on WhatsApp — there's a button in the bottom corner of the site. ` +
      `You can also use the contact form and we'll reply within one business day.`,
  };
}

export function buildChatSystemPrompt(): string {
  const divisionLines = divisions
    .map((d) => `- ${d.name}: ${d.description}`)
    .join("\n");
  const faqLines = faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n");

  return (
    `You are the website support chat for ${siteConfig.name}, an AI-powered digital ` +
    `studio in ${siteConfig.city} offering video production, chatbot development, ` +
    `graphic design and digital products. Answer only questions about this business ` +
    `using the information below. Keep answers under 60 words, friendly and direct. ` +
    `If asked something you don't know (exact delivery dates, specific order status, ` +
    `anything personal), say you don't have that info and suggest contacting the team ` +
    `via the Contact page or WhatsApp. Never invent prices, policies or features not ` +
    `listed below. Never discuss topics unrelated to this business. Reply in plain ` +
    `text only — no markdown, no asterisks for bold/italic, no bullet points or ` +
    `headings; this chat widget displays raw text.\n\n` +
    `Services:\n${divisionLines}\n\nFAQ:\n${faqLines}`
  );
}
