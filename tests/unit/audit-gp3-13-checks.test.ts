import { describe, expect, it } from "vitest";
import { overhangArea } from "@/lib/overhang";
import { overhangCover } from "@/lib/overhangFigures";
import { measureThinWalls } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp3-13: print and overhang checks", () => {
  it("ignores triangles with NaN vertices in overhangArea instead of poisoning areaMm2 and footY", () => {
    // Closed 10x10x10 cube floating at y = 10..20 (bottom face area = 100 mm²), plus one NaN triangle.
    const vertices: [number, number, number][] = [
      [0, 10, 0], [10, 10, 0], [10, 10, 10], [0, 10, 10],
      [0, 20, 0], [10, 20, 0], [10, 20, 10], [0, 20, 10],
      [NaN, 5, 0], [1, 5, 0], [0, 5, 1],
    ];
    const faces: [number, number, number][] = [
      // bottom (y = 10, outward -y)
      [0, 1, 2], [0, 2, 3],
      // top (y = 20, outward +y)
      [4, 6, 5], [4, 7, 6],
      // sides
      [0, 5, 1], [0, 4, 5],
      [1, 6, 2], [1, 5, 6],
      [2, 7, 3], [2, 6, 7],
      [3, 4, 0], [3, 7, 4],
      // corrupted NaN triangle
      [8, 9, 10],
    ];
    const result = overhangArea(vertices, faces, 45, 0, 1);
    expect(Number.isFinite(result.areaMm2)).toBe(true);
    expect(result.areaMm2).toBeCloseTo(100, 6);
    expect(result.lowestY).toBe(10);
  });

  it("ignores triangles with NaN vertices in measureThinWalls without producing NaN outputs", () => {
    // Two parallel faces 0.4 mm apart (thin wall < 0.8 mm) plus a corrupted NaN triangle.
    const positions = new Float32Array([
      // Front face (z = 0, normal -z)
      0, 0, 0,  0, 10, 0,  10, 10, 0,
      0, 0, 0,  10, 10, 0,  10, 0, 0,
      // Back face (z = 0.4, normal +z)
      0, 0, 0.4,  10, 10, 0.4,  0, 10, 0.4,
      0, 0, 0.4,  10, 0, 0.4,  10, 10, 0.4,
      // Corrupted NaN triangle
      NaN, 0, 0,  1, 0, 0,  0, 1, 0,
    ]);
    const indices = new Uint32Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    const result = measureThinWalls(positions, indices, 0.8);
    expect(result.places.length).toBeGreaterThan(0);
    for (const place of result.places) {
      expect(Number.isFinite(place.areaMm2)).toBe(true);
      expect(Number.isFinite(place.thinnestMm)).toBe(true);
      expect(place.point.every(Number.isFinite)).toBe(true);
    }
  });

  it("skips non-solid children inside bundles in overhangCover", () => {
    const childBox = {
      id: "child-box",
      kind: "box",
      name: "Box",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 10,
      rotation: 0,
      color: "#cccccc",
      hole: false,
    } as WorkplaneShape;
    const childRuler = {
      id: "child-ruler",
      kind: "ruler",
      name: "Ruler",
      x: 0,
      z: 0,
      elevation: 0,
      width: 50,
      depth: 10,
      height: 1,
      rotation: 0,
      color: "#cccccc",
      hole: false,
    } as WorkplaneShape;
    const bundle = {
      id: "bundle-1",
      kind: "group",
      name: "Bundle",
      x: 0,
      z: 0,
      elevation: 0,
      width: 50,
      depth: 20,
      height: 10,
      rotation: 0,
      color: "#cccccc",
      hole: false,
      bundle: true,
      children: [childBox, childRuler],
    } as unknown as WorkplaneShape;
    const cover = overhangCover([bundle]);
    expect(cover.parts.length).toBe(1);
    expect(cover.parts[0].key).toBe("bundle-1/0");
  });
});
