"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { generateJoinCode, type SchoolClass } from "@/lib/classroom";

const MAX_CODE_ATTEMPTS = 5;

export default function ClassesManager({
  isTeacher,
  initialTeacherClasses,
  initialJoinedClasses,
  institution,
}: {
  isTeacher: boolean;
  initialTeacherClasses: SchoolClass[];
  initialJoinedClasses: SchoolClass[];
  institution?: { id: string; name: string } | null;
}) {
  const [teacherClasses, setTeacherClasses] = useState(initialTeacherClasses);
  const [joinedClasses, setJoinedClasses] = useState(initialJoinedClasses);

  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  const [className, setClassName] = useState("");
  const [classDescription, setClassDescription] = useState("");
  const [classInstitutionId, setClassInstitutionId] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setJoinError("");

    const supabase = createClient();
    const { data, error } = await supabase.rpc("join_class_by_code", { p_code: joinCode.trim() }).single<SchoolClass>();

    if (error || !data) {
      setJoinError(error?.message ?? "Could not join that class.");
      setJoining(false);
      return;
    }

    setJoinedClasses((prev) => (prev.some((c) => c.id === data.id) ? prev : [data, ...prev]));
    setJoinCode("");
    setJoining(false);
  }

  async function handleLeave(classId: string) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("class_enrollments").delete().eq("class_id", classId).eq("student_id", user.id);
    if (error) {
      setJoinError(error.message);
      return;
    }
    setJoinedClasses((prev) => prev.filter((c) => c.id !== classId));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!className.trim()) return;
    setCreating(true);
    setCreateError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCreateError("Your session expired — please log in again.");
      setCreating(false);
      return;
    }

    let created: SchoolClass | null = null;
    let lastError = "";
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS && !created; attempt++) {
      const { data, error } = await supabase
        .from("classes")
        .insert({
          teacher_id: user.id,
          name: className.trim(),
          description: classDescription.trim() || null,
          join_code: generateJoinCode(),
          institution_id: classInstitutionId || null,
        })
        .select("*")
        .single<SchoolClass>();

      if (!error && data) {
        created = data;
      } else if (error?.code === "23505") {
        lastError = error.message; // join_code collision — retry with a new code
      } else {
        lastError = error?.message ?? "Could not create class.";
        break;
      }
    }

    if (!created) {
      setCreateError(lastError || "Could not create class — please try again.");
      setCreating(false);
      return;
    }

    setTeacherClasses((prev) => [created!, ...prev]);
    setClassName("");
    setClassDescription("");
    setClassInstitutionId("");
    setCreating(false);
  }

  async function handleDeleteClass(classId: string) {
    const supabase = createClient();
    const { error } = await supabase.from("classes").delete().eq("id", classId);
    if (error) {
      setCreateError(error.message);
      return;
    }
    setTeacherClasses((prev) => prev.filter((c) => c.id !== classId));
  }

  function copyCode(code: string, id: string) {
    navigator.clipboard?.writeText(code).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
    });
  }

  return (
    <div className="mt-8 space-y-10">
      {/* Join a class */}
      <section>
        <h2 className="text-lg font-bold">Join a class</h2>
        <form onSubmit={handleJoin} className="card-surface mt-3 flex flex-wrap gap-3 rounded-2xl p-5">
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Join code (e.g. 7F3KQP)"
            aria-label="Join code"
            maxLength={12}
            required
            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm uppercase tracking-wider outline-none focus:border-brand-blue-400"
          />
          <button
            type="submit"
            disabled={joining}
            className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {joining ? "Joining…" : "Join"}
          </button>
        </form>
        {joinError && <p className="mt-2 text-sm text-red-400" role="alert">{joinError}</p>}

        {joinedClasses.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">You haven&apos;t joined any classes yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {joinedClasses.map((c) => (
              <div key={c.id} className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
                <div>
                  <p className="font-semibold">{c.name}</p>
                  {c.description && <p className="text-xs text-white/50">{c.description}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <Link href={`/learning/classes/${c.id}/assignments`} className="text-xs font-semibold text-brand-blue-400 hover:underline">
                    Assignments
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleLeave(c.id)}
                    className="text-xs font-semibold text-red-400 hover:underline"
                  >
                    Leave
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My classes (teacher only) */}
      {isTeacher && (
        <section>
          <h2 className="text-lg font-bold">My classes</h2>
          <form onSubmit={handleCreate} className="card-surface mt-3 grid gap-3 rounded-2xl p-5 sm:grid-cols-4">
            <input
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Class name (e.g. Biology 101)"
              aria-label="Class name"
              required
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
            />
            <input
              value={classDescription}
              onChange={(e) => setClassDescription(e.target.value)}
              placeholder="Description (optional)"
              aria-label="Description"
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {creating ? "Creating…" : "+ Create class"}
            </button>
            {institution && (
              <select
                value={classInstitutionId}
                onChange={(e) => setClassInstitutionId(e.target.value)}
                aria-label="Institution (optional)"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-4"
              >
                <option value="">No institution</option>
                <option value={institution.id}>{institution.name}</option>
              </select>
            )}
          </form>
          {createError && <p className="mt-2 text-sm text-red-400" role="alert">{createError}</p>}

          {teacherClasses.length === 0 ? (
            <p className="mt-3 text-sm text-white/50">You haven&apos;t created a class yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {teacherClasses.map((c) => (
                <div key={c.id} className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
                  <div>
                    <Link href={`/learning/classes/${c.id}`} className="font-semibold hover:underline">{c.name}</Link>
                    {c.description && <p className="text-xs text-white/50">{c.description}</p>}
                    {c.institution_id && institution && c.institution_id === institution.id && (
                      <p className="text-xs text-brand-blue-400">{institution.name}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => copyCode(c.join_code, c.id)}
                      className="rounded-full border border-white/20 px-3 py-1 text-xs font-mono tracking-wider hover:bg-white/10"
                      title="Click to copy"
                    >
                      {copiedId === c.id ? "Copied!" : c.join_code}
                    </button>
                    <Link href={`/learning/classes/${c.id}`} className="text-xs font-semibold text-brand-blue-400 hover:underline">
                      Roster
                    </Link>
                    <Link href={`/learning/classes/${c.id}/assignments`} className="text-xs font-semibold text-brand-blue-400 hover:underline">
                      Assignments
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteClass(c.id)}
                      aria-label={`Delete "${c.name}"`}
                      className="text-xs font-semibold text-red-400 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
