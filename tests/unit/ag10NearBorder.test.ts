import { describe, expect, it } from "vitest";
import { nearBorder } from "@/lib/surfaceTextureMesh";

/*
 * nearBorder sorts the border's segments into a grid as fine as the reach. A slanted segment much longer than the reach
 * went into every cell of its box: a single 30 mm diagonal at a reach of 0.075 mm asked for 65 million cells, froze for
 * many seconds and ended in "RangeError: Map maximum size exceeded" (and so did the many slanted edges of some mm on a
 * large body). Such a segment is walked along now; the answers are the same.
 */

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The distance from a place to a segment, measured plainly. */
function distance(p: number[], a: number[], b: number[]) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]);
}

describe("nearBorder with segments much longer than the reach", () => {
  it("answers for a 30 mm diagonal at a reach of 0.075 mm without filling its whole box", () => {
    const started = performance.now();
    const near = nearBorder([0, 0, 0, 30, 30, 30], { segA: [0], segB: [1] }, 0.075);
    expect(performance.now() - started).toBeLessThan(2000);
    expect(near([15, 15, 15])).toBe(true);
    expect(near([0, 0, 0])).toBe(true);
    expect(near([30.04, 30.04, 30.04])).toBe(true);
    expect(near([15.05, 15, 15])).toBe(true);
    expect(near([15.1, 15, 15])).toBe(false);
    expect(near([15, 0, 15])).toBe(false);
    expect(near([30.05, 30.05, 30.05])).toBe(false);
  });

  it("says the same as the plain distance, for short and long segments, slanted and along the axes", () => {
    const r = random(7);
    for (let round = 0; round < 40; round += 1) {
      const reach = [0.075, 0.2, 0.0005, 1.3][round % 4];
      const size = Math.max(reach, 1e-3);
      const v: number[] = [], segA: number[] = [], segB: number[] = [];
      for (let k = 0; k < 6; k += 1) {
        const a = [(r() - 0.5) * 20, (r() - 0.5) * 20, (r() - 0.5) * 20];
        const d = [r() - 0.5, r() - 0.5, r() - 0.5];
        // A point, a short piece, a long slanted one, a long one along an axis.
        const kind = k % 4;
        if (kind === 3) d[1] = d[2] = 0;
        const length = kind === 0 ? 0 : size * (kind === 1 ? 2 : 150) * r();
        const l = Math.hypot(d[0], d[1], d[2]);
        segA.push(v.length / 3);
        v.push(...a);
        segB.push(v.length / 3);
        v.push(...a.map((x, c) => x + (d[c] / l) * length));
      }
      const near = nearBorder(v, { segA, segB }, reach);
      const ends = (k: number) => [v.slice(segA[k] * 3, segA[k] * 3 + 3), v.slice(segB[k] * 3, segB[k] * 3 + 3)];
      for (let q = 0; q < 400; q += 1) {
        const [a, b] = ends(q % 6);
        const t = r() * 1.1 - 0.05;
        const d = [r() - 0.5, r() - 0.5, r() - 0.5];
        const l = Math.hypot(d[0], d[1], d[2]);
        const p = a.map((x, c) => x + (b[c] - x) * t + (d[c] / l) * reach * 2.5 * r());
        let least = Infinity;
        for (let k = 0; k < 6; k += 1) least = Math.min(least, distance(p, ...(ends(k) as [number[], number[]])));
        // Right at the reach the last digits decide: left out.
        if (Math.abs(least - reach) < 1e-9 * (1 + reach)) continue;
        expect(near(p), `round ${round}, place ${q}`).toBe(least < reach);
      }
    }
  });
});
