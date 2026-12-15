import { describe, expect, it } from "vitest";
import { asDesignedRound, cadProfileForShapeKind } from "@/lib/cadProfileExtrusion";
import { coveOutline, createCoveGeometry } from "@/lib/coveGeometry";
import { createCurvedConeGeometry } from "@/lib/curvedCone";
import { pointInDrillPoint, shapeDrillPointLength } from "@/lib/drillPoint";
import { createFinishingWasherGeometry } from "@/lib/finishingWasherGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function baseShape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: "shape-1",
    name: "Test",
    kind: "cylinder",
    x: 0,
    z: 0,
    elevation: 0,
    width: 12,
    depth: 12,
    height: 10,
    size: 12,
    rotation: 0,
    color: "#ffffff",
    ...overrides,
  };
}

describe("audit gp3-09: CAD-vs-mesh faceted roundness for finishingWasher and screw holes", () => {
  for (const kind of ["finishingWasher", "counterbore", "countersink", "doubleCountersink"] as const) {
    it(`returns null CAD profile for faceted ${kind} (sides: 6) and round profile for auto/designedRound`, () => {
      const faceted = baseShape({ kind, width: 14, depth: 14, height: 6, sides: 6 });
      expect(cadProfileForShapeKind(faceted)).toBeNull();

      const auto = baseShape({ kind, width: 14, depth: 14, height: 6 });
      expect(cadProfileForShapeKind(auto)?.frame?.kind).toBe("revolution");

      const designed = asDesignedRound(faceted);
      expect(designed.sides).toBeUndefined();
      expect(cadProfileForShapeKind(designed)?.frame?.kind).toBe("revolution");
    });
  }

  it("returns null CAD profile for faceted slotted counterbore (sides: 6)", () => {
    const facetedSlot = baseShape({ kind: "counterbore", width: 20, depth: 10, height: 8, screwHoleSlot: true, sides: 6 });
    expect(cadProfileForShapeKind(facetedSlot)).toBeNull();

    const roundSlot = baseShape({ kind: "counterbore", width: 20, depth: 10, height: 8, screwHoleSlot: true });
    expect(cadProfileForShapeKind(roundSlot)?.frame?.kind).toBe("revolution");
  });
});

describe("audit gp3-09: oval cylinder pointInDrillPoint", () => {
  it("matches the stretched elliptic drill-point cone when width !== depth", () => {
    const oval = baseShape({ kind: "cylinder", hole: true, width: 20, depth: 10, height: 10, drillPointAngle: 118 });
    const tip = shapeDrillPointLength(oval);
    expect(tip).toBeGreaterThan(0);

    // Halfway down the drill point cone: rx = 5, rz = 2.5 (old code gave rx = 2.5, rz = 2.5).
    const yMid = -tip / 2;
    expect(pointInDrillPoint(oval, 4.5, yMid, 0)).toBe(true);
    expect(pointInDrillPoint(oval, 5.5, yMid, 0)).toBe(false);
    expect(pointInDrillPoint(oval, 0, yMid, 2.2)).toBe(true);
    expect(pointInDrillPoint(oval, 0, yMid, 2.8)).toBe(false);

    // Swapped aspect (depth > width): rx = 2.5, rz = 5 at mid-height.
    const tallOval = baseShape({ kind: "cylinder", hole: true, width: 10, depth: 20, height: 10, drillPointAngle: 118 });
    expect(pointInDrillPoint(tallOval, 0, yMid, 4.5)).toBe(true);
    expect(pointInDrillPoint(tallOval, 0, yMid, 5.5)).toBe(false);
    expect(pointInDrillPoint(tallOval, 2.2, yMid, 0)).toBe(true);
    expect(pointInDrillPoint(tallOval, 2.8, yMid, 0)).toBe(false);
  });
});

describe("audit gp3-09: non-finite sides/segments guards", () => {
  it("builds valid non-empty geometry for finishingWasher, curvedCone, and cove with NaN/Infinity segments", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const washer = createFinishingWasherGeometry({ width: 13.4, depth: 13.4, height: 3.95, sides: bad });
      const washerPos = washer.getAttribute("position");
      expect(washerPos.count).toBeGreaterThan(0);
      expect(Array.from(washerPos.array).every(Number.isFinite)).toBe(true);
      washer.dispose();

      const cone = createCurvedConeGeometry(20, 20, 20, 0.25, -0.8, bad);
      const conePos = cone.getAttribute("position");
      expect(conePos.count).toBeGreaterThan(0);
      expect(Array.from(conePos.array).every(Number.isFinite)).toBe(true);
      cone.dispose();

      const outline = coveOutline(20, 20, undefined, bad, 0);
      expect(outline.length).toBeGreaterThan(3);
      expect(outline.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))).toBe(true);

      const cove = createCoveGeometry(20, 20, 20);
      expect(cove.getAttribute("position").count).toBeGreaterThan(0);
      cove.dispose();
    }
  });
});
