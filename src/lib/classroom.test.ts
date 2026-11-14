import { describe, expect, test } from "vitest";
import { generateJoinCode } from "./classroom";

describe("generateJoinCode", () => {
  test("defaults to 6 characters", () => {
    expect(generateJoinCode()).toHaveLength(6);
  });

  test("respects a custom length", () => {
    expect(generateJoinCode(10)).toHaveLength(10);
  });

  test("only uses the documented alphabet (no 0, O, 1, I — easy to misread)", () => {
    for (let i = 0; i < 50; i++) {
      const code = generateJoinCode();
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/);
    }
  });

  test("is not deterministic — repeated calls differ", () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateJoinCode()));
    // Collisions are astronomically unlikely over 20 draws from this alphabet;
    // a single shared value across all of them would indicate a broken RNG.
    expect(codes.size).toBeGreaterThan(1);
  });
});
