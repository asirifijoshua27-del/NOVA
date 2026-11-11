"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { LEARNING_LEVELS, type StudentProfile } from "@/lib/learning";

export default function StudentProfileForm({ profile }: { profile: StudentProfile | null }) {
  const router = useRouter();
  const [learningLevel, setLearningLevel] = useState(profile?.learning_level ?? "");
  const [institutionName, setInstitutionName] = useState(profile?.institution_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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

    const { error: upsertError } = await supabase.from("student_profiles").upsert({
      customer_id: user.id,
      learning_level: learningLevel || null,
      institution_name: institutionName || null,
      bio: bio || null,
    });

    if (upsertError) {
      setError(upsertError.message);
      setSaving(false);
      return;
    }

    router.push("/learning/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface mt-6 space-y-4 rounded-2xl p-6">
      <div>
        <label htmlFor="learningLevel" className="text-sm font-medium text-white/80">Learning level</label>
        <select
          id="learningLevel"
          value={learningLevel}
          onChange={(e) => setLearningLevel(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        >
          <option value="">Select one</option>
          {LEARNING_LEVELS.map((level) => (
            <option key={level} value={level}>{level}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="institutionName" className="text-sm font-medium text-white/80">School / institution (optional)</label>
        <input
          id="institutionName"
          value={institutionName}
          onChange={(e) => setInstitutionName(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div>
        <label htmlFor="bio" className="text-sm font-medium text-white/80">About you (optional)</label>
        <textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
