import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import type { SketchProfile } from "@/types/layerling";

/**
 * A leaf of two curves between two points (Antigravity round 16, 7a) built as the sketch worker builds it: one face
 * from the closed outline, extruded, exact, with the area of the two curves.
 */
const leaf: SketchProfile = {
  points: [
    { id: "a", x: 0, z: -10, handleOut: { x: 8, z: -5 }, handleIn: { x: -8, z: -5 } },
    { id: "b", x: 0, z: 10, handleIn: { x: 8, z: 5 }, handleOut: { x: -8, z: 5 } },
  ],
  segments: [
    { id: "ab", startId: "a", endId: "b", kind: "bezier" },
    { id: "ba", startId: "b", endId: "a", kind: "bezier" },
  ],
};

/** The leaf's area from its two cubic curves, sampled finely (shoelace). */
function leafArea() {
  const cubic = (p0: number, p1: number, p2: number, p3: number, t: number) => (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;
  const ring: Array<[number, number]> = [];
  const steps = 4000;
  for (let i = 0; i < steps; i += 1) ring.push([cubic(0, 8, 8, 0, i / steps), cubic(-10, -5, 5, 10, i / steps)]);
  for (let i = 0; i < steps; i += 1) ring.push([cubic(0, -8, -8, 0, i / steps), cubic(10, 5, -5, -10, i / steps)]);
  let area = 0;
  ring.forEach(([x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length];
    area += x * nz - nx * z;
  });
  return Math.abs(area) / 2;
}

describe("a leaf of two curves (real OCCT kernel)", () => {
  it("builds one exact, valid body with the leaf's area", async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    const cad = await OcctKernel.init({ wasm });
    const regions = cadSketchRegions(leaf);
    expect(regions).toHaveLength(1);
    const face = cad.makeFace(pathWire(cad, regions[0].outer));
    const solid = cad.extrude(face, 0, 5, 0);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getVolume(solid)).toBeCloseTo(leafArea() * 5, 1);
  });
});
