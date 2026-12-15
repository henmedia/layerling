import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { expandBundles } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { meshExportFile } from "@/lib/meshExportFile";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { surfaceTextureInput, surfaceTextureResultShape, textureSurfacePositions } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A textured body with its pattern as a part of its own (Discussion #2676): the STL keeps the two closed shells instead of
 * joining them. Joined, their faces that lie on each other (a hair apart) left thousands of edges of four faces, which
 * a slicer repairs by taking the texture away.
 */

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box");
  if (!asset) throw new Error("no box");
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "wall-1", name: "Wall", color: "#33983d", width: 60, depth: 12, size: 60, height: 40, ...overrides });
}

/** Per binary STL: how many edges are shared by one face, and by more than two, corners welded as the file holds them. */
function edgeReport(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(80, true);
  const ids = new Map<string, number>();
  const edges = new Map<string, number>();
  const corner = (offset: number) => {
    const key = [0, 4, 8].map((step) => view.getFloat32(offset + step, true)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  for (let index = 0; index < count; index += 1) {
    const base = 84 + index * 50 + 12;
    const [a, b, c] = [corner(base), corner(base + 12), corner(base + 24)];
    if (a === b || b === c || a === c) continue;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const key = p < q ? `${p}:${q}` : `${q}:${p}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  let open = 0;
  let shared = 0;
  edges.forEach((uses) => {
    if (uses === 1) open += 1;
    if (uses > 2) shared += 1;
  });
  return { open, shared };
}

describe("STL of a textured body with its pattern as a part (Discussion #2676)", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("keeps the body and the pattern as two shells when their meeting faces are a hair apart, as in a saved wall", async () => {
    const wall = box({ rotation: 4 });
    const bricks = normalizeSurfaceTexture({ pattern: "bricks", direction: "inward", depth: 0.6, detail: "coarse", brickHeight: 1, brickJoint: 0.1666, brickBond: "flemish", spacing: 3, patternPart: true });
    const made = surfaceTextureResultShape(wall, null, textureSurfacePositions(surfaceTextureInput(wall), bricks), bricks, [], "Wall – Pattern");
    if (!made) throw new Error("nothing made");
    const [body, pattern] = made.groupedShapes!;
    // The pattern's points a few hundredths of a micrometre off the body's, as two meshes saved in their own frames are.
    const apart = { ...made, groupedShapes: [body, { ...pattern, x: pattern.x + 0.00007, z: pattern.z - 0.00005 }] };
    const file = await meshExportFile(expandBundles([apart]), "stl", "wall");
    expect(file.failed).toBe(0);
    expect(file.bodies).toBe(2);
    expect(file.merged).toBe(0);
    const report = edgeReport(file.bytes);
    expect(report.open).toBe(0);
    expect(report.shared).toBeLessThanOrEqual(8);
  }, 120_000);

  it("joins them into one body where that comes out clean, as on a plain box", async () => {
    const wall = box();
    const bricks = normalizeSurfaceTexture({ pattern: "bricks", direction: "inward", depth: 0.6, detail: "coarse", patternPart: true });
    const made = surfaceTextureResultShape(wall, null, textureSurfacePositions(surfaceTextureInput(wall), bricks), bricks, [], "Wall – Pattern");
    if (!made) throw new Error("nothing made");
    const file = await meshExportFile(expandBundles([made]), "stl", "wall");
    expect(file.bodies).toBe(1);
  }, 120_000);

  it("still joins a body with something else that lies in it", async () => {
    const wall = box();
    const bricks = normalizeSurfaceTexture({ pattern: "bricks", direction: "inward", depth: 0.6, detail: "coarse", patternPart: true });
    const made = surfaceTextureResultShape(wall, null, textureSurfacePositions(surfaceTextureInput(wall), bricks), bricks, [], "Wall – Pattern");
    if (!made) throw new Error("nothing made");
    const peg = box({ id: "peg", name: "Peg", x: 0, z: 0, width: 6, depth: 6, size: 6, height: 60 });
    const file = await meshExportFile(expandBundles([made, peg]), "stl", "wall");
    expect(file.merged).toBeGreaterThan(0);
  }, 120_000);
});
