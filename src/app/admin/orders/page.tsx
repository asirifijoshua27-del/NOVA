import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import { divisions } from "@/lib/content";
import type { Order } from "@/lib/orders";

export const metadata: Metadata = { title: "Admin — Orders" };
export const instant = false;

export default async function AdminOrdersPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("*, customer:profiles(full_name, email)")
    .order("created_at", { ascending: false })
    .returns<(Order & { customer: { full_name: string | null; email: string } | null })[]>();

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Orders</h1>
        <Link href="/admin" className="text-sm text-brand-blue-400 hover:underline">← Admin home</Link>
      </div>

      <div className="mt-8 space-y-3">
        {(!orders || orders.length === 0) && (
          <p className="text-sm text-white/50">No orders yet.</p>
        )}
        {orders?.map((order) => {
          const divisionName = divisions.find((d) => d.slug === order.division)?.name ?? order.division;
          return (
            <Link
              key={order.id}
              href={`/admin/orders/${order.id}`}
              className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 hover:border-brand-purple-400/40"
            >
              <div>
                <p className="font-semibold">{order.title}</p>
                <p className="text-xs text-white/50">
                  {order.customer?.full_name ?? order.customer?.email} · {divisionName} · {new Date(order.created_at).toLocaleDateString()}
                </p>
              </div>
              <OrderStatusBadge status={order.status} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
