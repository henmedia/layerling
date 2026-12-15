import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { stretchedPrism } from "@/lib/cadStretchPrism";

describe("audit gp4-11: stretched prism lets a broken kernel through", () => {
  const stretch = [1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0];
  const kernel = (release: () => void) => ({
    getSubShapes: () => [11, 12] as unknown as ShapeHandle[],
    getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 }),
    // No flat foot: not a prism, so the faces are let go and null comes back.
    surfaceType: () => "bspline",
    release,
  }) as unknown as OcctKernel;

  it("throws when letting go of its faces traps the kernel", () => {
    const cad = kernel(() => { throw new Error("release: memory access out of bounds"); });
    expect(() => stretchedPrism(cad, 1 as unknown as ShapeHandle, stretch)).toThrow(/out of bounds/);
  });

  it("passes over a face already gone", () => {
    const cad = kernel(() => { throw new Error("no such shape"); });
    expect(stretchedPrism(cad, 1 as unknown as ShapeHandle, stretch)).toBeNull();
  });
});
