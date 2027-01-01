import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { checkedHoleCut } from "@/lib/cadFuzzyCut";

type Box = ReturnType<OcctKernel["getBoundingBox"]>;

function makeMockCad(bodyBox: Box, holeBox: Box, volumes: Record<number, number>) {
  let nextHandle = 100;
  const booleanOp = vi.fn(() => ({ result: (nextHandle += 1) as ShapeHandle }));
  const cut = vi.fn(() => (nextHandle += 1) as ShapeHandle);
  const fixShape = vi.fn(() => (nextHandle += 1) as ShapeHandle);
  const cad = {
    booleanOp,
    cut,
    fixShape,
    copy: vi.fn((h: ShapeHandle) => h),
    isSolid: vi.fn(() => true),
    // A box of flat faces: nothing of it was moved by an offset.
    getSubShapes: vi.fn(() => [9001 as ShapeHandle]),
    surfaceType: vi.fn(() => "plane"),
    subShapeCount: vi.fn(() => 1),
    simplify: vi.fn((h: ShapeHandle) => h),
    unifySameDomain: vi.fn((h: ShapeHandle) => h),
    getBoundingBox: vi.fn((h: ShapeHandle) => (h === 1 ? bodyBox : h === 2 ? holeBox : bodyBox)),
    getVolume: vi.fn((h: ShapeHandle) => volumes[h as number] ?? volumes[1] ?? 36_000),
    release: vi.fn(),
  } as unknown as OcctKernel;
  return { cad, booleanOp, cut, fixShape };
}

describe("Audit gp15-18: checkedHoleCut skips fallback retries when hole misses all constituent part boxes", () => {
  const outerLBox: Box = { xmin: 0, ymin: 0, zmin: 0, xmax: 100, ymax: 10, zmax: 100 };
  const armX: Box = { xmin: 0, ymin: 0, zmin: 0, xmax: 100, ymax: 10, zmax: 20 };
  const armZ: Box = { xmin: 0, ymin: 0, zmin: 0, xmax: 20, ymax: 10, zmax: 100 };

  it("does not run fallback cut attempts for a hole in the empty corner of an L-shaped group", () => {
    const emptyCornerHole: Box = { xmin: 50, ymin: -2, zmin: 50, xmax: 70, ymax: 12, zmax: 70 };
    const { cad, booleanOp, cut, fixShape } = makeMockCad(outerLBox, emptyCornerHole, { 1: 36_000, 2: 5_600 });

    const out = checkedHoleCut(cad, 1 as ShapeHandle, 2 as ShapeHandle, () => true, {}, false, [armX, armZ]);
    expect(out).toBe(101);
    // Only the initial fuzzyCut attempt runs; no plain cut, looser fuzzy cut, or fixShape fallback.
    expect(booleanOp).toHaveBeenCalledTimes(1);
    expect(cut).toHaveBeenCalledTimes(0);
    expect(fixShape).toHaveBeenCalledTimes(0);
  });

  it("still runs fallback cut attempts when the hole overlaps a constituent part box and fuzzyCut misses it (#2847)", () => {
    const overlappingHole: Box = { xmin: 5, ymin: -2, zmin: 5, xmax: 15, ymax: 12, zmax: 15 };
    const { cad, booleanOp, cut } = makeMockCad(outerLBox, overlappingHole, {
      1: 36_000,
      2: 1_400,
      101: 36_000, // attempt 0 (fuzzyCut) missed
      102: 35_000, // attempt 1 (plain cut) cut 1000 mm^3
    });

    const out = checkedHoleCut(cad, 1 as ShapeHandle, 2 as ShapeHandle, () => true, {}, false, [armX, armZ]);
    expect(out).toBe(102);
    expect(booleanOp).toHaveBeenCalledTimes(1);
    expect(cut).toHaveBeenCalledTimes(1);
  });
});
