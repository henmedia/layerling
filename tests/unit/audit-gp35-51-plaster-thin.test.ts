import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const box = (width: number, depth: number, height: number): WorkplaneShape => canonicalizeShape({
  id: "wall", name: "Wall", kind: "box", color: "#eeeeee", x: 0, z: 0, elevation: 0,
  size: Math.max(width, depth), width, depth, height, rotation: 0,
} as WorkplaneShape);

const solid = (positions: ArrayLike<number>) => {
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(positions),
    triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  });
  mesh.merge();
  return new runtime.Manifold(mesh);
};

const lay = (shape: WorkplaneShape, over: Partial<SurfaceTextureSettings>) =>
  looseBricks(runtime, surfaceTextureInput(shape), normalizeSurfaceTexture({
    pattern: "bricks", patternPart: true, brickLoose: true, direction: "outward",
    spacing: 10, brickHeight: 5, depth: 0.1, brickPlasterDepth: 0.1, ...over,
  }));

describe("audit gp35-51: thin plaster keeps printable patches instead of dropping them at fixed SLIVER**3", () => {
  it("keeps printable patches wider than a 0.4 mm nozzle when depth and brickPlasterDepth are 0.1-0.2 mm", () => {
    const small = lay(box(12, 12, 12), { depth: 0.2, brickPlasterDepth: 0.1, brickPlaster: 0.05, brickPlasterHole: 5, seed: 1 });
    expect(small.plaster).not.toBeNull();
    const pieces = solid(small.plaster!).decompose();
    const thinPrintable = pieces.filter((piece) => {
      const { min, max } = piece.boundingBox();
      const dims = [max[0] - min[0], max[1] - min[1], max[2] - min[2]].sort((a, b) => a - b);
      const vol = piece.volume();
      return dims[1] >= 0.4 && dims[2] >= 0.4 && vol >= 0.016 && vol < 0.064;
    });
    expect(thinPrintable.length).toBeGreaterThan(0);

    const wall = lay(box(40, 25, 30), { depth: 0.1, brickPlasterDepth: 0.1, brickPlaster: 0.05, brickPlasterHole: 10, seed: 1 });
    expect(wall.plaster).not.toBeNull();
    const wallPieces = solid(wall.plaster!).decompose();
    const keptThin = wallPieces.filter((piece) => {
      const { min, max } = piece.boundingBox();
      const dims = [max[0] - min[0], max[1] - min[1], max[2] - min[2]].sort((a, b) => a - b);
      const vol = piece.volume();
      return dims[1] >= 0.4 && dims[2] >= 0.4 && vol >= 0.016 && vol < 0.064;
    });
    expect(keptThin.length).toBeGreaterThan(0);
  }, 60_000);

  it("still drops sub-0.064 mm3 slivers at default brickPlasterDepth = 0.4 mm", () => {
    const standard = lay(box(40, 25, 30), { depth: 1, brickPlasterDepth: 0.4, brickPlaster: 0.6, brickPlasterHole: 10, seed: 1 });
    expect(standard.plaster).not.toBeNull();
    expect(Math.min(...solid(standard.plaster!).decompose().map((piece) => piece.volume()))).toBeGreaterThanOrEqual(0.064 - 1e-6);
  }, 60_000);
});
