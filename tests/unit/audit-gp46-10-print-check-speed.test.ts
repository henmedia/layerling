import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkPrint, measureThinWalls } from "@/lib/printCheck";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const ASSETS = new Map(toolbarShapeAssets.map((a) => [a.kind, a]));
const makeKind = (kind: string, id: string, extra: Partial<WorkplaneShape>): WorkplaneShape => {
  const asset = ASSETS.get(kind as WorkplaneShape["kind"]) ?? ASSETS.get("box")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, ...extra });
};

beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  await getManifoldRuntime();
}, 60_000);

describe("audit gp46-10: printCheck per-cluster BVH thin-wall raycasting", () => {
  it("matches single-BVH measureThinWalls bit-for-bit on separated and near-touching multi-body meshes", async () => {
    const runtime = await getManifoldRuntime();
    const shapes = [
      makeKind("box", "b1", { width: 14, depth: 14, height: 10, size: 14, x: -20, z: 0 }),
      makeKind("box", "thin", { width: 0.45, depth: 10, height: 8, size: 10, x: 0, z: 0 }),
      makeKind("box", "near", { width: 8, depth: 10, height: 8, size: 10, x: 4.4, z: 0 }),
      makeKind("cone", "cone", { width: 12, depth: 12, height: 14, size: 12, x: 25, z: 10 }),
    ];
    const created: Array<{ delete?: () => void }> = [];
    try {
      const solids = shapes.map((s) => shapeToManifoldSolid(runtime, s, created as never)!);
      const posList: number[] = [];
      const idxList: number[] = [];
      const ownerList: number[] = [];
      let vOffset = 0;
      solids.forEach((solid, owner) => {
        const mesh = solid.getMesh();
        for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
          posList.push(mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]);
        }
        for (let i = 0; i < mesh.triVerts.length; i += 3) {
          idxList.push(mesh.triVerts[i] + vOffset, mesh.triVerts[i + 1] + vOffset, mesh.triVerts[i + 2] + vOffset);
          ownerList.push(owner);
        }
        vOffset += mesh.vertProperties.length / mesh.numProp;
      });
      const positions = new Float32Array(posList);
      const indices = new Uint32Array(idxList);
      const owners = new Int32Array(ownerList);

      const single = measureThinWalls(positions, indices, 0.8);
      const clustered = measureThinWalls(positions, indices, 0.8, { owners });

      expect(clustered.rays).toBe(single.rays);
      expect(clustered.positions).toEqual(single.positions);
      expect(clustered.places.map(({ owner: _o, ...rest }) => rest)).toEqual(single.places.map(({ owner: _o, ...rest }) => rest));
      expect(clustered.places.length).toBeGreaterThan(0);

      const res = await checkPrint(shapes, {});
      expect(res.thinWalls?.places.length).toBeGreaterThan(0);
    } finally {
      for (const item of created) {
        try { item.delete?.(); } catch {}
      }
    }
  });
});
