import { describe, expect, it } from "vitest";
import {
  gearPairKeepPatches,
  gearSizeForModule,
  involuteGearPair,
  wormGearPairPlacement,
  type GearProfile,
} from "@/lib/gearGeometry";

function makeSpur(
  id: string,
  teeth: number,
  module: number,
  x: number,
  gearPressureAngle?: number,
  gearProfile: GearProfile = "involute",
) {
  const { width, depth } = gearSizeForModule(module, { gearType: "spur", gearProfile, teeth });
  return {
    id,
    kind: "gear" as const,
    gearType: "spur" as const,
    gearProfile,
    teeth,
    gearPressureAngle,
    width,
    depth,
    size: Math.max(width, depth),
    x,
    z: 0,
    centerHoleSize: 0,
    toothSize: 0,
  };
}

function makeRing(id: string, teeth: number, module: number, gearPressureAngle?: number) {
  const { width, depth } = gearSizeForModule(module, { gearType: "internal", gearProfile: "involute", teeth, gearRim: 3 });
  return {
    id,
    kind: "gear" as const,
    gearType: "internal" as const,
    gearProfile: "involute" as const,
    teeth,
    gearRim: 3,
    gearPressureAngle,
    width,
    depth,
    size: Math.max(width, depth),
    x: 0,
    z: 0,
    centerHoleSize: 0,
    toothSize: 0,
  };
}

describe("Audit gp46-06: gear pressure angle mismatch detection and sync", () => {
  it("flags mismatched pressure angles on involute external and internal pairs", () => {
    const a145 = makeSpur("a", 16, 2, 0, 14.5);
    const b20 = makeSpur("b", 24, 2, 40, 20);
    const b30 = makeSpur("c", 24, 2, 40, 30);

    for (const [first, second] of [[a145, b20], [b20, b30], [a145, b30]] as const) {
      const pair = involuteGearPair(first, second);
      expect(pair).toMatchObject({
        distance: null,
        fitModule: null,
        pairMismatch: "pressureAngle",
      });
    }

    // Internal ring + pinion with different pressure angles must also flag pressureAngle.
    const ring = makeRing("r", 30, 2, 20);
    const pinion = makeSpur("p", 12, 2, 18, 14.5);
    expect(involuteGearPair(ring, pinion)).toMatchObject({
      internal: true,
      distance: null,
      fitModule: null,
      pairMismatch: "pressureAngle",
    });

    // Round teeth do not use pressure angles.
    const roundA = makeSpur("ra", 16, 2, 0, 14.5, "round");
    const roundB = makeSpur("rb", 24, 2, 40, 30, "round");
    expect(involuteGearPair(roundA, roundB)).toMatchObject({
      distance: 40,
      pairMismatch: null,
    });
  });

  it("syncs gearPressureAngle when keeping one involute gear and fitting the other", () => {
    const kept = makeSpur("a", 16, 2, 0, 14.5);
    const other = makeSpur("b", 24, 2, 50, 30);
    const keep = gearPairKeepPatches(kept, other);
    expect(keep).not.toBeNull();
    expect(keep!.patch.patch.gearPressureAngle).toBe(14.5);

    const fitted = { ...other, ...keep!.patch.patch };
    const after = involuteGearPair(kept, fitted);
    expect(after).toMatchObject({
      distance: 40,
      pairMismatch: null,
    });
    expect(after!.current).toBeCloseTo(40, 6);

    // Matching pressure angles should not add a redundant gearPressureAngle key.
    const same = makeSpur("s", 24, 2, 50, 14.5);
    const keepSame = gearPairKeepPatches(kept, same);
    expect(keepSame).not.toBeNull();
    expect("gearPressureAngle" in keepSame!.patch.patch).toBe(false);
  });

  it("flags and syncs mismatched pressure angles on worm + worm wheel pairs", () => {
    const placed = wormGearPairPlacement({ module: 2, starts: 1, diameterFactor: 10, wheelTeeth: 24, hand: "right" });
    const worm = {
      id: "w",
      kind: "gear" as const,
      gearProfile: "involute" as const,
      gearType: "worm" as const,
      teeth: 24,
      wormStarts: 1,
      wormDiameterFactor: 10,
      wormHand: "right" as const,
      gearPressureAngle: 14.5,
      ...placed.worm,
      size: Math.max(placed.worm.width, placed.worm.depth),
      centerHoleSize: 0,
      toothSize: 0,
    };
    const wheel = {
      id: "wh",
      kind: "gear" as const,
      gearProfile: "involute" as const,
      gearType: "wormWheel" as const,
      teeth: 24,
      wormStarts: 1,
      wormDiameterFactor: 10,
      wormHand: "right" as const,
      gearPressureAngle: 25,
      ...placed.wheel,
      size: Math.max(placed.wheel.width, placed.wheel.depth),
      centerHoleSize: 0,
      toothSize: 0,
    };

    const before = involuteGearPair(worm, wheel);
    expect(before).toMatchObject({
      worm: true,
      distance: null,
      fitModule: null,
      wormMismatch: "pressureAngle",
    });

    const keptWorm = gearPairKeepPatches(worm, wheel);
    expect(keptWorm).not.toBeNull();
    expect(keptWorm!.patch.patch.gearPressureAngle).toBe(14.5);
    const fittedWheel = { ...wheel, ...keptWorm!.patch.patch };
    expect(involuteGearPair(worm, fittedWheel)).toMatchObject({
      worm: true,
      wormMismatch: null,
    });

    const keptWheel = gearPairKeepPatches(wheel, worm);
    expect(keptWheel).not.toBeNull();
    expect(keptWheel!.patch.patch.gearPressureAngle).toBe(25);
    const fittedWorm = { ...worm, ...keptWheel!.patch.patch };
    expect(involuteGearPair(fittedWorm, wheel)).toMatchObject({
      worm: true,
      wormMismatch: null,
    });
  });
});
