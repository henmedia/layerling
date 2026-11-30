import { describe, expect, it } from "vitest";
import { cornerTriangles } from "@/lib/cornerTriangles";

/** What the round-face search and the pivot's tip search did before: a text per corner, a list of triangles per text. */
function reference(positions: ArrayLike<number>, triangleCount: number, weld: number, usable: (triangle: number) => boolean) {
  const key = (triangle: number, corner: number) => {
    const o = triangle * 9 + corner * 3;
    return `${Math.round(positions[o] / weld)},${Math.round(positions[o + 1] / weld)},${Math.round(positions[o + 2] / weld)}`;
  };
  const lists = new Map<string, number[]>();
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    if (!usable(triangle)) continue;
    for (let corner = 0; corner < 3; corner += 1) {
      const list = lists.get(key(triangle, corner));
      if (list) list.push(triangle);
      else lists.set(key(triangle, corner), [triangle]);
    }
  }
  return (triangle: number, corner: number) => lists.get(key(triangle, corner)) ?? [];
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("the triangles at each corner, in flat lists", () => {
  it("lists them as the text keys did: in order, a triangle twice where two of its corners are one place", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const next = random(seed);
      const triangleCount = 1 + Math.floor(next() * 40);
      // Few places, some a hair apart (one place within the weld), -0, and now and then no number at all.
      const coordinate = () => {
        const pick = next();
        if (pick < 0.02) return Number.NaN;
        if (pick < 0.06) return -0;
        return Math.floor(next() * 4) * 2 + (next() < 0.3 ? (next() - 0.5) * 1e-7 : 0);
      };
      const positions = Float64Array.from({ length: triangleCount * 9 + (seed % 3) }, coordinate);
      const weld = seed % 5 === 0 ? 1 : 1e-5;
      const usable = (triangle: number) => (triangle + seed) % 7 !== 0;
      const expected = reference(positions, triangleCount, weld, usable);
      const { cornerId, start, around } = cornerTriangles(positions, triangleCount, weld, usable);
      for (let triangle = 0; triangle < triangleCount; triangle += 1) {
        for (let corner = 0; corner < 3; corner += 1) {
          const id = cornerId[triangle * 3 + corner];
          expect(Array.from(around.subarray(start[id], start[id + 1]))).toEqual(expected(triangle, corner));
        }
      }
    }
  });

  it("copes with no triangles", () => {
    const { cornerId, start, around } = cornerTriangles(new Float64Array(0), 0, 1, () => true);
    expect([cornerId.length, Array.from(start), around.length]).toEqual([0, [0], 0]);
  });
});
