import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { treatAfterInnerCorners } from "@/lib/cadInnerCorners";

// A closed tetrahedron mesh (4 vertices, 4 triangles, every edge shared by 2 triangles).
const CLOSED_MESH = {
  positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
  indices: new Uint32Array([0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3]),
  triangleCount: 4,
};

describe("audit gp3-11: treatAfterInnerCorners handle cleanup and fallback resilience", () => {
  it("releases body when tessellate throws inside attempt", () => {
    let nextHandle = 10;
    const allocated = new Set<number>();
    const released = new Set<number>();
    const alloc = () => {
      const id = nextHandle++;
      allocated.add(id);
      return id as ShapeHandle;
    };

    const cad = {
      isSolid: () => true,
      isValid: () => true,
      tessellate: () => {
        throw new Error("tessellate failed");
      },
      release: (h: ShapeHandle) => released.add(h),
    } as unknown as OcctKernel;

    const res = treatAfterInnerCorners(
      cad,
      1 as ShapeHandle,
      [2 as ShapeHandle],
      [3 as ShapeHandle],
      2,
      () => alloc(),
      Infinity,
      () => false,
    );

    expect(res).toBeNull();
    expect([...allocated].filter((id) => !released.has(id))).toEqual([]);
  });

  it("releases rounded body and tries 0.25 share when edgesAlong throws a non-fatal error at 0.5", () => {
    let nextHandle = 20;
    const allocated = new Set<number>();
    const released = new Set<number>();
    const alloc = () => {
      const id = nextHandle++;
      allocated.add(id);
      return id as ShapeHandle;
    };

    let getSubShapesCalls = 0;
    const cad = {
      isSolid: () => true,
      isValid: () => true,
      tessellate: () => CLOSED_MESH,
      getSubShapes: () => {
        getSubShapesCalls += 1;
        if (getSubShapesCalls === 1) throw new Error("non-fatal edge read failure");
        return [alloc()];
      },
      curveParameters: () => ({ first: 0, last: 1 }),
      curvePointAtParam: (_edge: ShapeHandle, t: number) => ({ x: t, y: 0, z: 0 }),
      projectPointOnEdge: (_edge: ShapeHandle, p: { x: number; y: number; z: number }) => ({ point: p }),
      curveLength: () => 1,
      release: (h: ShapeHandle) => released.add(h),
    } as unknown as OcctKernel;

    let treatCalls = 0;
    const res = treatAfterInnerCorners(
      cad,
      1 as ShapeHandle,
      [2 as ShapeHandle],
      [3 as ShapeHandle],
      4,
      (_body, _edges, _size) => {
        treatCalls += 1;
        // First call (together) fails; subsequent calls (0.5 rounded, 0.25 rounded, 0.25 finished) succeed.
        if (treatCalls === 1) throw new Error("cannot fillet together");
        return alloc();
      },
      Infinity,
      () => false,
    );

    expect(res).not.toBeNull();
    expect(res!.cornerAmount).toBe(1); // 4 * 0.25
    expect([...allocated].filter((id) => !released.has(id))).toEqual([res!.component]);
  });

  it("releases rounded body and rethrows when edgesAlong throws a fatal kernel fault", () => {
    let nextHandle = 50;
    const allocated = new Set<number>();
    const released = new Set<number>();
    const alloc = () => {
      const id = nextHandle++;
      allocated.add(id);
      return id as ShapeHandle;
    };

    const cad = {
      isSolid: () => true,
      isValid: () => true,
      tessellate: () => CLOSED_MESH,
      getSubShapes: () => {
        throw new Error("RuntimeError: memory access out of bounds");
      },
      release: (h: ShapeHandle) => released.add(h),
    } as unknown as OcctKernel;

    let treatCalls = 0;
    expect(() =>
      treatAfterInnerCorners(
        cad,
        1 as ShapeHandle,
        [2 as ShapeHandle],
        [3 as ShapeHandle],
        4,
        () => {
          treatCalls += 1;
          if (treatCalls === 1) throw new Error("cannot fillet together");
          return alloc();
        },
        Infinity,
        (err) => /out of bounds/i.test(err instanceof Error ? err.message : String(err)),
      ),
    ).toThrow(/out of bounds/i);

    expect([...allocated].filter((id) => !released.has(id))).toEqual([]);
  });
});
