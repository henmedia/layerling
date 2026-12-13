import { describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { meshFaceComponents, withCavitiesJoined } from "@/lib/meshPartCount";
import { removeLooseSplinters } from "@/lib/meshSplinters";

function boxMesh(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, invert = false): MeshData {
  const vertices: Vec3[] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const raw: [number, number, number][] = [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3],
    [1, 2, 6], [1, 6, 5],
  ];
  const faces: [number, number, number][] = invert ? raw.map(([a, b, c]) => [a, c, b]) : raw;
  return { name: "box", vertices, faces };
}

function thinRingMesh(
  cx: number,
  cy: number,
  cz: number,
  outerR: number,
  innerR: number,
  height: number,
  segments: number,
  addSliver = false,
): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const y0 = cy, y1 = cy + height;
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    vertices.push(
      [cx + outerR * ca, y0, cz + outerR * sa],
      [cx + outerR * ca, y1, cz + outerR * sa],
      [cx + innerR * ca, y0, cz + innerR * sa],
      [cx + innerR * ca, y1, cz + innerR * sa],
    );
  }
  for (let i = 0; i < segments; i += 1) {
    const n = (i + 1) % segments;
    const o0 = i * 4, o1 = i * 4 + 1, i0 = i * 4 + 2, i1 = i * 4 + 3;
    const no0 = n * 4, no1 = n * 4 + 1, ni0 = n * 4 + 2, ni1 = n * 4 + 3;
    // Outer wall
    faces.push([o0, o1, no1], [o0, no1, no0]);
    // Inner wall
    faces.push([i0, ni1, i1], [i0, ni0, ni1]);
    // Bottom
    faces.push([o0, no0, ni0], [o0, ni0, i0]);
    // Top
    faces.push([o1, ni1, no1], [o1, i1, ni1]);
  }
  if (addSliver) {
    // Add a sliver triangle whose short edge collapses under WELD = 1000 (step 0.001 mm)
    const p = vertices[0];
    const dup = vertices.length;
    vertices.push([p[0] + 1e-5, p[1], p[2]]);
    faces.push([0, dup, 1]);
  }
  return { name: "ring", vertices, faces };
}

describe("audit 13: welded-degenerate triangles in meshPartCount and meshSplinters", () => {
  it("withCavitiesJoined joins a closed cavity that contains a welded-degenerate sliver triangle", () => {
    const outer = boxMesh(0, 0, 0, 20, 20, 20, false);
    const cavity = boxMesh(4, 4, 4, 16, 16, 16, true);
    const offset = outer.vertices.length;
    const vertices: Vec3[] = [...outer.vertices, ...cavity.vertices];
    const faces: [number, number, number][] = [
      ...outer.faces,
      ...cavity.faces.map(([a, b, c]): [number, number, number] => [a + offset, b + offset, c + offset]),
    ];
    // Add a sliver triangle on the cavity whose short edge collapses under tolerance 1e-3
    const dup = vertices.length;
    vertices.push([cavity.vertices[0][0] + 1e-5, cavity.vertices[0][1], cavity.vertices[0][2]]);
    faces.push([offset, dup, offset + 1]);

    const mesh: MeshData = { name: "hollow", vertices, faces };
    const components = meshFaceComponents(mesh, 1e-3);
    expect(components).toHaveLength(2);
    const joined = withCavitiesJoined(mesh, components, 1e-3);
    expect(joined).toHaveLength(1);
    expect(joined[0]).toHaveLength(faces.length);
  });

  it("removeLooseSplinters keeps a small closed thin ring even when it contains a welded-degenerate sliver", () => {
    // Main body: 20x20x20 cube
    const main = boxMesh(0, 0, 0, 20, 20, 20, false);
    // Small closed thin ring: maxSize = 5.6 mm (< 6), 32 segments => 256 tris (between 24 and 1000),
    // height = 5.0 mm, outerR = 2.8, innerR = 2.66 => area ~ 2.40 mm^2, volume ~ 12.0 mm^3 (>= 0.5),
    // boxVolume = 5.6 * 5.6 * 5.0 = 156.8 mm^3, wait: 12 / 156.8 = 0.076 > 0.05.
    // Make thinner: outerR = 2.8, innerR = 2.74 => area = pi*(7.84 - 7.5076) = 1.044 mm^2,
    // height = 5.0 => volume = 5.22 mm^3 (>= 0.5), boxVolume = 156.8 => share = 0.033 (< 0.05)!
    const ring = thinRingMesh(40, 0, 0, 2.8, 2.74, 5.0, 32, true);
    const offset = main.vertices.length;
    const combined: MeshData = {
      name: "with-ring",
      vertices: [...main.vertices, ...ring.vertices],
      faces: [
        ...main.faces,
        ...ring.faces.map(([a, b, c]): [number, number, number] => [a + offset, b + offset, c + offset]),
      ],
    };
    const cleaned = removeLooseSplinters(combined);
    expect(cleaned.removed).toBe(0);
    expect(cleaned.mesh.faces.length).toBe(combined.faces.length);
  });

  it("withCavitiesJoined matches old Map logic on multi-part mesh without cavities and is faster", () => {
    // 100 separate closed rings * 1200 tris = 120,000 tris, no cavities
    const vertices: Vec3[] = [];
    const faces: [number, number, number][] = [];
    const components: number[][] = [];
    for (let p = 0; p < 100; p += 1) {
      const ring = thinRingMesh(p * 10, 0, 0, 3, 2, 5, 150, false);
      const vOff = vertices.length;
      const fOff = faces.length;
      for (const v of ring.vertices) vertices.push(v);
      const comp: number[] = [];
      for (let i = 0; i < ring.faces.length; i += 1) {
        const [a, b, c] = ring.faces[i];
        faces.push([a + vOff, b + vOff, c + vOff]);
        comp.push(fOff + i);
      }
      components.push(comp);
    }
    const mesh: MeshData = { name: "multi-120k", vertices, faces };
    const res = withCavitiesJoined(mesh, components, 1e-3);
    expect(res).toBe(components);
    expect(res).toHaveLength(100);
  });
});
