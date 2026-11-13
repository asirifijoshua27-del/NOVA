"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function TeacherProfileToggle({ isTeacher }: { isTeacher: boolean }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleBecomeTeacher() {
    setSaving(true);
    setError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Your session expired — please log in again.");
      setSaving(false);
      return;
    }

    const { error: insertError } = await supabase.from("teacher_profiles").insert({ customer_id: user.id });
    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    router.refresh();
  }

  return (
    <div className="card-surface mt-6 rounded-2xl p-6">
      <h2 className="text-sm font-semibold text-white/80">Teaching</h2>
      {isTeacher ? (
        <p className="mt-2 text-sm text-white/60">
          You&apos;re set up as a teacher — manage your classes from{" "}
          <a href="/learning/classes" className="text-brand-blue-400 hover:underline">Classes</a>.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-white/60">
            Run a class and see who&apos;s enrolled — no application, just turn it on.
          </p>
          <button
            type="button"
            onClick={handleBecomeTeacher}
            disabled={saving}
            className="mt-3 rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Setting up…" : "Become a teacher"}
          </button>
        </>
      )}
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
