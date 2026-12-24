import { describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  insideToScreenPositions,
  makeSurfaceTextureLayout,
  normalizeSurfaceTexture,
  SURFACE_TEXTURE_PATTERNS,
  SURFACE_TEXTURE_ROOF_TYPES,
  surfaceTexturePositions,
  surfaceTextureValueAt,
  type SurfaceTextureResult,
} from "@/lib/surfaceTexture";
import { roofFit, roofValue } from "@/lib/surfaceTextureRoof";
import { prepareSurfaceBase, surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { analyzeTriangleSoup } from "@/lib/svgImport";

/**
 * Roof coverings for model buildings (Discussion #2333): shingles, shakes, slate, pantiles, beaver tails and a metal
 * roof, laid in courses from the eave up the slope of every face.
 */

type Vec3 = [number, number, number];

/**
 * A gable roof standing on the plate, inside frame (y up): a prism along x, `w` long, `d` deep at the eaves and `h`
 * high at the ridge, faces wound outward.
 */
function gable(w: number, d: number, h: number): number[] {
  const [x0, x1] = [-w / 2, w / 2];
  const p: Vec3[] = [[x0, 0, -d / 2], [x0, 0, d / 2], [x0, h, 0], [x1, 0, -d / 2], [x1, 0, d / 2], [x1, h, 0]];
  const faces = [[0, 1, 2], [3, 5, 4], [0, 5, 3], [0, 2, 5], [1, 5, 2], [1, 4, 5], [0, 4, 1], [0, 3, 4]];
  return faces.flatMap((face) => face.flatMap((i) => p[i]));
}

/** A closed cone standing on the plate (inside frame, y up): a tower's roof. */
function cone(radius: number, height: number, segments = 96): number[] {
  const out: number[] = [];
  const at = (k: number): Vec3 => {
    const a = (2 * Math.PI * k) / segments;
    return [radius * Math.cos(a), 0, radius * Math.sin(a)];
  };
  for (let k = 0; k < segments; k += 1) {
    out.push(...at(k), 0, height, 0, ...at(k + 1));
    out.push(0, 0, 0, ...at(k + 1), ...at(k));
  }
  return out;
}

function volume(positions: ArrayLike<number>) {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k]);
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
}

/** Closed, every edge between two faces of opposite ways, and no triangles of no area. */
function expectClosed(body: Pick<SurfaceTextureResult, "vertices" | "indices">) {
  expect(surfaceMeshReport(body.indices, body.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  const soup = analyzeTriangleSoup(surfaceTexturePositions(body));
  expect(soup.boundaryEdges).toBe(0);
  expect(soup.nonManifoldEdges).toBe(0);
  expect(soup.degenerateTriangles).toBe(0);
  expect(volume(surfaceTexturePositions(body))).toBeGreaterThan(0);
}

/**
 * The roof's value on the two slopes of a 45-degree gable roof (screen frame: x along the ridge, z up), `up` mm up the
 * slope from the eave and `along` mm along it; `side` -1 the slope facing -y, 1 the one facing +y.
 */
function onGable(settings: Record<string, unknown>) {
  const [w, d, h] = [40, 30, 15];
  const s = normalizeSurfaceTexture({ pattern: "roof", projection: "allRound", ...settings });
  const layout = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(gable(w, d, h))), s);
  const c = Math.SQRT1_2;
  const at = (side: number, along: number, up: number) => surfaceTextureValueAt(along, side * (d / 2 - up * c), up * c, 0, side * c, c, s, layout);
  return { s, layout, at };
}

describe("roof", () => {
  it("knows its settings, starts standing out at model-building sizes, and keeps them within their limits", () => {
    expect(SURFACE_TEXTURE_PATTERNS).toContain("roof");
    expect(SURFACE_TEXTURE_ROOF_TYPES).toEqual(["shingles", "shakes", "slate", "tiles", "sTile", "beaver", "metal"]);
    expect(normalizeSurfaceTexture({ pattern: "roof" })).toMatchObject({ spacing: 2.5, depth: 0.5, direction: "outward", keepEdges: false, topFree: 10, roofType: "shingles", roofWidth: 0, roofGap: 0.3 });
    expect(normalizeSurfaceTexture({ pattern: "roof", roofType: "thatch", roofWidth: -1, roofGap: 9 })).toMatchObject({ roofType: "shingles", roofWidth: 0, roofGap: 5 });
    expect(normalizeSurfaceTexture({ pattern: "roof", roofType: "beaver", roofWidth: "4", topFree: 30 })).toMatchObject({ roofType: "beaver", roofWidth: 4, topFree: 30 });
  });

  it("lays the courses from the eave up both slopes of a gable roof, the thick butt at the bottom of each", () => {
    const { at } = onGable({ spacing: 3, roofType: "slate", roofGap: 0 });
    for (const side of [-1, 1]) {
      for (const course of [0, 1, 3]) {
        const up = course * 3;
        // Just above the course's line the butt stands out most; just under the next one the piece is thinnest.
        const butt = at(side, 0.7, up + 0.05);
        const top = at(side, 0.7, up + 2.95);
        expect(butt).toBeGreaterThan(top + 0.15);
        // The step from one course's top to the next one's butt, at the line between them.
        expect(at(side, 0.7, up + 3.05)).toBeGreaterThan(at(side, 0.7, up + 2.95) + 0.15);
      }
    }
  });

  it("puts every other course of shingles half a tab along, with a slit between the tabs", () => {
    const { at } = onGable({ spacing: 3, roofType: "shingles", roofGap: 0.4 });
    const W = 6;
    // In course 0 the joints lie at multiples of W, in course 1 half a tab along.
    expect(at(-1, W, 1)).toBeLessThan(at(-1, W + 1, 1) - 0.2);
    expect(at(-1, W, 4)).toBeCloseTo(at(-1, W + 1, 4), 1);
    expect(at(-1, W / 2, 4)).toBeLessThan(at(-1, W / 2 + 1, 4) - 0.2);
    // No slit, no dip.
    const closed = onGable({ spacing: 3, roofType: "shingles", roofGap: 0 }).at;
    expect(closed(-1, W, 1)).toBeCloseTo(closed(-1, W + 1, 1), 9);
  });

  it("rounds a beaver tail's lower end: at its sides the course below shows, in its middle the butt reaches the line", () => {
    const P = 3;
    const W = roofFit("beaver", P, 0, null).W;
    const middle = roofValue("beaver", W / 2, 0.05, P, W, 0, 0, 1);
    const side = roofValue("beaver", 0.08 * W, 0.05, P, W, 0, 0, 1);
    expect(middle).toBeGreaterThan(0.95);
    // At its side, just above the line, the piece of the course below shows near its top: lower.
    expect(side).toBeLessThan(middle - 0.2);
  });

  it("waves pantiles across each tile, the courses in line, and stands metal seams out of flat panels", () => {
    const P = 3;
    const W = roofFit("tiles", P, 0, null).W;
    const tile = (u: number, v: number) => roofValue("tiles", u, v, P, W, 0.3, 0, 1);
    expect(tile(W / 2, 1)).toBeGreaterThan(tile(0.05 * W, 1) + 0.4);
    expect(tile(W / 2, 1)).toBeCloseTo(tile(W / 2, 4), 9);
    const metal = (u: number) => roofValue("metal", u, 7, P, 6, 0, 0, 1);
    expect(metal(0)).toBeCloseTo(1, 9);
    expect(metal(6)).toBeCloseTo(1, 9);
    expect(metal(1)).toBeLessThan(0.3);
    expect(metal(2)).toBeGreaterThan(metal(1));
    // The same all the way up.
    expect(roofValue("metal", 1, 0.5, P, 6, 0, 0, 1)).toBeCloseTo(metal(1), 9);
  });

  it("shapes an S-tile with a wide hollow and a narrow roll over the next one, the rolls in line (Discussion #3022)", () => {
    const P = 4;
    const W = roofFit("sTile", P, 5, null).W;
    const tile = (t: number, v: number) => roofValue("sTile", t * W, v, P, W, 0.3, 0, 1);
    expect(tile(0.8, 1)).toBeGreaterThan(tile(0.3, 1) + 0.5);
    // Its edge stands above the tile it lies on, and its butt above the course below.
    expect(tile(0.999, 1)).toBeGreaterThan(tile(1.001, 1) + 0.15);
    expect(tile(0.8, 0.001)).toBeCloseTo(1, 2);
    expect(tile(0.8, 4.001)).toBeGreaterThan(tile(0.8, 3.999) + 0.3);
    for (const t of [0.1, 0.5, 0.9]) expect(tile(t, 1)).toBeCloseTo(tile(t, 5), 9);
  });

  it.each(["coarse", "medium", "fine"])("cuts S-tiles along their edges, so they are clean at %s detail", (detail) => {
    const [w, d, h] = [40, 30, 15];
    const depth = 1.2, P = 4, W = 5;
    const result = applySurfaceTexture(gable(w, d, h), { pattern: "roof", roofType: "sTile", spacing: P, roofWidth: W, depth, detail });
    expectClosed(result);
    // On the slope facing front every point stands as high as the tile there, away from the ridge, the eave and the ends.
    const c = Math.SQRT1_2;
    const { vertices: v } = result;
    const used = new Set(result.indices);
    let points = 0, butts = 0;
    for (const i of used) {
      const [x, y, z] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
      const out = (z - d / 2) * c + y * c;
      const up = (d / 2 - z) * c + y * c;
      if (z < 2 || Math.abs(x) > w / 2 - 3 || up < P || up > (d / 2) / c - P || out < -1e-6) continue;
      points += 1;
      // The slope's way along runs the other way round than x on one of the two sides.
      const value = Math.min(...[x, -x].flatMap((u) => [-1e-4, 1e-4].flatMap((du) => [-1e-4, 1e-4].map((dv) => Math.abs(roofValue("sTile", u + du, up + dv, P, W, 0, 0, 1) - out / depth)))));
      expect(value).toBeLessThan(0.01);
      const share = up / P - Math.round(up / P);
      if (Math.abs(share) < 0.01) butts += 1;
    }
    expect(points).toBeGreaterThan(300);
    expect(butts).toBeGreaterThan(points / 3);
  }, 60_000);

  it("cuts S-tiles round a cone too, and on a hipped roof, with fewer triangles than a refined covering", () => {
    const hip: Vec3[] = [[-20, 0, -14], [-20, 0, 14], [20, 0, 14], [20, 0, -14], [-8, 11, 0], [8, 11, 0]];
    const hipped = [[0, 1, 4], [1, 2, 5], [1, 5, 4], [2, 3, 5], [3, 0, 4], [3, 4, 5], [0, 2, 1], [0, 3, 2]].flatMap((face) => face.flatMap((i) => hip[i]));
    for (const input of [hipped, cone(12, 16, 64)]) {
      const result = applySurfaceTexture(input, { pattern: "roof", roofType: "sTile", spacing: 3, depth: 0.8 });
      expectClosed(result);
      expect(volume(surfaceTexturePositions(result))).toBeGreaterThan(volume(input));
      // Refined, a covering takes several times as many.
      expect(result.indices.length / 3).toBeLessThan(applySurfaceTexture(input, { pattern: "roof", roofType: "beaver", spacing: 3, depth: 0.8 }).indices.length / 3);
    }
  }, 60_000);

  it("lays shakes and slates out anew with another seed, and the same with the same one", () => {
    const a = onGable({ spacing: 3, roofType: "shakes", seed: 1 }).at;
    const b = onGable({ spacing: 3, roofType: "shakes", seed: 2 }).at;
    const again = onGable({ spacing: 3, roofType: "shakes", seed: 1 }).at;
    let differ = 0;
    for (let u = -15; u < 15; u += 0.37) {
      if (Math.abs(a(-1, u, 4.2) - b(-1, u, 4.2)) > 1e-6) differ += 1;
      expect(again(-1, u, 4.2)).toBe(a(-1, u, 4.2));
    }
    expect(differ).toBeGreaterThan(10);
  });

  it("is the same shape cut into the body", () => {
    const out = onGable({ spacing: 3 }).at;
    const cut = onGable({ spacing: 3, direction: "inward" }).at;
    for (const up of [0.1, 1.3, 2.9, 4.4]) expect(cut(1, 2.2, up)).toBeCloseTo(1 - out(1, 2.2, up), 9);
  });

  it("fits a whole number of pieces round a tower's cone roof, with no seam", () => {
    const { W, count } = roofFit("slate", 3, 0, 2 * Math.PI * 20);
    expect(count).toBe(Math.round((2 * Math.PI * 20) / 3.3));
    expect(W * count).toBeCloseTo(2 * Math.PI * 20, 9);
    const C = W * count;
    for (const u of [0.4, 1.7, 2.9]) for (const v of [1, 5.5]) expect(roofValue("slate", u + C, v, 3, W, 0.3, count, 4)).toBeCloseTo(roofValue("slate", u, v, 3, W, 0.3, count, 4), 9);
    const shakes = roofFit("shakes", 3, 0, 2 * Math.PI * 20);
    for (const u of [0.4, 1.7, 2.9]) expect(roofValue("shakes", u + shakes.W * shakes.count, 4, 3, shakes.W, 0.3, shakes.count, 4)).toBeCloseTo(roofValue("shakes", u, 4, 3, shakes.W, 0.3, shakes.count, 4), 9);
  });

  it("makes a closed body for every covering on a gable roof and on a cone, standing out by the depth", () => {
    const input = gable(24, 20, 10);
    for (const roofType of SURFACE_TEXTURE_ROOF_TYPES) {
      const result = applySurfaceTexture(input, { pattern: "roof", roofType, spacing: 3, detail: "coarse" });
      expectClosed(result);
      expect(volume(surfaceTexturePositions(result))).toBeGreaterThan(volume(input));
    }
    const tower = applySurfaceTexture(cone(12, 16, 64), { pattern: "roof", roofType: "slate", spacing: 2.5, detail: "coarse" });
    expectClosed(tower);
    expect(volume(surfaceTexturePositions(tower))).toBeGreaterThan(volume(cone(12, 16, 64)));
  }, 120_000);

  it("does not cut S-shaped tiles that are too small, or more of them than the triangles allow", () => {
    const small = applySurfaceTexture(gable(10, 8, 4), { pattern: "roof", roofType: "sTile", spacing: 2.5, roofWidth: 0.1, detail: "coarse" }, { maxTriangles: 20_000 });
    expectClosed(small);
    expect(small.indices.length / 3).toBeLessThan(22_000);
    const many = applySurfaceTexture(gable(40, 30, 15), { pattern: "roof", roofType: "sTile", spacing: 1, detail: "medium" }, { maxTriangles: 10_000 });
    expectClosed(many);
    expect(many.indices.length / 3).toBeLessThan(12_000);
  }, 60_000);
});
