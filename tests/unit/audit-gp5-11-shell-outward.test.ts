import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { shellSolidOutward } from "@/lib/cadShell";
import { CANNOT_HOLLOW_OUTWARD_MESSAGE } from "@/lib/shellLimits";

function makeOutwardMock(opts: { throwInCheckedVolume?: boolean; throwInCommon?: boolean }) {
  const solid = 1 as ShapeHandle;
  const topFace = 2 as ShapeHandle;
  let nextHandle = 10;
  const created = new Set<number>();
  const released = new Set<number>();
  const alloc = () => {
    const id = nextHandle++;
    created.add(id);
    return id as ShapeHandle;
  };
  let volumeCalls = 0;

  const cad = {
    getSubShapes(shape: ShapeHandle, kind: string) {
      if (shape === solid && kind === "face") return [topFace];
      if (kind === "solid") return [alloc()];
      return [];
    },
    getBoundingBox(shape: ShapeHandle) {
      if (shape === solid) return { xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 };
      if (shape === topFace) return { xmin: 0, xmax: 10, ymin: 10, ymax: 10, zmin: 0, zmax: 10 };
      return { xmin: -2, xmax: 12, ymin: -2, ymax: 10, zmin: -2, zmax: 12 };
    },
    surfaceType() {
      return "plane";
    },
    getSurfaceCenterOfMass() {
      return { x: 5, y: 10, z: 5 };
    },
    uvFromPoint() {
      return { u: 0, v: 0 };
    },
    surfaceNormal() {
      return { x: 0, y: 1, z: 0 };
    },
    getVolume(shape: ShapeHandle) {
      if (shape === solid) return 1000;
      volumeCalls += 1;
      if (opts.throwInCheckedVolume) throw new Error("getVolume failed");
      return volumeCalls > 0 ? 500 : 1000;
    },
    isSolid() {
      return true;
    },
    isValid() {
      return true;
    },
    copy() {
      return alloc();
    },
    offset() {
      throw new Error("offset failed");
    },
    unifySameDomain() {
      return alloc();
    },
    shell() {
      return alloc();
    },
    common() {
      if (opts.throwInCommon) throw new Error("common failed");
      return alloc();
    },
    release(handle: ShapeHandle) {
      released.add(handle as number);
    },
  } as unknown as OcctKernel;

  return { cad, solid, created, released };
}

describe("shellSolidOutward handle cleanup on throw (audit gp5-11)", () => {
  it("releases copied solid handles when checked() throws during getVolume", () => {
    const { cad, solid, created, released } = makeOutwardMock({ throwInCheckedVolume: true });
    expect(() => shellSolidOutward(cad, solid, 2, ["top"], "round")).toThrow(CANNOT_HOLLOW_OUTWARD_MESSAGE);
    expect(created.size).toBeGreaterThan(0);
    for (const handle of created) {
      expect(released.has(handle)).toBe(true);
    }
  });

  it("releases the checked shell handle when cad.common throws during cavity overlap check", () => {
    const { cad, solid, created, released } = makeOutwardMock({ throwInCommon: true });
    expect(() => shellSolidOutward(cad, solid, 2, ["top"], "round")).toThrow(CANNOT_HOLLOW_OUTWARD_MESSAGE);
    expect(created.size).toBeGreaterThan(0);
    for (const handle of created) {
      expect(released.has(handle)).toBe(true);
    }
  });
});
