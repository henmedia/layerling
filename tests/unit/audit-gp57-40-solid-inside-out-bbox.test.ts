import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";

/*
 * Audit gp57-40: solidInsideOut inside generalTransformPreservingHeavyWalls only needs any point
 * strictly outside the solid, so it must ask for the fast loose bounding box (`{ precise: false }`)
 * rather than OCCT's exact B-spline extremum box (~5 s per call on degree-14 offset walls).
 */
function makeHeavyPoles() {
  const row = Array.from({ length: 50 }, (_, j) => ({ x: j, y: 0, z: 0 }));
  return Array.from({ length: 50 }, () => row);
}

describe("Audit gp57-40: solidInsideOut uses loose bounding box on heavy B-spline walls", () => {
  it("passes { precise: false } to getBoundingBox for both sewed and target solids", () => {
    let nextId = 100;
    const alloc = () => nextId++ as unknown as ShapeHandle;
    const bboxCalls: Array<{ shape: ShapeHandle; options: unknown }> = [];
    const input = 1 as unknown as ShapeHandle;
    let sewedHandle: ShapeHandle | null = null;

    const cad = {
      isSolid: () => true,
      isCompound: () => false,
      makeCompound: () => alloc(),
      subShapeCount: (_s: ShapeHandle, type: string) => (type === "shell" ? 1 : type === "wire" ? 1 : 2),
      getSubShapes: (_s: ShapeHandle, type: string) => (type === "face" ? [alloc(), alloc()] : [alloc()]),
      surfaceType: () => "bspline",
      surfaceData: () => ({
        kind: "bspline",
        bspline: {
          degreeU: 3,
          degreeV: 3,
          poles: makeHeavyPoles(),
          knotsU: [0, 1],
          knotsV: [0, 1],
          multiplicitiesU: [4, 4],
          multiplicitiesV: [4, 4],
          periodicU: false,
          periodicV: false,
        },
      }),
      nurbsSurface: () => alloc(),
      outerWire: () => alloc(),
      fixWireOnFace: () => alloc(),
      makeFaceOnSurface: () => alloc(),
      healFace: () => alloc(),
      sewAndSolidify: () => {
        sewedHandle = alloc();
        return sewedHandle;
      },
      uvBounds: () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 }),
      surfaceNormal: () => ({ x: 0, y: 1, z: 0 }),
      reverseShape: () => alloc(),
      // Mirrored solid comes back inside-out so solidInsideOut checks both sewed and target.
      classifyPoint: (shape: ShapeHandle) => (shape === sewedHandle ? "in" : "out"),
      getBoundingBox: vi.fn((shape: ShapeHandle, options?: unknown) => {
        bboxCalls.push({ shape, options });
        return { xmin: 0, ymin: 0, zmin: 0, xmax: 50, ymax: 50, zmax: 50 };
      }),
      isValid: () => true,
      generalTransform: () => alloc(),
      transform: () => alloc(),
      release: () => undefined,
    } as unknown as OcctKernel;

    const mirrorStretch = [-1.4, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1.2, 0];
    applyCadTransform(cad, input, mirrorStretch);

    expect(bboxCalls).toHaveLength(2);
    expect(bboxCalls.every((call) => typeof call.options === "object" && call.options !== null && (call.options as { precise?: boolean }).precise === false)).toBe(true);
  });
});
