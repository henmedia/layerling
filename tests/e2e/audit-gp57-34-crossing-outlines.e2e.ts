import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { buildStrokedSketchSolid } from "@/lib/cadSketchStroke";
import type { SketchProfile, SketchStroke } from "@/types/layerling";

type Loop = Array<[number, number]>;

const square = (x: number, z: number, side: number): Loop => [[x, z], [x + side, z], [x + side, z + side], [x, z + side]];

function rings(...loops: Loop[]): SketchProfile {
  return {
    points: loops.flatMap((loop, ring) => loop.map(([x, z], index) => ({ id: `r${ring}-${index}`, x, z, mode: "corner" as const }))),
    segments: loops.flatMap((loop, ring) => loop.map((_, index) => ({ id: `s${ring}-${index}`, startId: `r${ring}-${index}`, endId: `r${ring}-${(index + 1) % loop.length}`, kind: "line" as const }))),
  };
}

describe("a stroke along outlines drawn across each other, with the real kernel", () => {
  let kernel: OcctKernel;
  const line = (align: SketchStroke["align"]): SketchStroke => ({ width: 3, align, join: "miter", cap: "flat" });
  const area = (profile: SketchProfile, align: SketchStroke["align"]) => {
    const solid = buildStrokedSketchSolid(kernel, profile, line(align), 5);
    expect(solid).not.toBeNull();
    expect(kernel.isValid(solid!)).toBe(true);
    return kernel.getVolume(solid!) / 5;
  };

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  it("keeps the line of each where it runs through the other, as the rings of a chain", () => {
    // Two frames of 360 mm² each, 3 x 3 mm shared at both crossings.
    expect(area(rings(square(0, 0, 30), square(20, 10, 30)), "center")).toBeCloseTo(2 * 360 - 2 * 9, 3);
  });

  it("does so as well with an outline further off", () => {
    const crossing = rings(square(0, 0, 30), square(20, 10, 30));
    const beside = rings(square(0, 0, 30), square(20, 10, 30), square(100, 0, 20));
    expect(area(beside, "center")).toBeCloseTo(area(crossing, "center") + 240, 3);
  });

  it("builds a frame its inside line fills, with an island in its hole, exactly", () => {
    expect(area(rings(square(0, 0, 30), square(5, 5, 20), square(7, 7, 16)), "inside")).toBeCloseTo(500 + 256 - 100, 3);
  });
});
