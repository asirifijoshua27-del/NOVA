import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { createServiceClient, isServiceRoleConfigured } from "./supabase/serviceClient";

// Thin wrapper around Paystack's REST API — just a couple of plain fetch
// calls, so no SDK dependency. Reference: https://paystack.com/docs/payments/
//
// Fees confirmed on Paystack's own Ghana pricing page (not a third-party
// estimate): 1.95% per transaction, zero integration/monthly fee, supports
// Mobile Money + Card + Apple Pay, T+1 settlement.

const API_BASE = "https://api.paystack.co";

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

function secretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("Paystack is not configured. Set PAYSTACK_SECRET_KEY.");
  return key;
}

type InitializeResult = {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
};

// amountGHS is in whole cedis (e.g. 49.99) — Paystack's API wants the
// amount in pesewas (GHS's subunit, 100 pesewas = GH₵1), same idea as cents.
export async function initializeTransaction(params: {
  email: string;
  amountGHS: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<InitializeResult> {
  const res = await fetch(`${API_BASE}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      amount: Math.round(params.amountGHS * 100),
      currency: "GHS",
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata,
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.status) {
    throw new Error(json.message ?? `Paystack initialize failed (${res.status})`);
  }

  return {
    authorizationUrl: json.data.authorization_url,
    accessCode: json.data.access_code,
    reference: json.data.reference,
  };
}

type VerifyResult = {
  status: "success" | "failed" | "abandoned" | string;
  amountPesewas: number;
  currency: string;
  reference: string;
  paidAt: string | null;
  raw: unknown;
};

export async function verifyTransaction(reference: string): Promise<VerifyResult> {
  const res = await fetch(`${API_BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey()}` },
  });

  const json = await res.json();
  if (!res.ok || !json.status) {
    throw new Error(json.message ?? `Paystack verify failed (${res.status})`);
  }

  return {
    status: json.data.status,
    amountPesewas: json.data.amount,
    currency: json.data.currency,
    reference: json.data.reference,
    paidAt: json.data.paid_at ?? null,
    raw: json.data,
  };
}

// Verifies the `Paystack-Signature` header Paystack sends on webhook
// requests: "t=<unix seconds>,v1=<key id>:<hex hmac-sha512>" (possibly more
// than one v1 entry). Exact algorithm from Paystack's webhook docs.
export function verifyWebhookSignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;

  let t: number | null = null;
  const entries: { hex: string }[] = [];

  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    const key = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (key === "t") {
      if (t !== null || !/^\d+$/.test(value)) return false;
      t = Number(value);
    } else if (key === "v1") {
      const j = value.indexOf(":");
      if (j !== -1) entries.push({ hex: value.slice(j + 1) });
    }
  }

  if (t === null || entries.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - t) > 300) return false;

  const expected = createHmac("sha512", secret).update(`${t}.`).update(rawBody).digest();

  for (const { hex } of entries) {
    if (!/^[0-9a-f]{128}$/.test(hex)) continue;
    const given = Buffer.from(hex, "hex");
    if (given.length === expected.length && timingSafeEqual(expected, given)) return true;
  }
  return false;
}

// Shared by both the checkout-callback page and the webhook handler —
// whichever fires first confirms the payment; the other is a safe no-op.
// Re-verifies with Paystack directly rather than trusting a webhook payload
// or a client redirect alone, per Paystack's own integration guidance.
export async function finalizeTransactionIfPaid(reference: string): Promise<{ purchaseId: string | null; alreadyFinal: boolean }> {
  if (!isServiceRoleConfigured()) {
    throw new Error("Supabase service role is not configured — cannot finalize payments.");
  }
  const supabase = createServiceClient();

  const { data: transaction } = await supabase
    .from("transactions")
    .select("id, purchase_id, status, amount")
    .eq("reference", reference)
    .single();

  if (!transaction) throw new Error(`No transaction found for reference ${reference}`);
  if (transaction.status === "success") {
    return { purchaseId: transaction.purchase_id, alreadyFinal: true };
  }

  const verified = await verifyTransaction(reference);
  const expectedPesewas = Math.round(Number(transaction.amount) * 100);
  const amountMatches = verified.amountPesewas === expectedPesewas;

  if (verified.status === "success" && amountMatches) {
    await supabase
      .from("transactions")
      .update({ status: "success", paid_at: verified.paidAt ?? new Date().toISOString(), raw_payload: verified.raw })
      .eq("id", transaction.id);
    await supabase.from("purchases").update({ status: "paid" }).eq("id", transaction.purchase_id);
    return { purchaseId: transaction.purchase_id, alreadyFinal: false };
  }

  const finalStatus = verified.status === "success" && !amountMatches ? "failed" : verified.status;
  await supabase
    .from("transactions")
    .update({ status: finalStatus === "success" ? "failed" : finalStatus, raw_payload: verified.raw })
    .eq("id", transaction.id);

  return { purchaseId: transaction.purchase_id, alreadyFinal: false };
}
