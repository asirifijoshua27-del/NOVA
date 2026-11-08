import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import OrderStatusBadge from "@/components/OrderStatusBadge";
import OrderFilesList, { type DisplayFile } from "@/components/OrderFilesList";
import OrderMessages, { type DisplayMessage } from "@/components/OrderMessages";
import { divisions } from "@/lib/content";
import type { Order, OrderFile, OrderMessage } from "@/lib/orders";

export const metadata: Metadata = { title: "Order Details" };
export const instant = false;

export default async function CustomerOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase.from("orders").select("*").eq("id", id).single<Order>();
  if (!order || order.customer_id !== user.id) return notFound();

  const { data: fileRows } = await supabase
    .from("order_files")
    .select("*")
    .eq("order_id", id)
    .order("created_at", { ascending: true })
    .returns<OrderFile[]>();

  const files: DisplayFile[] = await Promise.all(
    (fileRows ?? []).map(async (f) => {
      const { data: signed } = await supabase.storage.from("order-files").createSignedUrl(f.file_path, 3600);
      return { id: f.id, fileName: f.file_name, kind: f.kind, createdAt: f.created_at, url: signed?.signedUrl ?? null };
    }),
  );

  const { data: messageRows } = await supabase
    .from("order_messages")
    .select("*, sender:profiles(full_name, role)")
    .eq("order_id", id)
    .order("created_at", { ascending: true })
    .returns<(OrderMessage & { sender: { full_name: string | null; role: string } | null })[]>();

  const messages: DisplayMessage[] = (messageRows ?? []).map((m) => ({
    id: m.id,
    body: m.body,
    createdAt: m.created_at,
    senderName: m.sender_id === user.id ? "You" : (m.sender?.full_name ?? "Studio"),
    isOwnMessage: m.sender_id === user.id,
    isFromAdmin: m.sender?.role === "admin",
  }));

  const divisionName = divisions.find((d) => d.slug === order.division)?.name ?? order.division;

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Link href="/dashboard" className="text-sm text-brand-blue-400 hover:underline">← Dashboard</Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{order.title}</h1>
          <p className="mt-1 text-sm text-white/60">{divisionName} · Submitted {new Date(order.created_at).toLocaleDateString()}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="card-surface rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white/70">Brief</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-white/85">{order.brief}</p>
        </div>
        <div className="card-surface rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white/70">Order summary</h2>
          <dl className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-white/60">Price</dt><dd>{order.price ? `GH₵${order.price}` : "To be confirmed"}</dd></div>
            <div className="flex justify-between"><dt className="text-white/60">Revisions</dt><dd>{order.revisions_used} / {order.revisions_included} used</dd></div>
          </dl>
        </div>
      </div>

      <div className="mt-6 card-surface rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-white/70">Files</h2>
        <div className="mt-3">
          <OrderFilesList files={files} emptyText="No files yet." />
        </div>
      </div>

      <div className="mt-6 card-surface rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-white/70">Messages</h2>
        <div className="mt-3">
          <OrderMessages orderId={order.id} userId={user.id} messages={messages} />
        </div>
      </div>
    </div>
  );
}
