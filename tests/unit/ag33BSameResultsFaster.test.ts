import { describe, expect, it } from "vitest";
import { layerFillPositions } from "@/components/workplane/LayerViewOverlay";
import { cadTriangleFaces } from "@/lib/cadFacePick";
import type { DrawingPoint } from "@/lib/drawingProjection";
import { sectionCapArea, sectionCapMesh } from "@/lib/sectionCaps";
import { sliceMeshContours, type SectionLoop, type SectionMesh } from "@/lib/sectionSvg";
import { joinedLooseEnds } from "@/lib/svgExport";

/*
 * Antigravity round 33, part B: the faster paths give what the old ones gave. Each old way is kept here as written
 * before and held against the new one on the same input.
 */

/** A seeded random number, so a failure can be run again. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("cadTriangleFaces (12.1)", () => {
  function oldTriangleFaces(groups: ArrayLike<number>, faceHashes: number[], triangleCount: number) {
    const triangleFaces = new Int32Array(triangleCount).fill(-1);
    const taken = new Set<number>();
    for (let group = 0; group * 3 < groups.length; group += 1) {
      const start = groups[group * 3];
      const count = groups[group * 3 + 1];
      const hash = groups[group * 3 + 2];
      const face = faceHashes[group] === hash && !taken.has(group) ? group : faceHashes.findIndex((other, id) => other === hash && !taken.has(id));
      if (face < 0) continue;
      taken.add(face);
      const first = Math.floor(start / 3);
      triangleFaces.fill(face, first, Math.min(triangleCount, first + Math.floor(count / 3)));
    }
    return triangleFaces;
  }

  it("gives the same face for every triangle, with shared hashes and groups out of order", () => {
    const next = random(33);
    for (let round = 0; round < 20; round += 1) {
      const faces = 40 + Math.floor(next() * 200);
      // Few distinct hashes, so many faces share one.
      const hashes = Array.from({ length: faces }, () => Math.floor(next() * 12));
      const order = hashes.map((_, index) => index).sort(() => next() - 0.5);
      const groups: number[] = [];
      let start = 0;
      for (const face of order) {
        const count = 3 * (1 + Math.floor(next() * 4));
        // Now and then a hash no face has.
        groups.push(start, count, next() < 0.05 ? 999 : hashes[face]);
        start += count;
      }
      const triangles = start / 3;
      expect(Array.from(cadTriangleFaces(groups, hashes, triangles))).toEqual(Array.from(oldTriangleFaces(groups, hashes, triangles)));
    }
  });
});

describe("joinedLooseEnds (12.3)", () => {
  function oldJoined(segments: ReadonlyArray<readonly [DrawingPoint, DrawingPoint]>, reach: number) {
    const degree = new Map<DrawingPoint, number>();
    segments.forEach(([a, b]) => [a, b].forEach((point) => degree.set(point, (degree.get(point) ?? 0) + 1)));
    // Whole-project check, part 15: two ends of one short stub are not bridged onto each other.
    const near = new Map<DrawingPoint, Set<DrawingPoint>>();
    segments.forEach(([a, b]) => { (near.get(a) ?? near.set(a, new Set()).get(a)!).add(b); (near.get(b) ?? near.set(b, new Set()).get(b)!).add(a); });
    const linked = (a: DrawingPoint, b: DrawingPoint) => near.get(a)?.has(b) ?? false;
    const ends = [...degree].filter(([, count]) => count === 1).map(([point]) => point);
    const pairs: Array<{ a: DrawingPoint; b: DrawingPoint; gap: number }> = [];
    for (let first = 0; first < ends.length; first += 1) {
      for (let second = first + 1; second < ends.length; second += 1) {
        const [a, b] = [ends[first], ends[second]];
        if (linked(a, b)) continue;
        if (Math.abs(b[0] - a[0]) > reach || Math.abs(b[1] - a[1]) > reach) continue;
        const gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (gap <= reach) pairs.push({ a, b, gap });
      }
    }
    pairs.sort((first, second) => first.gap - second.gap);
    const joined = new Set<DrawingPoint>();
    const bridges: Array<readonly [DrawingPoint, DrawingPoint]> = [];
    for (const { a, b } of pairs) {
      if (joined.has(a) || joined.has(b)) continue;
      joined.add(a);
      joined.add(b);
      bridges.push([a, b]);
    }
    return [...segments, ...bridges];
  }

  it("joins the same ends in the same order, ties included", () => {
    const next = random(7);
    for (let round = 0; round < 10; round += 1) {
      const segments: Array<readonly [DrawingPoint, DrawingPoint]> = [];
      for (let index = 0; index < 300; index += 1) {
        // On a coarse grid, so many gaps are exactly equal.
        const a: DrawingPoint = [Math.round(next() * 40) / 4, Math.round(next() * 40) / 4];
        const b: DrawingPoint = [a[0] + Math.round(next() * 8) / 4, a[1] + Math.round(next() * 8) / 4];
        segments.push([a, b]);
      }
      expect(joinedLooseEnds(segments, 0.6)).toEqual(oldJoined(segments, 0.6));
    }
  });
});

describe("section caps and layer fills (9.2)", () => {
  const square = (cx: number, cz: number, half: number, clockwise = false) => {
    const points = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ u: cx + u * half, v: cz + v * half }));
    return clockwise ? points.reverse() : points;
  };

  it("fills rims with holes and islands in holes as before", () => {
    // A rim with a hole holding an island with a hole, and a second body beside it.
    const loops: SectionLoop[] = [
      { points: square(0, 0, 10), closed: true },
      { points: square(0, 0, 7), closed: true },
      { points: square(0, 0, 4), closed: true },
      { points: square(0, 0, 2), closed: true },
      { points: square(30, 0, 5), closed: true },
    ];
    const area = sectionCapArea(sectionCapMesh(loops));
    expect(area).toBeCloseTo(400 - 196 + 64 - 16 + 100, 6);
  });

  it("gives each hole of a layer to the smallest outline round it", () => {
    const flat = (points: Array<{ u: number; v: number }>) => points.flatMap((point) => [point.u, point.v]);
    const polygons = [flat(square(0, 0, 10)), flat(square(0, 0, 6)), flat(square(0, 0, 2, true)), flat(square(30, 0, 5)), flat(square(30, 0, 1, true))];
    const positions = layerFillPositions(polygons, 0);
    let area = 0;
    for (let index = 0; index + 8 < positions.length; index += 9) {
      const [ax, ay, bx, by, cx, cy] = [positions[index], positions[index + 2], positions[index + 3], positions[index + 5], positions[index + 6], positions[index + 8]];
      area += Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
    }
    // Outline 10 and outline 6 are both filled whole (holes go to the smallest outline round them); the 2 hole is in 6.
    expect(area).toBeCloseTo(400 + 144 - 16 + 100 - 4, 4);
  });
});

describe("slicing the same mesh again (9.1)", () => {
  it("gives the same outlines at each step and on a second pass", () => {
    const vertices: Array<[number, number, number]> = [];
    const faces: Array<[number, number, number]> = [];
    // An unindexed box, as an STL brings it: every triangle its own corners.
    const corner = (x: number, y: number, z: number) => vertices.push([x, y, z]) - 1;
    const quad = (a: number[], b: number[], c: number[], d: number[]) => {
      faces.push([corner(a[0], a[1], a[2]), corner(b[0], b[1], b[2]), corner(c[0], c[1], c[2])]);
      faces.push([corner(a[0], a[1], a[2]), corner(c[0], c[1], c[2]), corner(d[0], d[1], d[2])]);
    };
    quad([0, 0, 0], [10, 0, 0], [10, 0, 10], [0, 0, 10]);
    quad([0, 10, 0], [0, 10, 10], [10, 10, 10], [10, 10, 0]);
    quad([0, 0, 0], [0, 10, 0], [10, 10, 0], [10, 0, 0]);
    quad([0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10]);
    quad([0, 0, 0], [0, 0, 10], [0, 10, 10], [0, 10, 0]);
    quad([10, 0, 0], [10, 10, 0], [10, 10, 10], [10, 0, 10]);
    const mesh: SectionMesh = { vertices, faces };
    const first = [2, 5, 8].map((offset) => sliceMeshContours(mesh, "y", offset));
    const again = [2, 5, 8].map((offset) => sliceMeshContours(mesh, "y", offset));
    expect(again).toEqual(first);
    expect(first.every((loops) => loops.length === 1 && loops[0].closed)).toBe(true);
  });
});
