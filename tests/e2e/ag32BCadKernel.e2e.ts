import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { buildStrokedSketchSolid } from "@/lib/cadSketchStroke";
import type { SketchPoint, SketchProfile, SketchStroke } from "@/types/layerling";

/*
 * Antigravity round 32, fork B, 25.2: a hole that widening closes is left out of the exact body instead of giving the
 * whole body up for the polygon stroke.
 */

const HEIGHT = 6;

function loop(prefix: string, coordinates: Array<[number, number]>): SketchProfile {
  const points: SketchPoint[] = coordinates.map(([x, z], index) => ({ id: `${prefix}${index}`, x, z }));
  return {
    points,
    segments: points.map((point, index) => ({ id: `${prefix}s${index}`, kind: "line" as const, startId: point.id, endId: points[(index + 1) % points.length].id })),
  };
}

const stroke = (align: SketchStroke["align"], width: number, join: SketchStroke["join"] = "miter"): SketchStroke => ({ width, align, join, cap: "flat" });

describe("Round 32, 25.2: a widened sketch whose hole closes", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  const outer = loop("o", [[0, 0], [40, 0], [40, 30], [0, 30]]);
  const hole = loop("h", [[19, 14], [21, 14], [21, 16], [19, 16]]);
  const profile: SketchProfile = { points: [...outer.points, ...hole.points], segments: [...outer.segments, ...hole.segments] };

  it("grows into a solid block without the closed hole", () => {
    // The 2 x 2 hole shrinks by 2 on each side: gone. 40 x 30 grown by 2 is 44 x 34.
    const grown = buildStrokedSketchSolid(kernel, profile, stroke("grow", 2), HEIGHT);
    expect(grown).not.toBeNull();
    expect(kernel.isValid(grown!)).toBe(true);
    expect(kernel.getVolume(grown!)).toBeCloseTo(44 * 34 * HEIGHT, 0);
  });

  it("strokes outside with the closed hole filled", () => {
    // Outside: the grown outline less the original; the hole closes in the grown part and is no longer cut.
    const outside = buildStrokedSketchSolid(kernel, profile, stroke("outside", 2), HEIGHT);
    expect(outside).not.toBeNull();
    expect(kernel.isValid(outside!)).toBe(true);
    // 44 x 34 less (40 x 30 less the 2 x 2 hole): the frame plus the hole's own area.
    expect(kernel.getVolume(outside!)).toBeCloseTo((44 * 34 - (40 * 30 - 4)) * HEIGHT, 0);
  });

  it("still leaves a hole that stays open as a hole", () => {
    const grown = buildStrokedSketchSolid(kernel, profile, stroke("grow", 0.5), HEIGHT);
    expect(grown).not.toBeNull();
    // 41 x 31 with a 1 x 1 hole.
    expect(kernel.getVolume(grown!)).toBeCloseTo((41 * 31 - 1) * HEIGHT, 0);
  });
});
