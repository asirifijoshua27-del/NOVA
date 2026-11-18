import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import SupabaseSetupNotice from "@/components/SupabaseSetupNotice";
import LectureChat from "@/components/LectureChat";
import type { LectureRecording } from "@/lib/learning";

export const metadata: Metadata = { title: "Lecture Chat" };
export const instant = false;

export default async function LectureChatPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const user = await getAuthUser();
  if (!user) return <SupabaseSetupNotice />;

  const { id } = await params;
  const supabase = await createClient();
  const { data: lecture } = await supabase.from("lecture_recordings").select("*").eq("id", id).single<LectureRecording>();
  if (!lecture || lecture.customer_id !== user.id) return notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/learning/lectures/${lecture.id}`} className="text-sm text-brand-blue-400 hover:underline">← Back to lecture</Link>

      <h2 className="mt-4 text-2xl font-bold">Chat — {lecture.file_name}</h2>

      {lecture.status !== "ready" || !lecture.transcript ? (
        <p className="mt-6 text-sm text-white/60">This recording isn&apos;t transcribed yet.</p>
      ) : (
        <div className="mt-6">
          <LectureChat lectureId={lecture.id} />
        </div>
      )}
    </div>
  );
}
