import { describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  normalizeSurfaceTexture,
  surfaceTextureAsMade,
  surfaceTextureToChange,
  type SurfaceTextureResult,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { mergeNearlyFlat, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

type Vec3 = [number, number, number];
const SMALL = { maxTriangles: 200_000 };

/** A knob on the plate (inside frame, y up): a cylinder of radius `R` with a chamfer at both rims, `low` and `high` mm. */
function knob(R = 10, height = 6, low = 1, high = 1, segments = 64): number[] {
  const out: number[] = [];
  const rings: [number, number][] = [[R - low, 0], [R, low], [R, height - high], [R - high, height]];
  const at = (k: number, [r, y]: [number, number]): Vec3 => [r * Math.cos((2 * Math.PI * k) / segments), y, r * Math.sin((2 * Math.PI * k) / segments)];
  for (let k = 0; k < segments; k += 1) {
    for (let j = 0; j < rings.length - 1; j += 1) {
      const a = at(k, rings[j]), b = at(k, rings[j + 1]), c = at(k + 1, rings[j + 1]), d = at(k + 1, rings[j]);
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    out.push(0, 0, 0, ...at(k, rings[0]), ...at(k + 1, rings[0]));
    out.push(0, height, 0, ...at(k + 1, rings[3]), ...at(k, rings[3]));
  }
  return out;
}

/** The knob of PR #2758: knurling cut in, 2 mm apart, a smooth strip above and below. */
const KNURL: Partial<SurfaceTextureSettings> = { pattern: "knurl", spacing: 2, depth: 0.6, direction: "inward", fade: 1, margin: 0 };

function triangles(result: SurfaceTextureResult) {
  const at = (i: number): Vec3 => [result.vertices[i * 3], result.vertices[i * 3 + 1], result.vertices[i * 3 + 2]];
  return Array.from({ length: result.indices.length / 3 }, (_, t) => {
    const [a, b, c] = [0, 1, 2].map((k) => at(result.indices[t * 3 + k]));
    const u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    return { corners: [a, b, c], normal: n, area: Math.hypot(...n) / 2 };
  });
}

/** How the walls at the borders stand: the share of their area leaning more than `degrees` from the wall's own slope. */
function crooked(result: SurfaceTextureResult, from: number, to: number, settings: Partial<SurfaceTextureSettings>, degrees = 12) {
  const wall = 0.15;
  let all = 0, off = 0;
  for (const { corners, normal, area } of triangles(result)) {
    const inWall = (rim: number, way: number) => corners.every(([, y]) => (y - rim) * way > (settings.fade ?? 1) - wall - 0.01 && (y - rim) * way < (settings.fade ?? 1) + 0.01);
    if (!inWall(from, 1) && !inWall(to, -1)) continue;
    // What stays at the surface between two grooves is no wall.
    if (corners.every(([x, , z]) => Math.hypot(x, z) > 9.97)) continue;
    const lean = (Math.asin(Math.min(1, Math.abs(normal[1]) / (2 * area || 1))) * 180) / Math.PI;
    all += area;
    if (Math.abs(lean - (Math.atan2(settings.depth ?? 0.6, wall) * 180) / Math.PI) > degrees) off += area;
  }
  expect(all).toBeGreaterThan(1);
  return off / all;
}

const report = (result: SurfaceTextureResult) => surfaceMeshReport(result.indices, result.vertices.length / 3);

describe("a pattern cut in round a knob (PR #2758)", () => {
  it("ends in one flat wall at both rims, with nothing cut in beyond it", () => {
    for (const settings of [KNURL, { ...KNURL, pattern: "grooves", angle: 30 }, { ...KNURL, pattern: "honeycomb", spacing: 3 }] as Partial<SurfaceTextureSettings>[]) {
      const result = applySurfaceTexture(knob(), settings, SMALL);
      expect(report(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
      expect(crooked(result, 1, 5, settings), settings.pattern).toBeLessThan(0.1);
      // As made before, the wall came out in facets leaning every way.
      expect(crooked(applySurfaceTexture(knob(), { ...settings, asIn1217: true }, SMALL), 1, 5, settings), settings.pattern).toBeGreaterThan(0.2);
      let deep = 0;
      for (const { corners } of triangles(result)) for (const [x, y, z] of corners) {
        const r = Math.hypot(x, z);
        if (y > 1 && y < 5 && Math.min(y - 1, 5 - y) < 0.8) expect(r).toBeGreaterThan(9.93);
        if (y > 1.9 && y < 4.1) deep = Math.max(deep, 10 - r);
      }
      // Still as deep as asked for.
      expect(deep).toBeGreaterThan(0.57);
    }
  }, 60_000);

  it("knurls the upper half as the mirror image of the lower one, also with a chamfer at the top only", () => {
    // Leaning the same way up as down, the lines mirror wherever a row of their crossings lies: here right at the middle.
    const crossings = (settings: Partial<SurfaceTextureSettings>, low: number, high: number) => {
      const middle = (low + 7 - high) / 2;
      const places = new Set<number>();
      for (const { corners } of triangles(applySurfaceTexture(knob(10, 7, low, high), settings, SMALL))) for (const [x, y, z] of corners) {
        if (Math.hypot(x, z) < 9.45 && Math.abs(y - middle) < 0.03) places.add(Math.round((Math.atan2(z, x) * 180) / Math.PI));
      }
      return places.size;
    };
    for (const [low, high] of [[1, 1], [0.4, 2]]) {
      expect(crossings(KNURL, low, high), `${low} ${high}`).toBeGreaterThan(20);
      expect(crossings({ ...KNURL, asIn1217: true }, low, high), `${low} ${high}`).toBeLessThan(10);
    }
  }, 60_000);

  it("takes far fewer triangles, the body's own points all kept", () => {
    const body = knob();
    const result = applySurfaceTexture(body, KNURL, SMALL), before = applySurfaceTexture(body, { ...KNURL, asIn1217: true }, SMALL);
    expect(result.stats.triangles).toBeLessThan(0.7 * before.stats.triangles);
    const place = (list: ArrayLike<number>, i: number) => [0, 1, 2].map((k) => Math.round(list[i + k] * 1e4) + 0).join();
    const used = new Set(Array.from(result.indices, (i) => place(result.vertices, i * 3)));
    for (let i = 0; i < body.length; i += 3) if (Math.hypot(body[i], body[i + 2]) > 1e-6) expect(used.has(place(body, i))).toBe(true);
    expect(report(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
  }, 60_000);

  it("holds with no fade, a frame, a shallow or deep cut, another profile and across the seam", () => {
    for (const change of [{ fade: 0 }, { margin: 0.5, fade: 0.5 }, { depth: 0.1 }, { depth: 1.5 }, { profile: "flat" }, { profile: "round", detail: "fine" }, { width: 1 }, { zoneFrom: 30, zoneTo: 70 }, { spacing: 0.8 }, { patternPart: true }, { faces: ["top"] }] as Partial<SurfaceTextureSettings>[]) {
      const result = applySurfaceTexture(knob(), { ...KNURL, ...change }, SMALL);
      expect(report(result), JSON.stringify(change)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
      expect(result.stats.nothing).toBe(false);
    }
  }, 60_000);

  it("stays closed with a height band of no height", () => {
    for (const pattern of ["knurl", "grooves", "honeycomb", "cells"] as const) {
      const result = applySurfaceTexture(knob(10, 20), { ...KNURL, pattern, zoneFrom: 50, zoneTo: 50 }, SMALL);
      expect(report(result), pattern).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    }
  }, 60_000);

  it("ends at the ends of a height band in a straight line, not in the steps of its triangles", () => {
    const band = (settings: Partial<SurfaceTextureSettings>) => {
      let low = Infinity, high = -Infinity, off = 0;
      const seen = new Set<string>();
      for (const { corners } of triangles(applySurfaceTexture(knob(10, 20), { ...KNURL, fade: 0.3, zoneFrom: 25, zoneTo: 60, ...settings }, SMALL))) for (const [x, y, z] of corners) {
        if (y < 1.1 || y > 18.9 || Math.hypot(x, z) > 9.9) continue;
        [low, high] = [Math.min(low, y), Math.max(high, y)];
        // At the wall's top, a fade's width inside the band, the lines are cut in full.
        if (Math.abs(y - 5.3) < 0.03 && Math.hypot(x, z) < 9.5) seen.add(`${x.toFixed(3)} ${z.toFixed(3)}`);
        off = Math.max(off, y < 5.12 || y > 11.88 ? 10 - Math.hypot(x, z) : 0);
      }
      return { low, high, off, full: seen.size };
    };
    const { low, high, off, full } = band({});
    expect(low).toBeGreaterThan(5.1);
    expect(high).toBeLessThan(11.9);
    expect(off).toBe(0);
    expect(full).toBeGreaterThan(15);
  }, 60_000);

  it("keeps the look of a design saved before where its texture is laid on again unasked", () => {
    const saved = { ...normalizeSurfaceTexture(KNURL) } as Partial<SurfaceTextureSettings>;
    delete saved.asIn1217;
    const again = surfaceTextureAsMade(saved as SurfaceTextureSettings);
    expect([again.knurlLines, again.easedRunOut, again.asIn1213, again.asIn1217]).toEqual([false, false, false, true]);
    expect(surfaceTextureAsMade(normalizeSurfaceTexture(KNURL)).asIn1217).toBe(false);
    // Changed or copied it is made as a new one is.
    expect(surfaceTextureToChange(again).asIn1217).toBe(false);
  });
});

describe("points on a nearly flat piece", () => {
  it("are merged away within the distance given, those that stay left alone and the mesh closed", () => {
    // A box, its top a grid that waves by a few thousandths of a millimetre and has one real bump.
    const N = 12;
    const vertices: number[] = [], indices: number[] = [];
    const id = (i: number, j: number) => j * (N + 1) + i;
    for (let j = 0; j <= N; j += 1) for (let i = 0; i <= N; i += 1) {
      const inside = i > 0 && i < N && j > 0 && j < N;
      vertices.push(i, j, i === 6 && j === 6 ? 1 : inside ? 0.002 * Math.sin(i * 3 + j * 5) : 0);
    }
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) indices.push(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1));
    const under = vertices.length / 3;
    vertices.push(N / 2, N / 2, -5);
    for (let k = 0; k < N; k += 1) indices.push(id(k + 1, 0), id(k, 0), under, id(N, k + 1), id(N, k), under, id(k, N), id(k + 1, N), under, id(0, k), id(0, k + 1), under);
    const all = Uint32Array.from(indices);
    const kept = id(3, 3);
    const { indices: fewer } = mergeNearlyFlat(vertices, all, (i) => i === kept, 0.02);
    expect(fewer.length).toBeLessThan(0.6 * all.length);
    expect(surfaceMeshReport(fewer, vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    const used = new Set(fewer);
    expect([used.has(kept), used.has(id(6, 6)), used.has(under)]).toEqual([true, true, true]);
    // Nothing nearly flat: nothing changes.
    expect(mergeNearlyFlat(vertices, all, () => true, 0.02).indices).toBe(all);
  });
});
