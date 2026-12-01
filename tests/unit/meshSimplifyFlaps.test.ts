import { describe, expect, it } from "vitest";
import { trianglesWithoutFlaps } from "@/lib/meshSimplify";

/** What the search for flaps did before: a text of each triangle's three points, and a list of the open ones per text. */
function reference(points: Uint32Array): number[] {
  const triangleCount = points.length / 3;
  const open = new Map<string, number[]>();
  const flap = new Uint8Array(triangleCount);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const a = points[triangle * 3];
    const b = points[triangle * 3 + 1];
    const c = points[triangle * 3 + 2];
    const first = a < b ? (a < c ? 0 : 2) : (b < c ? 1 : 2);
    const turn = [a, b, c];
    const lowest = turn[first];
    const next = turn[(first + 1) % 3];
    const last = turn[(first + 2) % 3];
    const reversed = open.get(`${lowest},${last},${next}`);
    if (reversed?.length) {
      flap[triangle] = 1;
      flap[reversed.pop() as number] = 1;
      continue;
    }
    const key = `${lowest},${next},${last}`;
    const list = open.get(key);
    if (list) list.push(triangle);
    else open.set(key, [triangle]);
  }
  const kept: number[] = [];
  for (let triangle = 0; triangle < triangleCount; triangle += 1) if (!flap[triangle]) kept.push(triangle);
  return kept;
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("flaps left by the simplifier, found in flat tables", () => {
  it("takes away a triangle and its mirror image, whichever corner each starts at", () => {
    // 0-1-2 and its mirror 2-1-0 written from another corner; 3-4-5 has no mirror.
    expect(trianglesWithoutFlaps(Uint32Array.from([0, 1, 2, 3, 4, 5, 1, 0, 2]))).toEqual([1]);
    expect(trianglesWithoutFlaps(Uint32Array.from([0, 1, 2, 1, 2, 0]))).toEqual([0, 1]);
  });

  it("pairs the newest open triangle first when the same three points come several times", () => {
    // Three times the same way round, then once the other way: the third goes with it, the first two stay.
    expect(trianglesWithoutFlaps(Uint32Array.from([0, 1, 2, 0, 1, 2, 0, 1, 2, 2, 1, 0]))).toEqual([0, 1]);
    // And a second mirror takes the second.
    expect(trianglesWithoutFlaps(Uint32Array.from([0, 1, 2, 0, 1, 2, 0, 1, 2, 2, 1, 0, 0, 2, 1]))).toEqual([0]);
    // A mirror that comes first waits for its partner.
    expect(trianglesWithoutFlaps(Uint32Array.from([2, 1, 0, 5, 6, 7, 0, 1, 2, 0, 1, 2]))).toEqual([1, 3]);
  });

  it("keeps the triangles the text keys kept, on many small meshes", () => {
    const next = random(9);
    let flaps = 0;
    for (let round = 0; round < 500; round += 1) {
      const pointCount = 4 + Math.floor(next() * 8);
      const count = 1 + Math.floor(next() * 40);
      const points = new Uint32Array(count * 3);
      for (let triangle = 0; triangle < count; triangle += 1) {
        const a = Math.floor(next() * pointCount);
        let b = Math.floor(next() * pointCount);
        while (b === a) b = Math.floor(next() * pointCount);
        let c = Math.floor(next() * pointCount);
        while (c === a || c === b) c = Math.floor(next() * pointCount);
        points.set([a, b, c], triangle * 3);
      }
      const kept = trianglesWithoutFlaps(points);
      expect(kept).toEqual(reference(points));
      flaps += count - kept.length;
    }
    expect(flaps).toBeGreaterThan(1000);
    expect(trianglesWithoutFlaps(new Uint32Array(0))).toEqual([]);
  });
});
