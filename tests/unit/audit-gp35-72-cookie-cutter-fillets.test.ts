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

function squares(...rings: Array<[number, number, number]>): SketchProfile {
  const profile: SketchProfile = { points: [], segments: [] };
  rings.forEach(([cx, cz, half], ring) => {
    [[-half, -half], [half, -half], [half, half], [-half, half]].forEach(([x, z], index) => {
      profile.points.push({ id: `r${ring}-${index}`, x: cx + x, z: cz + z, mode: "corner" });
      profile.segments.push({ id: `t${ring}-${index}`, startId: `r${ring}-${index}`, endId: `r${ring}-${(index + 1) % 4}`, kind: "line" });
    });
  });
  return profile;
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
  let signedVolume = 0;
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
    const va = vertices[a], vb = vertices[b], vc = vertices[c];
    signedVolume += (
      va[0] * (vb[1] * vc[2] - vb[2] * vc[1])
      + va[1] * (vb[2] * vc[0] - vb[0] * vc[2])
      + va[2] * (vb[0] * vc[1] - vb[1] * vc[0])
    ) / 6;
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  let flippedEdges = 0;
  for (const s of used) {
    const total = fwd[s] + bwd[s];
    if (total === 1) openEdges += 1;
    else if (total > 2) nonManifoldEdges += 1;
    else if (fwd[s] !== 1 || bwd[s] !== 1) flippedEdges += 1;
  }
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume };
}

describe("audit gp35-72: cookie cutter fillet steps fuse into a clean 2-manifold solid", () => {
  it("leaves zero open, flipped, or non-manifold edges across tall and stepped fillets", () => {
    const framed = squares([0, 0, 20], [0, 0, 8]);
    const cases = [
      { fillet: 5, rim: 3, rimHeight: 2, height: 15, plate: 0 },
      { fillet: 5, rim: 5, height: 5, rimHeight: 0.4, bridgeHeight: 0.6, imprint: 1.5 },
      { fillet: 3, rim: 4, rimHeight: 1.5, height: 12, plate: 1.2 },
    ];
    for (const given of cases) {
      const options = normalizeCookieCutterOptions({ ...COOKIE_CUTTER_DEFAULTS, mirror: false, ...given });
      const mesh = cookieCutterFillets(runtime, cookieCutterProfiles(framed, options), options)!;
      expect(mesh).not.toBeNull();
      const res = inspectFilletMesh(mesh);
      expect(res.openEdges).toBe(0);
      expect(res.nonManifoldEdges).toBe(0);
      expect(res.flippedEdges).toBe(0);
      expect(res.signedVolume).toBeGreaterThan(0);
    }
  });
});
