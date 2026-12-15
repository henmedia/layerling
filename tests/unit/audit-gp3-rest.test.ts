import { describe, expect, it } from "vitest";
import { normalizeOverhangAngle } from "@/lib/overhangLimits";

describe("third whole-project check, held-back points", () => {
  it("takes an overhang angle written as text like the other check options", () => {
    expect(normalizeOverhangAngle("50")).toBe(50);
    expect(normalizeOverhangAngle(" 60 ")).toBe(60);
    expect(normalizeOverhangAngle("")).toBe(45);
    expect(normalizeOverhangAngle("abc")).toBe(45);
    expect(normalizeOverhangAngle("90")).toBe(70);
  });
});
