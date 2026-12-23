import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { checkedHoleCut } from "@/lib/cadFuzzyCut";
import { tessellateWithRuledStrips } from "@/lib/cadRuledStrips";

describe("audit gp4-11: cadFuzzyCut caching and cadRuledStrips handle cleanup", () => {
  it("caches body bounding box and volumes across fallback attempts in checkedHoleCut", () => {
    let nextHandle = 10;
    const body = 1 as unknown as ShapeHandle;
    const hole = 2 as unknown as ShapeHandle;
    const getBoundingBox = vi.fn((h: ShapeHandle) => {
      if (h === body) return { xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 };
      // First two attempts return an oversized box to force fallback; 3rd succeeds.
      if ((h as unknown as number) < 15) return { xmin: -5, xmax: 15, ymin: 0, ymax: 10, zmin: 0, zmax: 10 };
      return { xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 };
    });
    // What the body and the hole share, as the cut that succeeds takes it.
    const shared = 300 as unknown as ShapeHandle;
    const getVolume = vi.fn((h: ShapeHandle) => (h === body ? 1000 : h === hole || h === shared ? 200 : 800));
    const common = vi.fn(() => shared);
    const cad = {
      booleanOp: () => ({ result: (++nextHandle) as unknown as ShapeHandle }),
      cut: () => (++nextHandle) as unknown as ShapeHandle,
      simplify: (h: ShapeHandle) => h,
      unifySameDomain: (h: ShapeHandle) => h,
      fixShape: (h: ShapeHandle) => h,
      copy: (h: ShapeHandle) => ((h as unknown as number) + 200) as unknown as ShapeHandle,
      common,
      subShapeCount: () => 6,
      getSubShapes: () => [],
      getSurfaceArea: () => 240,
      getBoundingBox,
      getVolume,
      release: () => undefined,
    } as unknown as OcctKernel;

    const result = checkedHoleCut(cad, body, hole, () => true);
    expect(result).toBeDefined();
    const bodyBoxCalls = getBoundingBox.mock.calls.filter(([h]) => h === body);
    const bodyVolCalls = getVolume.mock.calls.filter(([h]) => h === body);
    const holeVolCalls = getVolume.mock.calls.filter(([h]) => h === hole);
    expect(common).toHaveBeenCalledTimes(1);
    expect(bodyBoxCalls).toHaveLength(1);
    expect(bodyVolCalls).toHaveLength(1);
    expect(holeVolCalls).toHaveLength(1);
  });

  it("releases edge handles in gridCorners when getSubShapes(face, 'vertex') throws", () => {
    const released: number[] = [];
    const face = 100 as unknown as ShapeHandle;
    const cad = {
      meshShape: () => ({
        positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
        normals: new Float32Array(9),
        indices: new Uint32Array([0, 1, 2]),
        triangleCount: 1,
        faceGroupsIndexed: new Int32Array([0]),
        faceGroups: new Int32Array([0, 1, 0]),
      }),
      getSubShapes: (h: ShapeHandle, type: string) => {
        if (type === "face") return [face];
        if (h === face && type === "edge") return [201, 202, 203, 204] as unknown as ShapeHandle[];
        if (h === face && type === "vertex") throw new Error("vertex read failed");
        return [];
      },
      surfaceType: () => "bspline",
      release: (h: ShapeHandle) => { released.push(h as unknown as number); },
    } as unknown as OcctKernel;

    expect(() => tessellateWithRuledStrips(cad, 1 as unknown as ShapeHandle, { linearDeflection: 0.1, angularDeflection: 0.5 })).toThrow("vertex read failed");
    expect(released).toEqual(expect.arrayContaining([201, 202, 203, 204, 100]));
  });
});
