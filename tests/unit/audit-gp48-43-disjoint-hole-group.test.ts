import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, restoreGroupedChildren } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/lib/workplaneShapes";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function box(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#38bdf8",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 40,
    height: 30,
    size: 40,
    rotation: 0,
    ...overrides,
  };
}

function cyl(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "cylinder",
    color: "#f97316",
    x: 0,
    z: 0,
    elevation: 0,
    width: 10,
    depth: 10,
    height: 20,
    size: 10,
    rotation: 0,
    ...overrides,
  };
}

async function makeHollowBox(): Promise<WorkplaneShape> {
  const built = await buildGroupedShapeFromSelection(
    [
      box("outer", { width: 40, depth: 40, height: 30, size: 40 }),
      box("cavity", { width: 34, depth: 34, height: 27, size: 34, elevation: 3, hole: true }),
    ],
    400_000,
  );
  expect(built.group).not.toBeNull();
  return {
    ...built.group!,
    id: "hollow-box",
    name: "Hollow box",
    groupedShapes: undefined,
    groupedBaseWidth: undefined,
    groupedBaseDepth: undefined,
    groupedBaseHeight: undefined,
  };
}

describe("audit gp48-43: grouping a solid with a non-touching hole", () => {
  it("groups a hollow box with a rotated cylinder hole placed above it instead of failing with cutNotClean", async () => {
    const hollowBox = await makeHollowBox();
    const hole = cyl("rot-cyl-above", { hole: true, elevation: 50, rotationX: 90 });

    const result = await buildGroupedShapeFromSelection([hollowBox, hole], 400_000);

    expect(result.group).not.toBeNull();
    expect(result.consumed).toBe(false);
    expect(result.group!.importedMesh?.triangleCount).toBe(hollowBox.importedMesh!.triangleCount);
    expect(result.group!.groupedShapes).toHaveLength(2);
    const restored = restoreGroupedChildren(result.group!);
    expect(restored.some((part) => part.hole)).toBe(true);
    expect(restored.some((part) => !part.hole)).toBe(true);
  });

  it("groups a hollow box with a hole beside it or floating inside its cavity", async () => {
    const hollowBox = await makeHollowBox();
    const beside = await buildGroupedShapeFromSelection(
      [hollowBox, box("box-hole-beside", { hole: true, x: 80, width: 10, depth: 10, height: 10, size: 10 })],
      400_000,
    );
    const inCavity = await buildGroupedShapeFromSelection(
      [hollowBox, cyl("hole-in-cavity", { hole: true, x: 0, z: 0, elevation: 10, width: 10, depth: 10, height: 10, size: 10 })],
      400_000,
    );

    expect(beside.group).not.toBeNull();
    expect(beside.group!.groupedShapes).toHaveLength(2);
    expect(inCavity.group).not.toBeNull();
    expect(inCavity.group!.groupedShapes).toHaveLength(2);
  });

  it("groups a library cylinder with a non-touching hole whose AABB overlaps", async () => {
    const solid = cyl("solid-cyl", { width: 20, depth: 20, height: 20, size: 20 });
    const hole = cyl("hole-cyl-corner", { hole: true, x: 13, z: 13, width: 10, depth: 10, height: 20, size: 10 });

    const result = await buildGroupedShapeFromSelection([solid, hole], 400_000);

    expect(result.group).not.toBeNull();
    expect(result.group!.id.startsWith("grouped-manifold-cut-")).toBe(true);
    expect(result.group!.groupedShapes).toHaveLength(2);
  });

  it("still cuts normally when the hole intersects the hollow box", async () => {
    const hollowBox = await makeHollowBox();
    const throughWall = cyl("wall-hole", { hole: true, x: 18, z: 0, elevation: 10, width: 8, depth: 8, height: 10, size: 8 });

    const result = await buildGroupedShapeFromSelection([hollowBox, throughWall], 400_000);

    expect(result.group).not.toBeNull();
    expect(result.group!.importedMesh!.triangleCount).toBeGreaterThan(hollowBox.importedMesh!.triangleCount);
  });
});
