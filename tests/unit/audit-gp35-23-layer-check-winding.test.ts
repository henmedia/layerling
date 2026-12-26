import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { disposeManifold } from "@/lib/editorBooleans";
import { setManifoldAssetBase, getManifoldRuntime } from "@/lib/editorMeshCore";
import { checkLayers } from "@/lib/layerCheck";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function meshShapeFromSoup(id: string, positions: number[], width: number, depth: number, height: number): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    locked: false,
    hidden: false,
    importedMesh: {
      positions,
      normals: [],
      triangleCount: positions.length / 9,
      sourceFormat: "stl",
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
    },
  } as unknown as WorkplaneShape;
}

function flipTriangles(positions: number[]): number[] {
  const flipped = new Array<number>(positions.length);
  for (let i = 0; i < positions.length; i += 9) {
    flipped[i] = positions[i];
    flipped[i + 1] = positions[i + 1];
    flipped[i + 2] = positions[i + 2];
    flipped[i + 3] = positions[i + 6];
    flipped[i + 4] = positions[i + 7];
    flipped[i + 5] = positions[i + 8];
    flipped[i + 6] = positions[i + 3];
    flipped[i + 7] = positions[i + 4];
    flipped[i + 8] = positions[i + 5];
  }
  return flipped;
}

async function buildTWithBoreSoup() {
  const runtime = await getManifoldRuntime();
  // T-shape in scene frame (y up): stem 10x15x10 on plate, crossbar 40x5x10 on top, vertical Ø 5 bore through stem.
  const stem = runtime.Manifold.cube([10, 15, 10], false).translate([-5, 0, -5]);
  const bar = runtime.Manifold.cube([40, 5, 10], false).translate([-20, 15, -5]);
  const bore = runtime.Manifold.cylinder(30, 2.5, 2.5, 32, true).rotate([90, 0, 0]).translate([0, 10, 0]);
  const joined = stem.add(bar);
  const solid = joined.subtract(bore);
  const mesh = solid.getMesh();
  const positions: number[] = [];
  for (let i = 0; i < mesh.triVerts.length; i += 1) {
    const at = mesh.triVerts[i] * mesh.numProp;
    positions.push(mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]);
  }
  disposeManifold(mesh);
  solid.delete();
  joined.delete();
  bore.delete();
  bar.delete();
  stem.delete();
  return positions;
}

describe("Audit gp35-23: layer check of an inside-out imported mesh", () => {
  it("reports the same findings, areas and layer areas for a reversed mesh as for the sound one", async () => {
    const soundSoup = await buildTWithBoreSoup();
    const reversedSoup = flipTriangles(soundSoup);

    const sound = await checkLayers([meshShapeFromSoup("t-sound", soundSoup, 40, 10, 20)]);
    const reversed = await checkLayers([meshShapeFromSoup("t-rev", reversedSoup, 40, 10, 20)]);

    expect(sound.findings.length).toBeGreaterThan(0);
    expect(sound.layers.some((layer) => layer.areaMm2 > 70)).toBe(true);

    expect(reversed.layers.length).toBe(sound.layers.length);
    for (let i = 0; i < sound.layers.length; i += 1) {
      expect(reversed.layers[i].areaMm2).toBeCloseTo(sound.layers[i].areaMm2, 3);
      expect(reversed.layers[i].islands).toBe(sound.layers[i].islands);
    }
    expect(reversed.findings.map((f) => ({
      kind: f.kind,
      level: f.level,
      layerFrom: f.layerFrom,
      layerTo: f.layerTo,
      areaMm2: Number(f.areaMm2.toFixed(2)),
    }))).toEqual(sound.findings.map((f) => ({
      kind: f.kind,
      level: f.level,
      layerFrom: f.layerFrom,
      layerTo: f.layerTo,
      areaMm2: Number(f.areaMm2.toFixed(2)),
    })));
  });
});
