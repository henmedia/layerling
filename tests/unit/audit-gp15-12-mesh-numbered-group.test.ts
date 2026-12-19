import { describe, expect, it } from "vitest";
import { hasExactSinceMeshNumberedPart, meshNumberedEdgeEntry } from "@/lib/cadProfileExtrusion";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp15-12: hasExactSinceMeshNumberedPart matches groups that actually open for the edge tool", () => {
  const frame = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "pictureFrame")!);
  const box = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!);
  const group: WorkplaneShape = { ...frame, id: "grp-1", kind: "group", groupedShapes: [frame, box] };

  it("still returns true for a plain open group containing an exact picture frame", () => {
    expect(hasExactSinceMeshNumberedPart(group)).toBe(true);
    expect(meshNumberedEdgeEntry({ feature: {}, before: group })).toBe(true);
  });

  it("returns false for a deformed group (sent as its mesh, never opened)", () => {
    const deformed: WorkplaneShape = { ...group, extrudeTwist: 15 };
    expect(hasExactSinceMeshNumberedPart(deformed)).toBe(false);
    expect(meshNumberedEdgeEntry({ feature: {}, before: deformed })).toBe(false);
  });

  it("returns false for a group that already has an applied edge treatment (sent as its stored B-Rep/mesh)", () => {
    const treated: WorkplaneShape = {
      ...group,
      importedMesh: { vertices: [[0, 0, 0]], faces: [[0, 0, 0]] },
      edgeTreatments: [{ kind: "fillet", amount: 1, edgeCount: 1, edgeIds: [0] }],
    };
    expect(hasExactSinceMeshNumberedPart(treated)).toBe(false);
    expect(meshNumberedEdgeEntry({ feature: {}, before: treated })).toBe(false);
  });

  it("ignores hidden children inside a group", () => {
    const withHiddenFrame: WorkplaneShape = {
      ...group,
      groupedShapes: [{ ...frame, hidden: true }, box],
    };
    expect(hasExactSinceMeshNumberedPart(withHiddenFrame)).toBe(false);
    expect(meshNumberedEdgeEntry({ feature: {}, before: withHiddenFrame })).toBe(false);
  });
});
