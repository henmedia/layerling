import { describe, expect, it } from "vitest";
import {
  gearPairKeepPatches,
  gearSizeForModule,
  involuteGearPair,
  wormGearPairPlacement,
} from "@/lib/gearGeometry";

function helical(id: string, teeth: number, helixAngle: number, x: number, extra: Record<string, unknown> = {}) {
  const { width, depth } = gearSizeForModule(2, { teeth, gearType: "helical", gearProfile: "involute", width: 1 });
  return {
    id,
    kind: "gear" as const,
    gearType: "helical" as const,
    gearProfile: "involute" as const,
    teeth,
    helixAngle,
    width,
    depth,
    size: Math.max(width, depth),
    height: 10,
    x,
    z: 0,
    ...extra,
  };
}

describe("Audit gp35-21 (S4-F): mirrored worms and helical/herringbone gear pair checks", () => {
  it("accounts for odd mirror flips on worm and worm wheel in involuteGearPair and gearPairKeepPatches", () => {
    const place = wormGearPairPlacement({ module: 2, starts: 1, diameterFactor: 11, wheelTeeth: 20, hand: "right" });
    const worm = {
      id: "worm",
      kind: "gear" as const,
      gearType: "worm" as const,
      gearProfile: "involute" as const,
      teeth: 12,
      wormStarts: 1,
      wormDiameterFactor: 11,
      wormHand: "right" as const,
      wormThroated: true,
      ...place.worm,
      size: place.worm.width,
    };
    const wheel = {
      id: "wheel",
      kind: "gear" as const,
      gearType: "wormWheel" as const,
      gearProfile: "involute" as const,
      teeth: 20,
      wormStarts: 1,
      wormDiameterFactor: 11,
      wormHand: "right" as const,
      wormThroated: true,
      ...place.wheel,
      size: place.wheel.width,
    };

    // Row 1: as made -> meshes at 31 mm.
    expect(involuteGearPair(worm, wheel)).toMatchObject({ distance: 31, wormMismatch: null });

    // Row 2: worm mirrored on one axis (x or y or z) -> opposite seen hand -> warns hand mismatch.
    expect(involuteGearPair({ ...worm, mirrorX: true }, wheel)).toMatchObject({ distance: null, wormMismatch: "hand" });
    expect(involuteGearPair({ ...worm, mirrorY: true }, wheel)).toMatchObject({ distance: null, wormMismatch: "hand" });
    expect(involuteGearPair({ ...worm, mirrorZ: true }, wheel)).toMatchObject({ distance: null, wormMismatch: "hand" });

    // Even number of mirrors preserves handedness.
    expect(involuteGearPair({ ...worm, mirrorX: true, mirrorY: true }, wheel)).toMatchObject({ distance: 31, wormMismatch: null });

    // Row 3: mirrored worm with stored hand "left" has seen hand "right" -> meshes at 31 mm.
    expect(involuteGearPair({ ...worm, mirrorX: true, wormHand: "left" }, wheel)).toMatchObject({ distance: 31, wormMismatch: null });

    // gearPairKeepPatches cures a mirrored worm whether keeping the wheel or keeping the mirrored worm.
    const keepWheel = gearPairKeepPatches(wheel, { ...worm, mirrorX: true })!;
    expect(keepWheel.patch.patch.wormHand).toBe("left");
    expect(involuteGearPair(wheel, { ...worm, mirrorX: true, ...keepWheel.patch.patch })?.wormMismatch).toBeNull();

    const keepMirroredWorm = gearPairKeepPatches({ ...worm, mirrorX: true }, wheel)!;
    expect(keepMirroredWorm.patch.patch.wormHand).toBe("left");
    expect(involuteGearPair({ ...worm, mirrorX: true }, { ...wheel, ...keepMirroredWorm.patch.patch })?.wormMismatch).toBeNull();
  });

  it("checks seen helix angle sign, magnitude and herringbone match for external and internal pairs", () => {
    const a = helical("a", 20, 20, 0);
    // Row 4: +20 and -20 -> meshes at 40 mm.
    expect(involuteGearPair(a, helical("b", 20, -20, 40))).toMatchObject({ distance: 40, pairMismatch: null });
    // Row 5: +20 and +20 -> jams -> helix mismatch, no distance or keep patch.
    expect(involuteGearPair(a, helical("b", 20, 20, 40))).toMatchObject({ distance: null, fitModule: null, pairMismatch: "helix" });
    expect(gearPairKeepPatches(a, helical("b", 20, 20, 40))).toBeNull();
    // Row 6: +20 and (+20 mirrored) -> seen -20 -> meshes at 40 mm.
    expect(involuteGearPair(a, helical("b", 20, 20, 40, { mirrorX: true }))).toMatchObject({ distance: 40, pairMismatch: null });
    // Row 7: +20 and (-20 mirrored) -> seen +20 -> jams -> helix mismatch.
    expect(involuteGearPair(a, helical("b", 20, -20, 40, { mirrorX: true }))).toMatchObject({ distance: null, pairMismatch: "helix" });
    // Different magnitudes (+20 and -15) or spur + helical -> mismatch.
    expect(involuteGearPair(a, helical("b", 20, -15, 40))).toMatchObject({ distance: null, pairMismatch: "helix" });
    expect(involuteGearPair(a, { ...helical("b", 20, 0, 40), gearType: "spur" as const })).toMatchObject({ distance: null, pairMismatch: "helix" });

    // Herringbone: opposite signs mesh; Y-mirror does not flip chevron; X-mirror does; helical + herringbone fails.
    const hbA = { ...a, gearType: "herringbone" as const };
    const hbB = { ...helical("b", 20, -20, 40), gearType: "herringbone" as const };
    expect(involuteGearPair(hbA, hbB)).toMatchObject({ distance: 40, pairMismatch: null });
    expect(involuteGearPair(hbA, { ...hbB, helixAngle: 20 })).toMatchObject({ distance: null, pairMismatch: "helix" });
    expect(involuteGearPair(hbA, { ...hbB, helixAngle: 20, mirrorY: true })).toMatchObject({ distance: null, pairMismatch: "helix" });
    expect(involuteGearPair(hbA, { ...hbB, helixAngle: 20, mirrorX: true })).toMatchObject({ distance: 40, pairMismatch: null });
    expect(involuteGearPair(a, hbB)).toMatchObject({ distance: null, pairMismatch: "helix" });

    // Internal slanted ring gear needs SAME sign as its pinion.
    const rSize = gearSizeForModule(2, { teeth: 30, gearType: "internal", gearProfile: "involute", gearRim: 3, width: 1 });
    const ring = {
      id: "ring",
      kind: "gear" as const,
      gearType: "internal" as const,
      gearProfile: "involute" as const,
      teeth: 30,
      gearRim: 3,
      ringRackHelixAngle: 20,
      ringRackHerringbone: false,
      width: rSize.width,
      depth: rSize.depth,
      size: rSize.width,
      x: 0,
      z: 0,
    };
    const pin = helical("p", 12, 20, 18);
    expect(involuteGearPair(ring, pin)).toMatchObject({ distance: 18, internal: true, pairMismatch: null });
    expect(involuteGearPair(ring, helical("p", 12, -20, 18))).toMatchObject({ distance: null, pairMismatch: "helix" });
    expect(involuteGearPair({ ...ring, ringRackHerringbone: true }, pin)).toMatchObject({ distance: null, pairMismatch: "helix" });
    expect(involuteGearPair({ ...ring, ringRackHerringbone: true }, { ...pin, gearType: "herringbone" as const })).toMatchObject({ distance: 18, pairMismatch: null });
  });
});
