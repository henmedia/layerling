import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { EdgeTable } from "@/lib/edgeTable";
import { createGearGeometry } from "@/lib/gearGeometry";
import { weldOnGrid } from "@/lib/gridWeld";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function inspectGear(options: Parameters<typeof createGearGeometry>[0]) {
  const geom = createGearGeometry(options);
  const pos = geom.getAttribute("position");
  const idx = geom.getIndex();
  const vertices: Array<[number, number, number]> = [];
  for (let i = 0; i < pos.count; i += 1) vertices.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  const faces: Array<[number, number, number]> = [];
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) faces.push([idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]);
  } else {
    for (let i = 0; i < pos.count; i += 3) faces.push([i, i + 1, i + 2]);
  }
  const { ids, count } = weldOnGrid(vertices, 1e-4);
  const edges = new EdgeTable(faces.length * 3);
  const fwd = new Uint32Array(edges.capacity);
  const bwd = new Uint32Array(edges.capacity);
  const used: number[] = [];
  let signedVolume = 0;
  const vertProps = new Float32Array(count * 3);
  const triVerts = new Uint32Array(faces.length * 3);
  let triCount = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const id = ids[i]!;
    vertProps[id * 3] = vertices[i]![0];
    vertProps[id * 3 + 1] = vertices[i]![1];
    vertProps[id * 3 + 2] = vertices[i]![2];
  }
  for (const [a, b, c] of faces) {
    const ia = ids[a]!, ib = ids[b]!, ic = ids[c]!;
    if (ia === ib || ib === ic || ic === ia) continue;
    triVerts[triCount * 3] = ia;
    triVerts[triCount * 3 + 1] = ib;
    triVerts[triCount * 3 + 2] = ic;
    triCount += 1;
    for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]]) {
      const s = edges.slot(u, v);
      if (edges.added) used.push(s);
      if (u < v) fwd[s] += 1;
      else bwd[s] += 1;
    }
    const va = vertices[a]!, vb = vertices[b]!, vc = vertices[c]!;
    signedVolume += (
      va[0] * (vb[1] * vc[2] - vb[2] * vc[1])
      + va[1] * (vb[2] * vc[0] - vb[0] * vc[2])
      + va[2] * (vb[0] * vc[1] - vb[1] * vc[0])
    ) / 6;
  }
  let openEdges = 0, nonManifoldEdges = 0, flippedEdges = 0;
  for (const s of used) {
    const total = fwd[s] + bwd[s];
    if (total === 1) openEdges += 1;
    else if (total > 2) nonManifoldEdges += 1;
    else if (fwd[s] !== 1 || bwd[s] !== 1) flippedEdges += 1;
  }
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: vertProps, triVerts: triVerts.subarray(0, triCount * 3) });
  let manifoldStatus = "error";
  try {
    const solid = runtime.Manifold.ofMesh(mesh);
    manifoldStatus = solid.status();
    solid.delete();
  } catch (err) {
    manifoldStatus = String(err);
  }
  geom.dispose();
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume, manifoldStatus };
}

describe("Audit gp35-79: ratchet gear caps retry when Earcut emits a collinear bridge sliver", () => {
  it("builds a manifold watertight mesh without flipped cap edges on rat-1069", () => {
    const res = inspectGear({
      width: 129.92,
      depth: 129.92,
      height: 24.61,
      teeth: 30,
      toothSize: 4.06,
      centerHoleSize: 46.1,
      gearType: "ratchet",
      ratchetToothDepth: 0.67,
      ratchetDirection: "clockwise",
    });
    expect(res.openEdges).toBe(0);
    expect(res.nonManifoldEdges).toBe(0);
    expect(res.flippedEdges).toBe(0);
    expect(res.signedVolume).toBeGreaterThan(0);
    expect(res.manifoldStatus).toBe("NoError");
  });
});
