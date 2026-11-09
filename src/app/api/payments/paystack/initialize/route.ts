import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/serviceClient";
import { initializeTransaction, isPaystackConfigured } from "@/lib/paystack";

export async function POST(request: NextRequest) {
  if (!isPaystackConfigured()) {
    return NextResponse.json({ error: "Online payment isn't configured yet. Use the manual payment option instead." }, { status: 503 });
  }

  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const purchaseId = String(body.purchaseId ?? "");
  if (!purchaseId) {
    return NextResponse.json({ error: "Missing purchaseId." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: purchase } = await supabase
    .from("purchases")
    .select("id, customer_id, status, total")
    .eq("id", purchaseId)
    .single();

  if (!purchase || purchase.customer_id !== user.id) {
    return NextResponse.json({ error: "Purchase not found." }, { status: 404 });
  }
  if (purchase.status !== "pending_payment") {
    return NextResponse.json({ error: "This purchase has already been resolved." }, { status: 409 });
  }

  const reference = `nova_${randomUUID()}`;

  const serviceSupabase = createServiceClient();
  const { error: insertError } = await serviceSupabase.from("transactions").insert({
    purchase_id: purchase.id,
    provider: "paystack",
    reference,
    amount: purchase.total,
    status: "pending",
  });
  if (insertError) {
    console.error("Could not insert transaction row:", insertError.message);
    return NextResponse.json({ error: "Could not start payment. Please try again." }, { status: 500 });
  }

  try {
    const { authorizationUrl } = await initializeTransaction({
      email: user.email,
      amountGHS: Number(purchase.total),
      reference,
      callbackUrl: `${request.nextUrl.origin}/checkout/callback`,
      metadata: { purchaseId: purchase.id },
    });
    return NextResponse.json({ authorizationUrl });
  } catch (err) {
    console.error("Paystack initialize failed:", err);
    return NextResponse.json({ error: "Could not start payment. Please try again or use the manual payment option." }, { status: 502 });
  }
}
