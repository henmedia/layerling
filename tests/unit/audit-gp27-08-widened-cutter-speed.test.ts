import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  exportBodiesWithLooseHoles,
  widenedCutterMesh,
} from "@/lib/editorBooleans";
import { meshForShape, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp27-08: port GP26-09's flat open-addressing vertex welder and deduplicated edge-length
 * computation into `widenedCutterMesh` while keeping GP26-04's `weldByPosition` option and
 * GP27-03's `dot <= 0` acute-corner normal guard bit-identical (`Object.is`) to main.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let M: ManifoldToplevel;

beforeAll(async () => {
  await loadTextFonts();
  M = await manifoldModule();
  M.setup();
  rememberManifoldRuntime(M);
  kernel.runtime = Promise.resolve(M);
});

/** Verbatim pre-gp27-08 main implementation of `widenedCutterMesh` (with GP26-04 + GP27-03). */
function referenceMainWidenedCutterMesh(data: MeshData, distance: number, weldByPosition = true): MeshData {
  const vertCount = data.vertices.length;
  let slot: Int32Array | null = null;
  let slotCount = vertCount;
  if (weldByPosition) {
    const welded = new Map<string, number>();
    slot = new Int32Array(vertCount);
    for (let i = 0; i < vertCount; i += 1) {
      const v = data.vertices[i];
      const key = `${Math.round(v[0] * 1e5)},${Math.round(v[1] * 1e5)},${Math.round(v[2] * 1e5)}`;
      let id = welded.get(key);
      if (id === undefined) { id = welded.size; welded.set(key, id); }
      slot[i] = id;
    }
    slotCount = welded.size;
  }
  const faceCount = data.faces.length;
  const normals = new Float64Array(slotCount * 3);
  const faceNormals = new Float64Array(faceCount * 3);
  for (let f = 0; f < faceCount; f += 1) {
    const face = data.faces[f];
    const i0 = face[0];
    const i1 = face[1];
    const i2 = face[2];
    const a = data.vertices[i0];
    const b = data.vertices[i1];
    const c = data.vertices[i2];
    const ab0 = b[0] - a[0], ab1 = b[1] - a[1], ab2 = b[2] - a[2];
    const ac0 = c[0] - a[0], ac1 = c[1] - a[1], ac2 = c[2] - a[2];
    const cx = ab1 * ac2 - ab2 * ac1;
    const cy = ab2 * ac0 - ab0 * ac2;
    const cz = ab0 * ac1 - ab1 * ac0;
    const length = Math.hypot(cx, cy, cz);
    if (length < 1e-18) continue;
    const ux = cx / length, uy = cy / length, uz = cz / length;
    const fOff = f * 3;
    faceNormals[fOff] = ux;
    faceNormals[fOff + 1] = uy;
    faceNormals[fOff + 2] = uz;

    const l01 = Math.hypot(ab0, ab1, ab2);
    const l02 = Math.hypot(ac0, ac1, ac2);
    if (l01 >= 1e-12 && l02 >= 1e-12) {
      const angle = Math.acos(Math.max(-1, Math.min(1, (ab0 * ac0 + ab1 * ac1 + ab2 * ac2) / (l01 * l02))));
      const off = (slot ? slot[i0] : i0) * 3;
      normals[off] += ux * angle;
      normals[off + 1] += uy * angle;
      normals[off + 2] += uz * angle;
    }
    const bc0 = c[0] - b[0], bc1 = c[1] - b[1], bc2 = c[2] - b[2];
    const ba0 = a[0] - b[0], ba1 = a[1] - b[1], ba2 = a[2] - b[2];
    const l11 = Math.hypot(bc0, bc1, bc2);
    const l12 = Math.hypot(ba0, ba1, ba2);
    if (l11 >= 1e-12 && l12 >= 1e-12) {
      const angle = Math.acos(Math.max(-1, Math.min(1, (bc0 * ba0 + bc1 * ba1 + bc2 * ba2) / (l11 * l12))));
      const off = (slot ? slot[i1] : i1) * 3;
      normals[off] += ux * angle;
      normals[off + 1] += uy * angle;
      normals[off + 2] += uz * angle;
    }
    const ca0 = a[0] - c[0], ca1 = a[1] - c[1], ca2 = a[2] - c[2];
    const cb0 = b[0] - c[0], cb1 = b[1] - c[1], cb2 = b[2] - c[2];
    const l21 = Math.hypot(ca0, ca1, ca2);
    const l22 = Math.hypot(cb0, cb1, cb2);
    if (l21 >= 1e-12 && l22 >= 1e-12) {
      const angle = Math.acos(Math.max(-1, Math.min(1, (ca0 * cb0 + ca1 * cb1 + ca2 * cb2) / (l21 * l22))));
      const off = (slot ? slot[i2] : i2) * 3;
      normals[off] += ux * angle;
      normals[off + 1] += uy * angle;
      normals[off + 2] += uz * angle;
    }
  }
  for (let s = 0; s < slotCount; s += 1) {
    const off = s * 3;
    const nx = normals[off], ny = normals[off + 1], nz = normals[off + 2];
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) {
      normals[off] = 0;
      normals[off + 1] = 0;
      normals[off + 2] = 0;
    } else {
      normals[off] = nx / length;
      normals[off + 1] = ny / length;
      normals[off + 2] = nz / length;
    }
  }
  let badSlots: Uint8Array | null = null;
  for (let f = 0; f < faceCount; f += 1) {
    const fOff = f * 3;
    const ux = faceNormals[fOff], uy = faceNormals[fOff + 1], uz = faceNormals[fOff + 2];
    if (ux === 0 && uy === 0 && uz === 0) continue;
    const face = data.faces[f];
    for (let c = 0; c < 3; c += 1) {
      const s = slot ? slot[face[c]] : face[c];
      const off = s * 3;
      const dx = normals[off], dy = normals[off + 1], dz = normals[off + 2];
      if (dx === 0 && dy === 0 && dz === 0) continue;
      if (dx * ux + dy * uy + dz * uz <= 0) {
        if (!badSlots) badSlots = new Uint8Array(slotCount);
        badSlots[s] = 1;
      }
    }
  }
  if (badSlots) {
    const slotUniqueNormals = new Map<number, Vec3[]>();
    for (let f = 0; f < faceCount; f += 1) {
      const fOff = f * 3;
      const ux = faceNormals[fOff], uy = faceNormals[fOff + 1], uz = faceNormals[fOff + 2];
      if (ux === 0 && uy === 0 && uz === 0) continue;
      const face = data.faces[f];
      for (let c = 0; c < 3; c += 1) {
        const s = slot ? slot[face[c]] : face[c];
        if (!badSlots[s]) continue;
        let uniq = slotUniqueNormals.get(s);
        if (!uniq) {
          uniq = [];
          slotUniqueNormals.set(s, uniq);
        }
        if (!uniq.some(([nx, ny, nz]) => nx * ux + ny * uy + nz * uz > 1 - 1e-7)) {
          uniq.push([ux, uy, uz]);
        }
      }
    }
    for (const [s, uniq] of slotUniqueNormals) {
      if (uniq.length < 2) continue;
      let dx = 0, dy = 0, dz = 0;
      for (const [nx, ny, nz] of uniq) {
        dx += nx; dy += ny; dz += nz;
      }
      let dlen = Math.hypot(dx, dy, dz);
      if (dlen > 1e-12) { dx /= dlen; dy /= dlen; dz /= dlen; }
      for (let iter = 0; iter < 64; iter += 1) {
        let minDot = Number.POSITIVE_INFINITY;
        let worst = -1;
        for (let k = 0; k < uniq.length; k += 1) {
          const dot = dx * uniq[k][0] + dy * uniq[k][1] + dz * uniq[k][2];
          if (dot < minDot) { minDot = dot; worst = k; }
        }
        if (minDot > 1e-4) break;
        const step = 0.5 / (1 + iter * 0.1);
        dx += step * uniq[worst][0];
        dy += step * uniq[worst][1];
        dz += step * uniq[worst][2];
        dlen = Math.hypot(dx, dy, dz);
        if (dlen < 1e-12) break;
        dx /= dlen; dy /= dlen; dz /= dlen;
      }
      let minFinal = Number.POSITIVE_INFINITY;
      for (const [nx, ny, nz] of uniq) {
        const dot = dx * nx + dy * ny + dz * nz;
        if (dot < minFinal) minFinal = dot;
      }
      const off = s * 3;
      if (minFinal > 1e-6) {
        normals[off] = dx;
        normals[off + 1] = dy;
        normals[off + 2] = dz;
      } else {
        normals[off] = 0;
        normals[off + 1] = 0;
        normals[off + 2] = 0;
      }
    }
  }
  const vertices: Vec3[] = new Array(vertCount);
  for (let index = 0; index < vertCount; index += 1) {
    const v = data.vertices[index];
    const off = (slot ? slot[index] : index) * 3;
    const dx = normals[off], dy = normals[off + 1], dz = normals[off + 2];
    vertices[index] = dx === 0 && dy === 0 && dz === 0
      ? v
      : [v[0] + dx * distance, v[1] + dy * distance, v[2] + dz * distance];
  }
  return { ...data, vertices };
}

function makeTorus(uSegs: number, vSegs: number, R = 10, r = 3, soup = false): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (let u = 0; u < uSegs; u += 1) {
    const phi = (u / uSegs) * Math.PI * 2;
    const cp = Math.cos(phi), sp = Math.sin(phi);
    for (let v = 0; v < vSegs; v += 1) {
      const th = (v / vSegs) * Math.PI * 2;
      const ct = Math.cos(th), st = Math.sin(th);
      const rad = R + r * ct;
      vertices.push([rad * cp, r * st + r, rad * sp]);
    }
  }
  for (let u = 0; u < uSegs; u += 1) {
    const u1 = (u + 1) % uSegs;
    for (let v = 0; v < vSegs; v += 1) {
      const v1 = (v + 1) % vSegs;
      const a = u * vSegs + v, b = u1 * vSegs + v, c = u1 * vSegs + v1, d = u * vSegs + v1;
      faces.push([a, b, c], [a, c, d]);
    }
  }
  if (!soup) return { name: `torus_${uSegs}x${vSegs}`, vertices, faces };
  const sv: Vec3[] = [];
  const sf: [number, number, number][] = [];
  for (let f = 0; f < faces.length; f += 1) {
    const [a, b, c] = faces[f];
    sv.push([...vertices[a]], [...vertices[b]], [...vertices[c]]);
    sf.push([f * 3, f * 3 + 1, f * 3 + 2]);
  }
  return { name: `torus_soup_${uSegs}x${vSegs}`, vertices: sv, faces: sf };
}

function makeSeededRandomMesh(seed: number, vertCount: number, faceCount: number): MeshData {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
  const vertices: Vec3[] = [];
  for (let i = 0; i < vertCount; i += 1) {
    // Repeat some vertices at tiny offsets to exercise welding & hash collisions.
    if (i > 3 && next() < 0.35) {
      const src = vertices[Math.floor(next() * i)];
      vertices.push([src[0] + (next() - 0.5) * 1e-6, src[1], src[2]]);
    } else {
      vertices.push([(next() - 0.5) * 40, (next() - 0.5) * 40, (next() - 0.5) * 40]);
    }
  }
  const faces: [number, number, number][] = [];
  for (let f = 0; f < faceCount; f += 1) {
    faces.push([
      Math.floor(next() * vertCount),
      Math.floor(next() * vertCount),
      Math.floor(next() * vertCount),
    ]);
  }
  return { name: `rand_${seed}`, vertices, faces };
}

describe("Audit gp27-08: widenedCutterMesh speed-up with strict Object.is bit-identity", () => {
  it("matches main's widenedCutterMesh bit-for-bit across small, mirrored, acute, degenerate, text, non-finite, and random meshes", () => {
    const tet: MeshData = {
      name: "tetra",
      vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]],
      faces: [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]],
    };
    const textAsset = toolbarShapeAssets.find((a) => a.kind === "text")!;
    const textMesh = meshForShape({
      ...makeShapeFromAsset(textAsset, 0, 0),
      id: "txt", text: "LAYER", fontSize: 14, height: 5, x: 0, z: 0, elevation: 0,
    });
    const windowMesh = meshForShape({
      ...makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "windowFrame")!, 0, 0),
      id: "win", x: 0, z: 0, elevation: 0,
    });
    // Acute wedge whose angle-weighted mean points inwards on the small face (triggers GP27-03 badSlots).
    const acuteCornerMesh: MeshData = {
      name: "acute-bad-slot",
      vertices: [
        [0, 0, 0],
        [10, 0, 0],
        [0, 10, 0],
        [-10, 0, 0],
        [0, -10, 0],
        [0, -0.2, 10],
        [0, 0.2, -10],
      ],
      faces: [
        [0, 1, 2],
        [0, 2, 3],
        [0, 3, 4],
        [0, 4, 5],
        [0, 5, 1],
        [0, 6, 1],
      ],
    };
    // Coordinates exceeding 32-bit int after `* 1e5` to verify Float64 equality check in hash table.
    const largeCoordMesh: MeshData = {
      name: "large-coords",
      vertices: [
        [1e7, 0, 0],
        [1e7 + 1, 0, 0],
        [1e7, 1, 0],
        [1e7 + 0x1_0000_0000 * 1e-5, 0, 0],
        [1e7 + 0x1_0000_0000 * 1e-5, 1, 0],
        [1e7 + 0x1_0000_0000 * 1e-5 + 1, 0, 1],
      ],
      faces: [[0, 1, 2], [3, 4, 5]],
    };

    const cases: MeshData[] = [
      { name: "empty", vertices: [], faces: [] },
      tet,
      { ...tet, name: "mirrored-tet", vertices: tet.vertices.map(([x, y, z]) => [-x, y, z] as Vec3) },
      { ...tet, name: "neg-scale-tet", vertices: tet.vertices.map(([x, y, z]) => [-x * 0.2, -y * 0.3, -z * 0.4] as Vec3) },
      { name: "neg-zero", vertices: [[-0, -0, -0], [1, -0, 0], [0, 1, -0], [0, 0, 1]], faces: tet.faces },
      { name: "knife", vertices: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], faces: [[0, 1, 2], [0, 2, 1]] },
      { name: "degen-edge", vertices: [[0, 0, 0], [1e-13, 0, 0], [0, 1, 0], [1, 1, 0]], faces: [[0, 1, 2], [0, 2, 3]] },
      { name: "nan-coord", vertices: [[Number.NaN, 0, 0], [1, 0, 0], [0, 1, 0]], faces: [[0, 1, 2]] },
      { name: "inf-coord", vertices: [[Number.POSITIVE_INFINITY, 0, 0], [1, 0, 0], [0, 1, 0]], faces: [[0, 1, 2]] },
      acuteCornerMesh,
      largeCoordMesh,
      makeTorus(24, 16, 10, 3, false),
      makeTorus(24, 16, 10, 3, true),
      textMesh,
      windowMesh,
    ];
    for (let seed = 1; seed <= 30; seed += 1) {
      cases.push(makeSeededRandomMesh(seed * 7919, 25, 45));
    }

    for (const weld of [true, false]) {
      for (const mesh of cases) {
        const expected = referenceMainWidenedCutterMesh(mesh, 0.001, weld);
        const actual = widenedCutterMesh(mesh, 0.001, weld);
        expect(actual.faces, `${mesh.name} weld=${weld} faces`).toEqual(expected.faces);
        expect(actual.vertices.length, `${mesh.name} weld=${weld} vlen`).toBe(expected.vertices.length);
        for (let i = 0; i < expected.vertices.length; i += 1) {
          for (let k = 0; k < 3; k += 1) {
            expect(
              Object.is(actual.vertices[i][k], expected.vertices[i][k]),
              `${mesh.name} weld=${weld} v[${i}][${k}]`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it("keeps exportBodiesWithLooseHoles flush-copy and text-hole cuts clean with the faster widenedCutterMesh", async () => {
    const plate = sceneShape({
      id: "plate", name: "plate", kind: "box", color: "#888888",
      x: 0, z: 0, elevation: 0, width: 60, depth: 30, height: 6,
    });
    const textAsset = toolbarShapeAssets.find((a) => a.kind === "text")!;
    const textHole: WorkplaneShape = {
      ...makeShapeFromAsset(textAsset, 0, 0),
      id: "txt-hole", text: "HI", fontSize: 12, height: 6, x: 0, z: 0, elevation: 0, hole: true,
    };
    const cut = await exportBodiesWithLooseHoles([plate, textHole]);
    expect(cut.holeCutsFailed).toBe(0);
    expect(cut.cut).toEqual([true]);
    expect(cut.meshes[0].faces.length).toBeGreaterThan(12);

    const win = {
      ...makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "windowFrame")!, 0, 0),
      id: "win-solid", x: 0, z: 0, elevation: 0,
    };
    const flush = await exportBodiesWithLooseHoles([win, { ...win, id: "win-hole", hole: true }]);
    expect(flush.holeCutsFailed).toBe(0);
    expect(flush.meshes).toHaveLength(0);
  });
});
