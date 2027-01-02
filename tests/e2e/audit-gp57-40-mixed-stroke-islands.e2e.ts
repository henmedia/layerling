import { beforeAll, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import { buildStrokedSketchSolid } from "@/lib/cadSketchStroke";
import type { SketchProfile, SketchStroke } from "@/types/layerling";

/*
 * Audit gp57-40: a sketch containing both crossing outlines (chain rings that must keep their whole
 * stroke lines) and disjoint close islands (whose rims must not protrude into each other's openings)
 * must handle each pair on its own instead of letting the crossing pair disable neighbour-opening cuts
 * for the whole sketch.
 */
type Loop = Array<[number, number]>;

const rect = (x0: number, z0: number, x1: number, z1: number): Loop => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

function loopsProfile(...loops: Loop[]): SketchProfile {
  return {
    points: loops.flatMap((loop, ring) => loop.map(([x, z], index) => ({ id: `r${ring}-${index}`, x, z, mode: "corner" as const }))),
    segments: loops.flatMap((loop, ring) => loop.map((_, index) => ({ id: `s${ring}-${index}`, startId: `r${ring}-${index}`, endId: `r${ring}-${(index + 1) % loop.length}`, kind: "line" as const }))),
  };
}

describe("Audit gp57-40: stroked sketch with both crossing outlines and close disjoint islands", () => {
  let kernel: OcctKernel;
  const stroke: SketchStroke = { width: 3, align: "outside", join: "miter", cap: "flat" };

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  it("cuts close disjoint islands against each other while keeping crossing rings' whole lines", () => {
    // Two disjoint 10x10 squares 1 mm apart (outside stroke 3 mm -> 232 mm² when cut against each other's openings)
    // plus two crossing 10x10 squares (40..50 and 45..55 -> 246 mm² when keeping their whole lines).
    const profile = loopsProfile(
      rect(0, 0, 10, 10),
      rect(11, 0, 21, 10),
      rect(40, 0, 50, 10),
      rect(45, 0, 55, 10),
    );
    const solid = buildStrokedSketchSolid(kernel, profile, stroke, 10);
    expect(solid).not.toBeNull();
    expect(kernel.isValid(solid!)).toBe(true);
    // 2320 (two close islands) + 2460 (two crossing rings) = 4780 mm³, not 5180 mm³ (+400 mm³ protruding into openings).
    expect(kernel.getVolume(solid!) / 10).toBeCloseTo(232 + 246, 3);
    kernel.release(solid!);
  });
});
