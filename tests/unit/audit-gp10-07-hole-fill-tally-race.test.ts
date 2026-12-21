import { pathToFileURL } from "node:url";
import path from "node:path";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, splitShapeByPlane } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/** A 10 mm cube mesh with `holes` small 2-triangle openings that closeSmallMeshHoles repairs. */
function openCubeShape(id: string, holes: 1 | 2): WorkplaneShape {
  const geometry = new THREE.BoxGeometry(10, 10, 10, 30, 30, 30).toNonIndexed();
  geometry.translate(0, 5, 0);
  const arr = geometry.getAttribute("position").array as Float32Array;
  const sliced = holes === 1 ? arr.slice(18) : arr.slice(18, -18);
  const positions = Array.from(sliced);
  geometry.dispose();
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#2f9bd8",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    locked: false,
    hidden: false,
    importedMesh: {
      sourceName: `${id}.stl`,
      positions,
      triangleCount: positions.length / 9,
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
    },
  } as WorkplaneShape;
}

describe("holeFillTally isolation across concurrent async boolean and split calls", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("keeps closedHoles isolated when two buildGroupedShapeFromSelection calls run concurrently", async () => {
    const oneHole = openCubeShape("open1", 1);
    const twoHoles = openCubeShape("open2", 2);
    const cutter = {
      id: "h1",
      name: "h1",
      kind: "cylinder",
      color: "#2f9bd8",
      x: 0,
      z: 0,
      elevation: -5,
      size: 4,
      width: 4,
      depth: 4,
      height: 20,
      rotation: 0,
      locked: false,
      hidden: false,
      hole: true,
    } as WorkplaneShape;

    const [first, second] = await Promise.all([
      buildGroupedShapeFromSelection([oneHole, cutter], 400_000),
      buildGroupedShapeFromSelection([twoHoles, cutter], 400_000),
    ]);

    expect(first.closedHoles).toBe(1);
    expect(second.closedHoles).toBe(2);
  });

  it("keeps closedHoles isolated when buildGroupedShapeFromSelection and splitShapeByPlane run concurrently", async () => {
    const oneHole = openCubeShape("open-group", 1);
    const twoHoles = openCubeShape("open-split", 2);
    const cutter = {
      id: "h2",
      name: "h2",
      kind: "cylinder",
      color: "#2f9bd8",
      x: 0,
      z: 0,
      elevation: -5,
      size: 4,
      width: 4,
      depth: 4,
      height: 20,
      rotation: 0,
      locked: false,
      hidden: false,
      hole: true,
    } as WorkplaneShape;

    const [grouped, split] = await Promise.all([
      buildGroupedShapeFromSelection([oneHole, cutter], 400_000),
      splitShapeByPlane(twoHoles, { axis: "y", normal: [0, 1, 0], position: 5 }),
    ]);

    expect(grouped.closedHoles).toBe(1);
    expect(split.closedHoles).toBe(2);
  });
});
