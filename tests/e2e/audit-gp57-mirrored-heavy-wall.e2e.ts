import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { applyCadTransform } from "@/lib/cadModifierRuntime";

/*
 * Audit gp57: a solid with a heavy B-spline wall (2000 poles or more) is stretched by its poles. Mirrored as well, the sewn
 * solid could come out inside out: valid, with a negative volume, and a hole drilled into it gave a body of the wrong volume.
 */
const N = 50;
const SIZE = 20;
let cad: OcctKernel;

/** A slab with a wavy top and bottom of N x N poles each. */
function slab(up: number): ShapeHandle {
  const spans = N - 2;
  const knots = Array.from({ length: spans }, (_, i) => i / (spans - 1));
  const multiplicities = knots.map((_, i) => (i === 0 || i === spans - 1 ? 4 : 1));
  const sheet = cad.nurbsSurface({
    degreeU: 3, degreeV: 3, knotsU: knots, knotsV: knots, multiplicitiesU: multiplicities, multiplicitiesV: multiplicities,
    poles: Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => ({
      x: (SIZE * i) / (N - 1), y: (SIZE * j) / (N - 1), z: SIZE * (0.5 + 0.06 * Math.sin(i / 5) * Math.cos(j / 7)),
    }))),
  } as Parameters<OcctKernel["nurbsSurface"]>[0]);
  return cad.extrude(sheet, 0, 0, up * SIZE);
}

describe("a heavy wall mirrored and stretched", () => {
  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  const mirrors: [string, number[]][] = [
    ["x", [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.8, 0]],
    ["y", [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0.8, 0]],
    ["z", [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -0.8, 0]],
    ["x, y and z", [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -0.8, 0]],
    ["none", [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.8, 0]],
  ];
  for (const up of [0.5, -0.5]) {
    it.each(mirrors)(`stays the right way out (mirror %s, extruded by ${up})`, (_, transform) => {
      const body = slab(up);
      const volume = cad.getVolume(body);
      expect(volume).toBeGreaterThan(0);
      const moved = applyCadTransform(cad, body, transform);
      expect(cad.isValid(moved)).toBe(true);
      expect(cad.getVolume(moved) / (volume * 0.8)).toBeCloseTo(1, 3);
      // Mirrored once more, as a body already mirrored and baked is.
      const twice = applyCadTransform(cad, moved, [-1, 0, 0, 0, 0, 0.9, 0, 0, 0, 0, 1, 0]);
      expect(cad.getVolume(twice) / (volume * 0.72)).toBeCloseTo(1, 3);
      const box = cad.getBoundingBox(moved);
      const drill = cad.translate(cad.makeCylinder(3, 200), (box.xmin + box.xmax) / 2, (box.ymin + box.ymax) / 2, -100);
      const drilled = cad.getVolume(cad.cut(moved, drill));
      expect(drilled).toBeGreaterThan(volume * 0.8 * 0.85);
      expect(drilled).toBeLessThan(volume * 0.8 * 0.98);
    });
  }

  it("keeps every body of a compound the right way out", () => {
    const first = slab(0.5);
    const second = cad.translate(slab(-0.5), 3 * SIZE, 0, 0);
    const plain = cad.translate(cad.makeBox(5, 5, 5), 0, 3 * SIZE, 0);
    const volume = cad.getVolume(first) + cad.getVolume(second) + 125;
    const moved = applyCadTransform(cad, cad.makeCompound([first, second, plain]), [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.8, 0]);
    const solids = cad.getSubShapes(moved, "solid");
    expect(solids).toHaveLength(3);
    for (const solid of solids) expect(cad.getVolume(solid)).toBeGreaterThan(0);
    expect(solids.reduce((sum, solid) => sum + cad.getVolume(solid), 0) / (volume * 0.8)).toBeCloseTo(1, 3);
  });
});
