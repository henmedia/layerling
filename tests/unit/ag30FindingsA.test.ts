import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { closedMeshFaceOrientation, closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { overhangArea } from "@/lib/overhang";

type Vec3 = [number, number, number];
type Face = [number, number, number];

/** A box of its own corners, wound outwards (or inwards with `inward`). */
function box(x: number, y: number, z: number, w: number, h: number, d: number, inward = false): { vertices: Vec3[]; faces: Face[] } {
  const vertices: Vec3[] = [];
  for (const dz of [0, d]) for (const dy of [0, h]) for (const dx of [0, w]) vertices.push([x + dx, y + dy, z + dz]);
  const faces: Face[] = [
    [0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6],
    [0, 1, 4], [1, 5, 4], [2, 6, 3], [3, 6, 7],
    [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5],
  ];
  return { vertices, faces: inward ? faces.map(([a, b, c]): Face => [a, c, b]) : faces };
}

function joined(...parts: Array<{ vertices: Vec3[]; faces: Face[] }>) {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  parts.forEach((part) => {
    const offset = vertices.length;
    vertices.push(...part.vertices);
    part.faces.forEach(([a, b, c]) => faces.push([a + offset, b + offset, c + offset]));
  });
  return { vertices, faces };
}

/** Outward normal (as turned by `flip`) of each face, by the face's centre. */
function normals(mesh: { vertices: Vec3[]; faces: Face[] }) {
  const { flip } = closedMeshFaceOrientation(mesh.vertices, mesh.faces);
  return mesh.faces.map((face, index) => {
    const [a, b, c] = face.map((corner) => mesh.vertices[corner]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [(u[1] * v[2] - u[2] * v[1]) * flip[index], (u[2] * v[0] - u[0] * v[2]) * flip[index], (u[0] * v[1] - u[1] * v[0]) * flip[index]];
    const centre = [0, 1, 2].map((axis) => (a[axis] + b[axis] + c[axis]) / 3);
    return { centre, n };
  });
}

describe("round 30 finding 1: closed cavities in a mesh", () => {
  it("takes a cavity off the volume and turns its walls into the cavity (manifold hollow cube)", async () => {
    const manifold = await Module();
    manifold.setup();
    const outer = manifold.Manifold.cube([40, 40, 40], true);
    const inner = manifold.Manifold.cube([36, 36, 36], true);
    const hollow = outer.subtract(inner);
    const mesh = hollow.getMesh();
    const vertices: Vec3[] = [];
    for (let index = 0; index < mesh.numVert; index += 1) {
      const at = index * mesh.numProp;
      vertices.push([mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]]);
    }
    const faces: Face[] = [];
    for (let index = 0; index < mesh.numTri; index += 1) faces.push([mesh.triVerts[index * 3], mesh.triVerts[index * 3 + 1], mesh.triVerts[index * 3 + 2]]);
    const wall = 40 ** 3 - 36 ** 3;
    expect(closedMeshVolume(vertices, faces)).toBeCloseTo(wall, 6);
    // Turned the other way round as stored, it is still the wall.
    expect(closedMeshVolume(vertices, faces.map(([a, b, c]): Face => [a, c, b]))).toBeCloseTo(wall, 6);
    // The cavity's floor (y = -18) faces up into the cavity, its ceiling (y = +18) down.
    for (const { centre, n } of normals({ vertices, faces })) {
      if (Math.abs(centre[1] + 18) < 1e-6 && Math.abs(n[1]) > 1e-9) expect(n[1]).toBeGreaterThan(0);
      if (Math.abs(centre[1] - 18) < 1e-6 && Math.abs(n[1]) > 1e-9) expect(n[1]).toBeLessThan(0);
    }
    // The cavity's ceiling overhangs (36 x 36), its floor does not; the outer bottom lies on the plate (y = -20).
    const { areaMm2, lowestY } = overhangArea(vertices, faces, 45, -20);
    expect(areaMm2).toBeCloseTo(36 * 36, 6);
    expect(lowestY).toBeCloseTo(18, 6);
    hollow.delete();
    inner.delete();
    outer.delete();
  });

  it("does the same for a hand-made hollow box, also with faces turned at random", () => {
    const hollow = joined(box(0, 0, 0, 10, 10, 10), box(2, 2, 2, 6, 6, 6, true));
    expect(closedMeshVolume(hollow.vertices, hollow.faces)).toBeCloseTo(1000 - 216, 9);
    const { pieceVolume } = closedMeshFaceOrientation(hollow.vertices, hollow.faces);
    expect(pieceVolume[0]).toBeCloseTo(1000, 9);
    expect(pieceVolume[1]).toBeCloseTo(-216, 9);
    // One face of each shell turned the wrong way: the majority still tells which way the shell runs.
    const mixed = hollow.faces.map((face, index): Face => (index === 3 || index === 17 ? [face[0], face[2], face[1]] : face));
    expect(closedMeshVolume(hollow.vertices, mixed)).toBeCloseTo(1000 - 216, 9);
  });

  it("leaves a single body, bodies side by side and a body merely placed inside another positive", () => {
    const one = box(0, 0, 0, 2, 3, 4);
    expect(closedMeshVolume(one.vertices, one.faces)).toBeCloseTo(24, 9);
    const apart = joined(box(0, 0, 0, 1, 1, 1), box(5, 0, 0, 2, 2, 2));
    const [small, large] = closedMeshFaceOrientation(apart.vertices, apart.faces).pieceVolume;
    expect(small).toBeCloseTo(1, 9);
    expect(large).toBeCloseTo(8, 9);
    // Wound the same way as the box around it: a separate body (as a slicer would read two objects), not a cavity.
    const nested = joined(box(0, 0, 0, 10, 10, 10), box(2, 2, 2, 6, 6, 6));
    expect(closedMeshVolume(nested.vertices, nested.faces)).toBeCloseTo(1216, 9);
    // A cavity inside a body inside a cavity: depth 2 is a body again.
    const three = joined(box(0, 0, 0, 10, 10, 10), box(1, 1, 1, 8, 8, 8, true), box(3, 3, 3, 4, 4, 4));
    expect(closedMeshVolume(three.vertices, three.faces)).toBeCloseTo(1000 - 512 + 64, 9);
  });

  it("leaves open meshes as they were", () => {
    const outer = box(0, 0, 0, 10, 10, 10);
    const inner = box(2, 2, 2, 6, 6, 6, true);
    // An open inner shell is not a cavity wall.
    const open = joined(outer, { vertices: inner.vertices, faces: inner.faces.slice(0, 10) });
    const { pieceVolume } = closedMeshFaceOrientation(open.vertices, open.faces);
    expect(pieceVolume.every((volume) => volume >= 0)).toBe(true);
  });
});
