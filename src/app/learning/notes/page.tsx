import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LearningPageLayout from "@/components/LearningPageLayout";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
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
    <LearningPageLayout title="My Notes" action={<Button href="/learning/notes/new">+ New note</Button>}>
      <div className="space-y-3">
        {(!notes || notes.length === 0) && <EmptyState message='No notes yet — click "New note" to write your first one.' />}
        {notes?.map((n) => (
          <Link key={n.id} href={`/learning/notes/${n.id}`} className="block">
            <Card padding="sm" className="hover:border-brand-purple-400/40">
              <p className="font-semibold">{n.title}</p>
              <p className="mt-1 text-xs text-white/50">{new Date(n.updated_at).toLocaleString()}</p>
            </Card>
          </Link>
        ))}
      </div>
    </LearningPageLayout>
  );
}
