import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { shellClearanceRoom } from "@/lib/cadShell";
import { CANNOT_CLEARANCE_MESSAGE } from "@/lib/shellLimits";

function fakeKernel(unifiedFaceCount: number) {
  let nextHandle = 100;
  const solid = 1 as unknown as ShapeHandle;
  const faces = [10, 11, 12, 13, 14, 15] as unknown as ShapeHandle[];
  const unified = 50 as unknown as ShapeHandle;
  const offsetCalls: ShapeHandle[] = [];
  const unifyCalls: ShapeHandle[] = [];

  const cad = {
    getVolume: vi.fn((shape: ShapeHandle) => (shape === solid ? 1000 : 1200)),
    getSubShapes: vi.fn((shape: ShapeHandle, type: string) => {
      if (shape === solid && type === "face") return [...faces];
      if (type === "solid") return [shape];
      return [];
    }),
    subShapeCount: vi.fn((shape: ShapeHandle, type: string) => {
      if (type === "face") return shape === unified ? unifiedFaceCount : faces.length;
      if (type === "solid") return 1;
      return 0;
    }),
    getBoundingBox: vi.fn(() => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 })),
    makeBox: vi.fn(() => (++nextHandle) as unknown as ShapeHandle),
    translate: vi.fn(() => (++nextHandle) as unknown as ShapeHandle),
    distanceBetween: vi.fn(() => 1),
    halfSpace: vi.fn(() => (++nextHandle) as unknown as ShapeHandle),
    common: vi.fn((a: ShapeHandle, b: ShapeHandle) => (b === solid ? solid : a)),
    copy: vi.fn((s: ShapeHandle) => s),
    isSolid: vi.fn(() => true),
    isValid: vi.fn(() => true),
    surfaceType: vi.fn(() => "plane"),
    getSurfaceCenterOfMass: vi.fn(() => ({ x: 5, y: 10, z: 5 })),
    uvFromPoint: vi.fn(() => ({ u: 0, v: 0 })),
    surfaceNormal: vi.fn(() => ({ x: 0, y: 1, z: 0 })),
    unifySameDomain: vi.fn((shape: ShapeHandle) => {
      unifyCalls.push(shape);
      return unified;
    }),
    offset: vi.fn((shape: ShapeHandle) => {
      offsetCalls.push(shape);
      throw new Error("offset failed");
    }),
    release: vi.fn(),
  } as unknown as OcctKernel;

  return { cad, solid, unified, offsetCalls, unifyCalls };
}

describe("shellClearanceRoom seams guard (Audit gp41-01)", () => {
  it("does not re-offset a seamless body when unifySameDomain merges no faces", () => {
    const { cad, solid, unified, offsetCalls, unifyCalls } = fakeKernel(6);
    expect(() => shellClearanceRoom(cad, solid, 0.5, "none", "round")).toThrow(CANNOT_CLEARANCE_MESSAGE);
    // unifySameDomain is called once across both join types, and offset is never retried on the identical body.
    expect(unifyCalls).toHaveLength(1);
    expect(offsetCalls.filter((shape) => shape === unified)).toHaveLength(0);
    expect(offsetCalls.filter((shape) => shape === solid)).toHaveLength(4);
  });

  it("retries offset on the unified body when unifySameDomain removes seams", () => {
    const { cad, solid, unified, offsetCalls, unifyCalls } = fakeKernel(4);
    expect(() => shellClearanceRoom(cad, solid, 0.5, "none", "round")).toThrow(CANNOT_CLEARANCE_MESSAGE);
    expect(unifyCalls).toHaveLength(1);
    expect(offsetCalls.filter((shape) => shape === unified)).toHaveLength(4);
  });
});
