import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { applySurfaceTexture, insideToScreenPositions, makeSurfaceTextureLayout, normalizeSurfaceTexture, surfaceTextureValueAt, SURFACE_TEXTURE_EVEN_PATTERNS, SURFACE_TEXTURE_PATTERNS, SURFACE_TEXTURE_PROJECTIONS, type SurfaceTextureLayout, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { prepareSurfaceBase } from "@/lib/surfaceTextureMesh";
import { SURFACE_TEXTURE_LABELS } from "@/lib/surfaceTextureShape";
import { nearestSite, surfaceSites } from "@/lib/surfaceTextureSites";

/*
 * A pattern laid evenly (projection "even"): round an axis a ball's pattern is squeezed towards the top - one turn there
 * is a fraction of the turn round the middle - and meets at the pole in a star. Laid evenly, points are spread over the
 * surface itself and the cells, bumps, dents or hills lie round them: as large at the top as round the middle.
 * Checked on a ball of 45 mm standing on the plate, through the value the texture lays (0 the surface, 1 its full
 * depth) and through the mesh it makes.
 */

type Vec3 = [number, number, number];

const R = 22.5;

/** A ball standing on the plate (inside frame, y up), or stretched to an egg. */
function ball(radius = R, segments = 64, rings = 32, tall = 1): number[] {
  const out: number[] = [];
  const at = (k: number, j: number): Vec3 => {
    const a = (2 * Math.PI * k) / segments, b = (Math.PI * j) / rings;
    return [radius * Math.sin(b) * Math.cos(a), tall * (radius - radius * Math.cos(b)), radius * Math.sin(b) * Math.sin(a)];
  };
  for (let k = 0; k < segments; k += 1) {
    for (let j = 0; j < rings; j += 1) {
      const [a, b, c, d] = [at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1)];
      if (j > 0) out.push(...a, ...d, ...b);
      if (j < rings - 1) out.push(...b, ...d, ...c);
    }
  }
  return out;
}

/** A thin plate lying flat: two large faces 1 mm apart. */
function plate(w: number, d: number, h: number, n: number): number[] {
  const out: number[] = [];
  const quad = (a: Vec3, b: Vec3, c: Vec3, e: Vec3) => out.push(...a, ...b, ...c, ...a, ...c, ...e);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const x0 = (i / n - 0.5) * w, x1 = ((i + 1) / n - 0.5) * w, z0 = (j / n - 0.5) * d, z1 = ((j + 1) / n - 0.5) * d;
      quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]);
      quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]);
    }
  }
  quad([-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2]);
  quad([w / 2, 0, -d / 2], [-w / 2, 0, -d / 2], [-w / 2, h, -d / 2], [w / 2, h, -d / 2]);
  quad([w / 2, 0, d / 2], [w / 2, 0, -d / 2], [w / 2, h, -d / 2], [w / 2, h, d / 2]);
  quad([-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [-w / 2, h, d / 2], [-w / 2, h, -d / 2]);
  return out;
}

/** The settings and where the pattern lies on the ball, the pattern reaching its top and bottom. */
function onBall(settings: Record<string, unknown>) {
  const s = normalizeSurfaceTexture({ topFree: 0, bottomFree: 0, spacing: 6, ...settings });
  return { s, layout: makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(ball())), s) };
}

/** The value on the ball (screen frame: z up, its middle R above the plate) `polar` from the top, `around` round the axis. */
function valueAt(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, polar: number, around: number) {
  const d = [Math.sin(polar) * Math.cos(around), Math.sin(polar) * Math.sin(around), Math.cos(polar)];
  return surfaceTextureValueAt(R * d[0], R * d[1], R + R * d[2], d[0], d[1], d[2], s, layout);
}

/** How often per mm the pattern changes between high and low along the circle `polarDeg` from the top. */
function changesPerMm(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, polarDeg: number) {
  const polar = (polarDeg * Math.PI) / 180, r = R * Math.sin(polar), length = 2 * Math.PI * r;
  let changes = 0;
  let last = valueAt(s, layout, polar, 0) > 0.5;
  for (let l = 0.02; l <= length; l += 0.02) {
    const now = valueAt(s, layout, polar, l / r) > 0.5;
    if (now !== last) changes += 1;
    last = now;
  }
  return changes / length;
}

const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;

/** Near the top (15 to 25 degrees from it) against round the middle: 1 when the pattern is as large there. */
function topToMiddle(settings: Record<string, unknown>) {
  const { s, layout } = onBall(settings);
  return mean([15, 20, 25].map((polar) => changesPerMm(s, layout, polar))) / mean([80, 90, 100].map((polar) => changesPerMm(s, layout, polar)));
}

/** For every point the distance to its nearest other one, and how many lie within 1.35 times that. */
function neighbours(points: Float64Array, count: number) {
  const nearest: number[] = [], within: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const distances: number[] = [];
    for (let j = 0; j < count; j += 1) if (j !== i) distances.push(Math.hypot(points[i * 3] - points[j * 3], points[i * 3 + 1] - points[j * 3 + 1], points[i * 3 + 2] - points[j * 3 + 2]));
    const least = Math.min(...distances);
    nearest.push(least);
    within.push(distances.filter((distance) => distance < 1.35 * least).length);
  }
  return { nearest, within };
}

/** Every edge of a closed mesh belongs to two triangles, once each way. */
function openEdges(indices: ArrayLike<number>) {
  const seen = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      seen.set(`${a}>${b}`, (seen.get(`${a}>${b}`) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [key, n] of seen) {
    const [a, b] = key.split(">");
    if (n !== 1 || seen.get(`${b}>${a}`) !== 1) open += 1;
  }
  return open;
}

describe("a pattern laid evenly", () => {
  it("is a way of its own to lay a pattern on, with a name and a hint, for the patterns without a direction", () => {
    expect(SURFACE_TEXTURE_PROJECTIONS).toContain("even");
    expect(SURFACE_TEXTURE_LABELS.projection.even).toBe("surfaceTexture.even");
    expect(SURFACE_TEXTURE_LABELS.projectionHint.even).toBe("surfaceTexture.evenHint");
    expect([...SURFACE_TEXTURE_EVEN_PATTERNS]).toEqual(["honeycomb", "bumps", "cells", "hammered", "topographic"]);
    for (const pattern of SURFACE_TEXTURE_EVEN_PATTERNS) expect(normalizeSurfaceTexture({ pattern, projection: "even" }).projection).toBe("even");
  });

  it("is not for a pattern with a direction: that one is laid as the body asks", () => {
    for (const pattern of SURFACE_TEXTURE_PATTERNS) {
      // Tufting has styles of both kinds (see surfaceTextureTuftedBall.test.ts).
      if (SURFACE_TEXTURE_EVEN_PATTERNS.includes(pattern) || pattern === "tufted") continue;
      expect(normalizeSurfaceTexture({ pattern, projection: "even" }).projection, pattern).toBe("auto");
    }
    expect(normalizeSurfaceTexture({ pattern: "cells" }).projection).toBe("auto");
    expect(applySurfaceTexture(ball(R, 32, 16), { pattern: "grooves" }, { preview: true }).stats.projection).toBe("cylinder");
  });

  it("keeps cells, a honeycomb, dents and contour lines as large at a ball's top as round its middle", () => {
    for (const pattern of ["cells", "honeycomb", "hammered", "topographic"] as const) {
      // Round the axis the top's circle crosses as many cells as the middle's, on a fraction of its length.
      expect(topToMiddle({ pattern, projection: "cylinder" }), `${pattern} round the axis`).toBeGreaterThan(2.5);
      const even = topToMiddle({ pattern, projection: "even" });
      expect(even, `${pattern} laid evenly`).toBeGreaterThan(0.6);
      expect(even, `${pattern} laid evenly`).toBeLessThan(1.6);
    }
  });

  it("lays a honeycomb on a ball as on a football: nearly every cell among six others, all about one size", () => {
    const { layout } = onBall({ pattern: "honeycomb", projection: "even" });
    const sites = layout.sites!;
    const { nearest, within } = neighbours(sites.points, sites.count);
    expect(Math.min(...nearest) / Math.max(...nearest)).toBeGreaterThan(0.7);
    expect(within.filter((n) => n === 6).length / sites.count).toBeGreaterThan(0.85);
    expect(Math.max(...within)).toBeLessThanOrEqual(6);
    // The spacing as made: a whole number of cells covers the ball, within an eighth of what was asked.
    const area = 4 * Math.PI * R * R;
    expect(layout.cell).toBeCloseTo(Math.sqrt(area / sites.count / (Math.sqrt(3) / 2)), 1);
    expect(Math.abs(layout.cell - 6) / 6).toBeLessThan(0.125);
  });

  it("puts bumps round the same points whatever rows were chosen, each a round bump with its middle highest", () => {
    const staggered = onBall({ pattern: "bumps", projection: "even", bumpGrid: "staggered" });
    const straight = onBall({ pattern: "bumps", projection: "even", bumpGrid: "straight" });
    const { s, layout } = staggered;
    const sites = layout.sites!;
    expect(Array.from(straight.layout.sites!.points)).toEqual(Array.from(sites.points));
    const half = (layout.cell / 2) * s.width;
    for (let i = 0; i < sites.count; i += 7) {
      const [x, y, z] = [sites.points[i * 3], sites.points[i * 3 + 1], sites.points[i * 3 + 2]];
      const n = [sites.normals[i * 3], sites.normals[i * 3 + 1], sites.normals[i * 3 + 2]];
      expect(surfaceTextureValueAt(x, y, z, n[0], n[1], n[2], s, layout)).toBeCloseTo(1, 6);
      // Two directions across the surface: the bump is as high the same way out from its middle, and gone at its rim.
      const u = Math.abs(n[2]) < 0.9 ? [n[1], -n[0], 0] : [0, n[2], -n[1]];
      const ul = Math.hypot(u[0], u[1], u[2]);
      const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const wl = Math.hypot(w[0], w[1], w[2]);
      const out = (dir: number[], l: number, by: number) => surfaceTextureValueAt(x + (by * dir[0]) / l, y + (by * dir[1]) / l, z + (by * dir[2]) / l, n[0], n[1], n[2], s, layout);
      expect(out(u, ul, half / 2)).toBeCloseTo(out(w, wl, half / 2), 6);
      expect(out(u, ul, half / 2)).toBeGreaterThan(0.5);
      expect(out(u, ul, half * 1.01)).toBe(0);
    }
  });

  it("lays the same pattern again for the same seed, and another for another", () => {
    for (const pattern of ["cells", "hammered", "topographic"] as const) {
      const a = onBall({ pattern, projection: "even", seed: 3 });
      const b = onBall({ pattern, projection: "even", seed: 3 });
      const c = onBall({ pattern, projection: "even", seed: 4 });
      const row = (at: { s: SurfaceTextureSettings; layout: SurfaceTextureLayout }) => Array.from({ length: 400 }, (_, k) => valueAt(at.s, at.layout, 1.1, k / 60));
      expect(row(a)).toEqual(row(b));
      expect(row(a)).not.toEqual(row(c));
    }
  });

  it("draws the contour lines of a land in space: no points to lie round, lines that run on without a break", () => {
    const { s, layout } = onBall({ pattern: "topographic", projection: "even" });
    expect(layout.sites ?? null).toBeNull();
    // Along a circle the value never jumps: a line's flank is a slope, and where the land turns there is no step.
    let last = valueAt(s, layout, 0.6, 0);
    let high = 0;
    for (let k = 1; k <= 20000; k += 1) {
      const now = valueAt(s, layout, 0.6, (k / 20000) * 2 * Math.PI);
      expect(Math.abs(now - last)).toBeLessThan(0.05);
      if (now > 0.5) high += 1;
      last = now;
    }
    // Lines, not a face: raised over a share of the way round, about the width asked for.
    expect(high / 20000).toBeGreaterThan(0.05);
    expect(high / 20000).toBeLessThan(0.6);
  });
});

describe("a pattern laid evenly, for an assistant", () => {
  type Tool = { name: string; inputSchema: { properties: Record<string, { enum?: string[]; description?: string }> } };

  it("is one of the ways the texture tool names, with what it is for and what does not count for it", () => {
    const { projection } = (tools as Tool[]).find((entry) => entry.name === "layerling_texture_surface")!.inputSchema.properties;
    expect(projection.enum).toEqual([...SURFACE_TEXTURE_PROJECTIONS]);
    for (const word of ["even", ...SURFACE_TEXTURE_EVEN_PATTERNS, "counts as auto", "axis", "bumpGrid", "topFree 0", "texture.spacing", "domed"]) expect(projection.description).toContain(word);
  });

  it("is in the skill, with the top to free for it", () => {
    expect(readFileSync("docs/skills/layerling-mcp-skill/SKILL.md", "utf8")).toContain("`projection: \"even\"` with `topFree: 0`");
  });
});

describe("the points a pattern laid evenly lies round", () => {
  const mesh = prepareSurfaceBase(insideToScreenPositions(ball()));
  const options = { area: 36, seed: 1, relax: 0, reach: 6, neighbours: 18, maxSites: 60000 };

  it("are as many as cells of the area asked fit on the surface, none close to another", () => {
    const sites = surfaceSites(mesh, options);
    const wanted = (4 * Math.PI * R * R) / 36;
    expect(Math.abs(sites.count - wanted) / wanted).toBeLessThan(0.05);
    // As made, a point's share of the surface (the ball is a little smaller as a mesh than as a ball).
    expect(sites.area * sites.count).toBeGreaterThan(0.98 * 4 * Math.PI * R * R);
    expect(sites.area * sites.count).toBeLessThan(4 * Math.PI * R * R);
    const { nearest } = neighbours(sites.points, sites.count);
    expect(Math.min(...nearest)).toBeGreaterThan(0.6 * Math.sqrt(sites.area));
    // And on the surface itself, each with the way it faces.
    for (let i = 0; i < sites.count; i += 1) {
      const from = Math.hypot(sites.points[i * 3], sites.points[i * 3 + 1], sites.points[i * 3 + 2] - R);
      expect(from).toBeGreaterThan(R * 0.995);
      expect(from).toBeLessThanOrEqual(R * 1.0001);
      expect((sites.points[i * 3] * sites.normals[i * 3] + sites.points[i * 3 + 1] * sites.normals[i * 3 + 1] + (sites.points[i * 3 + 2] - R) * sites.normals[i * 3 + 2]) / from).toBeGreaterThan(0.99);
    }
  });

  it("are spread evenly: the top's share of them is the top's share of the surface", () => {
    const sites = surfaceSites(mesh, { ...options, area: 9 });
    // A cap reaching 37 degrees from the top is a tenth of a ball's surface, the band 5.7 degrees either side of the middle too.
    let top = 0, middle = 0;
    for (let i = 0; i < sites.count; i += 1) {
      const up = (sites.points[i * 3 + 2] - R) / R;
      if (up > 0.8) top += 1;
      if (Math.abs(up) < 0.1) middle += 1;
    }
    expect(top / sites.count).toBeGreaterThan(0.08);
    expect(top / sites.count).toBeLessThan(0.12);
    expect(middle / sites.count).toBeGreaterThan(0.08);
    expect(middle / sites.count).toBeLessThan(0.12);
  });

  it("are the same again for the same seed, and others for another", () => {
    const a = surfaceSites(mesh, options), b = surfaceSites(mesh, options), c = surfaceSites(mesh, { ...options, seed: 2 });
    expect(Array.from(a.points)).toEqual(Array.from(b.points));
    expect(Array.from(a.points)).not.toEqual(Array.from(c.points));
  });

  it("are never more than the most allowed, however fine the spacing", () => {
    const sites = surfaceSites(mesh, { ...options, area: 0.01, maxSites: 500 });
    expect(sites.count).toBeLessThanOrEqual(500);
    expect(sites.count).toBeGreaterThan(400);
    expect(sites.area).toBeGreaterThan(10);
  });

  it("keep a thin wall's two sides apart: a place takes the nearest point on its own side", () => {
    const thin = prepareSurfaceBase(insideToScreenPositions(plate(40, 40, 1, 8)));
    const sites = surfaceSites(thin, { ...options, area: 16, reach: 4, neighbours: 12 });
    let tops = 0, bottoms = 0;
    for (let i = 0; i < sites.count; i += 1) {
      if (sites.normals[i * 3 + 2] > 0.9) tops += 1;
      if (sites.normals[i * 3 + 2] < -0.9) bottoms += 1;
    }
    expect(tops).toBeGreaterThan(60);
    expect(bottoms).toBeGreaterThan(60);
    for (let k = 0; k < 200; k += 1) {
      const x = -18 + ((k * 7) % 36), y = -18 + ((k * 13) % 36);
      const above = nearestSite(sites, x, y, 1, 0, 0, 1, 16);
      const below = nearestSite(sites, x, y, 0, 0, 0, -1, 16);
      expect(sites.normals[above * 3 + 2]).toBeGreaterThan(0.9);
      expect(sites.normals[below * 3 + 2]).toBeLessThan(-0.9);
    }
  });
});

describe("a ball textured evenly", () => {
  /** How far every point of the result lies from the ball's middle (inside frame: the ball stands on y = 0). */
  const radii = (vertices: ArrayLike<number>) => Array.from({ length: vertices.length / 3 }, (_, i) => Math.hypot(vertices[i * 3], vertices[i * 3 + 1] - R, vertices[i * 3 + 2]));

  it("is a closed body with the pattern up to its top, for each of the five patterns", () => {
    for (const pattern of SURFACE_TEXTURE_EVEN_PATTERNS) {
      const result = applySurfaceTexture(ball(), { pattern, projection: "even", topFree: 0, bottomFree: 0, spacing: 6, direction: "inward", depth: 0.6 });
      expect(result.stats.projection, pattern).toBe("even");
      expect(result.stats.limited, pattern).toBe(false);
      expect(result.stats.nothing, pattern).toBe(false);
      expect(result.stats.around, pattern).toBeNull();
      expect(Math.abs(result.stats.spacing - 6) / 6, pattern).toBeLessThan(0.125);
      expect(openEdges(result.indices), pattern).toBe(0);
      const from = radii(result.vertices);
      // Sunk in: nothing stands out of the ball, nothing lies deeper than the depth (the ball's facets lie up to
      // 0.06 mm inside it as they are).
      expect(from.reduce((most, value) => Math.max(most, value), 0), pattern).toBeLessThan(R + 1e-6);
      expect(from.reduce((least, value) => Math.min(least, value), R), pattern).toBeGreaterThan(R - 0.6 - 0.06);
      // And the pattern is there within 12 degrees of the top (round the axis that is a star of slivers; smooth it is not).
      let sunkAtTop = 0;
      for (let i = 0; i < from.length; i += 1) if (result.vertices[i * 3 + 1] - R > R * Math.cos((12 * Math.PI) / 180) && from[i] < R - 0.2) sunkAtTop += 1;
      expect(sunkAtTop, pattern).toBeGreaterThan(5);
    }
  }, 120_000);

  it("cuts the cells' joints cleanly: many points lie exactly on a joint's edge, as far from the border as the joint is wide", () => {
    const settings = { pattern: "cells", projection: "even", topFree: 0, bottomFree: 0, spacing: 6, direction: "inward", depth: 0.6 };
    const result = applySurfaceTexture(ball(), settings);
    const { s, layout } = onBall(settings);
    const sites = layout.sites!;
    const half = (layout.cell / 2) * s.width;
    const screen = insideToScreenPositions(result.vertices);
    const P = sites.points;
    let onEdge = 0;
    for (let i = 0; i < screen.length; i += 3) {
      // A point on the joint's edge has not moved, and the border to the next cell is `half` away from it: halfway
      // between the two nearest points.
      let a = -1, b = -1, da = Infinity, db = Infinity;
      for (let k = 0; k < sites.count; k += 1) {
        const d = (screen[i] - P[k * 3]) ** 2 + (screen[i + 1] - P[k * 3 + 1]) ** 2 + (screen[i + 2] - P[k * 3 + 2]) ** 2;
        if (d < da) [b, db, a, da] = [a, da, k, d];
        else if (d < db) [b, db] = [k, d];
      }
      const between = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
      if (Math.abs((db - da) / (2 * between) - half) < 1e-6) onEdge += 1;
    }
    expect(onEdge).toBeGreaterThan(1500);
  }, 120_000);

  it("cuts round every bump's rim: a ring of points exactly on it, none of them moved", () => {
    const settings = { pattern: "bumps", projection: "even", topFree: 0, bottomFree: 0, spacing: 6, direction: "inward", depth: 0.6 };
    const result = applySurfaceTexture(ball(), settings);
    const { s, layout } = onBall(settings);
    expect(s.profile).toBe("dome");
    const sites = layout.sites!;
    const half = (layout.cell / 2) * s.width;
    const screen = insideToScreenPositions(result.vertices);
    const onRim = new Uint16Array(sites.count);
    for (let i = 0; i < screen.length; i += 3) {
      const [x, y, z] = [screen[i], screen[i + 1], screen[i + 2]];
      const from = Math.hypot(x, y, z - R);
      const a = nearestSite(sites, x, y, z, x / from, y / from, (z - R) / from, 4 * sites.size);
      if (a >= 0 && Math.abs(Math.hypot(x - sites.points[a * 3], y - sites.points[a * 3 + 1], z - sites.points[a * 3 + 2]) - half) < 1e-6) onRim[a] += 1;
    }
    expect(Math.min(...onRim)).toBeGreaterThanOrEqual(8);
  }, 120_000);

  it("makes the same body again from the same settings", () => {
    const settings = { pattern: "hammered", projection: "even", topFree: 0, spacing: 6 };
    const a = applySurfaceTexture(ball(R, 32, 16), settings, { preview: true }), b = applySurfaceTexture(ball(R, 32, 16), settings, { preview: true });
    expect(Array.from(a.vertices)).toEqual(Array.from(b.vertices));
    expect(Array.from(a.indices)).toEqual(Array.from(b.indices));
  }, 120_000);

  it("covers an egg too, as a closed body, with cells about the size asked", () => {
    const result = applySurfaceTexture(ball(15, 48, 24, 1.6), { pattern: "honeycomb", projection: "even", topFree: 0, bottomFree: 0, spacing: 5 });
    expect(result.stats.projection).toBe("even");
    expect(openEdges(result.indices)).toBe(0);
    expect(Math.abs(result.stats.spacing - 5) / 5).toBeLessThan(0.125);
  }, 120_000);

  it("leaves the top smooth when asked, without shifting the pattern below it", () => {
    const settings = { pattern: "cells", projection: "even", bottomFree: 0, spacing: 6, direction: "inward", depth: 0.6 };
    const free = applySurfaceTexture(ball(), { ...settings, topFree: 30 });
    const from = radii(free.vertices);
    for (let i = 0; i < from.length; i += 1) if (free.vertices[i * 3 + 1] - R > R * Math.cos((20 * Math.PI) / 180)) expect(from[i]).toBeCloseTo(R, 6);
    // The cells lie where they lay with the top textured: the points do not depend on where the pattern shows.
    const a = onBall({ ...settings, topFree: 30 }), b = onBall({ ...settings, topFree: 0 });
    expect(Array.from(a.layout.sites!.points)).toEqual(Array.from(b.layout.sites!.points));
  }, 120_000);
});

describe("more cells asked for than a body takes", () => {
  it("still finds each point's neighbours, though they lie further apart than asked", () => {
    const base = prepareSurfaceBase(insideToScreenPositions(ball()));
    const sites = surfaceSites(base, { area: 0.25, seed: 1, relax: 0, reach: 0.5, neighbours: 1.5, maxSites: 200 });
    expect(sites.count).toBe(200);
    for (let s = 0; s < sites.count; s += 1) expect(sites.nearStart[s + 1] - sites.nearStart[s]).toBeGreaterThan(3);
  });
});

describe("automatic projection on domed round bodies", () => {
  /** A closed body of revolution around y (inside frame, y up), from a profile of [r, y] pairs bottom to top. */
  function lathe(profile: [number, number][], segments = 32): number[] {
    const out: number[] = [];
    const ring = (k: number, r: number, y: number): Vec3 => {
      const a = (2 * Math.PI * k) / segments;
      return [r * Math.cos(a), y, r * Math.sin(a)];
    };
    for (let j = 0; j < profile.length - 1; j += 1) {
      const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
      for (let k = 0; k < segments; k += 1) {
        const a = ring(k, r0, y0), b = ring(k + 1, r0, y0), c = ring(k + 1, r1, y1), d = ring(k, r1, y1);
        if (r0 > 1e-6) out.push(...a, ...d, ...b);
        if (r1 > 1e-6) out.push(...b, ...d, ...c);
      }
    }
    return out;
  }

  function halfSphere(radius = 20, segments = 32, rings = 16): number[] {
    const p: [number, number][] = [[0, 0], [radius, 0]];
    for (let j = 1; j <= rings; j += 1) {
      const t = (Math.PI / 2) * (j / rings);
      p.push([radius * Math.cos(t), radius * Math.sin(t)]);
    }
    return lathe(p, segments);
  }

  function paraboloid(radius = 20, height = 25, segments = 32, rings = 16): number[] {
    const p: [number, number][] = [[0, 0], [radius, 0]];
    for (let j = 1; j <= rings; j += 1) {
      const u = 1 - j / rings;
      p.push([radius * u, height * (1 - u * u)]);
    }
    return lathe(p, segments);
  }

  function capsule(radius = 12, bodyHeight = 20, segments = 32, rings = 12): number[] {
    const p: [number, number][] = [];
    for (let j = 0; j <= rings; j += 1) {
      const t = -Math.PI / 2 + (Math.PI / 2) * (j / rings);
      p.push([radius * Math.cos(t), radius + radius * Math.sin(t)]);
    }
    for (let j = 0; j <= rings; j += 1) {
      const t = (Math.PI / 2) * (j / rings);
      p.push([radius * Math.cos(t), radius + bodyHeight + radius * Math.sin(t)]);
    }
    return lathe(p, segments);
  }

  function cylinder(radius = 15, height = 30, segments = 32): number[] {
    return lathe([[0, 0], [radius, 0], [radius, height], [0, height]], segments);
  }

  function tube(outer = 18, inner = 12, height = 30, segments = 32): number[] {
    return lathe([[inner, 0], [outer, 0], [outer, height], [inner, height], [inner, 0]], segments);
  }

  function cone(radius = 18, height = 30, segments = 32): number[] {
    return lathe([[0, 0], [radius, 0], [0, height]], segments);
  }

  function frustum(bottom = 18, top = 8, height = 30, segments = 32): number[] {
    return lathe([[0, 0], [bottom, 0], [top, height], [0, height]], segments);
  }

  function torus(major = 20, minor = 6, segments = 32, steps = 16): number[] {
    const p: [number, number][] = [];
    for (let j = 0; j <= steps; j += 1) {
      const t = (2 * Math.PI * j) / steps;
      p.push([major + minor * Math.cos(t), minor + minor * Math.sin(t)]);
    }
    return lathe(p, segments);
  }

  function resolved(positions: number[], settings: Record<string, unknown>) {
    const s = normalizeSurfaceTexture({ projection: "auto", spacing: 6, ...settings });
    const layoutProj = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(positions)), s).projection;
    const applyProj = applySurfaceTexture(positions, s, { preview: true }).stats.projection;
    expect(layoutProj).toBe(applyProj);
    return applyProj;
  }

  it("chooses even for direction-free patterns on a sphere, half sphere, ellipsoid, paraboloid and capsule", () => {
    for (const pattern of SURFACE_TEXTURE_EVEN_PATTERNS) {
      expect(resolved(ball(R, 32, 16), { pattern }), `sphere/${pattern}`).toBe("even");
    }
    expect(resolved(halfSphere(), { pattern: "bumps" }), "halfSphere").toBe("even");
    expect(resolved(ball(15, 32, 16, 1.8), { pattern: "bumps" }), "ellipsoid").toBe("even");
    expect(resolved(paraboloid(), { pattern: "bumps" }), "paraboloid").toBe("even");
    expect(resolved(capsule(), { pattern: "bumps" }), "capsule").toBe("even");
  }, 60_000);

  it("keeps cylinder/allRound on flat-ended, hollow, pointed or angular bodies, and for directional patterns on a sphere", () => {
    expect(resolved(cylinder(), { pattern: "bumps" }), "cylinder").toBe("cylinder");
    expect(resolved(tube(), { pattern: "bumps" }), "tube").toBe("cylinder");
    expect(resolved(cone(), { pattern: "bumps" }), "cone").toBe("cylinder");
    expect(resolved(frustum(), { pattern: "bumps" }), "frustum").toBe("cylinder");
    expect(resolved(torus(), { pattern: "bumps" }), "torus").toBe("cylinder");
    expect(resolved(plate(30, 30, 30, 4), { pattern: "bumps" }), "box").toBe("cylinder");
    expect(resolved(ball(R, 32, 16), { pattern: "grooves" }), "sphere/grooves").toBe("cylinder");
    expect(resolved(ball(R, 32, 16), { pattern: "knurl" }), "sphere/knurl").toBe("cylinder");
  }, 30_000);

  it("matches explicit even projection including topFree behaviour", () => {
    const mesh = ball(R, 32, 16);
    const autoRes = applySurfaceTexture(mesh, { pattern: "bumps", projection: "auto", topFree: 30, bottomFree: 0, spacing: 6 }, { preview: true });
    const evenRes = applySurfaceTexture(mesh, { pattern: "bumps", projection: "even", topFree: 30, bottomFree: 0, spacing: 6 }, { preview: true });
    expect(autoRes.stats.projection).toBe("even");
    expect(Array.from(autoRes.vertices)).toEqual(Array.from(evenRes.vertices));
    expect(Array.from(autoRes.indices)).toEqual(Array.from(evenRes.indices));
  });
});
