import { describe, expect, test } from "vitest";
import { checkCitationMarkers, checkWordCount } from "./researchQualityCheck";

describe("checkCitationMarkers", () => {
  test("no issues when every marker is in range", () => {
    const draft = "This is supported [1] and this too [2].";
    expect(checkCitationMarkers(draft, 2)).toEqual([]);
  });

  test("flags a marker beyond the saved source count", () => {
    const draft = "This cites a source that doesn't exist [4].";
    const issues = checkCitationMarkers(draft, 2);
    expect(issues).toHaveLength(1);
    expect(issues[0].category).toBe("citation");
    expect(issues[0].note).toContain("[4]");
    expect(issues[0].note).toContain("2 saved sources");
  });

  test("uses a distinct message when there are zero saved sources at all", () => {
    const draft = "References something [1].";
    const issues = checkCitationMarkers(draft, 0);
    expect(issues[0].note).toContain("no sources are saved for this project yet");
  });

  test("flags a marker of 0 (out of the valid 1..N range)", () => {
    const draft = "Invalid zero-indexed marker [0].";
    const issues = checkCitationMarkers(draft, 3);
    expect(issues).toHaveLength(1);
  });

  test("deduplicates repeated out-of-range markers", () => {
    const draft = "Cites [5] twice: once here [5] and again.";
    expect(checkCitationMarkers(draft, 2)).toHaveLength(1);
  });

  test("no issues for a draft with no citation markers at all", () => {
    expect(checkCitationMarkers("Plain text, no citations.", 3)).toEqual([]);
  });
});

describe("checkWordCount", () => {
  test("no issue when no target word count is set", () => {
    expect(checkWordCount("any text here", null)).toEqual([]);
  });

  test("flags a draft well under the target (below 70%)", () => {
    const draft = Array(10).fill("word").join(" "); // 10 words
    const issues = checkWordCount(draft, 100);
    expect(issues).toHaveLength(1);
    expect(issues[0].category).toBe("length");
    expect(issues[0].note).toContain("under");
  });

  test("flags a draft well over the target (above 150%)", () => {
    const draft = Array(200).fill("word").join(" "); // 200 words
    const issues = checkWordCount(draft, 100);
    expect(issues).toHaveLength(1);
    expect(issues[0].note).toContain("over");
  });

  test("no issue when word count is within the acceptable range", () => {
    const draft = Array(100).fill("word").join(" "); // exactly at target
    expect(checkWordCount(draft, 100)).toEqual([]);
  });

  test("an empty draft against a real target is flagged as under", () => {
    const issues = checkWordCount("", 50);
    expect(issues).toHaveLength(1);
    expect(issues[0].note).toContain("0 words");
  });
});
