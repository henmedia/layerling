import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { closedMeshFaceOrientation, closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { exportSolidVolume, rotationFromQuaternion, splitShapeByPlane } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/** Axis-aligned box mesh from [x0,y0,z0] to [x1,y1,z1], wound outwards. */
function boxMesh(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const vertices: [number, number, number][] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces: [number, number, number][] = [
    [0, 2, 1], [0, 3, 2], // -z
    [4, 5, 6], [4, 6, 7], // +z
    [0, 1, 5], [0, 5, 4], // -y
    [2, 3, 7], [2, 7, 6], // +y
    [0, 4, 7], [0, 7, 3], // -x
    [1, 2, 6], [1, 6, 5], // +x
  ];
  return { vertices, faces };
}

function makeKind(kind: WorkplaneShape["kind"]): WorkplaneShape {
  return { ...makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === kind)!), id: `t-${kind}`, x: 0, z: 0, elevation: 0 };
}

function rotateYShape(shape: WorkplaneShape, deg: number): WorkplaneShape {
  const dq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (deg * Math.PI) / 180);
  const q = dq.clone().multiply(quaternionForShape(shape));
  return { ...shape, ...rotationFromQuaternion(q) };
}

describe("Audit gp10-02: closedMeshFaceOrientation must not cross non-manifold edges", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("keeps full positive volume when two cubes touch along a shared edge", () => {
    const a = boxMesh(0, 0, 0, 10, 10, 10);
    const b = boxMesh(10, 0, 10, 20, 10, 20);
    const offset = a.vertices.length;
    const vertices = [...a.vertices, ...b.vertices];
    const faces: [number, number, number][] = [
      ...a.faces,
      ...b.faces.map(([i, j, k]) => [i + offset, j + offset, k + offset] as [number, number, number]),
    ];
    expect(closedMeshVolume(vertices, faces)).toBeCloseTo(2000, 5);
    const { flip } = closedMeshFaceOrientation(vertices, faces);
    expect(Array.from(flip).every((f) => f === 1)).toBe(true);
  });

  it("preserves volume sum of rotated torus and cone halves split on an odd angle", async () => {
    const rad = (37.5 * Math.PI) / 180;
    const plane = { axis: "custom" as const, normal: [Math.cos(rad), 0, -Math.sin(rad)] as [number, number, number], position: 2 };
    for (const kind of ["torus", "cone", "star"] as const) {
      const shape = rotateYShape(makeKind(kind), 37.5);
      const origVol = (await exportSolidVolume([shape])).volumeMm3;
      const split = await splitShapeByPlane(shape, plane);
      expect(split.parts?.length).toBe(2);
      const combinedVol = (await exportSolidVolume(split.parts!)).volumeMm3;
      expect(Math.abs(combinedVol - origVol) / origVol).toBeLessThan(1e-3);
    }
  });

  it("still handles a plain closed box and a hollow box with cavity", () => {
    const outer = boxMesh(0, 0, 0, 20, 20, 20);
    const inner = boxMesh(4, 4, 4, 16, 16, 16);
    const offset = outer.vertices.length;
    const vertices = [...outer.vertices, ...inner.vertices];
    // Cavity faces wound inward
    const faces: [number, number, number][] = [
      ...outer.faces,
      ...inner.faces.map(([i, j, k]) => [i + offset, k + offset, j + offset] as [number, number, number]),
    ];
    expect(closedMeshVolume(outer.vertices, outer.faces)).toBeCloseTo(8000, 5);
    expect(closedMeshVolume(vertices, faces)).toBeCloseTo(8000 - 1728, 5);
  });
});
