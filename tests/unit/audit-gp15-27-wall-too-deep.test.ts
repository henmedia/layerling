import { describe, expect, it } from "vitest";
import { applySurfaceTexture, surfaceTexturePositions, type SurfaceTextureResult } from "@/lib/surfaceTexture";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";

type Vec3 = [number, number, number];

/** Closed hollow or solid cylinder standing on the plate (inside frame: y up), faces wound outward. */
function tube(outer: number, inner: number, height: number, segments = 64, rings = 2): number[] {
  const out: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3) => out.push(...a, ...b, ...c);
  const at = (r: number, k: number, y: number): Vec3 => {
    const a = (2 * Math.PI * k) / segments;
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  for (let k = 0; k < segments; k += 1) {
    for (let j = 0; j < rings - 1; j += 1) {
      const y0 = (height * j) / (rings - 1);
      const y1 = (height * (j + 1)) / (rings - 1);
      tri(at(outer, k, y0), at(outer, k, y1), at(outer, k + 1, y1));
      tri(at(outer, k, y0), at(outer, k + 1, y1), at(outer, k + 1, y0));
      if (inner > 0) {
        tri(at(inner, k, y0), at(inner, k + 1, y1), at(inner, k, y1));
        tri(at(inner, k, y0), at(inner, k + 1, y0), at(inner, k + 1, y1));
      }
    }
    if (inner > 0) {
      tri(at(inner, k, height), at(inner, k + 1, height), at(outer, k + 1, height));
      tri(at(inner, k, height), at(outer, k + 1, height), at(outer, k, height));
      tri(at(inner, k, 0), at(outer, k + 1, 0), at(inner, k + 1, 0));
      tri(at(inner, k, 0), at(outer, k, 0), at(outer, k + 1, 0));
    } else {
      tri([0, height, 0], at(outer, k + 1, height), at(outer, k, height));
      tri([0, 0, 0], at(outer, k, 0), at(outer, k + 1, 0));
    }
  }
  return out;
}

function signedVolume(positions: ArrayLike<number>) {
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

function outerRadiiInBand(result: SurfaceTextureResult, yLo: number, yHi: number) {
  const used = new Set<number>(Array.from(result.indices));
  const radii: number[] = [];
  for (const i of used) {
    const x = result.vertices[i * 3], y = result.vertices[i * 3 + 1], z = result.vertices[i * 3 + 2];
    const r = Math.hypot(x, z);
    if (y > yLo && y < yHi && r > 14.8) radii.push(r);
  }
  return radii;
}

// Simple rectangular glyph outline (mm) for sunk text tests without font loading.
const GLYPH_OUTLINE = [[-3, -3, 3, -3, 3, 3, -3, 3]];
const SMALL = { maxTriangles: 18_000 };

describe("Audit gp15-27: warn when inward surface texture or sunk text cuts through a hollow wall", () => {
  const hollowCyl = tube(16, 14.5, 24); // wall = 1.5 mm
  const solidCyl = tube(16, 0, 24);

  it("warns for inward grooves (depth 2.5) on a hollow cylinder (wall 1.5)", () => {
    const result = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "inward", depth: 2.5, spacing: 5, detail: "coarse" },
      SMALL,
    );
    expect(result.stats.nothing).toBe(false);
    expect(result.stats.tooDeep).toBe(true);
  });

  it("warns for sunk text (depth 2.5) on a hollow cylinder (wall 1.5)", () => {
    const result = applySurfaceTexture(
      hollowCyl,
      {
        pattern: "text",
        direction: "inward",
        depth: 2.5,
        textOutline: GLYPH_OUTLINE,
        textContent: "A",
        detail: "coarse",
      },
      SMALL,
    );
    expect(result.stats.text?.placed).toBe(true);
    expect(result.stats.tooDeep).toBe(true);
  });

  it("does not warn and leaves geometry unchanged for a fitting inward depth (0.8 on wall 1.5)", () => {
    const result = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "inward", depth: 0.8, spacing: 5, detail: "coarse" },
      SMALL,
    );
    expect(result.stats.nothing).toBe(false);
    expect(result.stats.tooDeep).toBe(false);
    expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({
      shells: 1,
      openEdges: 0,
      nonManifoldEdges: 0,
    });
    const positions = surfaceTexturePositions(result);
    expect(signedVolume(positions)).toBeGreaterThan(0);
    // Outer wall actually cut inward by ~0.8 mm (16 - 0.8 = 15.2), not clamped.
    const minOuterR = Math.min(...outerRadiiInBand(result, 4, 20));
    expect(minOuterR).toBeCloseTo(15.2, 1);

    const textResult = applySurfaceTexture(
      hollowCyl,
      {
        pattern: "text",
        direction: "inward",
        depth: 0.8,
        textOutline: GLYPH_OUTLINE,
        textContent: "A",
        detail: "coarse",
      },
      SMALL,
    );
    expect(textResult.stats.text?.placed).toBe(true);
    expect(textResult.stats.tooDeep).toBe(false);
  });

  it("warns at the wall - 0.4 mm threshold and for inward-both or inner-wall textures", () => {
    const atThreshold = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "inward", depth: 1.1, spacing: 5, detail: "coarse" },
      SMALL,
    );
    expect(atThreshold.stats.tooDeep).toBe(true);

    const bothDeep = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "both", depth: 2.4, spacing: 5, detail: "coarse" },
      SMALL,
    );
    expect(bothDeep.stats.tooDeep).toBe(true);

    const bothFits = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "both", depth: 1.6, spacing: 5, detail: "coarse" },
      SMALL,
    );
    expect(bothFits.stats.tooDeep).toBe(false);

    const innerDeep = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "inward", depth: 1.2, spacing: 5, outside: false, inside: true, detail: "coarse" },
      SMALL,
    );
    expect(innerDeep.stats.tooDeep).toBe(true);

    const innerFits = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "inward", depth: 0.8, spacing: 5, outside: false, inside: true, detail: "coarse" },
      SMALL,
    );
    expect(innerFits.stats.tooDeep).toBe(false);
  });

  it("does not warn for outward textures on hollow bodies or inward textures on solid bodies", () => {
    const outward = applySurfaceTexture(
      hollowCyl,
      { pattern: "grooves", direction: "outward", depth: 2.5, spacing: 5, detail: "coarse" },
      SMALL,
    );
    expect(outward.stats.tooDeep).toBe(false);

    const solid = applySurfaceTexture(
      solidCyl,
      { pattern: "grooves", direction: "inward", depth: 2.5, spacing: 5, detail: "coarse" },
      SMALL,
    );
    expect(solid.stats.tooDeep).toBe(false);
  });
});
