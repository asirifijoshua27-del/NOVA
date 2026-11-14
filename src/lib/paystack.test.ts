import { createHmac } from "crypto";
import { describe, expect, test } from "vitest";
import { verifyWebhookSignature } from "./paystack";

const secret = "test_secret";

function sign(body: string, t: number, withSecret = secret): string {
  const hex = createHmac("sha512", withSecret).update(`${t}.`).update(body).digest("hex");
  return `t=${t},v1=keyid:${hex}`;
}

describe("verifyWebhookSignature", () => {
  test("accepts a correctly signed, fresh body", () => {
    const body = JSON.stringify({ event: "charge.success" });
    const t = Math.floor(Date.now() / 1000);
    expect(verifyWebhookSignature(body, sign(body, t), secret)).toBe(true);
  });

  test("rejects a tampered body (signature no longer matches)", () => {
    const t = Math.floor(Date.now() / 1000);
    const header = sign("original body", t);
    expect(verifyWebhookSignature("tampered body", header, secret)).toBe(false);
  });

  test("rejects a signature made with the wrong secret", () => {
    const body = "some payload";
    const t = Math.floor(Date.now() / 1000);
    const header = sign(body, t, "wrong_secret");
    expect(verifyWebhookSignature(body, header, secret)).toBe(false);
  });

  test("rejects a timestamp outside the 300-second replay window", () => {
    const body = "some payload";
    const staleTimestamp = Math.floor(Date.now() / 1000) - 400;
    const header = sign(body, staleTimestamp);
    expect(verifyWebhookSignature(body, header, secret)).toBe(false);
  });

  test("rejects a missing header", () => {
    expect(verifyWebhookSignature("body", null, secret)).toBe(false);
  });

  test("rejects a missing secret", () => {
    const body = "body";
    const t = Math.floor(Date.now() / 1000);
    expect(verifyWebhookSignature(body, sign(body, t), "")).toBe(false);
  });

  test("rejects a malformed header with no v1 entry", () => {
    const t = Math.floor(Date.now() / 1000);
    expect(verifyWebhookSignature("body", `t=${t}`, secret)).toBe(false);
  });

  test("rejects a header with a non-numeric timestamp", () => {
    expect(verifyWebhookSignature("body", "t=not-a-number,v1=keyid:abc123", secret)).toBe(false);
  });
});
