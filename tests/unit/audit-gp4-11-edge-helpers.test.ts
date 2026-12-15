import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { treatFromOtherChainEdge } from "@/lib/cadChainStart";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

describe("audit gp4-11: edge helper fixes", () => {
  it("treats -1e-7 and +1e-7 as the same vertex in openMeshEdges (no signed-zero split)", () => {
    // Closed tetrahedron where vertex 0 is duplicated with -1e-7 vs +1e-7 on x=0.
    const positions = new Float32Array([
      -1e-7, 0, 0,   // 0
      1e-7, 0, 0,    // 1 (same geometric point as 0)
      10, 0, 0,      // 2
      0, 10, 0,      // 3
      0, 0, 10,      // 4
    ]);
    const indices = new Uint32Array([
      0, 2, 3,
      1, 3, 4,
      0, 4, 2,
      2, 4, 3,
    ]);
    const cad = {
      tessellate: () => ({ positions, normals: new Float32Array(0), indices, triangleCount: 4 }),
    } as unknown as OcctKernel;
    expect(openMeshEdges(cad, 1 as unknown as ShapeHandle)).toBe(0);
  });

  it("releases body when hasBody throws and continues chain search on non-fatal edge check errors", () => {
    const released: number[] = [];
    let attemptCount = 0;
    let curveCall = 0;
    const cad = {
      release: (h: ShapeHandle) => { released.push(h as unknown as number); },
      getSubShapes: () => [101 as unknown as ShapeHandle],
      getBoundingBox: () => ({ xmin: -1, xmax: 1, ymin: -1, ymax: 1, zmin: -1, zmax: 1 }),
      curveParameters: () => {
        curveCall += 1;
        if (curveCall === 1) throw new Error("non-fatal curve error");
        return { first: 0, last: 1 };
      },
      curvePointAtParam: () => ({ x: 50, y: 50, z: 50 }),
      makeVertex: () => 201 as unknown as ShapeHandle,
      distanceBetween: () => 10,
    } as unknown as OcctKernel;

    // Smooth chain of 3 edges: 0 -> 1 -> 2
    const edgeInfos: CadModifierEdge[] = [
      { id: 0, owner: 0, points: [0, 0, 0, 10, 0, 0], angle: 90, manifold: true, boundary: false, display: true, selectable: true, faceIds: [0, 1] },
      { id: 1, owner: 0, points: [10, 0, 0, 20, 0, 0], angle: 90, manifold: true, boundary: false, display: true, selectable: true, faceIds: [0, 1] },
      { id: 2, owner: 0, points: [20, 0, 0, 30, 0, 0], angle: 90, manifold: true, boundary: false, display: true, selectable: true, faceIds: [0, 1] },
    ];
    const handles = [10, 11, 12] as unknown as ShapeHandle[];
    const result = treatFromOtherChainEdge(
      cad,
      edgeInfos,
      handles,
      [{ id: 0, edge: handles[0] }],
      1,
      () => {
        attemptCount += 1;
        return (1000 + attemptCount) as unknown as ShapeHandle;
      },
      (body) => {
        if ((body as unknown as number) === 1001) throw new Error("hasBody non-fatal");
        return true;
      },
      () => false,
      performance.now() + 5000,
    );
    // Attempt 1 (id=1): hasBody threw -> body 1001 must be released.
    // Attempt 2 (id=2): curveParameters threw non-fatal -> body 1002 released, search continues (or finishes cleanly).
    expect(released).toContain(1001);
    expect(released).toContain(1002);
    expect(result).toBeNull();
  });

  it("does not swallow a broken kernel while letting go of the checked edges", () => {
    // The release of the result's edges traps: the kernel is not to be trusted any more, and the worker must hear it.
    const cad = {
      release: () => { throw new Error("release: memory access out of bounds"); },
      getSubShapes: () => [101 as unknown as ShapeHandle],
      getBoundingBox: () => ({ xmin: -1, xmax: 1, ymin: -1, ymax: 1, zmin: -1, zmax: 1 }),
      curveParameters: () => ({ first: 0, last: 1 }),
      curvePointAtParam: () => ({ x: 50, y: 50, z: 50 }),
      makeVertex: () => 201 as unknown as ShapeHandle,
      distanceBetween: () => 10,
    } as unknown as OcctKernel;
    const edgeInfos: CadModifierEdge[] = [
      { id: 0, owner: 0, points: [0, 0, 0, 10, 0, 0], angle: 90, manifold: true, boundary: false, display: true, selectable: true, faceIds: [0, 1] },
      { id: 1, owner: 0, points: [10, 0, 0, 20, 0, 0], angle: 90, manifold: true, boundary: false, display: true, selectable: true, faceIds: [0, 1] },
    ];
    const handles = [10, 11] as unknown as ShapeHandle[];
    const isFatal = (error: unknown) => /out of bounds/.test(String(error));
    expect(() => treatFromOtherChainEdge(cad, edgeInfos, handles, [{ id: 0, edge: handles[0] }], 1, () => 1001 as unknown as ShapeHandle, () => true, isFatal, performance.now() + 5000)).toThrow(/out of bounds/);
  });
});
