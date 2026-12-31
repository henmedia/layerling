// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  insideToScreenPositions,
  makeSurfaceTextureLayout,
  normalizeSurfaceTexture,
  surfaceTextureAsMade,
  surfaceTexturePositions,
  surfaceTextureToChange,
  surfaceTextureValueAt,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { forgetSurfaceTexture, surfaceTextureStart } from "@/lib/surfaceTextureMemory";
import { prepareSurfaceBase, surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { ROOF_CONE_KINDS } from "@/lib/surfaceTextureRoof";
import { analyzeTriangleSoup } from "@/lib/svgImport";

/**
 * A roof on a cone (Discussion #3127): every course gets as many pieces as fit where it lies, for the coverings whose
 * courses need not line up. A roof saved before the setting was there, and every other shape, stay as they were.
 */

type Vec3 = [number, number, number];

/** A body turned round the upright axis (inside frame, y up) through [radius, height] from the bottom up; `oval`: how much wider along x. */
function turned(outline: [number, number][], oval = 1, segments = 96): number[] {
  const out: number[] = [];
  const at = ([r, h]: [number, number], k: number): Vec3 => {
    const a = (2 * Math.PI * (k % segments)) / segments;
    return [oval * r * Math.cos(a), h, r * Math.sin(a)];
  };
  const rings: [number, number][] = [[0, outline[0][1]], ...outline, [0, outline[outline.length - 1][1]]];
  for (let k = 0; k < segments; k += 1) {
    for (let i = 0; i + 1 < rings.length; i += 1) {
      const [p, q] = [rings[i], rings[i + 1]];
      if (p[0] > 0) out.push(...at(p, k), ...at(q, k), ...at(p, k + 1));
      if (q[0] > 0) out.push(...at(p, k + 1), ...at(q, k), ...at(q, k + 1));
    }
  }
  return out;
}

const P = 3;
const R = 20;
const H = 20;
const CONE = turned([[R, 0], [0, H]]);

/** How many joints there are in course `j` of a round cone from radius `r0` at the bottom to `r1` at height `h`. */
function joints(input: number[], given: Partial<SurfaceTextureSettings>, j: number, [r0, r1, h] = [R, 0, H]) {
  const s = normalizeSurfaceTexture({ pattern: "roof", projection: "cylinder", spacing: P, roofGap: 0.4, ...given });
  const layout = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(input)), s);
  const slope = Math.hypot(r0 - r1, h);
  const up = (j + 0.6) * P;
  const [r, z, across, nz] = [r0 + ((r1 - r0) * up) / slope, (up * h) / slope, h / slope, (r0 - r1) / slope];
  const steps = 14_400;
  // A shingle's joint is shallower than the others'; a thin shake's grain is not much higher than theirs.
  const deep = s.roofType === "shingles" ? 0.5 : 0.42;
  const low = Array.from({ length: steps }, (_, k) => {
    const a = (2 * Math.PI * (k + 0.5)) / steps;
    return surfaceTextureValueAt(r * Math.cos(a), r * Math.sin(a), z, across * Math.cos(a), across * Math.sin(a), nz, s, layout) < deep;
  });
  return low.filter((is, k) => is && !low[(k + steps - 1) % steps]).length;
}

const fits = (radius: number, width: number) => Math.round((2 * Math.PI * radius) / width);

function same(a: number[], given: Partial<SurfaceTextureSettings>) {
  const [on, off] = [true, false].map((roofPerCourse) => surfaceTexturePositions(applySurfaceTexture(a, { pattern: "roof", spacing: 6, detail: "coarse", ...given, roofPerCourse })));
  return on.length === off.length && on.every((value, i) => value === off[i]);
}

describe("a roof on a cone", () => {
  it.each([["shingles", 2], ["shakes", 1], ["slate", 1.1], ["beaver", 0.9]] as const)("gives every course of %s as many pieces as fit there, and leaves the tip plain", (roofType, width) => {
    const slope = Math.hypot(R, H);
    const courses = [0, 2, 4, 5];
    expect(courses.map((j) => joints(CONE, { roofType }, j))).toEqual(courses.map((j) => fits(R * (1 - ((j + 0.5) * P) / slope), width * P)));
    // Off, the number is the same in every course.
    expect(new Set(courses.map((j) => joints(CONE, { roofType, roofPerCourse: false }, j))).size).toBe(1);
    // The course whose upper end is narrower than a piece, and the ones above it.
    expect(joints(CONE, { roofType }, 8)).toBe(0);
  });

  it("does so on a cone cut off, and on one standing on its tip", () => {
    for (const [r0, r1] of [[20, 8], [8, 20]]) {
      const input = turned([[r0, 0], [r1, H]]);
      const slope = Math.hypot(r0 - r1, H);
      for (const j of [0, 3, 6]) expect(joints(input, { roofType: "slate" }, j, [r0, r1, H])).toBe(fits(r0 + ((r1 - r0) * (j + 0.5) * P) / slope, 1.1 * P));
    }
  });

  it("does not let the joints of many courses run into one line", () => {
    // Up the middle of every piece of the second course: how many courses in a row have a joint there.
    const s = normalizeSurfaceTexture({ pattern: "roof", projection: "cylinder", spacing: 1, roofGap: 0.3, roofType: "slate" });
    const layout = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(CONE)), s);
    const slope = Math.hypot(R, H);
    let longest = 0;
    for (let k = 0; k < 3600; k += 1) {
      const a = (2 * Math.PI * (k + 0.5)) / 3600;
      let row = 0;
      for (let j = 0; j < 22; j += 1) {
        const up = j + 0.6;
        const r = R * (1 - up / slope);
        row = surfaceTextureValueAt(r * Math.cos(a), r * Math.sin(a), (up * H) / slope, Math.SQRT1_2 * Math.cos(a), Math.SQRT1_2 * Math.sin(a), Math.SQRT1_2, s, layout) < 0.42 ? row + 1 : 0;
        longest = Math.max(longest, row);
      }
    }
    expect(longest).toBeLessThan(6);
  });

  it("goes round an oval and a low cone too, asked for or automatic", () => {
    for (const input of [turned([[R, 0], [0, H]], 1.7), turned([[R, 0], [0, 9]])]) {
      const [auto, round] = (["auto", "cylinder"] as const).map((projection) => applySurfaceTexture(input, { pattern: "roof", roofType: "slate", spacing: 6, detail: "coarse", projection }));
      expect(auto.stats.projection).toBe("cylinder");
      expect(surfaceTexturePositions(auto)).toEqual(surfaceTexturePositions(round));
      expect(same(input, { roofType: "slate", projection: "cylinder" })).toBe(false);
    }
  }, 60_000);

  it("leaves other shapes and coverings as they were", () => {
    const dome = turned(Array.from({ length: 13 }, (_, i): [number, number] => [R * Math.cos((i * Math.PI) / 24), R * Math.sin((i * Math.PI) / 24)]));
    const flared = turned([[R, 0], [12, 4], [0, 24]]);
    const wall = turned([[12, 0], [12, 20]]);
    // An imported wall is rarely upright to the last bit.
    const nearlyWall = turned([[12, 0], [11.99999, 20]]);
    for (const input of [dome, flared, wall, nearlyWall]) for (const projection of ["auto", "cylinder"] as const) expect(same(input, { roofType: "slate", projection })).toBe(true);
    // A hexagonal tower's roof: six slopes, each by itself.
    expect(same(turned([[R, 0], [0, H]], 1, 6), { roofType: "slate" })).toBe(true);
    for (const roofType of ["tiles", "sTile", "metal"] as const) {
      expect(ROOF_CONE_KINDS).not.toContain(roofType);
      for (const oval of [1, 1.7]) expect(same(turned([[R, 0], [0, H]], oval), { roofType })).toBe(true);
    }
  }, 60_000);

  it("makes a closed body, raised and cut in", () => {
    for (const roofType of ROOF_CONE_KINDS) {
      for (const direction of ["outward", "inward"] as const) {
        const result = applySurfaceTexture(CONE, { pattern: "roof", roofType, spacing: P, direction, detail: "coarse" });
        expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toMatchObject({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
        expect(analyzeTriangleSoup(surfaceTexturePositions(result))).toMatchObject({ boundaryEdges: 0, nonManifoldEdges: 0, degenerateTriangles: 0 });
      }
    }
  }, 60_000);
});

describe("a roof saved before the setting was there", () => {
  afterEach(() => {
    forgetSurfaceTexture();
    window.localStorage.clear();
  });
  const { roofPerCourse: _, ...before } = normalizeSurfaceTexture({ pattern: "roof", roofType: "slate" });

  it("keeps the same number in every course, laid again or changed; a new one does not", () => {
    expect(surfaceTextureAsMade(before as SurfaceTextureSettings).roofPerCourse).toBe(false);
    expect(surfaceTextureToChange(before).roofPerCourse).toBe(false);
    expect(surfaceTextureToChange({ ...before, depth: 0.7 }).roofPerCourse).toBe(false);
    expect(surfaceTextureToChange({ ...before, roofPerCourse: true }).roofPerCourse).toBe(true);
    expect(normalizeSurfaceTexture({ pattern: "roof" }).roofPerCourse).toBe(true);
    // Bricks saved then and made a roof now are a new roof.
    const { roofPerCourse: __, ...bricks } = normalizeSurfaceTexture({ pattern: "bricks" });
    expect(surfaceTextureToChange(bricks).roofPerCourse).toBe(true);
  });

  it("as the default for new textures lays a new roof the new way", () => {
    window.localStorage.setItem("layerling.editor.surfaceTextureDefault", JSON.stringify(before));
    expect(surfaceTextureStart()).toMatchObject({ pattern: "roof", roofType: "slate", roofPerCourse: true });
  });
});
