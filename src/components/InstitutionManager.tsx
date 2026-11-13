"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ClassSummaryRow, Institution, InstitutionMembership } from "@/lib/institution";

type Teacher = { customer_id: string; full_name: string | null };

export default function InstitutionManager({
  membership,
  institution,
  teachers,
  classSummary,
}: {
  membership: InstitutionMembership | null;
  institution: Institution | null;
  teachers: Teacher[];
  classSummary: ClassSummaryRow[];
}) {
  const router = useRouter();

  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [copied, setCopied] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setCreateError("");

    const supabase = createClient();
    const { error } = await supabase.rpc("create_institution", { p_name: name.trim() }).single();
    if (error) {
      setCreateError(error.message);
      setCreating(false);
      return;
    }

    router.refresh();
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setJoinError("");

    const supabase = createClient();
    const { error } = await supabase.rpc("join_institution_by_code", { p_code: joinCode.trim() }).single();
    if (error) {
      setJoinError(error.message);
      setJoining(false);
      return;
    }

    router.refresh();
  }

  async function handleLeave() {
    if (!membership) return;
    setLeaving(true);
    setActionError("");

    const supabase = createClient();
    const { error } = await supabase.from("institution_memberships").delete().eq("id", membership.id);
    if (error) {
      setActionError(error.message);
      setLeaving(false);
      return;
    }

    router.refresh();
  }

  async function handleDelete() {
    if (!institution) return;
    if (!window.confirm(`Delete "${institution.name}"? This removes all memberships (classes keep running, just unlinked).`)) return;
    setDeleting(true);
    setActionError("");

    const supabase = createClient();
    const { error } = await supabase.from("institutions").delete().eq("id", institution.id);
    if (error) {
      setActionError(error.message);
      setDeleting(false);
      return;
    }

    router.refresh();
  }

  function copyCode() {
    if (!institution) return;
    navigator.clipboard?.writeText(institution.invite_code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  if (!membership || !institution) {
    return (
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <form onSubmit={handleCreate} className="card-surface rounded-2xl p-5">
          <h2 className="text-lg font-bold">Create an institution</h2>
          <p className="mt-1 text-sm text-white/60">You become its admin.</p>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Institution name"
            aria-label="Institution name"
            required
            className="mt-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
          <button
            type="submit"
            disabled={creating}
            className="mt-3 rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {creating ? "Creating…" : "Create"}
          </button>
          {createError && <p className="mt-2 text-sm text-red-400" role="alert">{createError}</p>}
        </form>

        <form onSubmit={handleJoin} className="card-surface rounded-2xl p-5">
          <h2 className="text-lg font-bold">Join an institution</h2>
          <p className="mt-1 text-sm text-white/60">With an invite code from its admin. You join as a teacher.</p>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Invite code"
            aria-label="Invite code"
            maxLength={12}
            required
            className="mt-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm uppercase tracking-wider outline-none focus:border-brand-blue-400"
          />
          <button
            type="submit"
            disabled={joining}
            className="mt-3 rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {joining ? "Joining…" : "Join"}
          </button>
          {joinError && <p className="mt-2 text-sm text-red-400" role="alert">{joinError}</p>}
        </form>
      </div>
    );
  }

  const isAdmin = membership.role === "admin";

  return (
    <div className="mt-8">
      <div className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <h2 className="text-lg font-bold">{institution.name}</h2>
          <p className="text-sm text-white/50">You are {isAdmin ? "the admin" : "a teacher member"}.</p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={copyCode}
            className="rounded-full border border-white/20 px-3 py-1 text-xs font-mono tracking-wider hover:bg-white/10"
            title="Click to copy"
          >
            {copied ? "Copied!" : institution.invite_code}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLeave}
            disabled={leaving}
            className="text-xs font-semibold text-red-400 hover:underline disabled:opacity-60"
          >
            {leaving ? "Leaving…" : "Leave"}
          </button>
        )}
      </div>
      {actionError && <p className="mt-3 text-sm text-red-400" role="alert">{actionError}</p>}

      {isAdmin && (
        <>
          <section className="mt-8">
            <h3 className="text-sm font-semibold text-white/70">Teachers ({teachers.length})</h3>
            {teachers.length === 0 ? (
              <p className="mt-2 text-sm text-white/50">No teachers yet — share the invite code above.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {teachers.map((t) => (
                  <div key={t.customer_id} className="card-surface rounded-xl p-3 text-sm">
                    {t.full_name ?? "Unnamed teacher"}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mt-8">
            <h3 className="text-sm font-semibold text-white/70">Classes in this institution</h3>
            {classSummary.length === 0 ? (
              <p className="mt-2 text-sm text-white/50">No classes tagged to this institution yet.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {classSummary.map((row) => (
                  <div key={row.class_id} className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm">
                    <div>
                      <p>{row.class_name}</p>
                      <p className="text-xs text-white/40">{row.teacher_name ?? "Unnamed teacher"}</p>
                    </div>
                    <span className="shrink-0 text-xs text-white/50">
                      {row.student_count} student{row.student_count === 1 ? "" : "s"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="mt-8 text-xs font-semibold text-red-400 hover:underline disabled:opacity-60"
          >
            {deleting ? "Deleting…" : "Delete institution"}
          </button>
        </>
      )}
    </div>
  );
}
