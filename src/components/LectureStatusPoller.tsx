"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// While a lecture is still "processing" (the background transcription job
// kicked off by after() in /api/learning/lectures hasn't finished), poll its
// row every few seconds and refresh the page once it's no longer processing
// — replaces the old "refresh in a few seconds" manual instruction with an
// automatic one, now that transcription genuinely runs in the background
// instead of inline with the original request.
export default function LectureStatusPoller({ lectureId, status }: { lectureId: string; status: string }) {
  const router = useRouter();

  useEffect(() => {
    if (status !== "processing") return;
    const supabase = createClient();
    const interval = setInterval(async () => {
      const { data } = await supabase.from("lecture_recordings").select("status").eq("id", lectureId).single();
      if (data && data.status !== "processing") {
        clearInterval(interval);
        router.refresh();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [lectureId, status, router]);

  return null;
}
