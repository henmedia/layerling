import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { colorPatches, type ColorSplitMesh } from "@/lib/colorSplit";

/** Reference implementation of colorPatches using Map<string, number> and Box3.expandByPoint. */
function referenceColorPatches(mesh: ColorSplitMesh, depth = 0) {
  const { vertices, faces, colors } = mesh;
  const parent = faces.map((_, face) => face);
  const find = (face: number): number => {
    while (parent[face] !== face) {
      parent[face] = parent[parent[face]];
      face = parent[face];
    }
    return face;
  };
  const edges = new Map<string, number>();
  faces.forEach((corners, face) => {
    for (let side = 0; side < 3; side += 1) {
      const a = corners[side], b = corners[(side + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      const other = edges.get(key);
      if (other === undefined) edges.set(key, face);
      else if (colors[other] === colors[face]) parent[find(face)] = find(other);
    }
  });
  const byRoot = new Map<number, { color: string; faces: number[]; area: number; box: THREE.Box3; depth: number }>();
  faces.forEach(([a, b, c], face) => {
    const root = find(face);
    let patch = byRoot.get(root);
    if (!patch) {
      patch = { color: colors[face], faces: [], area: 0, box: new THREE.Box3(), depth: 0 };
      byRoot.set(root, patch);
    }
    patch.faces.push(face);
    const va = vertices[a], vb = vertices[b], vc = vertices[c];
    const ux = vb[0] - va[0], uy = vb[1] - va[1], uz = vb[2] - va[2];
    const vx = vc[0] - va[0], vy = vc[1] - va[1], vz = vc[2] - va[2];
    patch.area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    for (const corner of [a, b, c]) patch.box.expandByPoint(new THREE.Vector3(...vertices[corner]));
  });
  const patches = [...byRoot.values()];
  patches.forEach((patch) => {
    patch.depth = depth > 0 ? Math.min(depth, 500) : Math.min(60, Math.max(0.8, Math.sqrt(patch.area) / 2));
  });
  return patches;
}

describe("Audit gp5-17: colorPatches EdgeTable equivalence", () => {
  it("matches the reference implementation on multi-patch meshes (empty, single, grid with islands)", () => {
    expect(colorPatches({ vertices: [], faces: [], colors: [] })).toEqual([]);

    // 8x8 quad grid (128 triangles) with 4 colours forming disconnected islands
    const vertices: [number, number, number][] = [];
    for (let y = 0; y <= 8; y += 1) {
      for (let x = 0; x <= 8; x += 1) {
        vertices.push([x * 2.5 - 10, y * 1.5 - 6, ((x + y) % 3) * 0.25]);
      }
    }
    const palette = ["#e03131", "#4dabf7", "#51cf66", "#fcc419"];
    const faces: [number, number, number][] = [];
    const colors: string[] = [];
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) {
        const a = y * 9 + x;
        const b = a + 1;
        const c = a + 10;
        const d = a + 9;
        const color = palette[((x >> 1) + (y >> 1) * 2) % palette.length];
        faces.push([a, b, c], [a, c, d]);
        colors.push(color, color);
      }
    }
    const mesh: ColorSplitMesh = { vertices, faces, colors };

    for (const depth of [0, 3.5, 600]) {
      const actual = colorPatches(mesh, depth);
      const expected = referenceColorPatches(mesh, depth);
      expect(actual.length).toBe(expected.length);
      for (let i = 0; i < expected.length; i += 1) {
        expect(actual[i].color).toBe(expected[i].color);
        expect(actual[i].faces).toEqual(expected[i].faces);
        expect(actual[i].area).toBe(expected[i].area);
        expect(actual[i].depth).toBe(expected[i].depth);
        expect(actual[i].box.min.toArray()).toEqual(expected[i].box.min.toArray());
        expect(actual[i].box.max.toArray()).toEqual(expected[i].box.max.toArray());
      }
    }
  });
});
