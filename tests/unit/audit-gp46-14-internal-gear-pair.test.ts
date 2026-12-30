import { describe, expect, it } from "vitest";
import {
  gearPairKeepPatches,
  gearSizeForModule,
  internalInvoluteDepth, internalInvoluteInterferes,
  involuteGearPair,
  type GearProfile,
} from "@/lib/gearGeometry";

function makeRing(
  id: string,
  teeth: number,
  module: number,
  extra: { gearProfile?: GearProfile; gearPressureAngle?: number; gearBacklash?: number } = {},
) {
  const gearProfile = extra.gearProfile ?? "involute";
  const { width, depth } = gearSizeForModule(module, { gearType: "internal", gearProfile, teeth, gearRim: 3 });
  return {
    id,
    kind: "gear" as const,
    gearType: "internal" as const,
    gearProfile,
    teeth,
    gearRim: 3,
    gearPressureAngle: extra.gearPressureAngle,
    gearBacklash: extra.gearBacklash,
    width,
    depth,
    size: Math.max(width, depth),
    x: 0,
    z: 0,
    centerHoleSize: 0,
    toothSize: 0,
  };
}

function makePinion(
  id: string,
  teeth: number,
  module: number,
  x: number,
  extra: { gearProfile?: GearProfile; gearPressureAngle?: number; gearBacklash?: number } = {},
) {
  const gearProfile = extra.gearProfile ?? "involute";
  const { width, depth } = gearSizeForModule(module, { gearType: "spur", gearProfile, teeth });
  return {
    id,
    kind: "gear" as const,
    gearType: "spur" as const,
    gearProfile,
    teeth,
    gearPressureAngle: extra.gearPressureAngle,
    gearBacklash: extra.gearBacklash,
    width,
    depth,
    size: Math.max(width, depth),
    x,
    z: 0,
    centerHoleSize: 0,
    toothSize: 0,
  };
}

describe("Audit gp46-14: Honest kinematic interference check for involute internal gear pairs", () => {
  it("flags 20 deg pairs where the ring tip lies inside its base circle or cuts into the pinion root", () => {
    // At 20 deg, m=2, default 0.2 mm backlash, the teeth of these pairs run 0.12 to 0.16 mm into one another.
    for (const [zp, zr] of [[9, 17], [10, 18], [6, 30]]) {
      const ring = makeRing("r", zr, 2, { gearPressureAngle: 20 });
      const pinion = makePinion("p", zp, 2, zr - zp, { gearPressureAngle: 20 });
      expect(internalInvoluteInterferes(ring, pinion, 2), `20 deg ${zp}:${zr}`).toBe(true);
      expect(involuteGearPair(ring, pinion)).toMatchObject({ pairMismatch: "internalTeeth", distance: null, fitModule: null });
      expect(involuteGearPair(pinion, ring)).toMatchObject({ pairMismatch: "internalTeeth", distance: null, fitModule: null });
      expect(gearPairKeepPatches(ring, pinion)).toBeNull();
    }
  });

  it("lets a pair pass whose teeth touch by less than a twentieth of the module, the guide's 30 = 12 + 2 x 9 among them", () => {
    for (const [zp, zr] of [[9, 30], [12, 20], [12, 24], [16, 24]]) {
      const ring = makeRing("r", zr, 2, { gearPressureAngle: 20 });
      const pinion = makePinion("p", zp, 2, zr - zp, { gearPressureAngle: 20 });
      expect(internalInvoluteDepth(ring, pinion, 2), `20 deg ${zp}:${zr}`).toBeLessThan(0.1);
      expect(involuteGearPair(ring, pinion)).toMatchObject({ pairMismatch: null, distance: zr - zp });
    }
  });

  it("accounts for pressure angle: flags colliding 14.5 deg pairs and accepts clean 25 deg and 30 deg pairs", () => {
    // 14.5 deg: ring tips lie inside the base circle up to 47 teeth; the small rings run 0.16 to 0.34 mm into the pinion.
    for (const [zp, zr] of [[12, 30], [12, 20], [16, 24]]) {
      const ring = makeRing("r", zr, 2, { gearPressureAngle: 14.5 });
      const pinion = makePinion("p", zp, 2, zr - zp, { gearPressureAngle: 14.5 });
      expect(involuteGearPair(ring, pinion), `14.5 deg ${zp}:${zr}`).toMatchObject({ pairMismatch: "internalTeeth", distance: null });
    }
    // 14.5 deg clean pair above base-circle threshold with enough pinion teeth:
    const clean145Ring = makeRing("r", 48, 2, { gearPressureAngle: 14.5 });
    const clean145Pinion = makePinion("p", 20, 2, 28, { gearPressureAngle: 14.5 });
    expect(involuteGearPair(clean145Ring, clean145Pinion)).toMatchObject({ pairMismatch: null, distance: 28 });

    // 25 deg and 30 deg: pairs like 12:20 and 12:18 clear cleanly with 0 overlap.
    for (const [alpha, zp, zr] of [[25, 12, 20], [25, 16, 24], [30, 12, 18], [30, 9, 16]] as const) {
      const ring = makeRing("r", zr, 2, { gearPressureAngle: alpha });
      const pinion = makePinion("p", zp, 2, zr - zp, { gearPressureAngle: alpha });
      expect(involuteGearPair(ring, pinion), `${alpha} deg ${zp}:${zr}`).toMatchObject({ pairMismatch: null, distance: zr - zp });
    }

    // 30 deg and a very large ring: its clipped roots leave the pinion's tips a hair too little room, less than counts.
    const clippedRing = makeRing("r", 68, 2, { gearPressureAngle: 30 });
    const clippedPinion = makePinion("p", 30, 2, 38, { gearPressureAngle: 30 });
    expect(internalInvoluteDepth(clippedRing, clippedPinion, 2)).toBeGreaterThan(0);
    expect(internalInvoluteDepth(clippedRing, clippedPinion, 2)).toBeLessThan(0.1);
    expect(involuteGearPair(clippedRing, clippedPinion)).toMatchObject({ pairMismatch: null, distance: 38 });
  });

  it("accounts for backlash and pressure angle mismatch", () => {
    // 12:30 at 20 deg, m=2 clears with default 0.2 mm backlash, and touches lightly at 0 backlash (0.268 mm^3).
    const ringDefault = makeRing("r", 30, 2, { gearPressureAngle: 20, gearBacklash: 0.2 });
    const pinionDefault = makePinion("p", 12, 2, 18, { gearPressureAngle: 20, gearBacklash: 0.2 });
    expect(involuteGearPair(ringDefault, pinionDefault)).toMatchObject({ pairMismatch: null, distance: 18 });

    const ringZero = makeRing("r", 30, 2, { gearPressureAngle: 20, gearBacklash: 0 });
    const pinionZero = makePinion("p", 12, 2, 18, { gearPressureAngle: 20, gearBacklash: 0 });
    expect(internalInvoluteDepth(ringZero, pinionZero, 2)).toBeGreaterThan(internalInvoluteDepth(ringDefault, pinionDefault, 2));

    // Mismatched pressure angles cannot mesh cleanly.
    const ring20 = makeRing("r", 30, 2, { gearPressureAngle: 20 });
    const pinion25 = makePinion("p", 12, 2, 18, { gearPressureAngle: 25 });
    expect(involuteGearPair(ring20, pinion25)).toMatchObject({ pairMismatch: "pressureAngle", distance: null });
  });
});
