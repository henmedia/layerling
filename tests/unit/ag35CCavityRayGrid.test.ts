import { describe, expect, it } from "vitest";
import { closedMeshFaceOrientation } from "@/lib/cadProfileExtrusion";

/*
 * Round 35, 12: a large orientable shell answers "is this cavity inside me" by a ray along +x through a grid of its faces
 * instead of summing the solid angles of all of them; where the ray grazes an edge the solid angles still decide. The
 * cavities and bodies must come out as before.
 */

type V = [number, number, number];
type F = [number, number, number];

function sphere(vs: V[], fs: F[], cx: number, cy: number, cz: number, r: number, rings: number, segs: number, inward: boolean) {
  const base = vs.length;
  vs.push([cx, cy + r, cz]);
  for (let i = 1; i < rings; i += 1) {
    const phi = (Math.PI * i) / rings;
    for (let j = 0; j < segs; j += 1) {
      const th = (2 * Math.PI * j) / segs;
      vs.push([cx + r * Math.sin(phi) * Math.cos(th), cy + r * Math.cos(phi), cz + r * Math.sin(phi) * Math.sin(th)]);
    }
  }
  vs.push([cx, cy - r, cz]);
  const top = base, bottom = vs.length - 1;
  const at = (i: number, j: number) => base + 1 + (i - 1) * segs + (j % segs);
  const add = (a: number, b: number, c: number) => fs.push(inward ? [a, c, b] : [a, b, c]);
  for (let j = 0; j < segs; j += 1) add(top, at(1, j + 1), at(1, j));
  for (let i = 1; i < rings - 1; i += 1) for (let j = 0; j < segs; j += 1) {
    add(at(i, j), at(i, j + 1), at(i + 1, j + 1));
    add(at(i, j), at(i + 1, j + 1), at(i + 1, j));
  }
  for (let j = 0; j < segs; j += 1) add(bottom, at(rings - 1, j), at(rings - 1, j + 1));
  return fs.length;
}

/** An axis-aligned box with each side split n x n: a ray along x through a point on its grid lines grazes its edges. */
function gridBox(vs: V[], fs: F[], lo: V, hi: V, n: number, inward: boolean) {
  for (let axis = 0; axis < 3; axis += 1) {
    for (const out of [-1, 1]) {
      const at = out < 0 ? lo[axis] : hi[axis];
      const u = (axis + 1) % 3, w = (axis + 2) % 3;
      const base = vs.length;
      for (let i = 0; i <= n; i += 1) for (let j = 0; j <= n; j += 1) {
        const p: V = [0, 0, 0];
        p[axis] = at;
        p[u] = lo[u] + ((hi[u] - lo[u]) * i) / n;
        p[w] = lo[w] + ((hi[w] - lo[w]) * j) / n;
        vs.push(p);
      }
      const id = (i: number, j: number) => base + i * (n + 1) + j;
      const flip = (out > 0) !== inward;
      for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
        const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
        if (flip) fs.push([a, b, c], [a, c, d]);
        else fs.push([a, c, b], [a, d, c]);
      }
    }
  }
}

describe("round 35, 12: cavities inside a large shell", () => {
  it("a fine hull tells its cavities (wound against it) from bodies placed inside it (wound with it)", () => {
    const vs: V[] = [];
    const fs: F[] = [];
    sphere(vs, fs, 0, 0, 0, 50, 40, 40, false);
    sphere(vs, fs, 10, 5, -3, 4, 8, 8, true);
    sphere(vs, fs, -15, -10, 8, 3, 8, 8, true);
    sphere(vs, fs, 0, 20, 0, 5, 8, 8, false);
    sphere(vs, fs, 80, 0, 0, 3, 8, 8, true);
    const { pieceVolume } = closedMeshFaceOrientation(vs, fs);
    expect(pieceVolume.length).toBe(5);
    expect(pieceVolume[0]).toBeGreaterThan(0);
    expect(pieceVolume[1]).toBeLessThan(0);
    expect(pieceVolume[2]).toBeLessThan(0);
    expect(pieceVolume[3]).toBeGreaterThan(0);
    // Outside the hull a reversed shell is just a body turned the right way round.
    expect(pieceVolume[4]).toBeGreaterThan(0);
  });

  it("a ray that grazes the hull's edges still finds the cavity", () => {
    const vs: V[] = [];
    const fs: F[] = [];
    gridBox(vs, fs, [-40, -40, -40], [40, 40, 40], 8, false);
    // The cavity's first face has its middle at y = -10, z = -20: a corner of the hull's grid seen along x.
    gridBox(vs, fs, [-30, -30, -30], [0, 0, 0], 1, true);
    const { pieceVolume } = closedMeshFaceOrientation(vs, fs);
    expect(pieceVolume[0]).toBeGreaterThan(0);
    expect(pieceVolume[1]).toBeLessThan(0);
  });
});
