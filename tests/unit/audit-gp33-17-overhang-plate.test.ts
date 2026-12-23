import { describe, expect, it } from "vitest";
import { overhangArea, overhangAreaFlat } from "@/lib/overhang";
import { overhangFigures } from "@/lib/overhangFigures";
import type { WorkplaneShape } from "@/types/layerling";

type V = [number, number, number];

/**
 * A closed prism leaning at `degrees` from vertical, extending from `yBottom` to `yTop` with depth `depth` and
 * horizontal thickness `thickness`. Its leaning underside runs from (0, yBottom) to (run, yTop).
 */
function leaningPrism(yBottom: number, yTop: number, degrees: number, depth = 10, thickness = 10) {
  const height = yTop - yBottom;
  const run = height * Math.tan((degrees * Math.PI) / 180);
  const section: [number, number][] = [
    [0, yBottom],
    [thickness, yBottom],
    [thickness + run, yTop],
    [run, yTop],
  ];
  const vertices: V[] = [];
  section.forEach(([x, y]) => vertices.push([x, y, 0]));
  section.forEach(([x, y]) => vertices.push([x, y, depth]));
  const faces: V[] = [
    [0, 2, 1], [0, 3, 2], // front cap
    [4, 5, 6], [4, 6, 7], // back cap
    [0, 1, 5], [0, 5, 4], // bottom
    [1, 2, 6], [1, 6, 5], // leaning underside (faces downward & right)
    [2, 3, 7], [2, 7, 6], // top
    [3, 0, 4], [3, 4, 7], // upper leaning side (faces upward & left)
  ];
  const flat: number[] = [];
  for (const [a, b, c] of faces) {
    flat.push(...vertices[a], ...vertices[b], ...vertices[c]);
  }
  const fullSlopeArea = Math.hypot(run, height) * depth;
  return { vertices, faces, flat, fullSlopeArea };
}

describe("Audit gp33-17: overhangArea clips slopes crossing the build plate", () => {
  it("counts only the above-plate share of a slope running through the build plate (both indexed and flat)", () => {
    // 60° slope from y = -4.375 to y = +4.375 (height 8.75, depth 10): full slope area = 8.75 / cos(60°) * 10 = 175 mm²,
    // half above y = 0 -> 87.5 mm² (~88 mm²).
    const prism = leaningPrism(-4.375, 4.375, 60, 10);
    expect(prism.fullSlopeArea).toBeCloseTo(175, 6);

    const indexed = overhangArea(prism.vertices, prism.faces, 45, 0);
    const flat = overhangAreaFlat(prism.flat, 45, 0);

    expect(indexed.areaMm2).toBeCloseTo(87.5, 5);
    expect(flat.areaMm2).toBeCloseTo(87.5, 5);
    expect(indexed.lowestY).toBeCloseTo(0, 6);
    expect(flat.lowestY).toBeCloseTo(0, 6);
    expect(indexed.steepestDegrees).toBeCloseTo(60, 5);
    expect(flat.steepestDegrees).toBeCloseTo(60, 5);
  });

  it("handles asymmetric cuts across the build plate (1 vertex above vs 2 vertices above) and non-zero plateY", () => {
    // 60° slope from y = -10 to y = +30 (75% above y = 0, 25% below):
    const prism75 = leaningPrism(-10, 30, 60, 10);
    const expected75 = prism75.fullSlopeArea * 0.75;
    expect(overhangArea(prism75.vertices, prism75.faces, 45, 0).areaMm2).toBeCloseTo(expected75, 5);
    expect(overhangAreaFlat(prism75.flat, 45, 0).areaMm2).toBeCloseTo(expected75, 5);

    // Same slope with plateY = 10 (50% above plateY = 10):
    const expectedAt10 = prism75.fullSlopeArea * 0.5;
    const at10 = overhangArea(prism75.vertices, prism75.faces, 45, 10);
    const at10Flat = overhangAreaFlat(prism75.flat, 45, 10);
    expect(at10.areaMm2).toBeCloseTo(expectedAt10, 5);
    expect(at10Flat.areaMm2).toBeCloseTo(expectedAt10, 5);
    expect(at10.lowestY).toBeCloseTo(10, 6);
    expect(at10Flat.lowestY).toBeCloseTo(10, 6);

    // 25% above y = 0 (y = -30 to +10):
    const prism25 = leaningPrism(-30, 10, 60, 10);
    const expected25 = prism25.fullSlopeArea * 0.25;
    expect(overhangArea(prism25.vertices, prism25.faces, 45, 0).areaMm2).toBeCloseTo(expected25, 5);
    expect(overhangAreaFlat(prism25.flat, 45, 0).areaMm2).toBeCloseTo(expected25, 5);
  });

  it("evaluates visibleShare only on the clipped above-plate surface", () => {
    // Slope running from y = -10 to y = +10; a solid box covers the entire above-plate portion (y = 0..12) while
    // leaving the below-plate portion exposed. The above-plate overhang is fully supported -> 0 mm².
    const prism = leaningPrism(-10, 10, 60, 10, 10);
    const minX = Math.min(...prism.vertices.map((v) => v[0]));
    const maxX = Math.max(...prism.vertices.map((v) => v[0]));
    const minY = Math.min(...prism.vertices.map((v) => v[1]));
    const maxY = Math.max(...prism.vertices.map((v) => v[1]));
    const minZ = Math.min(...prism.vertices.map((v) => v[2]));
    const maxZ = Math.max(...prism.vertices.map((v) => v[2]));
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const localPositions: number[] = [];
    for (let i = 0; i < prism.flat.length; i += 3) {
      localPositions.push(prism.flat[i] - cx, prism.flat[i + 1] - minY, prism.flat[i + 2] - cz);
    }
    const rampShape = {
      id: "ramp",
      name: "Ramp",
      kind: "mesh",
      color: "#888888",
      x: cx,
      z: cz,
      elevation: minY,
      rotation: 0,
      width: maxX - minX,
      depth: maxZ - minZ,
      height: maxY - minY,
      size: Math.max(maxX - minX, maxZ - minZ),
      locked: false,
      hidden: false,
      importedMesh: {
        positions: localPositions,
        baseWidth: maxX - minX,
        baseDepth: maxZ - minZ,
        baseHeight: maxY - minY,
        triangleCount: localPositions.length / 9,
        sourceFormat: "stl",
      },
    } as unknown as WorkplaneShape;

    const coverBox = {
      id: "cover",
      name: "Cover",
      kind: "box",
      color: "#3b82f6",
      x: cx,
      z: cz,
      elevation: 0,
      rotation: 0,
      width: (maxX - minX) + 4,
      depth: (maxZ - minZ) + 4,
      height: 15,
      size: Math.max(maxX - minX, maxZ - minZ) + 4,
      locked: false,
      hidden: false,
    } as WorkplaneShape;

    const alone = overhangFigures([rampShape], 45);
    expect(alone.areaMm2).toBeCloseTo(prism.fullSlopeArea * 0.5, 4);
    const covered = overhangFigures([rampShape, coverBox], 45);
    expect(covered.areaMm2).toBe(0);
    expect(covered.steepest).toBeNull();
  });

  it("leaves slopes wholly above or resting on the build plate bit-identical", () => {
    const onPlate = leaningPrism(0, 10, 60, 10);
    const floating = leaningPrism(5, 15, 60, 10);
    for (const sample of [onPlate, floating]) {
      const idx = overhangArea(sample.vertices, sample.faces, 45, 0);
      const flt = overhangAreaFlat(sample.flat, 45, 0);
      const expectedArea = sample === floating ? sample.fullSlopeArea + 100 : sample.fullSlopeArea;
      expect(idx.areaMm2).toBeCloseTo(expectedArea, 9);
      expect(flt.areaMm2).toBeCloseTo(expectedArea, 9);
      expect(idx.lowestY).toBe(sample === onPlate ? 0 : 5);
      expect(flt.lowestY).toBe(sample === onPlate ? 0 : 5);
    }
  });

  it("a body standing on the plate, a corner a hair below it by rounding, is read as before: each face once and whole", () => {
    const prism = leaningPrism(-1e-9, 20, 60);
    const asked: number[] = [];
    const share = (_corners: unknown, _outward: unknown, face: number) => {
      asked.push(face);
      return 1;
    };
    expect(overhangArea(prism.vertices, prism.faces, 45, 0, 0, Infinity, share).areaMm2).toBeCloseTo(prism.fullSlopeArea, 9);
    expect(asked.length).toBe(new Set(asked).size);
    asked.length = 0;
    expect(overhangAreaFlat(prism.flat, 45, 0, 0, Infinity, share).areaMm2).toBeCloseTo(prism.fullSlopeArea, 9);
    expect(asked.length).toBe(new Set(asked).size);
  });
});
