import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { positionsBoundaryEdges, setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/lib/workplaneShapes";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

/** A closed cube of 20 mm as an imported mesh. */
function importedCube(): WorkplaneShape {
  const v = [[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10], [-10, 20, -10], [10, 20, -10], [10, 20, 10], [-10, 20, 10]];
  const faces = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 5, 1], [0, 4, 5], [1, 6, 2], [1, 5, 6], [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4]];
  const positions = faces.flatMap((face) => face.flatMap((index) => v[index]));
  return {
    id: "cube", name: "Cube", kind: "mesh", color: "#d11a2a", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0,
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: 12, sourceFormat: "stl" },
  } as WorkplaneShape;
}
const hole = { id: "hole", name: "Hole", kind: "box", color: "#888888", x: 10, z: 0, size: 8, width: 8, depth: 8, height: 30, elevation: -5, rotation: 0, hole: true } as WorkplaneShape;

describe("a closed imported mesh cut by the fallback", () => {
  it("says so when the cut face stays open", async () => {
    // The low limit keeps the exact kernel away, as a mesh above the limit does.
    const result = await buildGroupedShapeFromSelection([importedCube(), hole], 4);
    expect(result.group?.id).toMatch(/hollow-cut/);
    expect(result.openGapEdges).toBe(0);
    const gaps = positionsBoundaryEdges(result.group!.importedMesh!.positions).length;
    expect(gaps).toBeGreaterThan(0);
    expect(result.mergeWarning).toContain(String(gaps));
  });
  it("says nothing when the exact cut works", async () => {
    const result = await buildGroupedShapeFromSelection([importedCube(), hole], 500000);
    expect(positionsBoundaryEdges(result.group!.importedMesh!.positions)).toHaveLength(0);
    expect(result.mergeWarning).toBeUndefined();
  });
});
