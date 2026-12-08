import { describe, expect, it } from "vitest";
import { positionsDifferFromMeshData, positionsDifferFromMeshDataByText, type MeshData, type Vec3 } from "@/lib/editorMeshCore";

let seed = 11;
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

function mesh(triangles: number, spread = 50): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const corners = Math.max(3, Math.floor(triangles / 2));
  for (let i = 0; i < corners; i += 1) vertices.push([(random() - 0.5) * spread, (random() - 0.5) * spread, (random() - 0.5) * spread]);
  for (let i = 0; i < triangles; i += 1) faces.push([Math.floor(random() * corners), Math.floor(random() * corners), Math.floor(random() * corners)]);
  return { name: "m", vertices, faces };
}

/** The mesh's triangles as positions, shuffled, each starting at another corner, nudged by less than the grid allows. */
function positionsOf(source: MeshData, nudge = 0): number[] {
  const order = source.faces.map((_, index) => index).sort(() => random() - 0.5);
  const out: number[] = [];
  for (const index of order) {
    const face = source.faces[index];
    const turn = Math.floor(random() * 3);
    for (let k = 0; k < 3; k += 1) for (const value of source.vertices[face[(k + turn) % 3]]) out.push(value + (random() - 0.5) * nudge);
  }
  return out;
}

describe("positionsDifferFromMeshData by numbers (Antigravity round 21)", () => {
  it("answers as the text comparison did, over random meshes and changes", () => {
    let differ = 0;
    for (let round = 0; round < 400; round += 1) {
      const source = mesh(3 + Math.floor(random() * 60), random() < 0.2 ? 0.003 : 50);
      let positions = positionsOf(source, random() < 0.3 ? 0.0002 : 0);
      const change = random();
      if (change < 0.3 && positions.length) positions[Math.floor(random() * positions.length)] += random() < 0.5 ? 0.01 : 0.0003;
      else if (change < 0.4 && positions.length >= 18) positions = [...positions.slice(9, 18), ...positions.slice(9)];
      else if (change < 0.45) positions = positions.map((value) => -value);
      else if (change < 0.5 && positions.length) positions[0] = -0;
      const expected = positionsDifferFromMeshDataByText(positions, source);
      if (expected) differ += 1;
      expect(positionsDifferFromMeshData(positions, source)).toBe(expected);
    }
    // Both answers came up.
    expect(differ).toBeGreaterThan(50);
    expect(differ).toBeLessThan(350);
  });

  it("falls back to the texts for a corner that is no finite number", () => {
    const source = mesh(4);
    const positions = positionsOf(source);
    positions[2] = Number.NaN;
    expect(positionsDifferFromMeshData(positions, source)).toBe(positionsDifferFromMeshDataByText(positions, source));
    positions[2] = Number.POSITIVE_INFINITY;
    expect(positionsDifferFromMeshData(positions, source)).toBe(positionsDifferFromMeshDataByText(positions, source));
  });

  it("is quicker on a large unchanged mesh (measured)", () => {
    const source = mesh(200_000);
    const positions = positionsOf(source);
    let started = performance.now();
    const before = positionsDifferFromMeshDataByText(positions, source);
    const textMs = performance.now() - started;
    started = performance.now();
    const after = positionsDifferFromMeshData(positions, source);
    const numberMs = performance.now() - started;
    console.log(`positionsDifferFromMeshData 200,000 triangles: text ${textMs.toFixed(0)} ms, numbers ${numberMs.toFixed(0)} ms`);
    expect(after).toBe(before);
    expect(after).toBe(false);
    expect(numberMs).toBeLessThan(textMs);
  }, 60_000);
});
