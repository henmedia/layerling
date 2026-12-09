import { describe, expect, it } from "vitest";
import type { MeshData } from "@/lib/editorMeshCore";
import { withCavitiesJoined } from "@/lib/meshPartCount";
import { revolveAxisOffset } from "@/lib/revolveAxis";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

/*
 * Antigravity round 32, fork B: spreads that overflowed the call stack (16.2, 16.4). The kernel parts (16.1, 16.5,
 * 25.2, 25.3) are in tests/e2e/ag32BCadKernel.e2e.ts.
 */

/** A cube of `size` round `centre`, each side cut into n x n squares, the corners shared: a closed mesh of 12 n² triangles. */
function finelyCutCube(size: number, centre: [number, number, number], n: number, inward: boolean) {
  const vertices: [number, number, number][] = [];
  const index = new Map<string, number>();
  const at = (p: [number, number, number]) => {
    const key = p.map((value) => value.toFixed(6)).join(",");
    let found = index.get(key);
    if (found === undefined) {
      found = vertices.length;
      vertices.push(p);
      index.set(key, found);
    }
    return found;
  };
  const faces: [number, number, number][] = [];
  const h = size / 2;
  // Each side: a fixed axis and sign, and two running axes in an order that winds outward.
  const sides: Array<[number, number, number, number]> = [[0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0]];
  for (const [axis, sign, u, v] of sides) {
    const point = (i: number, j: number) => {
      const p: [number, number, number] = [0, 0, 0];
      p[axis] = centre[axis] + sign * h;
      p[u] = centre[u] - h + (size * i) / n;
      p[v] = centre[v] - h + (size * j) / n;
      return at(p);
    };
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const a = point(i, j);
        const b = point(i + 1, j);
        const c = point(i + 1, j + 1);
        const d = point(i, j + 1);
        faces.push([a, b, c], [a, c, d]);
      }
    }
  }
  return { vertices, faces: inward ? faces.map(([a, b, c]) => [a, c, b] as [number, number, number]) : faces };
}

describe("Round 32, 16.4: a large cavity joins its body without overflowing the stack", () => {
  it("joins a cavity of 132,300 triangles", () => {
    const outer = finelyCutCube(40, [0, 0, 0], 2, false);
    const inner = finelyCutCube(20, [0, 0, 0], 105, true);
    const base = outer.vertices.length;
    const mesh: MeshData = {
      name: "hollow",
      vertices: [...outer.vertices, ...inner.vertices],
      faces: [...outer.faces, ...inner.faces.map(([a, b, c]) => [a + base, b + base, c + base] as [number, number, number])],
    };
    const outerFaces = outer.faces.map((_, face) => face);
    const innerFaces = inner.faces.map((_, face) => outer.faces.length + face);
    expect(innerFaces.length).toBe(132_300);
    const joined = withCavitiesJoined(mesh, [outerFaces, innerFaces], 1e-4);
    expect(joined).toHaveLength(1);
    expect(joined[0]).toEqual([...outerFaces, ...innerFaces]);
  });
});

describe("Round 32, 16.2: the revolve axis of a long outline", () => {
  it("is found for 200,000 points and matches a short outline of the same reach", () => {
    const count = 200_000;
    const points: SketchPoint[] = [];
    // A ring section from radius 5 to 10, its inner side cut into many points.
    for (let index = 0; index < count; index += 1) points.push({ id: `p${index}`, x: -5, z: (20 * index) / count });
    points.push({ id: "top", x: -10, z: 20 }, { id: "bottom", x: -10, z: 0 });
    const long: SketchProfile = {
      points,
      segments: points.map((point, index) => ({ id: `s${index}`, kind: "line" as const, startId: point.id, endId: points[(index + 1) % points.length].id })),
    };
    const short: SketchProfile = {
      points: [{ id: "a", x: -5, z: 0 }, { id: "b", x: -10, z: 0 }, { id: "c", x: -10, z: 20 }, { id: "d", x: -5, z: 20 }],
      segments: [
        { id: "ab", startId: "a", endId: "b", kind: "line" },
        { id: "bc", startId: "b", endId: "c", kind: "line" },
        { id: "cd", startId: "c", endId: "d", kind: "line" },
        { id: "da", startId: "d", endId: "a", kind: "line" },
      ],
    };
    const settings = { startAngle: 0, sweepAngle: 90 };
    const expected = revolveAxisOffset(short, settings);
    const got = revolveAxisOffset(long, settings);
    expect(got.x).toBeCloseTo(expected.x, 9);
    expect(got.z).toBeCloseTo(expected.z, 9);
  });
});
