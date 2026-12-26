import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { manifoldFromMeshData, shapeToManifoldSolid, splitShapeByPlane } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { hasThickness } from "@/lib/manifoldSkin";
import { applySplitConnectors, planSplitConnectors, splitByPlaneClearOfFaces } from "@/lib/manifoldSplit";
import { modelSplitPlane } from "@/lib/modelSplit";
import { profileBarStartFields } from "@/lib/profileBar";
import { SPLIT_CONNECTOR_DEFAULTS, normalizeSplitConnectorOptions, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await getManifoldRuntime();
}, 30_000);

const dovetailOptions = (patch: Partial<SplitConnectorOptions>) =>
  normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "dovetail", ...patch });

function inspectManifold(solid: ReturnType<ManifoldToplevel["Manifold"]["cube"]>) {
  const status = solid.status();
  const volume = solid.volume();
  const components = solid.decompose();
  let sliverCount = 0;
  for (const component of components) {
    if (!hasThickness(component) || Math.abs(component.volume()) < 1e-4) sliverCount += 1;
    component.delete();
  }
  return { status, volume, sliverCount };
}

function inspectExportedMesh(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  const vMap = new Map<string, number>();
  const vid = mesh.vertices.map((v) => {
    const key = `${v[0]},${v[1]},${v[2]}`;
    let id = vMap.get(key);
    if (id === undefined) {
      id = vMap.size;
      vMap.set(key, id);
    }
    return id;
  });
  const dir = new Map<string, number>();
  const undir = new Map<string, number[]>();
  mesh.faces.forEach((face, fi) => {
    const a = vid[face[0]];
    const b = vid[face[1]];
    const c = vid[face[2]];
    if (a === b || b === c || c === a) return;
    for (const [u, w] of [[a, b], [b, c], [c, a]]) {
      dir.set(`${u}->${w}`, (dir.get(`${u}->${w}`) ?? 0) + 1);
      const k = u < w ? `${u}|${w}` : `${w}|${u}`;
      let list = undir.get(k);
      if (!list) {
        list = [];
        undir.set(k, list);
      }
      list.push(fi);
    }
  });
  let openEdges = 0;
  for (const [edge, count] of dir) {
    const [u, w] = edge.split("->");
    const rev = dir.get(`${w}->${u}`) ?? 0;
    if (count !== rev) openEdges += Math.abs(count - rev);
  }
  let nonManifoldEdges = 0;
  const adj = new Map<number, number[]>();
  for (const list of undir.values()) {
    if (list.length > 2) nonManifoldEdges += 1;
    for (let i = 1; i < list.length; i += 1) {
      const a = list[0];
      const b = list[i];
      (adj.get(a) ?? (adj.set(a, []), adj.get(a)!)).push(b);
      (adj.get(b) ?? (adj.set(b, []), adj.get(b)!)).push(a);
    }
  }
  const seen = new Uint8Array(mesh.faces.length);
  let zeroVolumeShells = 0;
  let totalVolume = 0;
  for (let i = 0; i < mesh.faces.length; i += 1) {
    if (seen[i]) continue;
    const face = mesh.faces[i];
    const a = vid[face[0]];
    const b = vid[face[1]];
    const c = vid[face[2]];
    if (a === b || b === c || c === a) continue;
    const queue = [i];
    seen[i] = 1;
    let vol = 0;
    while (queue.length > 0) {
      const fi = queue.pop()!;
      const [v0, v1, v2] = mesh.faces[fi].map((idx) => mesh.vertices[idx]);
      vol += (v0[0] * (v1[1] * v2[2] - v1[2] * v2[1])
        + v0[1] * (v1[2] * v2[0] - v1[0] * v2[2])
        + v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])) / 6;
      for (const nb of adj.get(fi) ?? []) {
        if (!seen[nb]) {
          seen[nb] = 1;
          queue.push(nb);
        }
      }
    }
    totalVolume += vol;
    if (Math.abs(vol) < 1e-4) zeroVolumeShells += 1;
  }
  return { openEdges: openEdges / 2, nonManifoldEdges, zeroVolumeShells, totalVolume };
}

describe("Audit gp35-15: grooved dovetail half drops zero-thickness slivers", () => {
  it("keeps rotated slotted profile bar dovetail halves free of detached zero-volume slivers", async () => {
    const bar = canonicalizeShape({
      id: "pb-slotted",
      name: "Slotted profile bar",
      kind: "profileBar",
      color: "#4a90d9",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 15,
      width: 30,
      depth: 50,
      height: 30,
      size: 50,
      ...profileBarStartFields("slotted", 30, 30),
    });

    const origMesh = meshForShape(bar);
    const plane = modelSplitPlane(origMesh.vertices, "x", undefined, [0, 0]);
    expect(plane).not.toBeNull();

    for (const cfg of [
      dovetailOptions({ dovetailWidth: 6, dovetailDepth: 3.5, dovetailAngle: 10, clearance: 0.2 }),
      dovetailOptions({ dovetailWidth: 6, dovetailDepth: 3.5, dovetailAngle: 12, clearance: 0.2 }),
    ]) {
      // 1. Direct Manifold connector result (before Float32 mesh export).
      const created: Array<{ delete?: () => void }> = [];
      try {
        const origSolid = shapeToManifoldSolid(runtime, bar, created as never)!;
        const origVol = origSolid.volume();
        const [p0, n0] = splitByPlaneClearOfFaces(origSolid, plane!.normal, plane!.position);
        created.push(p0, n0);
        const plan = planSplitConnectors(runtime, p0, n0, plane!.normal, plane!.position, cfg, created);
        const applied = applySplitConnectors(runtime, p0, n0, plan, cfg, origSolid.boundingBox(), created);
        const posInfo = inspectManifold(applied.positive);
        const negInfo = inspectManifold(applied.negative);
        expect(posInfo.status).toBe("NoError");
        expect(negInfo.status).toBe("NoError");
        expect(posInfo.sliverCount).toBe(0);
        expect(negInfo.sliverCount).toBe(0);
        expect(posInfo.volume + negInfo.volume).toBeGreaterThan(origVol * 0.9);
        expect(posInfo.volume + negInfo.volume).toBeLessThanOrEqual(origVol + 0.5);

        const overlap = applied.positive.intersect(applied.negative);
        const posOut = applied.positive.subtract(origSolid);
        const negOut = applied.negative.subtract(origSolid);
        created.push(overlap, posOut, negOut);
        expect(overlap.volume()).toBeLessThan(0.05);
        expect(posOut.volume()).toBeLessThan(0.05);
        expect(negOut.volume()).toBeLessThan(0.05);
      } finally {
        Array.from(new Set(created)).forEach((item) => item.delete?.());
      }

      // 2. End-to-end splitShapeByPlane exported triangle meshes.
      const result = await splitShapeByPlane(bar, { axis: "x", normal: plane!.normal, position: plane!.position }, cfg);
      if (!result.parts) throw new Error(result.error);
      expect(result.parts).toHaveLength(2);
      for (const half of result.parts) {
        const meshInfo = inspectExportedMesh(half);
        expect(meshInfo.openEdges).toBe(0);
        expect(meshInfo.zeroVolumeShells).toBe(0);
        expect(meshInfo.totalVolume).toBeGreaterThan(9000);
        const solid = manifoldFromMeshData(runtime, meshForShape(half));
        try {
          expect(solid.status()).toBe("NoError");
        } finally {
          solid.delete();
        }
      }
    }
  }, 30_000);
});
