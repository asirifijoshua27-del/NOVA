import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import OrderFilesList, { type DisplayFile } from "@/components/OrderFilesList";
import OrderMessages, { type DisplayMessage } from "@/components/OrderMessages";
import { divisions } from "@/lib/content";
import type { Order, OrderFile, OrderMessage } from "@/lib/orders";
import AdminOrderControls from "./AdminOrderControls";
import DeliverableUpload from "./DeliverableUpload";

export const metadata: Metadata = { title: "Admin — Order" };
export const instant = false;

export default async function AdminOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, customer:profiles(full_name, email, phone)")
    .eq("id", id)
    .single<Order & { customer: { full_name: string | null; email: string; phone: string | null } | null }>();

  if (!order) return notFound();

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
    senderName: m.sender_id === user.id ? "You" : (m.sender?.full_name ?? "Customer"),
    isOwnMessage: m.sender_id === user.id,
    isFromAdmin: m.sender?.role === "admin",
  }));

  const divisionName = divisions.find((d) => d.slug === order.division)?.name ?? order.division;

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <Link href="/admin/orders" className="text-sm text-brand-blue-400 hover:underline">← All orders</Link>

      <div className="mt-4">
        <h1 className="text-2xl font-extrabold">{order.title}</h1>
        <p className="mt-1 text-sm text-white/60">
          {divisionName} · {order.customer?.full_name ?? "—"} ({order.customer?.email}){order.customer?.phone ? ` · ${order.customer.phone}` : ""}
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="card-surface rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white/70">Brief</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-white/85">{order.brief}</p>
          </div>

          <div className="card-surface rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white/70">Files</h2>
            <div className="mt-3">
              <OrderFilesList files={files} emptyText="No files yet." />
            </div>
            <div className="mt-4 border-t border-white/10 pt-4">
              <DeliverableUpload orderId={order.id} adminId={user.id} />
            </div>
          </div>

          <div className="card-surface rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white/70">Messages</h2>
            <div className="mt-3">
              <OrderMessages orderId={order.id} userId={user.id} messages={messages} />
            </div>
          </div>
        </div>

        <AdminOrderControls order={order} />
      </div>
    </div>
  );
}
