import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { isAiConfigured } from "@/lib/ai";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import NewOrderForm from "./NewOrderForm";

export const metadata: Metadata = { title: "New Order" };
export const instant = false;

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ division?: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { division } = await searchParams;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-extrabold">Start a new order</h1>
      <p className="mt-2 text-sm text-white/60">
        Tell us what you need — we&apos;ll review your brief and confirm pricing before any
        work begins.
      </p>
      <div className="mt-8">
        <NewOrderForm userId={user.id} defaultDivision={division} aiEnabled={isAiConfigured()} />
      </div>
    </div>
  );
}
