import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";

// Creates the `purchases` row for a credit top-up. Deliberately does NOT let
// the client supply a price or credit amount — those come from the
// credit_packages row looked up here, so a tampered request body can never
// buy credits for less than the admin-configured price. The resulting
// purchaseId is then handed to the existing, unmodified
// /api/payments/paystack/initialize route, exactly like a marketplace
// checkout — this is the only new code in the whole payment path.
export async function POST(request: NextRequest) {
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

  const packageId = String(body.packageId ?? "");
  if (!packageId) {
    return NextResponse.json({ error: "Missing packageId." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: pkg } = await supabase
    .from("credit_packages")
    .select("id, price, is_active")
    .eq("id", packageId)
    .single();

  if (!pkg || !pkg.is_active) {
    return NextResponse.json({ error: "That credit package is not available." }, { status: 404 });
  }

  const { data: purchase, error: insertError } = await supabase
    .from("purchases")
    .insert({ customer_id: user.id, total: pkg.price, credit_package_id: pkg.id })
    .select("id")
    .single();

  if (insertError || !purchase) {
    console.error("Could not create credit purchase:", insertError?.message);
    return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ purchaseId: purchase.id });
}
