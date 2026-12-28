import { describe, expect, it } from "vitest";
import { applySurfaceTexture } from "@/lib/surfaceTexture";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";

type Vec3 = [number, number, number];

/** A rounded rectangle `w` by `d` round the middle, its corners of radius `r` in `n` steps each, counterclockwise in (x, z). */
function outline(w: number, d: number, r: number, n: number): [number, number][] {
  const points: [number, number][] = [];
  const corners: Vec3[] = [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 90], [-w / 2 + r, -d / 2 + r, 180], [w / 2 - r, -d / 2 + r, 270]];
  for (const [cx, cz, start] of corners) {
    for (let k = 0; k <= n; k += 1) {
      const a = ((start + (90 * k) / n) * Math.PI) / 180;
      points.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
    }
  }
  return points;
}

/**
 * An open box with rounded corners standing on the plate (inside frame, y up), as BigToyBox's in Discussion #2281: `w`
 * wide, `d` deep and `h` high, its corners of radius `r`, walls and floor `t` thick.
 */
function roundedBox(w: number, d: number, h: number, r: number, t: number, n = 12): number[] {
  const out: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3) => out.push(...a, ...b, ...c);
  const outer = outline(w, d, r, n), inner = outline(w - 2 * t, d - 2 * t, r - t, n);
  for (let i = 0; i < outer.length; i += 1) {
    const j = (i + 1) % outer.length;
    const [o0, o1, i0, i1] = [outer[i], outer[j], inner[i], inner[j]];
    tri([o0[0], 0, o0[1]], [o1[0], 0, o1[1]], [o1[0], h, o1[1]]);
    tri([o0[0], 0, o0[1]], [o1[0], h, o1[1]], [o0[0], h, o0[1]]);
    tri([i0[0], t, i0[1]], [i1[0], h, i1[1]], [i1[0], t, i1[1]]);
    tri([i0[0], t, i0[1]], [i0[0], h, i0[1]], [i1[0], h, i1[1]]);
    tri([o0[0], h, o0[1]], [i1[0], h, i1[1]], [i0[0], h, i0[1]]);
    tri([o0[0], h, o0[1]], [o1[0], h, o1[1]], [i1[0], h, i1[1]]);
    tri([0, t, 0], [i1[0], t, i1[1]], [i0[0], t, i0[1]]);
    tri([0, 0, 0], [o0[0], 0, o0[1]], [o1[0], 0, o1[1]]);
  }
  // Wound outward: with a negative volume every triangle is turned round.
  let volume = 0;
  for (let k = 0; k < out.length; k += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = out.slice(k, k + 9);
    volume += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (volume < 0) for (let k = 0; k < out.length; k += 9) for (let q = 0; q < 3; q += 1) [out[k + 3 + q], out[k + 6 + q]] = [out[k + 6 + q], out[k + 3 + q]];
  return out;
}

const W = 80, D = 50, H = 40;
const box = roundedBox(W, D, H, 8, 2);

describe("surface texture on a box with rounded corners (Discussion #2281)", () => {
  it("ends honeycomb pressed in at a straight border under the top rim", () => {
    const result = applySurfaceTexture(box, { pattern: "honeycomb", depth: 1, fade: 1 });
    expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
    const v = result.vertices;
    const used = new Set(result.indices);
    let above = 0, deep = 0;
    for (const i of used) {
      const [x, y, z] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
      // The front of the long wall's outside, away from the corners.
      if (Math.abs(x) > 25 || z < D / 2 - 2) continue;
      if (y > H - 0.83) {
        // Above the border's wall (it begins 0.85 mm under the rim, give or take what a cut snaps) nothing moves:
        // before, the row of cells the rim cuts faded out over the grid's triangles there, in broken pieces.
        expect(z, `${x}, ${y}`).toBeCloseTo(D / 2, 6);
        above += 1;
      } else if (y < H - 3 && z < D / 2 - 0.5) deep += 1;
    }
    // Smooth, that strip needs few points (PR #2758).
    expect(above).toBeGreaterThan(5);
    expect(deep).toBeGreaterThan(100);
  }, 120_000);

  /**
   * Every triangle on the long wall's outside that touches a joint between two rows of a weave lies in a band along it
   * no higher than `share` of a row: before, the points of the grid near a joint each sloped down to it on their own,
   * and the joints came out as a sawtooth.
   */
  function expectStraightJoints(result: ReturnType<typeof applySurfaceTexture>, share: number) {
    expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
    const v = result.vertices, I = result.indices;
    const rowH = rowHeight();
    let touching = 0;
    for (let t = 0; t < I.length; t += 3) {
      const corners = [I[t], I[t + 1], I[t + 2]];
      if (corners.some((i) => Math.abs(v[i * 3]) > 25 || v[i * 3 + 2] < D / 2 - 0.01)) continue;
      const ys = corners.map((i) => v[i * 3 + 1]);
      if (!ys.some((y) => Math.abs(y / rowH - Math.round(y / rowH)) * rowH < 1e-4 && y > 1 && y < H - 1)) continue;
      touching += 1;
      expect(Math.max(...ys) - Math.min(...ys), `${ys}`).toBeLessThan(share * rowH);
    }
    expect(touching).toBeGreaterThan(100);
  }

  /** A weave's rows' height: two thirds of the spacing as fitted round the box, an even number of stakes round its outline. */
  function rowHeight() {
    const ring = outline(W, D, 8, 12);
    const length = ring.reduce((sum, p, k) => sum + Math.hypot(ring[(k + 1) % ring.length][0] - p[0], ring[(k + 1) % ring.length][1] - p[1]), 0);
    return (2 / 3) * (length / (2 * Math.round(length / 20)));
  }

  const weave = { pattern: "weave", spacing: 10, depth: 1.6, width: 0.6, profile: "round", direction: "outward" };

  it("keeps a weave's joints straight on the long walls", () => {
    expectStraightJoints(applySurfaceTexture(box, weave), 0.02);
  }, 120_000);

  it("still cuts a weave along its rows when all its cuts would go beyond the triangle budget", () => {
    // Before, the cuts were all left out over the budget (a large box), and the stakes and joints came out in teeth over
    // the grid: hardly a point lay on a joint.
    const result = applySurfaceTexture(box, weave, { maxTriangles: 220_000 });
    expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
    const v = result.vertices;
    let onJoints = 0;
    for (const i of new Set(result.indices)) {
      const [x, y, z] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
      if (Math.abs(x) > 25 || z < D / 2 - 0.01 || y < 1 || y > H - 1) continue;
      if (Math.abs(y / rowHeight() - Math.round(y / rowHeight())) * rowHeight() < 1e-4) onJoints += 1;
    }
    // Five joints across the 50 mm in the middle of the long wall: a line of points along each.
    expect(onJoints).toBeGreaterThan(200);
  }, 120_000);
});
