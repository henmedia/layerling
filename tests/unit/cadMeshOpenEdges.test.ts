import { describe, expect, it } from "vitest";
import { cadMeshHasOpenEdges } from "@/lib/cadMeshAccuracy";

type MeshLike = Parameters<typeof cadMeshHasOpenEdges>[0];

/** What the check did before: a text of each corner's three numbers, and a Map entry per edge. */
function reference(mesh: MeshLike) {
  const pointIds = new Map<string, number>();
  const vertexPoint: number[] = [];
  for (let vertex = 0; vertex < Math.floor(mesh.positions.length / 3); vertex += 1) {
    const key = `${mesh.positions[vertex * 3]},${mesh.positions[vertex * 3 + 1]},${mesh.positions[vertex * 3 + 2]}`;
    let id = pointIds.get(key);
    if (id === undefined) {
      id = pointIds.size;
      pointIds.set(key, id);
    }
    vertexPoint.push(id);
  }
  const uses = new Map<string, number>();
  for (let triangle = 0; triangle < mesh.triangleCount; triangle += 1) {
    for (let side = 0; side < 3; side += 1) {
      const a = vertexPoint[mesh.indices[triangle * 3 + side]];
      const b = vertexPoint[mesh.indices[triangle * 3 + ((side + 1) % 3)]];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  for (const count of uses.values()) if (count !== 2) return true;
  return false;
}

function meshOf(positions: ArrayLike<number>, indices: number[]): MeshLike {
  return { positions: positions as Float32Array, indices: Uint32Array.from(indices), triangleCount: indices.length / 3 };
}

/** A box whose six faces each bring their own four corners, as the kernel's meshes do. */
function boxPerFace() {
  const positions: number[] = [];
  const indices: number[] = [];
  const faces: [number[], number[], number[], number[]][] = [
    [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
    [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
  ];
  for (const corners of faces) {
    const base = positions.length / 3;
    corners.forEach((corner) => positions.push(...corner));
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { positions, indices };
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("open edges of a kernel mesh, counted in flat tables", () => {
  it("finds a closed box closed, whichever list its corners come in", () => {
    const { positions, indices } = boxPerFace();
    for (const list of [positions, Float32Array.from(positions), Float64Array.from(positions)]) expect(cadMeshHasOpenEdges(meshOf(list, indices))).toBe(false);
  });

  it("finds a missing triangle, a triangle too many and a corner moved by the last digit", () => {
    const { positions, indices } = boxPerFace();
    expect(cadMeshHasOpenEdges(meshOf(positions, indices.slice(3)))).toBe(true);
    expect(cadMeshHasOpenEdges(meshOf(positions, [...indices, ...indices.slice(0, 3)]))).toBe(true);
    const moved = Float32Array.from(positions);
    // The next number a Float32 can hold: a text of the corner tells it apart, a rounded grid would not.
    moved[3 * 2] = 1.0000001192092896;
    expect(moved[3 * 2]).not.toBe(1);
    expect(cadMeshHasOpenEdges(meshOf(moved, indices))).toBe(true);
  });

  it("takes -0 for 0 and NaN for NaN, as their texts are the same", () => {
    const { positions, indices } = boxPerFace();
    const signed = positions.map((value, index) => (value === 0 && index % 2 === 1 ? -0 : value));
    expect(signed.some((value) => Object.is(value, -0))).toBe(true);
    expect(cadMeshHasOpenEdges(meshOf(signed, indices))).toBe(false);
    const notNumbers = positions.map((value) => (value === 1 ? Number.NaN : value));
    expect(cadMeshHasOpenEdges(meshOf(notNumbers, indices))).toBe(reference(meshOf(notNumbers, indices)));
    expect(cadMeshHasOpenEdges(meshOf(Float32Array.from(notNumbers), indices))).toBe(reference(meshOf(Float32Array.from(notNumbers), indices)));
  });

  it("answers as the text keys did on many small meshes", () => {
    const next = random(5);
    let open = 0;
    let closed = 0;
    for (let round = 0; round < 600; round += 1) {
      const corners = 3 + Math.floor(next() * 9);
      const positions = Array.from({ length: corners * 3 }, () => {
        const value = Math.floor(next() * 2) * (next() < 0.2 ? -1 : 1) * (next() < 0.1 ? 0.1 + 0.2 : 1);
        return next() < 0.03 ? Number.NaN : value;
      });
      // Pairs of the same triangle, wound both ways, close; a single one more opens.
      const indices: number[] = [];
      for (let pair = 0; pair < 1 + Math.floor(next() * 4); pair += 1) {
        const a = Math.floor(next() * corners), b = Math.floor(next() * corners), c = Math.floor(next() * corners);
        indices.push(a, b, c);
        if (next() < 0.8) indices.push(c, b, a);
      }
      for (const list of [positions, Float32Array.from(positions), Float64Array.from(positions)]) {
        const mesh = meshOf(list, indices);
        const expected = reference(mesh);
        expect(cadMeshHasOpenEdges(mesh)).toBe(expected);
        if (expected) open += 1;
        else closed += 1;
      }
    }
    expect(open).toBeGreaterThan(100);
    expect(closed).toBeGreaterThan(100);
  });

  it("copes with no mesh at all", () => {
    expect(cadMeshHasOpenEdges(meshOf([], []))).toBe(false);
  });
});
