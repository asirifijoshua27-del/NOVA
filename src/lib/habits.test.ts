import { describe, expect, test } from "vitest";
import { computeStreak, recentDates } from "./habits";

function daysAgo(n: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

describe("computeStreak", () => {
  test("counts a run of consecutive days ending today", () => {
    const dates = [daysAgo(0), daysAgo(1), daysAgo(2)];
    expect(computeStreak(dates)).toBe(3);
  });

  test("still counts a streak ending yesterday (today not yet logged)", () => {
    const dates = [daysAgo(1), daysAgo(2), daysAgo(3)];
    expect(computeStreak(dates)).toBe(3);
  });

  test("a gap breaks the streak — only the most recent run counts", () => {
    const dates = [daysAgo(0), daysAgo(1), daysAgo(3), daysAgo(4)];
    expect(computeStreak(dates)).toBe(2);
  });

  test("no streak when neither today nor yesterday is logged", () => {
    const dates = [daysAgo(2), daysAgo(3)];
    expect(computeStreak(dates)).toBe(0);
  });

  test("empty log has no streak", () => {
    expect(computeStreak([])).toBe(0);
  });
});

describe("recentDates", () => {
  test("returns the requested number of dates", () => {
    expect(recentDates(14)).toHaveLength(14);
  });

  test("returns dates oldest first, ending today", () => {
    const dates = recentDates(5);
    expect(dates[4]).toBe(daysAgo(0));
    expect(dates[0]).toBe(daysAgo(4));
  });

  test("dates are in strictly increasing order", () => {
    const dates = recentDates(7);
    for (let i = 1; i < dates.length; i++) {
      expect(dates[i] > dates[i - 1]).toBe(true);
    }
  });
});
