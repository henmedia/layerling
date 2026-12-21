import { describe, expect, it } from "vitest";
import { sizedShapesForSelection } from "@/lib/alignSize";
import { groupedShape, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, hasFixedSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp29-07: Neighbour of GP27-05 (baked/imported/grouped Braille MCP guard).
 * `canonicalizeShape`, `brailleSizedPatch`, `brailleUpdatePatch`, `viewportResize`, and `LayerlingEditor`
 * all treat baked/imported/grouped Braille (`importedMesh || cadBrep || groupedShapes?.length`) as a
 * freely scalable body, but `hasFixedSize` in `workplaneShapes.ts` returned `true` for any
 * `kind === "braille" && braillePlate === false` without checking those guards — hiding size handles,
 * blocking `scaleShapesByPercent` and `alignShapesSize`, and freezing `partScale` in `restoreGroupedChildren`.
 */

const STUB_MESH = {
  positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0],
  baseWidth: 20,
  baseDepth: 10,
  baseHeight: 4,
  triangleCount: 2,
  sourceFormat: "stl" as const,
};

function makePlatelessBraille(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset),
    id: "br-1",
    x: 0,
    z: 0,
    elevation: 0,
    brailleText: "Hi",
    braillePlate: false,
    width: 20,
    depth: 10,
    height: 4,
    size: 20,
    ...extra,
  } as WorkplaneShape);
}

describe("Audit gp29-07: hasFixedSize guards baked/imported/grouped plateless Braille", () => {
  it("returns false for baked, imported, and grouped plateless Braille while keeping parametric plateless Braille fixed", () => {
    const parametric = makePlatelessBraille({ id: "br-param" });
    const imported = makePlatelessBraille({ id: "br-imp", importedMesh: STUB_MESH });
    const exact = makePlatelessBraille({ id: "br-exact", cadBrep: "stub-brep" });
    const grouped = makePlatelessBraille({
      id: "br-grp",
      groupedShapes: [sceneShape({ id: "part-1", name: "Part", kind: "box", width: 20, depth: 10, height: 4 })],
    });

    // Parametric plateless Braille stays fixed-size (control case).
    expect(hasFixedSize(parametric)).toBe(true);

    // Baked/imported/grouped plateless Braille must NOT be fixed-size.
    expect(hasFixedSize(imported)).toBe(false);
    expect(hasFixedSize(exact)).toBe(false);
    expect(hasFixedSize(grouped)).toBe(false);
  });

  it("allows scaleShapesByPercent, sizedShapesForSelection, and restoreGroupedChildren to resize baked plateless Braille", () => {
    const imported = makePlatelessBraille({ id: "br-imp", importedMesh: STUB_MESH });
    const exact = makePlatelessBraille({ id: "br-exact", cadBrep: "stub-brep", importedMesh: STUB_MESH });

    // 1. scaleShapesByPercent scales it 200% instead of skipping it.
    for (const shape of [imported, exact]) {
      const scaled = scaleShapesByPercent([shape], 200, "each", () => 500);
      expect(scaled.ok).toBe(true);
      if (scaled.ok) {
        expect(scaled.patches).toHaveLength(1);
        const after = canonicalizeShape({ ...shape, ...scaled.patches[0].patch });
        expect(shapeWidth(after)).toBeCloseTo(40, 6);
        expect(shapeDepth(after)).toBeCloseTo(20, 6);
        expect(after.height).toBeCloseTo(8, 6);
      }
    }

    // 2. sizedShapesForSelection matches width to a 40x20x8 anchor box instead of skipping it.
    const grouped = makePlatelessBraille({
      id: "br-grp",
      groupedShapes: [sceneShape({ id: "part-1", name: "Part", kind: "box", width: 20, depth: 10, height: 4 })],
    });
    const anchor = sceneShape({ id: "anchor", name: "Anchor", kind: "box", x: 50, width: 40, depth: 20, height: 8 });
    const aligned = sizedShapesForSelection([anchor, grouped], [anchor.id, grouped.id], [anchor, grouped], anchor.id, "x", "center");
    expect(aligned.resized).toBe(1);
    const updated = aligned.nextShapes.find((s) => s.id === grouped.id)!;
    expect(shapeWidth(updated)).toBeCloseTo(40, 6);

    // 3. restoreGroupedChildren stretches it when its parent group is stretched.
    const helper = sceneShape({ id: "h", name: "H", kind: "box", width: 1, depth: 1, height: 1, size: 1 });
    const group = groupedShape([imported, helper])!;
    const stretchedGroup = canonicalizeShape({ ...group, width: group.width * 2, depth: group.depth * 2, height: group.height * 2, size: Math.max(group.width * 2, group.depth * 2) });
    expect(groupOpensAsDrawn(stretchedGroup)).toBe(true);
    const [restored] = restoreGroupedChildren(stretchedGroup);
    expect(shapeWidth(restored)).toBeCloseTo(40, 6);
    expect(shapeDepth(restored)).toBeCloseTo(20, 6);
    expect(restored.height).toBeCloseTo(8, 6);
  });
});
