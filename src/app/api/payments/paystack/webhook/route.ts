import { NextResponse, type NextRequest } from "next/server";
import { finalizeTransactionIfPaid, verifyWebhookSignature } from "@/lib/paystack";

// Paystack calls this server-to-server when a transaction's status changes.
// Must read the RAW body for signature verification — never request.json()
// first, since that would consume/alter the body before we can check it.
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signatureHeader = request.headers.get("paystack-signature") ?? request.headers.get("x-paystack-signature");
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET;

  if (!secret || !verifyWebhookSignature(rawBody, signatureHeader, secret)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  // Acknowledge quickly (Paystack retries for 72h if we don't 200) — only
  // charge.success needs action; anything else is just acknowledged.
  if (event.event === "charge.success" && event.data?.reference) {
    try {
      await finalizeTransactionIfPaid(event.data.reference);
    } catch (err) {
      console.error("Webhook finalize failed:", err);
      // Still 200 — Paystack would otherwise retry for 72h on a reference
      // that may be permanently unresolvable (e.g. already cleaned up).
      // The checkout-callback path is the primary confirmation route anyway.
    }
  }

  return NextResponse.json({ received: true });
}
