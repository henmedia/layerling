import { describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { closeFlatMeshGaps, closeSmallMeshHoles, everyEdgeTwice, type IndexedMesh } from "@/lib/meshHoleFill";

function toIndexed(mesh: MeshData): IndexedMesh {
  const normals = new Float32Array(mesh.vertices.length * 3);
  for (let i = 0; i < mesh.vertices.length; i += 1) normals[i * 3 + 1] = 1;
  return {
    positions: Float32Array.from(mesh.vertices.flat()),
    normals,
    indices: Uint32Array.from(mesh.faces.flat()),
    vertexCount: mesh.vertices.length,
    triangleCount: mesh.faces.length,
  };
}

function flatOpenSheetWithHoleAndFin(): MeshData {
  const vertices: Vec3[] = [];
  for (let r = 0; r <= 3; r += 1) {
    for (let c = 0; c <= 3; c += 1) vertices.push([c * 10, 0, r * 10]);
  }
  const v = (r: number, c: number) => r * 4 + c;
  const faces: [number, number, number][] = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      if (r === 1 && c === 1) continue;
      faces.push([v(r, c), v(r + 1, c), v(r + 1, c + 1)], [v(r, c), v(r + 1, c + 1), v(r, c + 1)]);
    }
  }
  vertices.push([15, 0, 15]);
  faces.push([v(1, 1), v(1, 2), vertices.length - 1]);
  return { name: "open-flat-sheet", vertices, faces };
}

function openWavyCylinder(sides: number): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    const x = Math.cos(a) * 50;
    const z = Math.sin(a) * 50;
    const wave = Math.sin(a * 5) * 10;
    vertices.push([x, wave, z], [x, 30 + wave, z]);
  }
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    faces.push([2 * i, 2 * i + 1, 2 * j], [2 * i + 1, 2 * j + 1, 2 * j]);
  }
  return { name: `open-wavy-${sides}`, vertices, faces };
}

function torusSliver(halfEdges: number, gap = 0.05): MeshData {
  const around = halfEdges + 10;
  const along = 8;
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < around; i += 1) {
    for (let j = 0; j < along; j += 1) {
      const u = (i / around) * Math.PI * 2;
      const v = (j / along) * Math.PI * 2;
      vertices.push([(50 + 5 * Math.cos(v)) * Math.cos(u), 5 * Math.sin(v), (50 + 5 * Math.cos(v)) * Math.sin(u)]);
      const a = i * along + j;
      const b = ((i + 1) % around) * along + j;
      const c = ((i + 1) % around) * along + ((j + 1) % along);
      const d = i * along + ((j + 1) % along);
      faces.push([a, b, c], [a, c, d]);
    }
  }
  const twin = new Map<number, number>();
  for (let step = 1; step < halfEdges; step += 1) {
    const at = step * along;
    const towards = step * along + (along - 1);
    const [x, y, z] = vertices[at];
    const [tx, ty, tz] = vertices[towards];
    const far = Math.hypot(tx - x, ty - y, tz - z) || 1;
    twin.set(at, vertices.length);
    vertices.push([x + ((tx - x) / far) * gap, y + ((ty - y) / far) * gap, z + ((tz - z) / far) * gap]);
  }
  for (let step = -1; step < halfEdges; step += 1) {
    const quad = ((step + around) % around) * along + (along - 1);
    for (const face of [faces[quad * 2], faces[quad * 2 + 1]]) {
      for (let corner = 0; corner < 3; corner += 1) face[corner] = twin.get(face[corner]) ?? face[corner];
    }
  }
  return { name: `sliver-${halfEdges * 2}`, vertices, faces };
}

describe("meshHoleFill sliver peeling guard", () => {
  it("does not erase an open planar sheet when every triangle is classified as stray", () => {
    const sheet = flatOpenSheetWithHoleAndFin();
    const small = closeSmallMeshHoles(sheet);
    expect(small.mesh.faces.length).toBeGreaterThanOrEqual(sheet.faces.length);
    expect(small.closed).toBe(1);
    expect(small.open).toBeGreaterThan(0);

    const flat = closeFlatMeshGaps(toIndexed(sheet));
    expect(flat.triangleCount).toBeGreaterThanOrEqual(sheet.faces.length);

    // With a non-manifold edge (3 triangles on one interior edge), meshHoleCaps returns null
    // and closeSliverGaps must return null rather than erasing all triangles.
    const nonManifoldSheet: MeshData = {
      name: "open-flat-nonmanifold",
      vertices: [...sheet.vertices, [5, 0, 15]],
      faces: [...sheet.faces, [4, 5, sheet.vertices.length]],
    };
    const smallNm = closeSmallMeshHoles(nonManifoldSheet);
    expect(smallNm.mesh).toBe(nonManifoldSheet);
    expect(smallNm.mesh.faces.length).toBe(nonManifoldSheet.faces.length);
    const indexedNm = toIndexed(nonManifoldSheet);
    const flatNm = closeFlatMeshGaps(indexedNm);
    expect(flatNm).toBe(indexedNm);
    expect(flatNm.triangleCount).toBe(nonManifoldSheet.faces.length);
  });

  it("does not erase an open wavy curved shell when stray peeling would remove every triangle", () => {
    const shell = openWavyCylinder(1950);
    const small = closeSmallMeshHoles(shell);
    expect(small.mesh).toBe(shell);
    expect(small.mesh.faces.length).toBe(3900);
    expect(small.open).toBe(2);

    const indexed = toIndexed(shell);
    const flat = closeFlatMeshGaps(indexed);
    expect(flat).toBe(indexed);
    expect(flat.triangleCount).toBe(3900);
  });

  it("still closes a 1,000-edge sliver cleanly with finite normals and manifold output", () => {
    const sliver = torusSliver(500, 0.05);
    const small = closeSmallMeshHoles(sliver);
    expect(small.closed).toBe(1);
    expect(small.open).toBe(0);

    const flat = closeFlatMeshGaps(toIndexed(sliver));
    expect(everyEdgeTwice(flat)).toBe(true);
    for (let i = 0; i < flat.normals.length; i += 1) {
      expect(Number.isFinite(flat.normals[i])).toBe(true);
    }
  });
});
