import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { importedStepBody } from "@/lib/cadImportedStep";
import { chamfilletSolid } from "@/lib/cadChamfillet";

describe("Audit gp-11: OCCT handle cleanup in importedStepBody and findChamferTransitionEdges", () => {
  it("importedStepBody releases unused handles for 0, 1, and multiple solids and on error", () => {
    // 1 solid: releases outer imported handle, keeps solids[0]
    {
      const released: ShapeHandle[] = [];
      const cad = {
        importStep: vi.fn(() => 10 as ShapeHandle),
        getSubShapes: vi.fn(() => [11 as ShapeHandle]),
        release: vi.fn((h: ShapeHandle) => { released.push(h); }),
      } as unknown as OcctKernel;
      expect(importedStepBody(cad, "STEP")).toBe(11);
      expect(released).toEqual([10]);
    }

    // Multiple solids: releases solids[], keeps outer imported handle
    {
      const released: ShapeHandle[] = [];
      const cad = {
        importStep: vi.fn(() => 20 as ShapeHandle),
        getSubShapes: vi.fn(() => [21 as ShapeHandle, 22 as ShapeHandle]),
        release: vi.fn((h: ShapeHandle) => { released.push(h); }),
      } as unknown as OcctKernel;
      expect(importedStepBody(cad, "STEP")).toBe(20);
      expect(released).toEqual([21, 22]);
    }

    // 0 solids: releases outer imported handle and throws
    {
      const released: ShapeHandle[] = [];
      const cad = {
        importStep: vi.fn(() => 30 as ShapeHandle),
        getSubShapes: vi.fn(() => []),
        release: vi.fn((h: ShapeHandle) => { released.push(h); }),
      } as unknown as OcctKernel;
      expect(() => importedStepBody(cad, "STEP")).toThrow("The stored STEP body holds no solid");
      expect(released).toEqual([30]);
    }

    // getSubShapes throws: releases outer imported handle and rethrows
    {
      const released: ShapeHandle[] = [];
      const cad = {
        importStep: vi.fn(() => 40 as ShapeHandle),
        getSubShapes: vi.fn(() => { throw new Error("boom"); }),
        release: vi.fn((h: ShapeHandle) => { released.push(h); }),
      } as unknown as OcctKernel;
      expect(() => importedStepBody(cad, "STEP")).toThrow("boom");
      expect(released).toEqual([40]);
    }
  });

  it("chamfilletSolid releases transition edge and face handles when findChamferTransitionEdges throws", () => {
    const released: ShapeHandle[] = [];
    const chamferedHandle = 50 as ShapeHandle;
    const cad = {
      getSubShapes: vi.fn((shape: ShapeHandle, type: string) => {
        if (shape === chamferedHandle) {
          return type === "face" ? [101 as ShapeHandle] : [201 as ShapeHandle, 202 as ShapeHandle];
        }
        return type === "face" ? [11 as ShapeHandle] : [];
      }),
      surfaceType: vi.fn(() => "plane"),
      getSurfaceArea: vi.fn(() => 100),
      getSurfaceCenterOfMass: vi.fn(() => ({ x: 0, y: 0, z: 0 })),
      chamfer: vi.fn(() => chamferedHandle),
      hashCode: vi.fn(() => { throw new Error("kernel fault"); }),
      release: vi.fn((h: ShapeHandle) => { released.push(h); }),
    } as unknown as OcctKernel;

    expect(() => chamfilletSolid(cad, 1 as ShapeHandle, [2 as ShapeHandle], 2, 45)).toThrow("kernel fault");
    expect(released).toContain(101);
    expect(released).toContain(201);
    expect(released).toContain(202);
    expect(released).toContain(chamferedHandle);
  });
});
