import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isPaystackConfigured } from "@/lib/paystack";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import CheckoutForm from "./CheckoutForm";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  return <CheckoutForm paystackEnabled={isPaystackConfigured()} />;
}
