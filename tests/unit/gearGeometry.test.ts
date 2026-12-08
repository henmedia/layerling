import { describe, expect, it } from "vitest";
import { createGearGeometry, gearCenterHoleLimits, gearSettings, normalizeGearTeeth, normalizeGearToothSize } from "@/lib/gearGeometry";
import type { GearType } from "@/types/layerling";

function edgeUseCounts(position: { count: number; getX: (index: number) => number; getY: (index: number) => number; getZ: (index: number) => number }) {
  const uses = new Map<string, number>();
  const keyForPoint = (index: number) => [position.getX(index), position.getY(index), position.getZ(index)]
    .map((value) => value.toFixed(5))
    .join(",");
  for (let index = 0; index + 2 < position.count; index += 3) {
    const triangle = [keyForPoint(index), keyForPoint(index + 1), keyForPoint(index + 2)];
    for (let edge = 0; edge < 3; edge += 1) {
      const a = triangle[edge];
      const b = triangle[(edge + 1) % 3];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  return uses;
}

describe("gear geometry", () => {
  it.each<GearType>(["spur", "helical", "bevel"])("creates a closed %s gear with the requested bounds", (gearType) => {
    const geometry = createGearGeometry({
      width: 30,
      depth: 24,
      height: 8,
      teeth: 14,
      toothSize: 2.5,
      gearType,
    });
    const position = geometry.getAttribute("position");

    expect(position.count).toBeGreaterThan(100);
    expect(geometry.getIndex()).toBeNull();
    expect([...edgeUseCounts(position).values()].every((uses) => uses === 2)).toBe(true);
    expect(geometry.boundingBox?.min.y).toBeCloseTo(0, 5);
    expect(geometry.boundingBox?.max.y).toBeCloseTo(8, 5);
    expect((geometry.boundingBox?.max.x ?? 0) - (geometry.boundingBox?.min.x ?? 0)).toBeCloseTo(30, 4);
    expect((geometry.boundingBox?.max.z ?? 0) - (geometry.boundingBox?.min.z ?? 0)).toBeCloseTo(24, 4);
  });

  it("creates a closed solid center when the center hole is zero", () => {
    const geometry = createGearGeometry({
      width: 30,
      depth: 30,
      height: 6,
      teeth: 8,
      toothSize: 4,
      centerHoleSize: 0,
      gearType: "spur",
    });
    const position = geometry.getAttribute("position");

    expect([...edgeUseCounts(position).values()].every((uses) => uses === 2)).toBe(true);
    expect((geometry.boundingBox?.max.x ?? 0) - (geometry.boundingBox?.min.x ?? 0)).toBeCloseTo(30, 4);
    expect((geometry.boundingBox?.max.z ?? 0) - (geometry.boundingBox?.min.z ?? 0)).toBeCloseTo(30, 4);
  });

  it("normalizes editable gear settings to supported values", () => {
    expect(normalizeGearTeeth(2)).toBe(6);
    expect(normalizeGearTeeth(500)).toBe(500);
    expect(normalizeGearTeeth(600)).toBe(500);
    expect(normalizeGearToothSize(20, 30, 20)).toBe(4.4);
    expect(gearSettings({ width: 30, depth: 30, teeth: 20, toothSize: 3, toothWidth: 2.4, centerHoleSize: 7, gearType: "bevel", helixAngle: -30, helixQuality: 24 })).toEqual({
      teeth: 20,
      toothSize: 3,
      toothWidth: 2.4,
      centerHoleSize: 7,
      gearType: "bevel",
      helixAngle: -30,
      helixQuality: 24,
    });
  });
});

/** Triangles of the two end faces that have no area or face into the body. */
function wrongEndTriangles(geometry: ReturnType<typeof createGearGeometry>, height: number) {
  const position = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position");
  let wrong = 0;
  for (let index = 0; index + 2 < position.count; index += 3) {
    const ys = [position.getY(index), position.getY(index + 1), position.getY(index + 2)];
    const top = ys.every((y) => Math.abs(y - height) < 1e-6);
    if (!top && !ys.every((y) => Math.abs(y) < 1e-6)) continue;
    const up = (position.getZ(index + 1) - position.getZ(index)) * (position.getX(index + 2) - position.getX(index))
      - (position.getX(index + 1) - position.getX(index)) * (position.getZ(index + 2) - position.getZ(index));
    if (Math.abs(up) < 1e-12 || (top ? up < 0 : up > 0)) wrong += 1;
  }
  return wrong;
}

describe("the centre hole of a gear whose teeth turn or taper", () => {
  const base = { width: 30, depth: 30, height: 10, teeth: 12 };

  for (const gearProfile of ["involute", "round", "simple"] as const) {
    it(`keeps a bevel gear a closed body at the widest hole its field takes: ${gearProfile}`, () => {
      const straight = gearCenterHoleLimits(30, 30, undefined, { teeth: 12, gearProfile }).max;
      const bevel = gearCenterHoleLimits(30, 30, undefined, { teeth: 12, gearProfile, gearType: "bevel" }).max;
      // Smaller than on a straight gear, but every hole that was a closed body before (up to 0.9 of the old limit) still fits.
      expect(bevel).toBeLessThan(straight);
      expect(bevel).toBeGreaterThan(straight * 0.86);
      // Asked for the old limit, which came out through the foot of the teeth at the top, the gear takes the new one.
      const geometry = createGearGeometry({ ...base, gearType: "bevel", gearProfile, centerHoleSize: straight });
      const uses = edgeUseCounts(geometry.getAttribute("position"));
      expect([...uses.values()].filter((count) => count !== 2)).toEqual([]);
      expect(wrongEndTriangles(geometry, 10)).toBe(0);
      const position = geometry.getAttribute("position");
      let bore = Infinity;
      for (let index = 0; index < position.count; index += 1) bore = Math.min(bore, Math.hypot(position.getX(index), position.getZ(index)));
      expect(bore * 2).toBeCloseTo(bevel, 4);
    });
  }

  it("turns the bore of plain teeth with them, so the end faces of a helical gear face outwards", () => {
    for (const fields of [
      { gearType: "helical" as const, helixAngle: 45, centerHoleSize: 14 },
      { gearType: "helical" as const, helixAngle: 30, centerHoleSize: 16 },
      { gearType: "bevel" as const, bevelHelixAngle: 45, centerHoleSize: 10 },
      { gearType: "herringbone" as const, helixAngle: 30, centerHoleSize: 10 },
    ]) {
      const geometry = createGearGeometry({ ...base, gearProfile: "simple", ...fields });
      expect(wrongEndTriangles(geometry, 10)).toBe(0);
      expect([...edgeUseCounts(geometry.getAttribute("position")).values()].filter((count) => count !== 2)).toEqual([]);
    }
  });
});
