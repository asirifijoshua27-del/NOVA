// Pure date-math — kept out of the React component so streak logic is a
// plain function, not a side effect of render order.

function toDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Current streak length, counting backward from today. A streak only
 * counts if today or yesterday is logged (otherwise it's genuinely broken,
 * not "about to resume") — walks back one calendar day at a time while that
 * day is present in the log set.
 */
export function computeStreak(logDates: string[]): number {
  const logged = new Set(logDates);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const cursor = new Date(today);
  if (!logged.has(toDateOnly(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!logged.has(toDateOnly(cursor))) return 0;
  }

  let streak = 0;
  while (logged.has(toDateOnly(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** The last `days` calendar dates (oldest first), as "YYYY-MM-DD" strings. */
export function recentDates(days: number): string[] {
  const out: string[] = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() - (days - 1));
  for (let i = 0; i < days; i++) {
    out.push(toDateOnly(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}
