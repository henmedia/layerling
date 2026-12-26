import { describe, expect, it, vi } from "vitest";
import type { BoundingBox, OcctKernel, ShapeHandle } from "occt-wasm";
import { shellSolidOutward } from "@/lib/cadShell";

function makeOutwardMock(openTop = false) {
  let nextHandle = 100;
  const boxes = new Map<number, BoundingBox>([
    [1, { xmin: -20, xmax: 20, ymin: 0, ymax: 60, zmin: -20, zmax: 20 }],
  ]);
  const vols = new Map<number, number>([[1, 60000]]);
  const getBoundingBox = vi.fn((h: ShapeHandle, _opts?: unknown) => {
    const id = h as unknown as number;
    return boxes.get(id) ?? { xmin: -21.5, xmax: 21.5, ymin: -1.5, ymax: openTop ? 60 : 61.5, zmin: -21.5, zmax: 21.5 };
  });
  const getVolume = vi.fn((h: ShapeHandle) => vols.get(h as unknown as number) ?? 12000);
  const cad = {
    getSubShapes: (h: ShapeHandle, type: string) => {
      const id = h as unknown as number;
      if (type === "face") return openTop && id === 1 ? ([10, 11] as unknown as ShapeHandle[]) : ([10] as unknown as ShapeHandle[]);
      if (type === "solid") return [9000 + id] as unknown as ShapeHandle[];
      return [];
    },
    subShapeCount: (_h: ShapeHandle, type: string) => (type === "face" ? (openTop ? 2 : 1) : 1),
    surfaceType: (f: ShapeHandle) => ((f as unknown as number) === 11 ? "plane" : "revolution"),
    getSurfaceCenterOfMass: () => ({ x: 0, y: 60, z: 0 }),
    uvFromPoint: () => ({ u: 0, v: 0 }),
    surfaceNormal: () => ({ x: 0, y: 1, z: 0 }),
    getBoundingBox,
    getVolume,
    getShapeType: () => "solid",
    isSolid: () => true,
    isValid: () => true,
    copy: (h: ShapeHandle) => {
      const id = ++nextHandle;
      boxes.set(id, boxes.get(h as unknown as number) ?? { xmin: -21.5, xmax: 21.5, ymin: -1.5, ymax: openTop ? 60 : 61.5, zmin: -21.5, zmax: 21.5 });
      vols.set(id, vols.get(h as unknown as number) ?? 12000);
      return id as unknown as ShapeHandle;
    },
    offset: () => {
      const id = ++nextHandle;
      boxes.set(id, { xmin: -21.5, xmax: 21.5, ymin: -1.5, ymax: 61.5, zmin: -21.5, zmax: 21.5 });
      vols.set(id, 72000);
      return id as unknown as ShapeHandle;
    },
    makeBox: () => (++nextHandle) as unknown as ShapeHandle,
    translate: () => (++nextHandle) as unknown as ShapeHandle,
    common: () => {
      const id = ++nextHandle;
      boxes.set(id, { xmin: -21.5, xmax: 21.5, ymin: -1.5, ymax: 60, zmin: -21.5, zmax: 21.5 });
      vols.set(id, 71000);
      return id as unknown as ShapeHandle;
    },
    cut: (_room: ShapeHandle) => {
      const id = ++nextHandle;
      boxes.set(id, { xmin: -21.5, xmax: 21.5, ymin: -1.5, ymax: openTop ? 60 : 61.5, zmin: -21.5, zmax: 21.5 });
      vols.set(id, openTop ? 11000 : 12000);
      return id as unknown as ShapeHandle;
    },
    release: vi.fn(),
  } as unknown as OcctKernel;
  return { cad, getBoundingBox, getVolume };
}

describe("Audit gp35-83: shellSolidOutward avoids redundant exact bounding-box and volume calls", () => {
  it("computes exact bounding box and volume of the offset solid only once for closed outward hollowing", () => {
    const { cad, getBoundingBox, getVolume } = makeOutwardMock(false);
    const wall = shellSolidOutward(cad, 1 as unknown as ShapeHandle, 1.5, "none", "round");
    expect(wall).toBeDefined();
    // Exact bbox calls on handles other than the input solid (1): only 1 inside checkedOffset (not 3).
    const exactOffsetBoxes = getBoundingBox.mock.calls.filter(([h, opts]) =>
      (h as unknown as number) !== 1 && !(typeof opts === "object" && opts !== null && (opts as { precise?: boolean }).precise === false),
    );
    expect(exactOffsetBoxes).toHaveLength(1);
    // Input solid (1) volume once, offset solid volume once, final wall volume once = 3 total (not 5).
    expect(getVolume).toHaveBeenCalledTimes(3);
  });

  it("reuses checkedOffset bounds for the open-side clip box instead of recomputing exact bbox on grown", () => {
    const { cad, getBoundingBox } = makeOutwardMock(true);
    const wall = shellSolidOutward(cad, 1 as unknown as ShapeHandle, 1.5, "top", "round");
    expect(wall).toBeDefined();
    // On open outward hollowing: exact bbox on grown once (checkedOffset) + exact bbox on wall once (reachesOut) = 2 (not 3).
    const exactOffsetBoxes = getBoundingBox.mock.calls.filter(([h, opts]) =>
      (h as unknown as number) !== 1 && (h as unknown as number) !== 11 && !(typeof opts === "object" && opts !== null && (opts as { precise?: boolean }).precise === false),
    );
    expect(exactOffsetBoxes).toHaveLength(2);
  });
});
