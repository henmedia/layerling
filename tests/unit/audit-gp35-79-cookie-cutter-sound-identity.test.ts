import { createHash } from "node:crypto";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { COOKIE_CUTTER_DEFAULTS, cookieCutterFillets, cookieCutterProfiles, normalizeCookieCutterOptions } from "@/lib/cookieCutter";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import type { SketchProfile } from "@/types/layerling";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function meshSha256(mesh: { positions: Float32Array; indices: Uint32Array }) {
  const h = createHash("sha256");
  const vb = Buffer.allocUnsafe(mesh.positions.length * 8);
  for (let i = 0; i < mesh.positions.length; i += 1) {
    const val = mesh.positions[i]!;
    vb.writeDoubleLE(val === 0 ? 0 : val, i * 8);
  }
  h.update(vb);
  const ib = Buffer.allocUnsafe(mesh.indices.length * 4);
  for (let i = 0; i < mesh.indices.length; i += 1) ib.writeUInt32LE(mesh.indices[i]!, i * 4);
  h.update(ib);
  return h.digest("hex");
}

function inspectFilletMesh(mesh: { positions: Float32Array; indices: Uint32Array }) {
  const vertices: Array<[number, number, number]> = [];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    vertices.push([mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]]);
  }
  const { ids } = weldOnGrid(vertices, 1e-5);
  const edges = new EdgeTable(mesh.indices.length);
  const fwd = new Uint32Array(edges.capacity);
  const bwd = new Uint32Array(edges.capacity);
  const used: number[] = [];
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.indices[i], b = mesh.indices[i + 1], c = mesh.indices[i + 2];
    const ia = ids[a], ib = ids[b], ic = ids[c];
    if (ia === ib || ib === ic || ic === ia) continue;
    for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]]) {
      const s = edges.slot(u, v);
      if (edges.added) used.push(s);
      if (u < v) fwd[s] += 1;
      else bwd[s] += 1;
    }
  }
  let openEdges = 0, nonManifoldEdges = 0, flippedEdges = 0;
  for (const s of used) {
    const total = fwd[s] + bwd[s];
    if (total === 1) openEdges += 1;
    else if (total > 2) nonManifoldEdges += 1;
    else if (fwd[s] !== 1 || bwd[s] !== 1) flippedEdges += 1;
  }
  return { openEdges, nonManifoldEdges, flippedEdges };
}

describe("Audit gp35-79: cookie cutter fillets stay bit-identical when already clean", () => {
  it("preserves exact v1.214.0 vertex/triangle layout on a sound cutter while still repairing non-manifold seams", () => {
    const square: SketchProfile = {
      points: [
        { id: "o-0", x: -19.05, z: -19.05, mode: "corner" },
        { id: "o-1", x: 19.05, z: -19.05, mode: "corner" },
        { id: "o-2", x: 19.05, z: 19.05, mode: "corner" },
        { id: "o-3", x: -19.05, z: 19.05, mode: "corner" },
      ],
      segments: [
        { id: "os-0", startId: "o-0", endId: "o-1", kind: "line" },
        { id: "os-1", startId: "o-1", endId: "o-2", kind: "line" },
        { id: "os-2", startId: "o-2", endId: "o-3", kind: "line" },
        { id: "os-3", startId: "o-3", endId: "o-0", kind: "line" },
      ],
    };
    const soundOptions = normalizeCookieCutterOptions({
      ...COOKIE_CUTTER_DEFAULTS,
      wall: 2.77,
      height: 16.42,
      rim: 5.43,
      rimHeight: 5.66,
      edge: 2.03,
      mirror: false,
      inner: true,
      imprint: 10.14,
      innerEdge: false,
      bridgeCount: 4,
      bridge: 7.99,
      bridgeHeight: 0.91,
      plate: 0,
      fillet: 2.39,
    });
    const soundMesh = cookieCutterFillets(runtime, cookieCutterProfiles(square, soundOptions), soundOptions)!;
    expect(soundMesh).not.toBeNull();
    expect(inspectFilletMesh(soundMesh)).toEqual({ openEdges: 0, nonManifoldEdges: 0, flippedEdges: 0 });
    expect(soundMesh.positions.length / 3).toBe(5776);
    expect(soundMesh.indices.length / 3).toBe(11552);
    expect(meshSha256(soundMesh)).toBe("cd77feff3230e912dd6b1d155f94d04feba2b17c8cc03942ba5b8e47e7c25861");
  });
});
