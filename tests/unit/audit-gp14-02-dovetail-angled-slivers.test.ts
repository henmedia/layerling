import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, splitShapeByPlane } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { SPLIT_CONNECTOR_DEFAULTS, normalizeSplitConnectorOptions, type SplitConnectorOptions } from "@/lib/splitConnectors";
import type { WorkplaneShape } from "@/types/layerling";
import type { ManifoldToplevel } from "manifold-3d";

type Vec3 = [number, number, number];

let runtime: ManifoldToplevel;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await getManifoldRuntime();
});

const box = (id: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#2f9bd8",
  x: 0, z: 0, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0, locked: false, hidden: false,
  ...extra,
} as WorkplaneShape);

const cyl = (id: string, diameter: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "cylinder", color: "#2f9bd8",
  x: 0, z: 0, elevation: 0, size: diameter, width: diameter, depth: diameter, height, rotation: 0, sides: 48, locked: false, hidden: false,
  ...extra,
} as WorkplaneShape);

const opts = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, ...patch });
const norm = (v: Vec3): Vec3 => {
  const len = Math.hypot(...v);
  return [v[0] / len, v[1] / len, v[2] / len];
};

function inspectHalf(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  const vMap = new Map<string, number>();
  const idxMap = new Int32Array(mesh.vertices.length);
  let vCount = 0;
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    const v = mesh.vertices[i];
    const key = `${v[0]},${v[1]},${v[2]}`;
    let id = vMap.get(key);
    if (id === undefined) {
      id = vCount++;
      vMap.set(key, id);
    }
    idxMap[i] = id;
  }
  const dir = new Map<string, number>();
  const undir = new Map<string, number>();
  for (const face of mesh.faces) {
    const a = idxMap[face[0]];
    const b = idxMap[face[1]];
    const c = idxMap[face[2]];
    if (a === b || b === c || c === a) continue;
    for (const [u, w] of [[a, b], [b, c], [c, a]]) {
      dir.set(`${u}->${w}`, (dir.get(`${u}->${w}`) ?? 0) + 1);
      const k = u < w ? `${u}|${w}` : `${w}|${u}`;
      undir.set(k, (undir.get(k) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  for (const [edge, count] of dir) {
    const [u, w] = edge.split("->");
    const rev = dir.get(`${w}->${u}`) ?? 0;
    if (count !== rev) openEdges += Math.abs(count - rev);
  }
  let nonManifoldEdges = 0;
  for (const [, count] of undir) {
    if (count > 2) nonManifoldEdges += 1;
  }
  const m = new runtime.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(mesh.vertices.flat()),
    triVerts: new Uint32Array(mesh.faces.flat()),
  });
  m.merge();
  const solid = runtime.Manifold.ofMesh(m);
  const status = solid.status();
  const volume = solid.volume();
  const components = solid.decompose();
  const zeroVolumeComponents = components.filter((c) => {
    const v = Math.abs(c.volume());
    c.delete();
    return v < 1e-4;
  }).length;
  solid.delete();
  (m as { delete?: () => void }).delete?.();
  return { openEdges: openEdges / 2, nonManifoldEdges, zeroVolumeComponents, status, volume };
}

describe("angled dovetail splits stay free of zero-volume slivers and non-manifold edges (audit gp14-02)", () => {
  const angled30 = { axis: "custom" as const, normal: norm([0.5, 0.8660254, 0]), position: 15 };
  const angled45 = { axis: "custom" as const, normal: norm([1, 1, 0.3]), position: 12 };

  it("keeps angled box dovetail halves closed with zero sliver shells and zero non-manifold edges", async () => {
    const body = box("box", 60, 30, 40);
    for (const cfg of [
      opts({ kind: "dovetail", clearance: 0.2 }),
      opts({ kind: "dovetail", clearance: 0 }),
      opts({ kind: "dovetail", dovetailStop: 5, clearance: 0.2 }),
    ]) {
      const result = await splitShapeByPlane(body, angled30, cfg);
      if (!result.parts) throw new Error(result.error);
      expect(result.parts).toHaveLength(2);
      for (const half of result.parts) {
        const topo = inspectHalf(half);
        expect(topo.status).toBe("NoError");
        expect(topo.openEdges).toBe(0);
        expect(topo.nonManifoldEdges).toBe(0);
        expect(topo.zeroVolumeComponents).toBe(0);
        expect(topo.volume).toBeGreaterThan(0);
      }
    }
  });

  it("keeps angled two-leg group and cylinder stopped dovetail halves free of zero-volume slivers", async () => {
    const twoLegs = (await buildGroupedShapeFromSelection([
      box("leg1", 20, 20, 40, { x: -20 }),
      box("leg2", 20, 20, 40, { x: 20 }),
    ], 400_000)).group!;
    for (const cfg of [
      opts({ kind: "dovetail", clearance: 0.2 }),
      opts({ kind: "dovetail", clearance: 0 }),
      opts({ kind: "dovetail", dovetailStop: 5, clearance: 0.2 }),
    ]) {
      const result = await splitShapeByPlane(twoLegs, angled30, cfg);
      if (!result.parts) throw new Error(result.error);
      for (const half of result.parts) {
        const topo = inspectHalf(half);
        expect(topo.status).toBe("NoError");
        expect(topo.openEdges).toBe(0);
        expect(topo.nonManifoldEdges).toBe(0);
        expect(topo.zeroVolumeComponents).toBe(0);
      }
    }

    const cylinder = cyl("cyl", 40, 50);
    const cylRes = await splitShapeByPlane(cylinder, angled45, opts({ kind: "dovetail", dovetailStop: 5, clearance: 0.2 }));
    if (!cylRes.parts) throw new Error(cylRes.error);
    for (const half of cylRes.parts) {
      const topo = inspectHalf(half);
      expect(topo.status).toBe("NoError");
      expect(topo.openEdges).toBe(0);
      expect(topo.nonManifoldEdges).toBe(0);
      expect(topo.zeroVolumeComponents).toBe(0);
    }
  });

  it("preserves axis-aligned dovetail results unchanged", async () => {
    const body = box("box", 60, 30, 40);
    const levelY = { axis: "y" as const, normal: [0, 1, 0] as Vec3, position: 20 };
    const result = await splitShapeByPlane(body, levelY, opts({ kind: "dovetail", clearance: 0.2 }));
    if (!result.parts) throw new Error(result.error);
    expect(result.parts).toHaveLength(2);
    expect(result.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    const [pos, neg] = result.parts.map(inspectHalf);
    expect(pos).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, zeroVolumeComponents: 0, status: "NoError" });
    expect(neg).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, zeroVolumeComponents: 0, status: "NoError" });
    // Axis-aligned 60x30x40 box cut at Y=20 has total volume 72,000 mm^3 minus the groove clearance gap.
    expect(pos.volume + neg.volume).toBeGreaterThan(71_600);
    expect(pos.volume + neg.volume).toBeLessThan(72_000);
  });
});
