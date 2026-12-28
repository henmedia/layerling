import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { buildSketchLoftSolid, type SketchLoftSection } from "@/lib/cadSketchLoft";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
let cad: OcctKernel;

beforeAll(async () => {
  const { OcctKernel } = await import("occt-wasm");
  cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") } as Parameters<typeof OcctKernel.init>[0]);
}, 60_000);

afterEach(() => {
  cad?.releaseAll();
});

function rectLoop(prefix: string, halfW: number, halfD: number): { points: SketchPoint[]; segments: SketchSegment[] } {
  const coords: Array<[number, number]> = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [halfW, halfD],
    [-halfW, halfD],
  ];
  const points: SketchPoint[] = coords.map(([x, z], i) => ({ id: `${prefix}-p${i}`, x, z }));
  const segments: SketchSegment[] = points.map((p, i) => ({
    id: `${prefix}-s${i}`,
    startId: p.id,
    endId: points[(i + 1) % points.length].id,
    kind: "line",
  }));
  return { points, segments };
}

function frameProfile(outerHalf: number, innerHalf: number): SketchProfile {
  const outer = rectLoop("outer", outerHalf, outerHalf);
  const inner = rectLoop("inner", innerHalf, innerHalf);
  return {
    points: [...outer.points, ...inner.points],
    segments: [...outer.segments, ...inner.segments],
  };
}

function section(outerHalf: number, innerHalf: number, y: number, rotation = 0): SketchLoftSection {
  return {
    profile: frameProfile(outerHalf, innerHalf),
    place: { centerX: 0, centerZ: 0, x: 0, z: 0, y, rotation },
  };
}

function frustumVolume(bottomSide: number, topSide: number, height: number) {
  const a1 = bottomSide * bottomSide;
  const a2 = topSide * topSide;
  return (height / 3) * (a1 + a2 + Math.sqrt(a1 * a2));
}

describe("audit gp-19: buildSketchLoftSolid hole cut with fuzzyCut fallback", () => {
  it("builds a valid hollow loft when the hole loft is flush with both cap planes", () => {
    const height = 20;
    const solid = buildSketchLoftSolid(cad, [section(15, 6, 0), section(10, 4, height)]);
    expect(cad.isValid(solid)).toBe(true);
    const expected = frustumVolume(30, 20, height) - frustumVolume(12, 8, height);
    expect(cad.getVolume(solid)).toBeCloseTo(expected, 2);
  });

  it("retries with fuzzyCut when plain cad.cut throws on coplanar cap planes", () => {
    const height = 20;
    const cutSpy = vi.spyOn(cad, "cut").mockImplementationOnce(() => {
      throw new Error("BRepAlgoAPI_Cut failed on coplanar caps");
    });
    const booleanOpSpy = vi.spyOn(cad, "booleanOp");

    const solid = buildSketchLoftSolid(cad, [section(15, 6, 0), section(10, 4, height)]);
    expect(cutSpy).toHaveBeenCalledTimes(1);
    expect(booleanOpSpy).toHaveBeenCalledTimes(1);
    expect(cad.isValid(solid)).toBe(true);
    const expected = frustumVolume(30, 20, height) - frustumVolume(12, 8, height);
    expect(cad.getVolume(solid)).toBeCloseTo(expected, 2);

    cutSpy.mockRestore();
    booleanOpSpy.mockRestore();
  });

  it("retries with fuzzyCut when plain cad.cut returns an invalid solid", () => {
    const height = 20;
    const origIsValid = cad.isValid.bind(cad);
    let invalidatedOnce = false;
    const isValidSpy = vi.spyOn(cad, "isValid").mockImplementation((shape: ShapeHandle) => {
      if (!invalidatedOnce) {
        invalidatedOnce = true;
        return false;
      }
      return origIsValid(shape);
    });
    const booleanOpSpy = vi.spyOn(cad, "booleanOp");

    const solid = buildSketchLoftSolid(cad, [section(15, 6, 0), section(10, 4, height)]);
    expect(booleanOpSpy).toHaveBeenCalledTimes(1);
    expect(origIsValid(solid)).toBe(true);
    const expected = frustumVolume(30, 20, height) - frustumVolume(12, 8, height);
    expect(cad.getVolume(solid)).toBeCloseTo(expected, 2);

    isValidSpy.mockRestore();
    booleanOpSpy.mockRestore();
  });
});
