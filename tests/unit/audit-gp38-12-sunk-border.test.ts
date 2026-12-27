import { describe, expect, it } from "vitest";
import { surfaceFillBody } from "@/lib/surfaceTextureCracks";

function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Edges without exactly one face on each side. The upright edge under a sunk point may serve two pieces that meet in
 * that point alone (the callers part such points first): there as many faces must run up as down.
 */
function openEdges({ vertices, indices: tris }: { vertices: ArrayLike<number>; indices: ArrayLike<number> }) {
  const seen = new Map<string, number>();
  for (let i = 0; i < tris.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = tris[i + k], b = tris[i + ((k + 1) % 3)];
      const key = `${Math.min(a, b)}_${Math.max(a, b)}`;
      seen.set(key, (seen.get(key) ?? 0) + (a < b ? 1 : 1000));
    }
  }
  return [...seen].filter(([key, count]) => {
    const [a, b] = key.split("_").map(Number);
    const upright = vertices[a * 3] === vertices[b * 3] && vertices[a * 3 + 1] === vertices[b * 3 + 1];
    return upright && count % 1000 === Math.floor(count / 1000) ? false : count !== 1001;
  }).length;
}

const N = 6;
const RECESS = 0.4;

/** A flat grid whose notch is shallower, just as deep or deeper than the recess from point to point. */
function grid(seed: number) {
  const random = seeded(seed);
  const points: number[] = [], depth: number[] = [], way: number[] = [], faces: number[] = [];
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      points.push(x, y, 0);
      way.push(0, 0, 1);
      const pick = random();
      depth.push(x === 0 || y === 0 || x === N - 1 || y === N - 1 || pick < 0.3 ? 0 : pick < 0.5 ? RECESS : 1);
    }
  }
  for (let y = 0; y < N - 1; y += 1) {
    for (let x = 0; x < N - 1; x += 1) {
      const a = y * N + x;
      faces.push(a, a + 1, a + N + 1, a, a + N + 1, a + N);
    }
  }
  return { points, depth, way, faces };
}

describe("a fill body with sunk border points", () => {
  it("stays closed where its border also runs across faces", () => {
    let compared = 0;
    for (let seed = 1; seed <= 400; seed += 1) {
      const { points, depth, way, faces } = grid(seed);
      if (openEdges(surfaceFillBody(points, faces, depth, way, RECESS))) continue;
      const at = depth.indexOf(RECESS);
      if (at < 0) continue;
      const sunk = new Map([[at, [points[at * 3], points[at * 3 + 1], -0.02]]]);
      expect(openEdges(surfaceFillBody(points, faces, depth, way, RECESS, sunk)), `seed ${seed}`).toBe(0);
      compared += 1;
    }
    expect(compared).toBeGreaterThan(200);
  });
});
