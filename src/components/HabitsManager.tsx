"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { computeStreak, recentDates } from "@/lib/habits";
import type { HabitLog, PersonalHabit } from "@/lib/learning";

const DAYS_SHOWN = 14;

export default function HabitsManager({
  initialHabits,
  initialLogs,
}: {
  initialHabits: PersonalHabit[];
  initialLogs: HabitLog[];
}) {
  const [habits, setHabits] = useState(initialHabits);
  const [logs, setLogs] = useState(initialLogs);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const days = recentDates(DAYS_SHOWN);
  const logDatesFor = (habitId: string) => logs.filter((l) => l.habit_id === habitId).map((l) => l.log_date);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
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

    const { data, error: insertError } = await supabase
      .from("personal_habits")
      .insert({ customer_id: user.id, title: title.trim() })
      .select("*")
      .single<PersonalHabit>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create habit.");
      setSaving(false);
      return;
    }

    setHabits((prev) => [data, ...prev]);
    setTitle("");
    setSaving(false);
  }

  async function toggleDay(habit: PersonalHabit, day: string) {
    const supabase = createClient();
    const existing = logs.find((l) => l.habit_id === habit.id && l.log_date === day);

    if (existing) {
      const { error: deleteError } = await supabase.from("habit_logs").delete().eq("id", existing.id);
      if (deleteError) {
        setError(deleteError.message);
        return;
      }
      setLogs((prev) => prev.filter((l) => l.id !== existing.id));
    } else {
      const { data, error: insertError } = await supabase
        .from("habit_logs")
        .insert({ habit_id: habit.id, log_date: day })
        .select("*")
        .single<HabitLog>();
      if (insertError || !data) {
        setError(insertError?.message ?? "Could not log that day.");
        return;
      }
      setLogs((prev) => [...prev, data]);
    }
  }

  async function toggleArchived(habit: PersonalHabit) {
    const supabase = createClient();
    const newStatus = habit.status === "active" ? "archived" : "active";
    const { error: updateError } = await supabase.from("personal_habits").update({ status: newStatus }).eq("id", habit.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setHabits((prev) => prev.map((h) => (h.id === habit.id ? { ...h, status: newStatus } : h)));
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("personal_habits").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setHabits((prev) => prev.filter((h) => h.id !== id));
    setLogs((prev) => prev.filter((l) => l.habit_id !== id));
  }

  const visibleHabits = habits.filter((h) => showArchived || h.status === "active");

  return (
    <div className="mt-8">
      <form onSubmit={handleAdd} className="card-surface flex flex-wrap gap-3 rounded-2xl p-5">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Habit (e.g. Review flashcards daily)"
          aria-label="Habit title"
          required
          className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Adding…" : "+ Add habit"}
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}

      <label className="mt-4 flex items-center gap-2 text-xs text-white/60">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
        Show archived habits
      </label>

      <div className="mt-4 space-y-3">
        {visibleHabits.length === 0 && <p className="text-sm text-white/50">No habits to show.</p>}
        {visibleHabits.map((h) => {
          const dates = logDatesFor(h.id);
          const loggedSet = new Set(dates);
          const streak = computeStreak(dates);
          return (
            <div key={h.id} className="card-surface rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={`font-semibold ${h.status === "archived" ? "text-white/40" : ""}`}>{h.title}</p>
                  <p className="text-xs text-white/40">{streak > 0 ? `${streak}-day streak` : "No current streak"}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleArchived(h)}
                    className="text-xs font-semibold text-brand-blue-400 hover:underline"
                  >
                    {h.status === "active" ? "Archive" : "Unarchive"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(h.id)}
                    aria-label={`Delete "${h.title}"`}
                    className="text-xs font-semibold text-red-400 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <div className="mt-3 flex gap-1.5 overflow-x-auto pr-1">
                {days.map((day) => {
                  const checked = loggedSet.has(day);
                  const dayLabel = new Date(day).toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(h, day)}
                      aria-label={`${checked ? "Unmark" : "Mark"} "${h.title}" done on ${dayLabel}`}
                      title={dayLabel}
                      className={`h-6 w-6 shrink-0 rounded-full border text-[10px] transition ${
                        checked
                          ? "border-transparent bg-gradient-to-r from-brand-blue-500 to-brand-purple-500"
                          : "border-white/20 hover:border-brand-blue-400"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
