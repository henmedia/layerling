import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";

describe("Audit gp-11: shellSolid does not run shellByOutline twice when no slivers were removed", () => {
  it("calls shellByOutline (standsUpright) only once on a non-prism solid without sliver faces", () => {
    const solid = 1 as ShapeHandle;
    const face = 2 as ShapeHandle;
    const cavity = 50 as ShapeHandle;
    const result = 99 as ShapeHandle;
    const uvBounds = vi.fn(() => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 }));

    const cad = {
      getBoundingBox: vi.fn((h: ShapeHandle) => (
        h === cavity
          ? { xmin: 2, xmax: 18, ymin: 2, ymax: 18, zmin: 2, zmax: 18 }
          : { xmin: 0, xmax: 20, ymin: 0, ymax: 20, zmin: 0, zmax: 20 }
      )),
      getSubShapes: vi.fn((shape: ShapeHandle, type: string) => {
        if (type === "face") return [face];
        if (type === "solid") return [shape];
        return [];
      }),
      surfaceType: vi.fn(() => "sphere"),
      surfaceData: vi.fn(() => ({ kind: "sphere", location: { x: 10, y: 10, z: 10 }, radius: 10 })),
      surfaceCurvature: vi.fn(() => ({ min: 0, max: 0 })),
      getSurfaceCenterOfMass: vi.fn(() => ({ x: 10, y: 10, z: 10 })),
      uvBounds,
      uvFromPoint: vi.fn(() => ({ u: 0, v: 0 })),
      surfaceNormal: vi.fn(() => ({ x: 0, y: 1, z: 0 })),
      getSurfaceArea: vi.fn(() => 100),
      getLength: vi.fn(() => 40),
      getVolume: vi.fn((h: ShapeHandle) => (h === solid ? 1000 : 600)),
      subShapeCount: vi.fn(() => 1),
      sectionPlane: vi.fn(() => 60 as ShapeHandle),
      getShapeType: vi.fn(() => "solid"),
      isSolid: vi.fn(() => true),
      offset: vi.fn(() => cavity),
      cut: vi.fn(() => result),
      isValid: vi.fn(() => true),
      release: vi.fn(),
    } as unknown as OcctKernel;

    const out = shellSolid(cad, solid, 2, "none", "round");
    expect(out).toBe(result);
    // standsUpright (inside shellByOutline) calls uvBounds once per curved face:
    // before the fix it was called twice (once in shellSolid, once again in shellBody).
    expect(uvBounds).toHaveBeenCalledTimes(1);
  });
});
