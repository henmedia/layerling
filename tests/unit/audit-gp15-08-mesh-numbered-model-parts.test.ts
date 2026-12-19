import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { EXACT_SINCE_MESH_NUMBERED, cadModifierEnclosureForShape, hasExactSinceMeshNumberedPart, meshNumberedEdgeEntry } from "@/lib/cadProfileExtrusion";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

describe("Audit gp15-08: model parts made exact in a8ae20dda need place-based edge rematching", () => {
  for (const kind of ["entryStairs", "gratingPlatform", "cagedLadder"] as ShapeKind[]) {
    it(`treats pre-exact stored edge treatments on ${kind} as mesh-numbered`, () => {
      const base = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!);
      const shape: WorkplaneShape = kind === "gratingPlatform"
        ? { ...base, width: 60, depth: 60, platformBar: 3, platformGap: 15, platformRailing: false, hole: false }
        : kind === "cagedLadder"
          ? { ...base, height: 120, ladderCageStart: 60, ladderCageEnd: 120, hole: false }
          : { ...base, hole: false };

      expect(EXACT_SINCE_MESH_NUMBERED.has(kind)).toBe(true);
      expect(cadModifierEnclosureForShape(shape)).not.toBeNull();
      expect(hasExactSinceMeshNumberedPart(shape)).toBe(true);
      expect(meshNumberedEdgeEntry({ feature: {}, before: shape })).toBe(true);
      expect(meshNumberedEdgeEntry({ feature: { exactNumbered: true }, before: shape })).toBe(false);

      const group = { ...shape, kind: "group", groupedShapes: [shape] } as WorkplaneShape;
      expect(meshNumberedEdgeEntry({ feature: {}, before: group })).toBe(true);
      expect(meshNumberedEdgeEntry({ feature: {}, before: { ...group, groupOperation: "hull" } })).toBe(false);
    });
  }

  it("keeps mesh edge numbers for a dense grating platform or caged ladder that still goes as its mesh", () => {
    const gratingBase = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "gratingPlatform")!);
    const denseGrating: WorkplaneShape = {
      ...gratingBase,
      platformGrating: "open",
      platformLength: 200,
      platformWidth: 200,
      platformBar: 1,
      platformGap: 2,
      platformCrossSpacing: 4,
      hole: false,
    };
    expect(cadModifierEnclosureForShape(denseGrating)).toBeNull();
    expect(meshNumberedEdgeEntry({ feature: {}, before: denseGrating })).toBe(false);

    const ladderBase = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "cagedLadder")!);
    const denseLadder: WorkplaneShape = {
      ...ladderBase,
      height: 1000,
      ladderRungSpacing: 2,
      ladderHoopSpacing: 5,
      ladderCageStart: 0,
      ladderCageEnd: 1000,
      hole: false,
    };
    expect(cadModifierEnclosureForShape(denseLadder)).toBeNull();
    expect(meshNumberedEdgeEntry({ feature: {}, before: denseLadder })).toBe(false);
  });
});
