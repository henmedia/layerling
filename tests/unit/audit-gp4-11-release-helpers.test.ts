import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { cadFaceList } from "@/lib/cadDeleteFaces";
import { cadLidSolid } from "@/lib/cadLid";
import { cadTreatmentLostFaces } from "@/lib/cadLostFaces";
import { offsetSolid } from "@/lib/cadShell";
import { shellFloorSolid } from "@/lib/cadShellFloor";
import { shellDividersSolid, shellGridSolid } from "@/lib/cadShellGrid";
import { shellShelfSolid } from "@/lib/cadShellShelf";
import { shellStackSolid } from "@/lib/cadShellStack";
import { cadHasSolidBody } from "@/lib/cadSolidBody";

const FAULT = new Error("release: memory access out of bounds");
const H1 = 1 as unknown as ShapeHandle;
const H2 = 2 as unknown as ShapeHandle;

function makeBox() {
  return { xmin: 0, xmax: 20, ymin: 0, ymax: 20, zmin: 0, zmax: 20 };
}

function makeTrackedStub(box = makeBox()) {
  let next = 100;
  return {
    getBoundingBox: () => box,
    makeBox: () => (++next) as unknown as ShapeHandle,
    makeBoxFromCorners: () => (++next) as unknown as ShapeHandle,
    translate: () => (++next) as unknown as ShapeHandle,
    common: () => { throw new Error("common failed"); },
    cut: () => { throw new Error("cut failed"); },
    booleanOp: () => { throw new Error("boolean failed"); },
    release: () => { throw FAULT; },
  } as unknown as OcctKernel;
}

describe("audit gp4-11: release helpers rethrow kernel memory faults", () => {
  it("cadHasSolidBody rethrows memory fault on release and ignores non-fatal release errors", () => {
    const base = {
      isSolid: () => false,
      getSubShapes: () => [10 as unknown as ShapeHandle],
    };
    const faulty = { ...base, release: () => { throw FAULT; } } as unknown as OcctKernel;
    expect(() => cadHasSolidBody(faulty, H1)).toThrow(/out of bounds/);

    const benign = { ...base, release: () => { throw new Error("no such shape"); } } as unknown as OcctKernel;
    expect(cadHasSolidBody(benign, H1)).toBe(true);
  });

  it("cadDeleteFaces releaseAll rethrows memory fault in finally", () => {
    const cad = {
      getSubShapes: () => [10 as unknown as ShapeHandle],
      getSurfaceCenterOfMass: () => { throw new Error("cannot sample"); },
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => cadFaceList(cad, H1)).toThrow(/out of bounds/);
  });

  it("cadLostFaces release rethrows memory fault in finally", () => {
    const cad = {
      getSubShapes: () => [10 as unknown as ShapeHandle],
      hashCode: () => 1,
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => cadTreatmentLostFaces(cad, H1, [], H2, 1)).toThrow(/out of bounds/);
  });

  it("cadShell releaseAll rethrows memory fault in finally", () => {
    let next = 100;
    const cad = {
      getBoundingBox: () => makeBox(),
      getVolume: () => 8000,
      offset: () => (++next) as unknown as ShapeHandle,
      getShapeType: () => "solid",
      isSolid: () => false,
      isValid: () => true,
      getSubShapes: () => [(9000 + next) as unknown as ShapeHandle],
      surfaceType: () => "plane",
      subShapeCount: () => 1,
      release: () => { throw FAULT; },
    } as unknown as OcctKernel;
    expect(() => offsetSolid(cad, H1, 1, false)).toThrow(/out of bounds/);
  });

  it("cadLidSolid finally rethrows memory fault when releasing tracked handles", () => {
    expect(() => cadLidSolid(makeTrackedStub(), H1, {
      type: "inset",
      thickness: 2,
      lipDepth: 3,
      lipWall: 2,
      play: 0.2,
      rim: 20,
      pockets: [],
      place: { x: 0, y: 0, z: 0 },
    })).toThrow(/out of bounds/);
  });

  it("shellFloorSolid finally rethrows memory fault when releasing tracked handles", () => {
    expect(() => shellFloorSolid(makeTrackedStub(), H1, H2, 2, 4, { top: true })).toThrow(/out of bounds/);
  });

  it("shellGridSolid finally rethrows memory fault when releasing tracked handles", () => {
    const bigBox = { xmin: 0, xmax: 50, ymin: 0, ymax: 30, zmin: 0, zmax: 50 };
    expect(() => shellGridSolid(makeTrackedStub(bigBox), H1, H2, { wall: 2, magnet: false, screw: false })).toThrow(/out of bounds/);
  });

  it("shellDividersSolid finally rethrows memory fault when releasing tracked handles", () => {
    const bigBox = { xmin: 0, xmax: 50, ymin: 0, ymax: 30, zmin: 0, zmax: 50 };
    expect(() => shellDividersSolid(makeTrackedStub(bigBox), H1, H2, { x: 2, z: 1, height: 10, wall: 2, scoop: false, scoopFront: false, pockets: [] }, 2)).toThrow(/out of bounds/);
  });

  it("shellShelfSolid releaseMade rethrows memory fault when releasing tracked handles", () => {
    expect(() => shellShelfSolid(makeTrackedStub(), H1, 3, 5, 2)).toThrow(/out of bounds/);
  });

  it("shellStackSolid finally rethrows memory fault when releasing tracked handles", () => {
    const bigBox = { xmin: 0, xmax: 50, ymin: 0, ymax: 30, zmin: 0, zmax: 50 };
    expect(() => shellStackSolid(makeTrackedStub(bigBox), H1, 5, 2, H2)).toThrow(/out of bounds/);
  });
});
