import { describe, expect, it } from "vitest";
import {
  gearPairKeepPatches,
  gearSizeForModule,
  involuteGearPair,
  type GearProfile,
} from "@/lib/gearGeometry";

function makeRing(id: string, teeth: number, module: number, gearProfile: GearProfile = "involute") {
  const { width, depth } = gearSizeForModule(module, { gearType: "internal", gearProfile, teeth, gearRim: 3 });
  return {
    id,
    kind: "gear" as const,
    gearType: "internal" as const,
    gearProfile,
    teeth,
    gearRim: 3,
    width,
    depth,
    size: Math.max(width, depth),
    x: 0,
    z: 0,
    centerHoleSize: 0,
    toothSize: 0,
  };
}

function makePinion(id: string, teeth: number, module: number, x: number, gearProfile: GearProfile = "involute") {
  const { width, depth } = gearSizeForModule(module, { gearType: "spur", gearProfile, teeth });
  return {
    id,
    kind: "gear" as const,
    gearType: "spur" as const,
    gearProfile,
    teeth,
    width,
    depth,
    size: Math.max(width, depth),
    x,
    z: 0,
    centerHoleSize: 0,
    toothSize: 0,
  };
}

describe("Audit gp35-21 (S4-B): internal gear pair tooth-count interference check", () => {
  it("flags interfering involute ring + pinion pairs without promising a centre distance", () => {
    for (const [pinionTeeth, ringTeeth] of [[6, 18], [8, 20], [30, 34], [12, 16], [12, 19], [20, 20]]) {
      const ring = makeRing("r", ringTeeth, 2, "involute");
      const pinion = makePinion("p", pinionTeeth, 2, Math.max(0, ringTeeth - pinionTeeth), "involute");
      const pair = involuteGearPair(ring, pinion);
      expect(pair, `${pinionTeeth}:${ringTeeth}`).toMatchObject({
        internal: true,
        distance: null,
        fitModule: null,
        pairMismatch: "internalTeeth",
      });
      expect(gearPairKeepPatches(ring, pinion)).toBeNull();
      expect(gearPairKeepPatches(pinion, ring)).toBeNull();
    }
  });

  it("keeps valid involute and round internal pairs meshing at the exact centre distance", () => {
    // Involute pairs meeting pinion >= 9 and ring - pinion >= 8 (including the guide's 30 = 12 + 2*9 example).
    for (const [pinionTeeth, ringTeeth] of [[9, 30], [12, 20], [12, 30], [16, 24], [30, 38]]) {
      const ring = makeRing("r", ringTeeth, 2, "involute");
      const pinion = makePinion("p", pinionTeeth, 2, ringTeeth - pinionTeeth, "involute");
      const pair = involuteGearPair(ring, pinion);
      expect(pair, `${pinionTeeth}:${ringTeeth}`).toMatchObject({
        internal: true,
        distance: ringTeeth - pinionTeeth,
        pairMismatch: null,
      });
      expect(gearPairKeepPatches(ring, pinion)?.distance).toBeCloseTo(ringTeeth - pinionTeeth, 9);
    }

    // Round teeth have no involute tip interference as long as ring > pinion.
    for (const [pinionTeeth, ringTeeth] of [[6, 18], [30, 34], [12, 16]]) {
      const ring = makeRing("r", ringTeeth, 2, "round");
      const pinion = makePinion("p", pinionTeeth, 2, ringTeeth - pinionTeeth, "round");
      const pair = involuteGearPair(ring, pinion);
      expect(pair, `round ${pinionTeeth}:${ringTeeth}`).toMatchObject({
        internal: true,
        distance: ringTeeth - pinionTeeth,
        pairMismatch: null,
      });
    }
    expect(involuteGearPair(makeRing("r", 20, 2, "round"), makePinion("p", 20, 2, 0, "round"))).toBeNull();
    expect(involuteGearPair(makeRing("r", 16, 2, "round"), makePinion("p", 20, 2, 0, "round"))).toBeNull();
  });
});
