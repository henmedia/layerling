import { describe, expect, it } from "vitest";
import { FOLDING_HANDLE_LIMITS, foldingHandleMaxPin } from "@/lib/foldingHandle";
import { maxDovetailNeckWidth, minDovetailNeckWidth, normalizeDovetailNeckWidth } from "@/lib/dovetailGeometry";
import { minBentTubeBendRadius, bentTubeSelfIntersects } from "@/lib/bentTubeGeometry";
import { normalizeCrescentThickness } from "@/lib/crescentGeometry";

describe("audit gp-09 clamp alignment", () => {
  it("clamps foldingHandleMaxPin to FOLDING_HANDLE_LIMITS.pin.max", () => {
    expect(foldingHandleMaxPin(30, 0.1)).toBe(FOLDING_HANDLE_LIMITS.pin.max);
    expect(foldingHandleMaxPin(6, 0.2)).toBeLessThanOrEqual(FOLDING_HANDLE_LIMITS.pin.max);
    expect(foldingHandleMaxPin(6, 0.2)).toBeGreaterThanOrEqual(FOLDING_HANDLE_LIMITS.pin.min);
  });

  it("keeps dovetail neck min <= max for narrow widths below 0.2 mm", () => {
    for (const width of [0.01, 0.05, 0.1, 0.19, 0.2, 30]) {
      const min = minDovetailNeckWidth(width);
      const max = maxDovetailNeckWidth(width);
      expect(min).toBeLessThanOrEqual(max);
      const norm = normalizeDovetailNeckWidth(undefined, width);
      expect(norm).toBeGreaterThanOrEqual(min - 1e-9);
      expect(norm).toBeLessThanOrEqual(max + 1e-9);
    }
  });

  it("uses bentTubeProfileWidth for rectangular minimum bend radius and self-intersection", () => {
    const rSquare = minBentTubeBendRadius("rectangle", 10, 24, 10);
    const rWide = minBentTubeBendRadius("rectangle", 10, 24, 40);
    expect(rWide).toBeGreaterThan(rSquare * 2);
    const loop = [
      { length: 30, bendAngle: 90, bendRadius: 22, roll: 0 },
      { length: 0, bendAngle: 90, bendRadius: 22, roll: 0 },
      { length: 20, bendAngle: 90, bendRadius: 22, roll: 0 },
      { length: 25, bendAngle: 0, bendRadius: 22, roll: 0 },
    ];
    expect(bentTubeSelfIntersects({ bentTubeProfile: "rectangle", bentTubeSize: 10, bentTubeProfileWidth: 4, bentTubeSegments: loop })).toBe(false);
    expect(bentTubeSelfIntersects({ bentTubeProfile: "rectangle", bentTubeSize: 10, bentTubeProfileWidth: 40, bentTubeSegments: loop })).toBe(true);
  });

  it("keeps narrow crescent thickness bounds consistent", () => {
    const width = 1;
    const maxThick = Math.max(0.005, width * 0.85);
    const minThick = Math.min(1, maxThick);
    expect(minThick).toBeLessThanOrEqual(maxThick);
    expect(normalizeCrescentThickness(14, width)).toBeCloseTo(maxThick, 6);
  });
});
