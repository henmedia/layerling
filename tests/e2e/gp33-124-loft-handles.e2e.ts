import { describe, expect, it, vi } from "vitest";
import { cad } from "./exactBodyChecks";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * gp33-124, B2: a twisted, tilted or smooth loft left its outlines, the bodies of its openings and what it was before each
 * cut in the kernel, 3 to 71 shapes each time, until the tool was closed or the STEP file was written.
 */
const of = (kind: string, more: object) => {
  const shape = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!), hole: false, ...more } as unknown as WorkplaneShape);
  return cadModifierProfileForShape(shape)!;
};
const loft = (more: object) => of("loft", { size: 40, width: 40, depth: 30, height: 40, loftBottomOutline: "rectangle", loftTopOutline: "round", loftBottomWidth: 40, loftBottomDepth: 30, loftTopWidth: 20, loftTopDepth: 24, loftWall: 2, ...more });

describe("what a turned loft leaves in the kernel (gp33-124)", () => {
  it.each([
    ["a twisted box", () => of("box", { extrudeTwist: 30 })],
    ["a twisted tube", () => of("tube", { extrudeTwist: 60, width: 30, depth: 18 })],
    ["a twisted transition with a wall", () => loft({ loftTwist: -120 })],
    ["a tilted one", () => loft({ loftTiltX: 20, loftTiltZ: -10 })],
    ["a smooth one", () => loft({ loftSmooth: 1 })],
    ["a twisted one with lips", () => loft({ loftWall: 0, loftBottomLip: 6, loftTopLip: 5, loftTwist: 30 })],
  ])("is the finished body alone: %s", (_, profileOf) => {
    const profile = profileOf();
    const mark = cad.checkpoint();
    try {
      const before = cad.shapeCount;
      const solid = profileExtrusionSolid(cad, profile);
      expect(cad.shapeCount - before).toBe(1);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeGreaterThan(0);
      // Refused half-way, nothing at all stays.
      const cut = vi.spyOn(cad, "loft").mockImplementation(() => { throw new Error("refused"); });
      const refused = cad.shapeCount;
      expect(() => profileExtrusionSolid(cad, profile)).toThrow("refused");
      expect(cad.shapeCount).toBe(refused);
      // After a crash the kernel is not asked for anything more.
      cut.mockImplementation(() => { throw new WebAssembly.RuntimeError("memory access out of bounds"); });
      const release = vi.spyOn(cad, "release");
      expect(() => profileExtrusionSolid(cad, profile)).toThrow("out of bounds");
      const lastLoft = cut.mock.invocationCallOrder.at(-1)!;
      expect(release.mock.invocationCallOrder.filter((order) => order > lastLoft)).toEqual([]);
    } finally {
      vi.restoreAllMocks();
      cad.releaseSince(mark);
    }
  });
});
