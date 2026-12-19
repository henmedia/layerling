import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { hasExactSinceMeshNumberedPart, meshNumberedEdgeEntry } from "@/lib/cadProfileExtrusion";

function makeShape(kind: WorkplaneShape["kind"]) {
  return makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!);
}

describe("Audit gp15-01: hasExactSinceMeshNumberedPart group exclusions", () => {
  const frame = makeShape("pictureFrame");
  const box = makeShape("box");

  it("returns true for a plain group containing an exact-now pictureFrame", () => {
    const group = { ...box, kind: "group", groupedShapes: [frame, box] } as WorkplaneShape;
    expect(hasExactSinceMeshNumberedPart(group)).toBe(true);
    expect(meshNumberedEdgeEntry({ feature: {}, before: group })).toBe(true);
    expect(meshNumberedEdgeEntry({ feature: { exactNumbered: true }, before: group })).toBe(false);
  });

  it("returns false for a group that stays closed as a mesh (deformed, hidden child, or already treated)", () => {
    const deformed = { ...box, kind: "group", groupedShapes: [frame, box], extrudeTwist: 20 } as WorkplaneShape;
    expect(hasExactSinceMeshNumberedPart(deformed)).toBe(false);
    expect(meshNumberedEdgeEntry({ feature: {}, before: deformed })).toBe(false);

    const hiddenChild = { ...box, kind: "group", groupedShapes: [{ ...frame, hidden: true }, box] } as WorkplaneShape;
    expect(hasExactSinceMeshNumberedPart(hiddenChild)).toBe(false);
    expect(meshNumberedEdgeEntry({ feature: {}, before: hiddenChild })).toBe(false);

    const treated = {
      ...box,
      kind: "group",
      groupedShapes: [frame, box],
      importedMesh: { vertices: [], faces: [] },
      edgeTreatments: [{ kind: "fillet", amount: 1 }],
    } as unknown as WorkplaneShape;
    expect(hasExactSinceMeshNumberedPart(treated)).toBe(false);
    expect(meshNumberedEdgeEntry({ feature: {}, before: treated })).toBe(false);
  });
});
