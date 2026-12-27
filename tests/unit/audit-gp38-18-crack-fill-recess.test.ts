import { describe, expect, it } from "vitest";
import { crackFillBody } from "@/lib/surfaceTextureCracks";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function subdividedBox(nx: number, ny: number, nz: number, sx = 20, sy = 20, sz = 20) {
  const verts: number[] = [];
  const vMap = new Map<string, number>();
  const addV = (x: number, y: number, z: number) => {
    const k = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    let id = vMap.get(k);
    if (id === undefined) {
      id = verts.length / 3;
      verts.push(x, y, z);
      vMap.set(k, id);
    }
    return id;
  };
  const indices: number[] = [];
  const addFace = (nu: number, nv: number, pt: (u: number, v: number) => [number, number, number]) => {
    for (let i = 0; i < nu; i += 1) {
      for (let j = 0; j < nv; j += 1) {
        const a = addV(...pt(i / nu, j / nv));
        const b = addV(...pt((i + 1) / nu, j / nv));
        const c = addV(...pt((i + 1) / nu, (j + 1) / nv));
        const d = addV(...pt(i / nu, (j + 1) / nv));
        indices.push(a, b, c, a, c, d);
      }
    }
  };
  addFace(nx, nz, (u, v) => [(u - 0.5) * sx, sy / 2, (0.5 - v) * sz]);
  addFace(nx, nz, (u, v) => [(u - 0.5) * sx, -sy / 2, (v - 0.5) * sz]);
  addFace(nx, ny, (u, v) => [(u - 0.5) * sx, (v - 0.5) * sy, sz / 2]);
  addFace(nx, ny, (u, v) => [(0.5 - u) * sx, (v - 0.5) * sy, -sz / 2]);
  addFace(nz, ny, (u, v) => [sx / 2, (v - 0.5) * sy, (0.5 - u) * sz]);
  addFace(nz, ny, (u, v) => [-sx / 2, (v - 0.5) * sy, (u - 0.5) * sz]);
  const n = verts.length / 3;
  const dir = new Float64Array(n * 3);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const ux = verts[b * 3] - verts[a * 3], uy = verts[b * 3 + 1] - verts[a * 3 + 1], uz = verts[b * 3 + 2] - verts[a * 3 + 2];
    const vx = verts[c * 3] - verts[a * 3], vy = verts[c * 3 + 1] - verts[a * 3 + 1], vz = verts[c * 3 + 2] - verts[a * 3 + 2];
    const nx0 = uy * vz - uz * vy, ny0 = uz * vx - ux * vz, nz0 = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      dir[i * 3] += nx0;
      dir[i * 3 + 1] += ny0;
      dir[i * 3 + 2] += nz0;
    }
  }
  for (let i = 0; i < n; i += 1) {
    const len = Math.hypot(dir[i * 3], dir[i * 3 + 1], dir[i * 3 + 2]) || 1;
    dir[i * 3] /= len;
    dir[i * 3 + 1] /= len;
    dir[i * 3 + 2] /= len;
  }
  return { verts: new Float64Array(verts), indices: new Uint32Array(indices), dir };
}

describe("Audit gp38-18: crackFillBody splits fans across outside edges when recess > 0", () => {
  it("minimal case: two fill fans separated by an outside edge at a sunk border vertex stay 2-manifold", () => {
    // Center vertex 0 is on the border (g = recess = 0.5) and shares touching border edge (0, 1) between
    // two active triangles. Around vertex 0:
    //   1 (border), 2 (in), 3 (out), 4 (in), 5 (out), 6 (in)
    // Fan 1 (6, 1, 2) touches (0, 1) and sinks; Fan 2 (4) is separated from Fan 1 by outside edges (0, 3) and (0, 5)
    // and must NOT be merged into Fan 1 across those outside edges.
    const recess = 0.5;
    const pts: Array<[number, number, number]> = [
      [0, 0, 0],     // 0: border (sunk)
      [1, 0, 0],     // 1: border (sunk)
      [0.5, 1, 0],   // 2: inside
      [-0.5, 1, 0],  // 3: outside
      [-1, 0, 0],    // 4: inside
      [-0.5, -1, 0], // 5: outside
      [0.5, -1, 0],  // 6: inside
    ];
    const g = [recess, recess, 1.2, 0.0, 1.2, 0.0, 1.2];
    const dir = pts.flatMap(() => [0, 0, 1]);
    const out = pts.flatMap(([x, y, z], i) => [x, y, z - g[i]]);
    // Fan around 0 (CCW) plus outer ring triangles so every interior edge of the fill is closed.
    const indices = [
      0, 1, 2,
      0, 2, 3,
      0, 3, 4,
      0, 4, 5,
      0, 5, 6,
      0, 6, 1,
    ];
    // Add border ring around outer vertices so the fill is a closed volume on top and bottom.
    const ring: Array<[number, number, number]> = [
      [2, 0.8, 0],   // 7: out
      [2, -0.8, 0],  // 8: out
      [0, 2, 0],     // 9: out
      [-2, 0.8, 0],  // 10: out
      [-2, -0.8, 0], // 11: out
      [0, -2, 0],    // 12: out
    ];
    for (const [x, y, z] of ring) {
      out.push(x, y, z);
      g.push(0);
      dir.push(0, 0, 1);
    }
    indices.push(
      1, 7, 2,
      2, 7, 9,
      2, 9, 3,
      3, 10, 4,
      4, 10, 11,
      4, 11, 5,
      5, 12, 6,
      6, 12, 8,
      6, 8, 1,
      1, 8, 7,
    );
    const fill = crackFillBody(out, indices, g, dir, recess);
    expect(fill.indices.length).toBeGreaterThan(0);
    expect(surfaceMeshReport(fill.indices, fill.vertices.length / 3)).toMatchObject({
      openEdges: 0,
      nonManifoldEdges: 0,
    });
  });

  it("keeps seeded random positive-recess meshes with touching border edges closed and 2-manifold", () => {
    const rand = mulberry32(381801);
    const mesh = subdividedBox(4, 4, 4, 20, 20, 20);
    const n = mesh.verts.length / 3;
    for (let c = 0; c < 150; c += 1) {
      const recess = c % 4 === 0 ? 0 : c % 4 === 1 ? 0.2 : c % 4 === 2 ? 0.5 : rand() * 0.8;
      const g = new Float64Array(n);
      const mode = c % 5;
      for (let i = 0; i < n; i += 1) {
        const r = rand();
        if (mode === 0) g[i] = r < 0.35 ? recess : r < 0.65 ? recess + 0.1 + rand() * 0.9 : Math.max(0, recess - 0.1 - rand() * 0.4);
        else if (mode === 1) g[i] = r < 0.5 ? 0 : rand() * 1.2;
        else if (mode === 2) g[i] = r < 0.25 ? recess : r < 0.5 ? recess + rand() : 0;
        else if (mode === 3) g[i] = rand() * 1.5;
        else g[i] = r < 0.45 ? recess : r < 0.85 ? recess + 0.3 + rand() * 0.5 : Math.max(0, recess - 0.3);
      }
      const displaced = new Float64Array(mesh.verts.length);
      for (let i = 0; i < n; i += 1) {
        displaced[i * 3] = mesh.verts[i * 3] - mesh.dir[i * 3] * g[i];
        displaced[i * 3 + 1] = mesh.verts[i * 3 + 1] - mesh.dir[i * 3 + 1] * g[i];
        displaced[i * 3 + 2] = mesh.verts[i * 3 + 2] - mesh.dir[i * 3 + 2] * g[i];
      }
      const fill = crackFillBody(displaced, mesh.indices, g, mesh.dir, recess);
      const rep = surfaceMeshReport(fill.indices, fill.vertices.length / 3);
      expect(rep, `case ${c} (recess ${recess})`).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    }
  });
});
