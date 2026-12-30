import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { shellShelfSolid, shellSideShelvesSolid } from "@/lib/cadShellShelf";

describe("audit gp45-08: cadShellShelf edge cases", () => {
  it("returns the input solid unchanged when shellSideShelvesSolid receives no levels", () => {
    const extrude = vi.fn(() => {
      throw new Error("should not be called for empty levels");
    });
    const kernel = { extrude } as unknown as OcctKernel;
    const solid = 42 as unknown as ShapeHandle;
    expect(shellSideShelvesSolid(kernel, solid, [], 2, false, ["front"])).toBe(solid);
    expect(extrude).not.toHaveBeenCalled();
  });

  it("releases the sloped ledge draftPrism handle only once", () => {
    let nextId = 100;
    const alloc = () => (++nextId) as unknown as ShapeHandle;
    const released: ShapeHandle[] = [];
    let draftHandle: ShapeHandle | null = null;
    let lastSlabTop = 0;
    const faceRim = new Map<ShapeHandle, number>();
    const wireAreas = new Map<ShapeHandle, number>();
    const faceAreas = new Map<ShapeHandle, number>();
    const solidBox = { xmin: -20, xmax: 20, ymin: 0, ymax: 40, zmin: -15, zmax: 15 };

    const trackedKernel = {
      getBoundingBox: (h: ShapeHandle) => {
        const y = faceRim.get(h);
        return y !== undefined ? { xmin: -20, xmax: 20, ymin: y, ymax: y, zmin: -15, zmax: 15 } : solidBox;
      },
      makeBoxFromCorners: (_a: unknown, b: { y: number }) => {
        lastSlabTop = b.y;
        return alloc();
      },
      common: alloc,
      getSubShapes: (_s: ShapeHandle, kind: string) => {
        if (kind === "face") {
          const f = alloc();
          faceRim.set(f, lastSlabTop);
          return [f];
        }
        const outer = alloc();
        const inner = alloc();
        wireAreas.set(outer, 400);
        wireAreas.set(inner, 200);
        return [outer, inner];
      },
      offsetWire2D: (_w: ShapeHandle, dist: number) => {
        const w = alloc();
        wireAreas.set(w, dist > 0 ? 250 : 150);
        return w;
      },
      makeFace: (w: ShapeHandle) => {
        const f = alloc();
        faceAreas.set(f, wireAreas.get(w) ?? 200);
        return f;
      },
      getSurfaceArea: (f: ShapeHandle) => faceAreas.get(f) ?? 200,
      translate: alloc,
      extrude: alloc,
      draftPrism: () => {
        draftHandle = alloc();
        return draftHandle;
      },
      fuseAll: alloc,
      cut: alloc,
      simplify: alloc,
      isSolid: () => true,
      isValid: () => true,
      getVolume: (h: ShapeHandle) => ((h as unknown as number) === 1 ? 1000 : 1200),
      release: (h: ShapeHandle) => {
        released.push(h);
      },
    } as unknown as OcctKernel;

    const solid = 1 as unknown as ShapeHandle;
    const out = shellShelfSolid(trackedKernel, solid, 2, 15, 2, true);
    expect(out).not.toBe(solid);
    expect(draftHandle).not.toBeNull();
    expect(released.filter((h) => h === draftHandle)).toHaveLength(1);
  });
});
