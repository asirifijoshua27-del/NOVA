import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/supabase/actions";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";

export const metadata: Metadata = { title: "Admin — Enquiries" };
export const instant = false;

type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  service: string | null;
  message: string;
  createdAt: string;
};

async function getLocalLeads(): Promise<Lead[]> {
  await connection();
  try {
    const raw = await readFile(path.join(process.cwd(), "data", "leads.json"), "utf-8");
    return (JSON.parse(raw) as Lead[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

async function getDbLeads(): Promise<{
  leads: Lead[];
  customerCount: number;
  orderCount: number;
  pendingPurchaseCount: number;
}> {
  const supabase = await createClient();

  const [{ data: enquiries }, { count: customerCount }, { count: orderCount }, { count: pendingPurchaseCount }] =
    await Promise.all([
      supabase.from("enquiries").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("orders").select("id", { count: "exact", head: true }),
      supabase.from("purchases").select("id", { count: "exact", head: true }).eq("status", "pending_payment"),
    ]);

  const leads: Lead[] = (enquiries ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    service: row.service,
    message: row.message,
    createdAt: row.created_at,
  }));

  return {
    leads,
    customerCount: customerCount ?? 0,
    orderCount: orderCount ?? 0,
    pendingPurchaseCount: pendingPurchaseCount ?? 0,
  };
}

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    // No database yet — fall back to showing enquiries saved locally by the
    // contact form, but with no real access control. Flagged clearly below.
    const leads = await getLocalLeads();
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          ⚠️ No database connected — showing <code>data/leads.json</code> with{" "}
          <strong>no login protection</strong>. Connect Supabase (see README) to get a real,
          password-protected admin view.
        </div>
        <h1 className="mt-6 text-3xl font-extrabold">Enquiries ({leads.length})</h1>
        <LeadsList leads={leads} />
      </div>
    );
  }

  const user = await getAuthUser();
  if (!user || user.role !== "admin") return <SupabaseSetupNotice />;

  const { leads, customerCount, orderCount, pendingPurchaseCount } = await getDbLeads();

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Admin</h1>
          <p className="mt-1 text-sm text-white/60">Signed in as {user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/admin/orders" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Manage orders
          </Link>
          <Link href="/admin/products" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Manage products
          </Link>
          <Link href="/admin/purchases" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Manage purchases
          </Link>
          <Link href="/admin/credits" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Credits &amp; pricing
          </Link>
          <form action={signOut}>
            <button type="submit" className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
              Log out
            </button>
          </form>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface rounded-xl p-5">
          <p className="text-xs uppercase tracking-wide text-white/50">Registered customers</p>
          <p className="mt-1 text-3xl font-extrabold">{customerCount}</p>
        </div>
        <Link href="/admin/orders" className="card-surface rounded-xl p-5 hover:border-brand-purple-400/40">
          <p className="text-xs uppercase tracking-wide text-white/50">Orders placed</p>
          <p className="mt-1 text-3xl font-extrabold">{orderCount}</p>
        </Link>
        <Link href="/admin/purchases" className="card-surface rounded-xl p-5 hover:border-brand-purple-400/40">
          <p className="text-xs uppercase tracking-wide text-white/50">Purchases awaiting confirmation</p>
          <p className="mt-1 text-3xl font-extrabold">{pendingPurchaseCount}</p>
        </Link>
        <div className="card-surface rounded-xl p-5">
          <p className="text-xs uppercase tracking-wide text-white/50">Enquiries received</p>
          <p className="mt-1 text-3xl font-extrabold">{leads.length}</p>
        </div>
      </div>

      <h2 className="mt-10 text-xl font-bold">Enquiries</h2>
      <LeadsList leads={leads} />
    </div>
  );
}

function LeadsList({ leads }: { leads: Lead[] }) {
  if (leads.length === 0) {
    return <p className="mt-6 text-sm text-white/50">No enquiries yet — they&apos;ll appear here as soon as someone submits the contact form.</p>;
  }

  return (
    <div className="mt-6 space-y-4">
      {leads.map((lead) => (
        <div key={lead.id} className="card-surface rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{lead.name}</p>
            <p className="text-xs text-white/40">{new Date(lead.createdAt).toLocaleString()}</p>
          </div>
          <p className="mt-1 text-sm text-white/60">
            {lead.email} {lead.phone && `· ${lead.phone}`} {lead.service && `· ${lead.service}`}
          </p>
          <p className="mt-2 text-sm text-white/80">{lead.message}</p>
        </div>
      ))}
    </div>
  );
}
