import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { meshForShape } from "@/lib/editorMeshCore";
import type { LatticeTowerFields } from "@/lib/latticeTower";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";

const TOWER_ASSET = { id: "latticeTower", name: "Lattice tower", src: "", kind: "latticeTower" as const, color: "#5b7c99" };

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
}, 120_000);

function weldOnGrid(vertices: readonly [number, number, number][], eps: number) {
  const map = new Map<string, number>();
  const ids = new Uint32Array(vertices.length);
  let count = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const [x, y, z] = vertices[i];
    const key = `${Math.round(x / eps)},${Math.round(y / eps)},${Math.round(z / eps)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = count;
      count += 1;
      map.set(key, id);
    }
    ids[i] = id;
  }
  return { ids, count };
}

describe("Audit gp47-01: latticeTower mesh stays watertight manifold when towerEnd = 0", () => {
  it.each<[string, LatticeTowerFields]>([
    ["default section with towerEnd = 0", { towerPart: "section", towerEnd: 0 }],
    ["default top with towerEnd = 0", { towerPart: "top", towerEnd: 0 }],
    ["minimum triangle section with towerEnd = 0", { towerPart: "section", towerPlan: "triangle", towerBracing: "rungs", towerFace: 2, towerLeg: 0.3, towerBrace: 0.2, towerHeight: 2, towerBay: 1, towerEnd: 0, towerPin: 0, towerPlay: 0 }],
    ["low fat square top with towerEnd = 0", { towerPart: "top", towerPlan: "square", towerBracing: "cross", towerFace: 30, towerLeg: 20, towerBrace: 15, towerHeight: 2, towerBay: 10, towerEnd: 0, towerTaper: 1, towerPipe: 100, towerPipeWall: 10, towerPipeLength: 1, towerPin: 2, towerPinLength: 5 }],
  ])("%s has zero open and zero non-manifold edges", (_label, fields) => {
    const shape = makeShapeFromAsset(TOWER_ASSET, { x: 0, z: 0, elevation: 0 }, fields);
    const mesh = meshForShape(shape)!;
    const { ids, count } = weldOnGrid(mesh.vertices, 1e-4);
    const corners: number[] = [];
    for (const [a, b, c] of mesh.faces) {
      if (ids[a] !== ids[b] && ids[b] !== ids[c] && ids[c] !== ids[a]) {
        corners.push(ids[a], ids[b], ids[c]);
      }
    }
    const report = surfaceMeshReport(Uint32Array.from(corners), count, false);
    expect(report.openEdges).toBe(0);
    expect(report.nonManifoldEdges).toBe(0);
  });
});
