import { describe, expect, test } from "vitest";
import { getFallbackReply } from "./chatFallback";

// Tested against the real src/lib/content.ts data, not a mock — these are
// both regression cases for real bugs found and fixed live this session.
describe("getFallbackReply", () => {
  test("matches a real FAQ question", () => {
    const reply = getFallbackReply("Can I get revisions on my order?");
    expect(reply.matchedQuestion).toBe("Can I request revisions?");
    expect(reply.text).toContain("revision rounds");
  });

  // Regression test: this exact question originally matched nothing because
  // the fallback matcher only searched FAQs and division descriptions, not
  // the actual price list — fixed by also searching servicePricing.
  test("matches a real pricing question against the service price list", () => {
    const reply = getFallbackReply("How much does a logo cost?");
    expect(reply.text).toContain("Logo design");
    expect(reply.text).toContain("GH₵100");
  });

  test("falls through to the honest default for unrelated gibberish", () => {
    const reply = getFallbackReply("xyzzy plugh wobble");
    expect(reply.matchedQuestion).toBeUndefined();
    expect(reply.text).toContain("not fully sure");
  });
});
