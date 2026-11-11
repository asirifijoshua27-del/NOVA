import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/supabase/actions";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import { divisions } from "@/lib/content";
import type { Order } from "@/lib/orders";
import type { Purchase } from "@/lib/products";
import PurchaseStatusBadge from "@/components/PurchaseStatusBadge";
import type { Wallet } from "@/lib/credits";

export const metadata: Metadata = { title: "Customer Dashboard" };
export const instant = false;

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  // The proxy already redirects unauthenticated visitors to /login, but this
  // page checks again so it never renders customer data without a session.
  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const [{ data: orders }, { data: purchases }, { data: wallet }] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .returns<Order[]>(),
    supabase
      .from("purchases")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(3)
      .returns<Purchase[]>(),
    supabase.from("wallets").select("*").eq("customer_id", user.id).maybeSingle<Wallet>(),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Welcome{user.fullName ? `, ${user.fullName}` : ""}</h1>
          <p className="mt-1 text-sm text-white/60">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/wallet" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            {wallet?.balance ?? 0} credits
          </Link>
          {user.role === "admin" && (
            <Link href="/admin" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
              Admin panel
            </Link>
          )}
          <form action={signOut}>
            <button type="submit" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
              Log out
            </button>
          </form>
        </div>
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Learning Studio</h2>
          <Link href="/learning/dashboard" className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white">
            Open Learning Studio →
          </Link>
        </div>
        <p className="mt-2 text-sm text-white/60">
          Organise your courses, keep study notes, and track your tasks — a personal academic
          workspace, separate from your orders and purchases below.
        </p>
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">AI Image &amp; Video Studio</h2>
          <Link href="/dashboard/studio" className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white">
            Open Studio →
          </Link>
        </div>
        <p className="mt-2 text-sm text-white/60">
          Remove backgrounds for free, and spend credits on AI image/video generation — buy more
          anytime from your <Link href="/dashboard/wallet" className="text-brand-blue-400 hover:underline">wallet</Link>.
          Also try the <Link href="/dashboard/cv" className="text-brand-blue-400 hover:underline">AI CV Builder</Link> —
          a real, downloadable .docx, not just a generated image.
        </p>
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Your orders</h2>
          <Link href="/dashboard/orders/new" className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white">
            + New order
          </Link>
        </div>

        {(!orders || orders.length === 0) ? (
          <p className="mt-4 text-sm text-white/60">
            No orders yet. Click &quot;New order&quot; above to submit your first brief.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {orders.map((order) => {
              const divisionName = divisions.find((d) => d.slug === order.division)?.name ?? order.division;
              return (
                <Link
                  key={order.id}
                  href={`/dashboard/orders/${order.id}`}
                  className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
                >
                  <div>
                    <p className="font-semibold">{order.title}</p>
                    <p className="text-xs text-white/50">{divisionName} · {new Date(order.created_at).toLocaleDateString()}</p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Your purchases</h2>
          <Link href="/marketplace" className="text-sm font-medium text-brand-blue-400 hover:underline">
            Browse products →
          </Link>
        </div>

        {(!purchases || purchases.length === 0) ? (
          <p className="mt-4 text-sm text-white/60">No purchases yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {purchases.map((p) => (
              <Link
                key={p.id}
                href={`/dashboard/purchases/${p.id}`}
                className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
              >
                <div>
                  <p className="font-semibold">GH₵{p.total}</p>
                  <p className="text-xs text-white/50">{new Date(p.created_at).toLocaleDateString()}</p>
                </div>
                <PurchaseStatusBadge status={p.status} />
              </Link>
            ))}
            <Link href="/dashboard/purchases" className="inline-block text-sm text-brand-blue-400 hover:underline">
              See all purchases →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
