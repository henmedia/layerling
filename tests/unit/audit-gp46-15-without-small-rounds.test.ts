import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { offsetSolid } from "@/lib/cadShell";

function makeMockKernel(defeatureRemovesFace: boolean) {
  let offsetCalls = 0;
  let defeatureCalls = 0;
  const SOLID = 1 as unknown as ShapeHandle;
  const SHARPENED = 2 as unknown as ShapeHandle;
  const OFFSET_OK = 3 as unknown as ShapeHandle;
  const FACE_PLANE = 10 as unknown as ShapeHandle;
  const FACE_CYL = 11 as unknown as ShapeHandle;

  const cad = {
    getVolume: (h: ShapeHandle) => (h === OFFSET_OK ? 800 : h === SHARPENED && defeatureRemovesFace ? 1005 : 1000),
    getBoundingBox: (h: ShapeHandle) =>
      h === OFFSET_OK
        ? { xmin: 1, ymin: 1, zmin: 1, xmax: 9, ymax: 9, zmax: 9 }
        : { xmin: 0, ymin: 0, zmin: 0, xmax: 10, ymax: 10, zmax: 10 },
    getSubShapes: (h: ShapeHandle, kind: string) => {
      if (kind === "face") {
        if (h === SOLID) return [FACE_PLANE, FACE_CYL];
        if (h === SHARPENED) return defeatureRemovesFace ? [FACE_PLANE] : [FACE_PLANE, FACE_CYL];
        return [FACE_PLANE];
      }
      if (kind === "solid") return [h];
      return [];
    },
    subShapeCount: (h: ShapeHandle, kind: string) => {
      if (kind === "face") return h === SHARPENED && defeatureRemovesFace ? 1 : h === OFFSET_OK ? 1 : 2;
      if (kind === "shell" || kind === "solid") return 1;
      return 0;
    },
    surfaceType: (h: ShapeHandle) => (h === FACE_CYL ? "cylinder" : "plane"),
    uvBounds: () => ({ uMin: 0, uMax: Math.PI / 2, vMin: 0, vMax: 10 }),
    surfaceCurvature: () => ({ min: 0, max: 2 }), // radius 0.5 <= distance 1.0
    pointOnSurface: (_h: ShapeHandle, u: number, v: number) => ({ x: Math.cos(u), y: v, z: Math.sin(u) }),
    containsPoint: () => true,
    isValid: () => true,
    isSolid: () => true,
    getShapeType: () => "solid",
    defeature: () => {
      defeatureCalls += 1;
      return SHARPENED;
    },
    offset: (body: ShapeHandle) => {
      offsetCalls += 1;
      if (body === SHARPENED && defeatureRemovesFace) return OFFSET_OK;
      throw new Error("offset failed");
    },
    release: () => {},
  } as unknown as OcctKernel;

  return { cad, SOLID, OFFSET_OK, counts: () => ({ offsetCalls, defeatureCalls }) };
}

describe("Audit gp46-15: withoutSmallOutsideRounds skips redundant offset pass when defeature leaves solid unchanged", () => {
  it("does not re-run all 4 offset attempts when defeature returns the unchanged solid", () => {
    const { cad, SOLID, counts } = makeMockKernel(false);
    expect(() => offsetSolid(cad, SOLID, 1.0, true, "round")).toThrow("cannot be grown or shrunk");
    expect(counts()).toEqual({ offsetCalls: 4, defeatureCalls: 1 });
  });

  it("still retries offset on the sharpened solid when defeature genuinely removes a rounding", () => {
    const { cad, SOLID, OFFSET_OK, counts } = makeMockKernel(true);
    expect(offsetSolid(cad, SOLID, 1.0, true, "round")).toBe(OFFSET_OK);
    expect(counts()).toEqual({ offsetCalls: 5, defeatureCalls: 1 });
  });
});
