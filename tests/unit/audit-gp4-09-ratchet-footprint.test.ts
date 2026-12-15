import { describe, expect, it } from "vitest";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, keepsRoundFootprint, shapeDepth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// A ratchet wheel is drawn with its own saw teeth whatever gearProfile is stored (gearToothProfile), and its
// outline follows width and depth apart (ratchetGearMeasures). A spur gear from the library stores "involute", and
// switching its type to ratchet keeps that: keepsRoundFootprint read the stored profile, so canonicalizeShape
// threw away every depth typed into the ratchet's own depth field, while a ratchet made as one could be an oval.
describe("audit gp4-09: a ratchet's footprint follows its drawn teeth, not a stale stored profile", () => {
  const gear = libraryShapeAssets.find((entry) => entry.kind === "gear")!;

  it("a ratchet with a stored involute profile is not held round", () => {
    expect(keepsRoundFootprint({ kind: "gear", gearType: "ratchet", gearProfile: "involute" })).toBe(false);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "ratchet", gearProfile: "round" })).toBe(false);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "ratchet", gearProfile: "simple" })).toBe(false);
  });

  it("keeps the other gears as they were", () => {
    expect(keepsRoundFootprint({ kind: "gear", gearType: "spur", gearProfile: "involute" })).toBe(true);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "spur", gearProfile: "round" })).toBe(true);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "spur", gearProfile: "simple" })).toBe(false);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "internal", gearProfile: "simple" })).toBe(true);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "worm", gearProfile: "simple" })).toBe(true);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "wormWheel", gearProfile: "simple" })).toBe(true);
    expect(keepsRoundFootprint({ kind: "gear", gearType: "rack", gearProfile: "involute" })).toBe(false);
  });

  it("a library spur switched to ratchet keeps the depth typed into its depth field", () => {
    const spur = makeShapeFromAsset(gear, { x: 0, z: 0 });
    expect(spur.gearProfile).toBe("involute");
    // What the inspector's type switch and then its depth field send for a ratchet (ShapeInspector setGearDepth).
    const ratchet = canonicalizeShape({ ...spur, gearType: "ratchet", ratchetToothDepth: 0.45, ratchetDirection: "clockwise" } as WorkplaneShape);
    const width = ratchet.width ?? ratchet.size;
    const oval = canonicalizeShape({ ...ratchet, depth: width * 0.6 } as WorkplaneShape);
    expect(shapeDepth(oval)).toBeCloseTo(width * 0.6, 6);
    // The same as a ratchet made as one from the library, which stores "simple".
    const made = makeShapeFromAsset(gear, { x: 0, z: 0 }, { gearType: "ratchet" });
    expect(shapeDepth(canonicalizeShape({ ...made, depth: (made.width ?? made.size) * 0.6 } as WorkplaneShape))).toBeCloseTo((made.width ?? made.size) * 0.6, 6);
  });
});
