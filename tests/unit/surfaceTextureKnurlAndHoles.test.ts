import { describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  normalizeSurfaceTexture,
  surfaceTextureAsMade,
  surfaceTextureToChange,
  type SurfaceTextureResult,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { portableSurfaceTexture } from "@/lib/surfaceTextureMemory";

type Vec3 = [number, number, number];
const SMALL = { maxTriangles: 200_000 };

/**
 * A tube standing on the plate (inside frame, y up), its wall open where `gone(angle in degrees, height)` says so: built of
 * blocks of the wall, each with a face wherever no block lies beside it, so every window has its own sides.
 */
function tubeWithWindow(outer: number, inner: number, height: number, gone: (degrees: number, y: number) => boolean, segments = 72, rings = 12): number[] {
  const out: number[] = [];
  const at = (r: number, k: number, j: number): Vec3 => {
    const a = (2 * Math.PI * k) / segments;
    return [r * Math.cos(a), (height * j) / rings, r * Math.sin(a)];
  };
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  const solid = (k: number, j: number) => j >= 0 && j < rings && !gone(((((k + segments) % segments) + 0.5) * 360) / segments, ((j + 0.5) * height) / rings);
  for (let k = 0; k < segments; k += 1) {
    for (let j = 0; j < rings; j += 1) {
      if (!solid(k, j)) continue;
      quad(at(outer, k, j), at(outer, k, j + 1), at(outer, k + 1, j + 1), at(outer, k + 1, j));
      quad(at(inner, k, j), at(inner, k + 1, j), at(inner, k + 1, j + 1), at(inner, k, j + 1));
      if (!solid(k, j + 1)) quad(at(inner, k, j + 1), at(inner, k + 1, j + 1), at(outer, k + 1, j + 1), at(outer, k, j + 1));
      if (!solid(k, j - 1)) quad(at(inner, k, j), at(outer, k, j), at(outer, k + 1, j), at(inner, k + 1, j));
      if (!solid(k + 1, j)) quad(at(inner, k + 1, j), at(outer, k + 1, j), at(outer, k + 1, j + 1), at(inner, k + 1, j + 1));
      if (!solid(k - 1, j)) quad(at(inner, k, j), at(inner, k, j + 1), at(outer, k, j + 1), at(outer, k, j));
    }
  }
  return out;
}

function points(result: SurfaceTextureResult) {
  const used = new Set<number>(Array.from(result.indices));
  return Array.from(used, (i) => {
    const [x, y, z] = [result.vertices[i * 3], result.vertices[i * 3 + 1], result.vertices[i * 3 + 2]];
    return { r: Math.hypot(x, z), y, degrees: ((Math.atan2(z, x) * 180) / Math.PI + 360) % 360 };
  });
}

function expectClosed(result: SurfaceTextureResult) {
  const report = surfaceMeshReport(result.indices, result.vertices.length / 3);
  expect(report.openEdges).toBe(0);
}

/** How far the inner wall's points lie off its radius at most, away from its rims; `where` picks the way round. */
function innerOff(result: SurfaceTextureResult, inner: number, height: number, where: (degrees: number) => boolean = () => true) {
  return Math.max(...points(result).filter((p) => p.r < inner + 0.9 && p.y > 0.01 && p.y < height - 0.01 && where(p.degrees)).map((p) => Math.abs(p.r - inner)));
}

describe("a pattern on the outside of a hollow body with a hole in its side (issue #3020)", () => {
  const window = (degrees: number, y: number) => (degrees < 20 || degrees > 340) && y > 4 && y < 20;
  // Beside an opening as wide as given: its own sides reach from the inner wall to the outer one.
  const beside = (wide: number) => (degrees: number) => degrees > wide / 2 + 3 && degrees < 357 - wide / 2;

  it("leaves the inner wall across from the hole smooth", () => {
    const body = tubeWithWindow(12, 9.9, 24, window);
    for (const direction of ["inward", "outward", "both"] as const) {
      const result = applySurfaceTexture(body, { pattern: "knurl", direction }, SMALL);
      expectClosed(result);
      expect(innerOff(result, 9.9, 24, beside(40))).toBeLessThan(0.02);
      // The outside has its pattern all round, behind the smooth stretch as well.
      const behind = points(result).filter((p) => p.r > 11 && p.y > 6 && p.y < 18 && Math.abs(p.degrees - 180) < 20).map((p) => p.r);
      expect(Math.max(...behind) - Math.min(...behind)).toBeGreaterThan(0.4);
    }
  }, 60_000);

  it("holds for other patterns and for a tube open from top to bottom", () => {
    expect(innerOff(applySurfaceTexture(tubeWithWindow(12, 9.9, 24, window), { pattern: "honeycomb", spacing: 5 }, SMALL), 9.9, 24, beside(40))).toBeLessThan(0.02);
    for (const wide of [40, 120]) {
      const open = tubeWithWindow(12, 9.9, 24, (degrees) => degrees < wide / 2 || degrees > 360 - wide / 2);
      const result = applySurfaceTexture(open, { pattern: "knurl" }, SMALL);
      expectClosed(result);
      expect(innerOff(result, 9.9, 24, beside(wide))).toBeLessThan(0.02);
    }
  }, 60_000);

  it("gives the inner wall the pattern there too when the inner walls alone are asked for", () => {
    const result = applySurfaceTexture(tubeWithWindow(12, 9.9, 24, window), { pattern: "knurl", inside: true, outside: false, direction: "outward" }, SMALL);
    expectClosed(result);
    // Raised, the inner wall comes towards the middle: right across from the hole too, not only above and below it.
    const across = points(result).filter((p) => p.r < 10.5 && p.y > 8 && p.y < 16 && Math.abs(p.degrees - 180) < 10).map((p) => p.r);
    expect(9.9 - Math.min(...across)).toBeGreaterThan(0.4);
    const outside = points(result).filter((p) => p.r > 11 && p.y > 0.01 && p.y < 23.99).map((p) => p.r);
    expect(Math.min(...outside)).toBeGreaterThan(12 * Math.cos(Math.PI / 72) - 0.02);
    expect(Math.max(...outside)).toBeLessThan(12.02);
  }, 60_000);

  it("still takes a half tube's hollow for an outside: nothing stands across from it", () => {
    const half = tubeWithWindow(12, 9.9, 24, (degrees) => degrees < 90 || degrees > 270);
    expect(innerOff(applySurfaceTexture(half, { pattern: "knurl" }, SMALL), 9.9, 24, (degrees) => Math.abs(degrees - 180) < 30)).toBeGreaterThan(0.3);
  }, 60_000);
});

describe("knurling raises its diamonds whichever way it goes (issue #3019)", () => {
  const R = 12, H = 24;
  const solid = () => tubeWithWindow(R, 4, H, () => false);
  /** The share of the wall lying near the top of the relief and near its bottom, by the area of the triangles. */
  const shares = (settings: Partial<SurfaceTextureSettings>) => {
    const result = applySurfaceTexture(solid(), { pattern: "knurl", width: 0.4, depth: 0.6, ...settings }, SMALL);
    expectClosed(result);
    const v = result.vertices, I = result.indices;
    const wall: { r: number; area: number }[] = [];
    for (let t = 0; t < I.length; t += 3) {
      const p = [0, 1, 2].map((k) => [v[I[t + k] * 3], v[I[t + k] * 3 + 1], v[I[t + k] * 3 + 2]]);
      const middle = [0, 1, 2].map((e) => (p[0][e] + p[1][e] + p[2][e]) / 3);
      const r = Math.hypot(middle[0], middle[2]);
      if (r < 10 || middle[1] < 5 || middle[1] > H - 5) continue;
      const a = [0, 1, 2].map((e) => p[1][e] - p[0][e]), b = [0, 1, 2].map((e) => p[2][e] - p[0][e]);
      wall.push({ r, area: Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2 });
    }
    const low = wall.reduce((best, w) => Math.min(best, w.r), Infinity), high = wall.reduce((best, w) => Math.max(best, w.r), 0);
    const whole = wall.reduce((sum, w) => sum + w.area, 0);
    const near = (r: number) => wall.filter((w) => Math.abs(w.r - r) < 0.15 * (high - low)).reduce((sum, w) => sum + w.area, 0) / whole;
    return { low, high, top: near(high), bottom: near(low) };
  };

  it("has wide diamonds on top and narrow lines below, inward, outward and centred", () => {
    for (const direction of ["inward", "outward", "both"] as const) {
      const { low, high, top, bottom } = shares({ direction });
      expect(top).toBeGreaterThan(2 * bottom);
      // It lies where the direction says: under the wall, over it, or half and half.
      const middle = { inward: R - 0.3, outward: R + 0.3, both: R }[direction];
      expect((low + high) / 2).toBeGreaterThan(middle - 0.08);
      expect((low + high) / 2).toBeLessThan(middle + 0.08);
    }
  }, 60_000);

  it("keeps the raised lines of a design saved before, when its texture is laid on again unasked", () => {
    const saved = { ...normalizeSurfaceTexture({ pattern: "knurl", direction: "outward", width: 0.4, depth: 0.6 }) } as Partial<SurfaceTextureSettings>;
    delete saved.knurlLines;
    const again = surfaceTextureAsMade(saved as SurfaceTextureSettings);
    const before = shares(again);
    expect(before.bottom).toBeGreaterThan(2 * before.top);
    // Laid on a second time it stays so; a texture made now has its diamonds raised and keeps them.
    expect(surfaceTextureAsMade(normalizeSurfaceTexture(again)).knurlLines).toBe(true);
    expect(surfaceTextureAsMade(normalizeSurfaceTexture({ pattern: "knurl", direction: "outward" })).knurlLines).toBe(false);
  }, 60_000);

  it("drops the old look when the texture is changed, copied or kept as the default", () => {
    const old = normalizeSurfaceTexture({ pattern: "knurl", direction: "outward", knurlLines: true });
    expect(old.knurlLines).toBe(true);
    expect(surfaceTextureToChange(old).knurlLines).toBe(false);
    expect(portableSurfaceTexture(old).knurlLines).toBe(false);
  });
});
