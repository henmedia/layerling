import { describe, expect, it } from "vitest";
import { placeColoredParts } from "@/lib/coloredImport";
import {
  SURFACE_TEXTURE_DEFAULTS,
  surfaceTextureRegionFromLasso,
  surfaceTextureValueAt,
  createSurfaceTextureSession,
  type SurfaceTextureLayout,
} from "@/lib/surfaceTexture";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp3-13: surface texture and colored import", () => {
  it("normalizes non-unit normals in roofAt and surfaceTextureValueAt leanBlend", () => {
    const layout: SurfaceTextureLayout = {
      projection: "allRound",
      period: 4,
      cell: 4,
      around: null,
      angle: 45,
      center: [0, 0],
      radius: 10,
      rMin: 10,
      rMax: 10,
      roofEave: { z: 0, y: 0 },
    };
    const roofSettings = { ...SURFACE_TEXTURE_DEFAULTS, pattern: "roof" as const, projection: "allRound" as const };
    const nx = 0.6, ny = 0, nz = 0.8;
    const unitRoof = surfaceTextureValueAt(5, 5, 7, nx, ny, nz, roofSettings, layout);
    const scaledRoof = surfaceTextureValueAt(5, 5, 7, nx * 5, ny * 5, nz * 5, roofSettings, layout);
    expect(scaledRoof).toBeCloseTo(unitRoof, 12);

    // Leaning pattern (knurl) under allRound with non-unit normal
    const leanSettings = { ...SURFACE_TEXTURE_DEFAULTS, pattern: "knurl" as const, projection: "allRound" as const, axis: "z" as const };
    const unitLean = surfaceTextureValueAt(5, 5, 7, 0.25, 0, Math.sqrt(1 - 0.25 * 0.25), leanSettings, layout);
    const scaledLean = surfaceTextureValueAt(5, 5, 7, 0.25 * 3, 0, Math.sqrt(1 - 0.25 * 0.25) * 3, leanSettings, layout);
    expect(scaledLean).toBeCloseTo(unitLean, 12);
  });

  it("rejects non-finite or zero start.normal in surfaceTextureRegionFromLasso", () => {
    const positions = new Float32Array([
      0, 0, 0, 10, 0, 0, 10, 10, 0,
      0, 0, 0, 10, 10, 0, 0, 10, 0,
    ]);
    const view = {
      origin: { x: 5, y: 5, z: 20 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      forward: { x: 0, y: 0, z: -1 },
      perspective: false,
    };
    const outline: [number, number][] = [[-2, -2], [2, -2], [2, 2], [-2, 2]];
    expect(surfaceTextureRegionFromLasso(positions, { point: { x: 5, y: 5, z: 0 }, normal: { x: NaN, y: 0, z: 1 } }, view, outline)).toBeNull();
    expect(surfaceTextureRegionFromLasso(positions, { point: { x: 5, y: 5, z: 0 }, normal: { x: 0, y: 0, z: 0 } }, view, outline)).toBeNull();
  });

  it("handles degenerate collinear triangles in surfaceTextureRegionFromLasso without NaN", () => {
    // Valid triangle plus a degenerate collinear triangle right at the click point
    const positions = new Float32Array([
      5, 5, 0, 5, 5, 0, 5, 5, 0,
      0, 0, 0, 10, 0, 0, 10, 10, 0,
      0, 0, 0, 10, 10, 0, 0, 10, 0,
    ]);
    const view = {
      origin: { x: 5, y: 5, z: 20 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      forward: { x: 0, y: 0, z: -1 },
      perspective: false,
    };
    const outline: [number, number][] = [[-2, -2], [2, -2], [2, 2], [-2, 2]];
    const region = surfaceTextureRegionFromLasso(positions, { point: { x: 5, y: 5, z: 0 }, normal: { x: 0, y: 0, z: 1 } }, view, outline);
    expect(region).not.toBeNull();
    expect(region!.normal.every(Number.isFinite)).toBe(true);
  });

  it("does not produce NaN vertices on a prism with a hairpin-like thin corner in createSurfaceTextureSession", () => {
    // Closed thin wedge prism along y (screen y = inside z) with a sharp ~180° hairpin tip
    const p: [number, number][] = [
      [0, 0],
      [20, 0],
      [20, 0.000001],
      [0, 10],
    ];
    const tris: number[] = [];
    const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
      tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };
    const h = 10;
    // Bottom (y=0) and top (y=h)
    pushTri([p[0][0], 0, p[0][1]], [p[1][0], 0, p[1][1]], [p[2][0], 0, p[2][1]]);
    pushTri([p[0][0], 0, p[0][1]], [p[2][0], 0, p[2][1]], [p[3][0], 0, p[3][1]]);
    pushTri([p[0][0], h, p[0][1]], [p[2][0], h, p[2][1]], [p[1][0], h, p[1][1]]);
    pushTri([p[0][0], h, p[0][1]], [p[3][0], h, p[3][1]], [p[2][0], h, p[2][1]]);
    // Sides
    for (let i = 0; i < p.length; i += 1) {
      const a = p[i], b = p[(i + 1) % p.length];
      pushTri([a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]]);
      pushTri([a[0], 0, a[1]], [b[0], h, b[1]], [b[0], 0, b[1]]);
    }
    const session = createSurfaceTextureSession(new Float32Array(tris));
    const result = session.apply({ ...SURFACE_TEXTURE_DEFAULTS, pattern: "bricks", depth: 0.6, spacing: 4, direction: "outward" });
    for (let i = 0; i < result.vertices.length; i += 1) {
      expect(Number.isFinite(result.vertices[i])).toBe(true);
    }
  });

  it("places colored import parts with empty positions at finite zero coordinates instead of NaN/Infinity", () => {
    const shapes = placeColoredParts(
      "Model",
      [{ label: "Empty", positions: [], color: "#ff0000" }],
      (positions) => ({
        id: "empty-1",
        kind: "box",
        name: "Empty",
        x: 0,
        z: 0,
        elevation: 0,
        width: 10,
        depth: 10,
        height: 10,
        rotation: 0,
        color: "#cccccc",
        hole: false,
        importedMesh: { positions: [...positions], sourceFormat: "stl" },
      } as unknown as WorkplaneShape),
      { keepPosition: true },
    );
    expect(shapes.length).toBe(1);
    expect(Number.isFinite(shapes[0].x)).toBe(true);
    expect(Number.isFinite(shapes[0].z)).toBe(true);
    expect(Number.isFinite(shapes[0].elevation ?? 0)).toBe(true);
    expect(shapes[0].x).toBe(0);
    expect(shapes[0].z).toBe(0);
    expect(shapes[0].elevation).toBe(0);
  });
});
