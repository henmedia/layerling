import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { cadFaceTessellation } from "@/lib/cadDeleteFaces";
import { pickFaceEdgesSelection } from "@/lib/cadFaceEdges";

// Layerling is Y-up; OCCT primitives are built along Z.
const ROTATE_Z_TO_Y: number[] = [
  1, 0, 0, 0,
  0, 0, 1, 0,
  0, -1, 0, 0,
];

describe("picking a face in the edge tool on a real OCCT box with a hole in its floor (#2554)", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function yUp(shape: ShapeHandle) {
    const turned = kernel.transform(shape, ROTATE_Z_TO_Y);
    kernel.release(shape);
    return turned;
  }

  function translate(shape: ShapeHandle, x: number, y: number, z: number) {
    const moved = kernel.transform(shape, [
      1, 0, 0, x,
      0, 1, 0, y,
      0, 0, 1, z,
    ]);
    kernel.release(shape);
    return moved;
  }

  it("picks the inner floor's outer rim and hole rim, not the walls' top edges, and fillets them cleanly", () => {
    // Open-top box: 40 x 20 x 30 (x, y=up, z), inner cavity starting at y=4, plus a through-hole in the floor.
    const outer = yUp(kernel.makeBox(40, 30, 20));
    const cavity = translate(yUp(kernel.makeBox(32, 22, 20)), 4, 4, -4);
    const hollowed = kernel.cut(outer, cavity);
    kernel.release(outer);
    kernel.release(cavity);

    const hole = translate(yUp(kernel.makeCylinder(4, 10)), 20, -2, -15);
    const cutResult = kernel.cut(hollowed, hole);
    kernel.release(hollowed);
    kernel.release(hole);
    const solid = kernel.isSolid(cutResult) ? cutResult : kernel.getSubShapes(cutResult, "solid")[0];
    if (solid !== cutResult) kernel.release(cutResult);

    const faces = kernel.getSubShapes(solid, "face");
    const edgeHandles = kernel.getSubShapes(solid, "edge");
    const adjacentFaces = kernel.ancestorsIndexed(solid, "edge", "face");
    const tess = cadFaceTessellation(kernel, solid, { linearDeflection: 0.2, angularDeflection: 0.5 });

    // Build CadModifierEdge list with faceIds just like cadModifier.worker.ts does.
    const edges: CadModifierEdge[] = edgeHandles.map((handle, id) => {
      const box = kernel.getBoundingBox(handle, false);
      const faceIds = Array.from(adjacentFaces.values.subarray(adjacentFaces.offsets[id], adjacentFaces.offsets[id + 1]));
      return {
        id,
        faceIds,
        points: [box.xmin, box.ymin, box.zmin, box.xmax, box.ymax, box.zmax],
        display: true,
        selectable: true,
        angle: 90,
        boundary: false,
        manifold: true,
      };
    });

    // Find the inner floor face: planar face at y = 4.
    const floorFaceId = faces.findIndex((face) => {
      if (kernel.surfaceType(face) !== "plane") return false;
      const box = kernel.getBoundingBox(face, false);
      return Math.abs(box.ymin - 4) < 1e-3 && Math.abs(box.ymax - 4) < 1e-3;
    });
    expect(floorFaceId).toBeGreaterThanOrEqual(0);
    // The tessellation must have triangles tagged with floorFaceId so viewport raycast finds it.
    expect(Array.from(tess.triangleFaces).some((f) => f === floorFaceId)).toBe(true);

    // Find the top wall rim face: planar face at y = 20.
    const topFaceId = faces.findIndex((face) => {
      if (kernel.surfaceType(face) !== "plane") return false;
      const box = kernel.getBoundingBox(face, false);
      return Math.abs(box.ymin - 20) < 1e-3 && Math.abs(box.ymax - 20) < 1e-3;
    });
    expect(topFaceId).toBeGreaterThanOrEqual(0);

    // Clicking the inner floor picks its 4 outer rim edges + the circular hole rim (1 edge) = 5 edges, all at y = 4.
    const floorPick = pickFaceEdgesSelection(edges, [], floorFaceId, 25, false, false);
    expect(floorPick.changed).toBe(true);
    expect(floorPick.edgeIds.length).toBe(5);
    for (const edgeId of floorPick.edgeIds) {
      const box = kernel.getBoundingBox(edgeHandles[edgeId], false);
      expect(box.ymin).toBeCloseTo(4, 3);
      expect(box.ymax).toBeCloseTo(4, 3);
    }

    // None of the walls' top edges (y = 20) are picked.
    const topEdgeIds = edges.filter((e) => e.faceIds?.includes(topFaceId)).map((e) => e.id);
    expect(topEdgeIds.length).toBeGreaterThan(0);
    for (const topId of topEdgeIds) {
      expect(floorPick.edgeIds).not.toContain(topId);
    }

    // Shift/Ctrl+click on the top face adds its edges; Shift/Ctrl+click on the floor again removes the floor's edges.
    const withTop = pickFaceEdgesSelection(edges, floorPick.edgeIds, topFaceId, 25, false, true);
    expect(withTop.edgeIds.length).toBe(floorPick.edgeIds.length + topEdgeIds.length);
    const onlyTop = pickFaceEdgesSelection(edges, withTop.edgeIds, floorFaceId, 25, false, true);
    expect(onlyTop.edgeIds).toEqual(topEdgeIds);

    // Applying a real OCCT fillet to the picked floor edges succeeds and produces a valid solid.
    const filleted = kernel.fillet(solid, floorPick.edgeIds.map((id) => edgeHandles[id]), 1);
    expect(kernel.isValid(filleted)).toBe(true);
    expect(kernel.isSolid(filleted)).toBe(true);

    kernel.release(filleted);
    edgeHandles.forEach((h) => kernel.release(h));
    faces.forEach((h) => kernel.release(h));
    kernel.release(solid);
  });
});
