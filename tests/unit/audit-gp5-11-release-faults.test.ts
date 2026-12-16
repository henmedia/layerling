import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { treatFromOtherChainEdge } from "@/lib/cadChainStart";
import { torusSolid } from "@/lib/cadTorus";
import { planarMeshFaces } from "@/lib/cadPlanarMesh";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

const wasmTrap = () => new Error("RuntimeError: memory access out of bounds");

describe("rethrow kernel memory faults in cleanup release catches (audit gp5-11)", () => {
  it("rethrows a fatal fault from cad.release(body) in cadChainStart.treatFromOtherChainEdge", () => {
    const cad = {
      release() {
        throw wasmTrap();
      },
    } as unknown as OcctKernel;
    const edgeInfos: CadModifierEdge[] = [
      { id: 0, owner: 0, points: [0, 0, 0, 10, 0, 0], angle: 90, manifold: true, boundary: false, display: true, selectable: true, faceIds: [0, 1] },
      { id: 1, owner: 0, points: [10, 0, 0, 20, 0, 0], angle: 90, manifold: true, boundary: false, display: true, selectable: true, faceIds: [0, 1] },
    ];
    const handles = [10 as ShapeHandle, 11 as ShapeHandle];
    expect(() =>
      treatFromOtherChainEdge(
        cad,
        edgeInfos,
        handles,
        [{ id: 0, edge: handles[0] }],
        1,
        () => 99 as ShapeHandle,
        () => {
          throw new Error("non-fatal hasBody error");
        },
        (err) => err instanceof Error && /memory access out of bounds/.test(err.message),
        performance.now() + 5000,
      ),
    ).toThrow(/memory access out of bounds/);
  });

  it("rethrows a kernel memory fault from cad.release(shape) in cadTorus.onlyOne", () => {
    let next = 0;
    const cad = {
      makeTorus: () => (++next) as unknown as ShapeHandle,
      transform: () => (++next) as unknown as ShapeHandle,
      cut: () => 50 as unknown as ShapeHandle,
      isSolid: () => false,
      getSubShapes: () => [] as unknown as ShapeHandle[],
      release: (handle: ShapeHandle) => {
        if ((handle as unknown as number) === 50) throw wasmTrap();
      },
    } as unknown as OcctKernel;

    expect(() => torusSolid(cad, 10, 3, 360, 1, 360)).toThrow(/memory access out of bounds/);
  });

  it("rethrows a kernel memory fault from cad.release(face) in cadPlanarMesh.planarMeshFaces", () => {
    let madeFaces = 0;
    const cad = {
      makeLineEdge() {
        return 10 as ShapeHandle;
      },
      makeWire() {
        return 11 as ShapeHandle;
      },
      makeFace() {
        madeFaces += 1;
        if (madeFaces === 2) throw new Error("non-fatal makeFace error");
        return 20 as ShapeHandle;
      },
      release(h: ShapeHandle) {
        if (h === (20 as ShapeHandle)) throw wasmTrap();
      },
    } as unknown as OcctKernel;

    // Closed cube (8 corners, 12 triangles -> 6 planar quad clusters).
    const positions = [
      0, 0, 0,   10, 0, 0,   10, 10, 0,   0, 10, 0,
      0, 0, 10,  10, 0, 10,  10, 10, 10,  0, 10, 10,
    ];
    const indices = [
      0, 2, 1, 0, 3, 2, // back
      4, 5, 6, 4, 6, 7, // front
      0, 1, 5, 0, 5, 4, // bottom
      3, 7, 6, 3, 6, 2, // top
      0, 4, 7, 0, 7, 3, // left
      1, 2, 6, 1, 6, 5, // right
    ];

    expect(() => planarMeshFaces(cad, positions, indices)).toThrow(/memory access out of bounds/);
  });
});
