import { describe, expect, it } from "vitest";
import { isSoundMesh } from "@/lib/soundMesh";

/** A box from x to x + 1 as twelve triangles, facing outward. */
function box(x = 0, y = 0, z = 0, size = 1): { positions: number[]; indices: number[] } {
  const positions = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [x + (i & 1) * size, y + ((i >> 1) & 1) * size, z + ((i >> 2) & 1) * size]);
  const indices = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5];
  return { positions, indices };
}

/** The outside of unit cubes set face to face. */
function cubes(cells: number[][]) {
  const filled = new Set(cells.map(String));
  // The sides of box(), two triangles each: which way each looks.
  const sides = [[0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0]];
  const mesh = { positions: [] as number[], indices: [] as number[] };
  for (const [x, y, z] of cells) {
    const { positions, indices } = box(x, y, z);
    const at = mesh.positions.length / 3;
    mesh.positions.push(...positions);
    sides.forEach(([dx, dy, dz], side) => {
      if (!filled.has(String([x + dx, y + dy, z + dz]))) mesh.indices.push(...indices.slice(side * 6, side * 6 + 6).map((i) => i + at));
    });
  }
  return mesh;
}

const both = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => ({ positions: [...a.positions, ...b.positions], indices: [...a.indices, ...b.indices.map((i) => i + a.positions.length / 3)] });
const sound = ({ positions, indices }: ReturnType<typeof box>) => isSoundMesh(positions, indices);

describe("isSoundMesh: a mesh the kernel's repair has nothing to do on", () => {
  it("takes a closed box, also with corners of its own for every triangle", () => {
    expect(sound(box())).toBe(true);
    const { positions, indices } = box(3, -2, 5, 20);
    const loose = indices.flatMap((i) => positions.slice(i * 3, i * 3 + 3));
    expect(isSoundMesh(loose, loose.map((_, i) => i).slice(0, indices.length))).toBe(true);
  });

  it("refuses a missing triangle, a turned one and a double one", () => {
    const { positions, indices } = box();
    expect(isSoundMesh(positions, indices.slice(3))).toBe(false);
    expect(isSoundMesh(positions, [indices[1], indices[0], ...indices.slice(2)])).toBe(false);
    expect(isSoundMesh(positions, [...indices, ...indices.slice(0, 3)])).toBe(false);
  });

  it("refuses two pieces, and two that share only a corner or an edge", () => {
    expect(sound(both(box(), box(5)))).toBe(false);
    expect(sound(both(box(), box(1, 1, 1)))).toBe(false);
    expect(sound(both(box(), box(1, 1, 0)))).toBe(false);
  });

  it("refuses one piece that touches itself in a corner", () => {
    // A bent bar of unit cubes whose last cube meets the first in the corner (1, 1, 1) only.
    const bar = [[0, 0, 0], [-1, 0, 0], [-2, 0, 0], [-2, 1, 0], [-2, 2, 0], [-2, 3, 0], [-2, 3, 1], [-1, 3, 1], [0, 3, 1], [1, 3, 1], [1, 2, 1], [1, 1, 1]];
    expect(sound(cubes(bar.slice(0, -1)))).toBe(true);
    expect(sound(cubes(bar))).toBe(false);
  });

  it("refuses a triangle next to no height, and numbers that are none", () => {
    const { positions, indices } = box();
    // The first triangle, 0 2 1, split at a point a hair off its edge 2-1: the neighbour over that edge is split too.
    const middle = positions.length / 3;
    const near = [0.5, 0.5, 0.00001];
    const split = [0, 2, middle, 0, middle, 1, 1, middle, 3, middle, 2, 3, ...indices.slice(6)];
    expect(isSoundMesh([...positions, 0.5, 0.5, 0], split)).toBe(true);
    const thin = [0, 2, 1, 1, 2, middle, 1, middle, 3, middle, 2, 3, ...indices.slice(6)];
    expect(isSoundMesh([...positions, ...near.map((v, i) => (i === 2 ? 0 : v + 0.00001))], thin)).toBe(false);
    expect(isSoundMesh([NaN, ...positions.slice(1)], indices)).toBe(false);
  });
});
