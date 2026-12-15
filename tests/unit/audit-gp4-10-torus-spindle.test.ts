import { describe, expect, it } from "vitest";
import { torusSectionGeometry, torusSectionLoops } from "@/lib/torusGeometry";

describe("audit gp4-10: hollow partial spindle torus and non-finite guards", () => {
  it("splits clipped hollow partial spindle section into separate loops without axis-crossing overlap", () => {
    const loops = torusSectionLoops(2, 5, 3, 300, 32);
    expect(loops.length).toBe(2);
    for (const loop of loops) {
      expect(loop.length).toBeGreaterThan(1);
      for (let i = 0; i < loop.length - 1; i += 1) {
        expect(loop[i].to.r).toBeCloseTo(loop[i + 1].from.r, 6);
        expect(loop[i].to.y).toBeCloseTo(loop[i + 1].from.y, 6);
      }
    }

    const geometry = torusSectionGeometry(2, 5, 3, 300, 32, 32, 180);
    const pos = geometry.getAttribute("position");
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.array.length; i += 1) {
      expect(Number.isFinite(pos.array[i])).toBe(true);
    }
    geometry.dispose();
  });

  it("produces finite cap geometry when majorRadius is NaN on a partial-ring hollow torus", () => {
    const geometry = torusSectionGeometry(Number.NaN, 2, 1, 360, 16, 24, 180);
    const pos = geometry.getAttribute("position");
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.array.length; i += 1) {
      expect(Number.isFinite(pos.array[i])).toBe(true);
    }
    geometry.dispose();
  });
});
