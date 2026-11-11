import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import type { StudentNote } from "@/lib/learning";

export const metadata: Metadata = { title: "Your Notes" };
export const instant = false;

export default async function NotesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const supabase = await createClient();
  const { data: notes } = await supabase
    .from("student_notes")
    .select("*")
    .eq("customer_id", user.id)
    .order("updated_at", { ascending: false })
    .returns<StudentNote[]>();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">My Notes</h1>
        <Link href="/learning/notes/new" className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white">
          + New note
        </Link>
      </div>

      <div className="mt-6 space-y-3">
        {(!notes || notes.length === 0) && <p className="text-sm text-white/50">No notes yet — click &quot;New note&quot; to write your first one.</p>}
        {notes?.map((n) => (
          <Link key={n.id} href={`/learning/notes/${n.id}`} className="card-surface block rounded-xl p-4 hover:border-brand-purple-400/40">
            <p className="font-semibold">{n.title}</p>
            <p className="mt-1 text-xs text-white/50">{new Date(n.updated_at).toLocaleString()}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
