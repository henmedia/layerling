import { describe, expect, it } from "vitest";
import { applySurfaceTexture, insideToScreenPositions, makeSurfaceTextureLayout, normalizeSurfaceTexture, surfaceTextureValueAt, SURFACE_TEXTURE_PATTERNS, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { prepareSurfaceBase, surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { COMMAND_KEYWORDS } from "@/lib/commandKeywords";

type Vec3 = [number, number, number];

/** A closed box on the plate (inside frame), two triangles a face, wound outward. */
function box(w: number, h: number, d: number): number[] {
  const p = (x: number, y: number, z: number): Vec3 => [(x - 0.5) * w, y * h, (z - 0.5) * d];
  const quads: Vec3[][] = [
    [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)],
    [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)],
    [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)],
    [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)],
    [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)],
    [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)],
  ];
  return quads.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]);
}

/** A closed cylinder standing on the plate (inside frame, y up), wound outward. */
function cylinder(r: number, h: number, segments = 96): number[] {
  const out: number[] = [];
  const at = (a: number, y: number) => [r * Math.cos(a), y, r * Math.sin(a)];
  for (let k = 0; k < segments; k += 1) {
    const a0 = (2 * Math.PI * k) / segments, a1 = (2 * Math.PI * (k + 1)) / segments;
    out.push(...at(a0, 0), ...at(a0, h), ...at(a1, h), ...at(a0, 0), ...at(a1, h), ...at(a1, 0));
    out.push(0, h, 0, ...at(a1, h), ...at(a0, h));
    out.push(0, 0, 0, ...at(a0, 0), ...at(a1, 0));
  }
  return out;
}

const layoutFor = (s: SurfaceTextureSettings) => makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(box(20, 20, 20))), s);

/** The values on a square of a plane, `n` x `n` points 0.1 mm apart. */
function samples(s: SurfaceTextureSettings, n = 200) {
  const layout = layoutFor(s);
  const out: number[] = [];
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) out.push(surfaceTextureValueAt(i * 0.1, j * 0.1, 3.7, 0, 0, 1, s, layout));
  return out;
}

describe("wrinkle paint as a surface texture (Discussion #2535)", () => {
  it("is a pattern of its own and starts as soft, raised ridges about two nozzle lines wide", () => {
    expect(SURFACE_TEXTURE_PATTERNS).toContain("wrinkle");
    expect(normalizeSurfaceTexture({ pattern: "wrinkle" })).toMatchObject({ spacing: 3, depth: 0.4, width: 0.4, profile: "round", direction: "outward" });
    // What is told stays as told.
    expect(normalizeSurfaceTexture({ pattern: "wrinkle", spacing: 5, width: 0.3, direction: "inward" })).toMatchObject({ spacing: 5, width: 0.3, direction: "inward" });
  });

  it("covers the surface with ridges close together: a fair share raised, and a ridge crossed every two or three millimetres", () => {
    const n = 200;
    const v = samples(normalizeSurfaceTexture({ pattern: "wrinkle" }), n);
    const raised = v.filter((x) => x > 0.5).length / v.length;
    expect(raised).toBeGreaterThan(0.25);
    expect(raised).toBeLessThan(0.65);
    // Along every tenth row, how often the value climbs over a half: a ridge crossed.
    let crossings = 0;
    for (let j = 0; j < n; j += 10) for (let i = 1; i < n; i += 1) if (v[j * n + i - 1] <= 0.5 && v[j * n + i] > 0.5) crossings += 1;
    const perMm = crossings / ((n / 10) * (n - 1) * 0.1);
    expect(perMm).toBeGreaterThan(0.3);
    expect(perMm).toBeLessThan(0.6);
  });

  it("makes the ridges fuller with a larger width and lays them anew with another seed", () => {
    const share = (s: Partial<SurfaceTextureSettings>) => {
      const v = samples(normalizeSurfaceTexture({ pattern: "wrinkle", ...s }), 120);
      return v.filter((x) => x > 0.5).length / v.length;
    };
    expect(share({ width: 0.8 })).toBeGreaterThan(share({ width: 0.3 }) * 1.5);
    const one = samples(normalizeSurfaceTexture({ pattern: "wrinkle" }), 60);
    const two = samples(normalizeSurfaceTexture({ pattern: "wrinkle", seed: 2 }), 60);
    expect(one.filter((x, k) => Math.abs(x - two[k]) > 0.2).length).toBeGreaterThan(one.length / 5);
  });

  it("lies in space: a box's edge shows the same value from both faces, so no seam runs along it", () => {
    const s = normalizeSurfaceTexture({ pattern: "wrinkle" });
    const layout = layoutFor(s);
    for (let k = 0; k < 20; k += 1) {
      const y = -9 + k * 0.9, z = 1 + k * 0.85;
      expect(surfaceTextureValueAt(10, y, z, 1, 0, 0, s, layout)).toBeCloseTo(surfaceTextureValueAt(10, y, z, 0, 1, 0, s, layout), 9);
    }
  });

  it("asks for no projection: one left over from another pattern is laid as the body asks, the same grid as the default", () => {
    expect(normalizeSurfaceTexture({ pattern: "wrinkle", projection: "allRound" }).projection).toBe("auto");
    expect(normalizeSurfaceTexture({ pattern: "wrinkle", projection: "flat" }).projection).toBe("auto");
    const cup = cylinder(20, 30);
    const plain = applySurfaceTexture(cup, { pattern: "wrinkle" }, { maxTriangles: 250_000 });
    const leftOver = applySurfaceTexture(cup, { pattern: "wrinkle", projection: "allRound" }, { maxTriangles: 250_000 });
    expect(leftOver.stats.projection).toBe(plain.stats.projection);
    expect(leftOver.indices.length).toBe(plain.indices.length);
  }, 120_000);

  it("makes a closed body on a box, the ridges standing out no further than the depth", () => {
    const result = applySurfaceTexture(box(20, 20, 20), { pattern: "wrinkle" }, { maxTriangles: 250_000 });
    expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
    expect(result.stats.nothing).toBe(false);
    let hi = -Infinity;
    // Inside frame: x across, y up. The right face, away from its edges.
    for (let i = 0; i < result.vertices.length; i += 3) if (result.vertices[i] > 9 && Math.abs(result.vertices[i + 2]) < 8 && result.vertices[i + 1] > 2 && result.vertices[i + 1] < 18) hi = Math.max(hi, result.vertices[i]);
    expect(hi).toBeGreaterThan(10 + 0.3);
    expect(hi).toBeLessThan(10 + 0.4 + 1e-6);
  }, 120_000);

  it("is found in the command search under its English and German names", () => {
    expect(COMMAND_KEYWORDS.surfaceTexture).toContain("wrinkle");
    expect(COMMAND_KEYWORDS.surfaceTexture).toContain("runzellack");
  });
});
