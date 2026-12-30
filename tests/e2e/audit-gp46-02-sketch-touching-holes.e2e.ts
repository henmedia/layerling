import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { buildExtrudedSketchSolid } from "@/lib/cadSketchExtrude";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

let cad: OcctKernel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

function makeLoop(prefix: string, coords: Array<[number, number]>): SketchProfile {
  const points: SketchPoint[] = coords.map(([x, z], i) => ({ id: `${prefix}-p${i}`, x, z, mode: "corner" }));
  const segments: SketchSegment[] = points.map((p, i) => ({
    id: `${prefix}-s${i}`,
    startId: p.id,
    endId: points[(i + 1) % points.length].id,
    kind: "line",
  }));
  return { points, segments };
}

function rect(prefix: string, x0: number, z0: number, x1: number, z1: number): SketchProfile {
  return makeLoop(prefix, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
}

function merge(...profiles: SketchProfile[]): SketchProfile {
  return {
    points: profiles.flatMap((p) => p.points),
    segments: profiles.flatMap((p) => p.segments),
  };
}

describe("Audit gp46-02: extruded sketch fallback for touching, overlapping, and pinched holes", () => {
  const H = 10;

  it("extrudes a hole touching the outer outline along an edge with exact volume", () => {
    cad.releaseAll();
    const profile = merge(rect("o", 0, 0, 20, 20), rect("h", 0, 5, 10, 15));
    const solid = buildExtrudedSketchSolid(cad, cadSketchRegions(profile), H);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getVolume(solid)).toBeCloseTo((400 - 100) * H, 4);
  });

  it("extrudes a hole touching the outer outline at two corners with exact volume", () => {
    cad.releaseAll();
    const profile = merge(rect("o", 0, 0, 20, 20), makeLoop("h", [[0, 0], [15, 5], [20, 20], [5, 15]]));
    const solid = buildExtrudedSketchSolid(cad, cadSketchRegions(profile), H);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getVolume(solid)).toBeCloseTo(200 * H, 4);
  });

  it("extrudes two sibling holes touching at a corner and two overlapping sibling holes", () => {
    cad.releaseAll();
    const touching = merge(rect("o", 0, 0, 30, 30), rect("h1", 5, 5, 15, 15), rect("h2", 15, 15, 25, 25));
    const solidTouch = buildExtrudedSketchSolid(cad, cadSketchRegions(touching), H);
    expect(cad.isValid(solidTouch)).toBe(true);
    expect(cad.getVolume(solidTouch)).toBeCloseTo((900 - 200) * H, 4);

    cad.releaseAll();
    const overlapping = merge(rect("o", 0, 0, 30, 30), rect("h1", 5, 5, 18, 18), rect("h2", 12, 12, 25, 25));
    const solidOverlap = buildExtrudedSketchSolid(cad, cadSketchRegions(overlapping), H);
    expect(cad.isValid(solidOverlap)).toBe(true);
    // 30x30 - (13x13 + 13x13 - 6x6) = 900 - 302 = 598
    expect(cad.getVolume(solidOverlap)).toBeCloseTo(598 * H, 4);
  });

  it("extrudes a pinched figure-8 hole inside an outer outline with exact volume", () => {
    cad.releaseAll();
    const profile = merge(
      rect("o", -20, -20, 20, 20),
      {
        points: [
          { id: "c", x: 0, z: 0 },
          { id: "a1", x: -10, z: 0 }, { id: "a2", x: -10, z: 10 }, { id: "a3", x: 0, z: 10 },
          { id: "b1", x: 10, z: 0 }, { id: "b2", x: 10, z: -10 }, { id: "b3", x: 0, z: -10 },
        ],
        segments: [
          { id: "s1", startId: "c", endId: "a1", kind: "line" },
          { id: "s2", startId: "a1", endId: "a2", kind: "line" },
          { id: "s3", startId: "a2", endId: "a3", kind: "line" },
          { id: "s4", startId: "a3", endId: "c", kind: "line" },
          { id: "s5", startId: "c", endId: "b1", kind: "line" },
          { id: "s6", startId: "b1", endId: "b2", kind: "line" },
          { id: "s7", startId: "b2", endId: "b3", kind: "line" },
          { id: "s8", startId: "b3", endId: "c", kind: "line" },
        ],
      },
    );
    const solid = buildExtrudedSketchSolid(cad, cadSketchRegions(profile), H);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getVolume(solid)).toBeCloseTo((1600 - 200) * H, 4);
  });

  it("leaves ordinary holed outlines on the primary 2D face path unchanged", () => {
    cad.releaseAll();
    const profile = merge(rect("o", 0, 0, 20, 20), rect("h", 5, 5, 15, 15));
    const solid = buildExtrudedSketchSolid(cad, cadSketchRegions(profile), H);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getVolume(solid)).toBeCloseTo(300 * H, 4);
    expect(cad.getSubShapes(solid, "edge")).toHaveLength(24);
  });
});
