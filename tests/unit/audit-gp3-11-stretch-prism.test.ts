import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { stretchedPrism } from "@/lib/cadStretchPrism";

function mockPrismKernel(options: { footCount: number; failFuse?: boolean; failSecondExtrude?: boolean; memoryFault?: boolean }) {
  let nextHandle = 100;
  const allocated = new Set<number>();
  const released = new Set<number>();
  const alloc = () => {
    const id = nextHandle++;
    allocated.add(id);
    return id as ShapeHandle;
  };

  // Build face handles: footCount bottom faces (y = 0), footCount top faces (y = 10), plus 1 wall face.
  const footIds: number[] = [];
  const topIds: number[] = [];
  for (let i = 0; i < options.footCount; i += 1) {
    footIds.push(alloc());
    topIds.push(alloc());
  }
  const wallId = alloc();
  const allFaces = [...footIds, ...topIds, wallId] as ShapeHandle[];
  let extrudeCalls = 0;

  const cad = {
    getSubShapes: () => [...allFaces],
    getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 }),
    surfaceType: () => "plane",
    getSurfaceCenterOfMass: (face: ShapeHandle) => {
      if (footIds.includes(face)) return { x: 5, y: 0, z: 5 };
      if (topIds.includes(face)) return { x: 5, y: 10, z: 5 };
      return { x: 0, y: 5, z: 5 };
    },
    uvFromPoint: () => ({ u: 0.5, v: 0.5 }),
    surfaceNormal: (face: ShapeHandle) => {
      if (footIds.includes(face)) return { x: 0, y: -1, z: 0 };
      if (topIds.includes(face)) return { x: 0, y: 1, z: 0 };
      return { x: 1, y: 0, z: 0 };
    },
    getSurfaceArea: () => 100 / options.footCount,
    getVolume: () => 1000,
    translate: () => alloc(),
    extrude: () => {
      extrudeCalls += 1;
      if (options.failSecondExtrude && extrudeCalls === 2) {
        throw new Error(options.memoryFault ? "RuntimeError: memory access out of bounds" : "extrude failed");
      }
      return alloc();
    },
    fuseAll: () => {
      if (options.failFuse) throw new Error("fuseAll failed");
      return alloc();
    },
    release: (handle: ShapeHandle) => {
      released.add(handle);
    },
  } as unknown as OcctKernel;

  const liveHandles = () => [...allocated].filter((id) => !released.has(id));
  return { cad, liveHandles };
}

const STRETCH_Y_2X = [1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0];

describe("audit gp3-11: stretchedPrism releases intermediate OCCT handles", () => {
  it("releases faces and translated foot handle for a single-foot prism", () => {
    const { cad, liveHandles } = mockPrismKernel({ footCount: 1 });
    const result = stretchedPrism(cad, 1 as ShapeHandle, STRETCH_Y_2X);
    expect(result).not.toBeNull();
    expect(liveHandles()).toEqual([result]);
  });

  it("releases faces, translated feet, and pre-fuse pieces for a multi-foot prism", () => {
    const { cad, liveHandles } = mockPrismKernel({ footCount: 3 });
    const result = stretchedPrism(cad, 1 as ShapeHandle, STRETCH_Y_2X);
    expect(result).not.toBeNull();
    expect(liveHandles()).toEqual([result]);
  });

  it("releases every intermediate handle when fuseAll fails", () => {
    const { cad, liveHandles } = mockPrismKernel({ footCount: 2, failFuse: true });
    const result = stretchedPrism(cad, 1 as ShapeHandle, STRETCH_Y_2X);
    expect(result).toBeNull();
    expect(liveHandles()).toEqual([]);
  });

  it("releases every intermediate handle and rethrows on kernel memory fault", () => {
    const { cad, liveHandles } = mockPrismKernel({ footCount: 2, failSecondExtrude: true, memoryFault: true });
    expect(() => stretchedPrism(cad, 1 as ShapeHandle, STRETCH_Y_2X)).toThrow(/out of bounds/i);
    expect(liveHandles()).toEqual([]);
  });
});
