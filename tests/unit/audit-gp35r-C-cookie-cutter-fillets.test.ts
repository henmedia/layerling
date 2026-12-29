import { createHash } from "node:crypto";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { cookieCutterFillets, cookieCutterProfiles, normalizeCookieCutterOptions, type CookieCutterOptions } from "@/lib/cookieCutter";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import type { SketchProfile } from "@/types/layerling";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function polygonProfile(rings: Array<{ prefix: string; pts: Array<[number, number]> }>): SketchProfile {
  const points: SketchProfile["points"] = [];
  const segments: SketchProfile["segments"] = [];
  for (const { prefix, pts } of rings) {
    pts.forEach(([x, z], i) => {
      points.push({ id: `${prefix}-${i}`, x, z, mode: "corner" });
      segments.push({ id: `${prefix}s-${i}`, startId: `${prefix}-${i}`, endId: `${prefix}-${(i + 1) % pts.length}`, kind: "line" });
    });
  }
  return { points, segments };
}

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
    vertices.push([mesh.positions[i]!, mesh.positions[i + 1]!, mesh.positions[i + 2]!]);
  }
  const { ids } = weldOnGrid(vertices, 1e-5);
  const edges = new EdgeTable(mesh.indices.length);
  const fwd = new Uint32Array(edges.capacity);
  const bwd = new Uint32Array(edges.capacity);
  const used: number[] = [];
  let signedVolume = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.indices[i]!, b = mesh.indices[i + 1]!, c = mesh.indices[i + 2]!;
    const ia = ids[a]!, ib = ids[b]!, ic = ids[c]!;
    if (ia === ib || ib === ic || ic === ia) continue;
    for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]] as const) {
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
    const total = fwd[s]! + bwd[s]!;
    if (total === 1) openEdges += 1;
    else if (total > 2) nonManifoldEdges += 1;
    else if (fwd[s] !== 1 || bwd[s] !== 1) flippedEdges += 1;
  }
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume };
}

describe("Audit gp35r-C: cookie cutter fillets leave no residual non-manifold corner slivers", () => {
  it("repairs residual 2-4 non-manifold vertical corner edges while keeping sound overlapped cutters bit-identical", () => {
    const brokenCases: Array<{ name: string; profile: SketchProfile; options: CookieCutterOptions }> = [
      {
        name: "cc-52",
        profile: polygonProfile([
          {
            prefix: "o",
            pts: [
              [22.11, 0], [11.95, 5.76], [13.79, 17.29], [2.95, 12.93], [-4.92, 21.56],
              [-8.27, 10.37], [-19.92, 9.59], [-13.27, 0], [-19.92, -9.59], [-8.27, -10.37],
              [-4.92, -21.56], [2.95, -12.93], [13.79, -17.29], [11.95, -5.76],
            ],
          },
          { prefix: "i", pts: [[-4.14, -4.14], [4.14, -4.14], [4.14, 4.14], [-4.14, 4.14]] },
        ]),
        options: normalizeCookieCutterOptions({
          wall: 1.88, height: 18.76, rim: 1.17, rimHeight: 0.94, edge: 1.35, mirror: true,
          inner: false, imprint: 0, innerEdge: false, bridgeCount: 3, bridge: 5.5, bridgeHeight: 3.46, plate: 3.12, fillet: 4.78,
        }),
      },
      {
        name: "cc-372",
        profile: polygonProfile([
          {
            prefix: "o",
            pts: [
              [19.62, 0], [6.83, 4.96], [6.06, 18.66], [-2.61, 8.02], [-15.87, 11.53],
              [-8.44, 0], [-15.87, -11.53], [-2.61, -8.02], [6.06, -18.66], [6.83, -4.96],
            ],
          },
        ]),
        options: normalizeCookieCutterOptions({
          wall: 0.79, height: 20.52, rim: 3.26, rimHeight: 1.36, edge: 0.67, mirror: false,
          inner: true, imprint: 9.31, innerEdge: false, bridgeCount: 2, bridge: 4.45, bridgeHeight: 2.74, plate: 3.28, fillet: 3.28,
        }),
      },
      {
        name: "cc-72",
        profile: polygonProfile([
          {
            prefix: "o",
            pts: [
              [32.89, 0], [11.97, 8.7], [10.16, 31.28], [-4.57, 14.08], [-26.61, 19.33],
              [-14.8, 0], [-26.61, -19.33], [-4.57, -14.08], [10.16, -31.28], [11.97, -8.7],
            ],
          },
          { prefix: "i", pts: [[-5.35, -5.35], [5.35, -5.35], [5.35, 5.35], [-5.35, 5.35]] },
        ]),
        options: normalizeCookieCutterOptions({
          wall: 0.77, height: 13.4, rim: 1.72, rimHeight: 0.6, edge: 0.62, mirror: false,
          inner: true, imprint: 0, innerEdge: false, bridgeCount: 5, bridge: 6.47, bridgeHeight: 1.62, plate: 3.52, fillet: 1.9,
        }),
      },
    ];

    for (const { name, profile, options } of brokenCases) {
      const mesh = cookieCutterFillets(runtime, cookieCutterProfiles(profile, options), options)!;
      expect(mesh, name).not.toBeNull();
      const info = inspectFilletMesh(mesh);
      expect({ name, openEdges: info.openEdges, nonManifoldEdges: info.nonManifoldEdges, flippedEdges: info.flippedEdges }).toEqual({
        name,
        openEdges: 0,
        nonManifoldEdges: 0,
        flippedEdges: 0,
      });
      expect(info.signedVolume, name).toBeGreaterThan(0);
    }

    // A cutter already sound after overlapped union stays bit-identical.
    const soundOverlappedProfile = polygonProfile([
      { prefix: "o", pts: [[-17.8, -17.8], [17.8, -17.8], [17.8, -7.59], [-7.59, -7.59], [-7.59, 17.8], [-17.8, 17.8]] },
    ]);
    const soundOverlappedOptions = normalizeCookieCutterOptions({
      wall: 2.64, height: 7.21, rim: 1.2, rimHeight: 5.89, edge: 2.29, mirror: false,
      inner: true, imprint: 0, innerEdge: false, bridgeCount: 4, bridge: 5.24, bridgeHeight: 4.42, plate: 0, fillet: 4.65,
    });
    const soundOverlapped = cookieCutterFillets(runtime, cookieCutterProfiles(soundOverlappedProfile, soundOverlappedOptions), soundOverlappedOptions)!;
    expect(soundOverlapped).not.toBeNull();
    expect(meshSha256(soundOverlapped)).toBe("6d4d2ac1d261ae4d26e8db4d02006946d1f9fb84b10451ba507b50abce9d46d4");
  }, 30_000);
});
