import manifoldModule from "manifold-3d";
import { beforeEach, describe, expect, it } from "vitest";
import { boundsForShapes, clearUnplacedMeshCache, meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The mesh of a body that only moved is kept. Only 24 were, the last ones: a design of 25 different bodies, gone through
 * one after the other, never found one of them again, and each look at its bounds built every body from scratch.
 */
let built = 0;
beforeEach(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  const union = runtime.Manifold.union.bind(runtime.Manifold);
  runtime.Manifold.union = ((...args: Parameters<typeof union>) => { built += 1; return union(...args); }) as typeof union;
  rememberManifoldRuntime(runtime);
  clearUnplacedMeshCache();
  built = 0;
});

const asset = libraryShapeAssets.find((entry) => entry.id === "brick")!;
const bricks = (count: number) => Array.from({ length: count }, (_, at) => canonicalizeShape({
  ...makeShapeFromAsset(asset, { x: at * 70, z: 0, elevation: 0 }), id: `brick-${at}`, brickLength: 1 + (at % 8), brickPlates: 1 + Math.floor(at / 8),
} as WorkplaneShape));
const moved = (shapes: WorkplaneShape[]) => shapes.map((shape) => ({ ...shape, x: shape.x + 5, rotation: 30 }));

describe("meshes kept of bodies that only moved", () => {
  it("finds every body of a design of 40 different ones again", () => {
    const shapes = bricks(40);
    boundsForShapes(shapes);
    expect(built).toBeGreaterThan(40);
    built = 0;
    boundsForShapes(moved(shapes));
    moved(shapes).forEach((shape) => meshForShape(shape));
    expect(built).toBe(0);
  });

  it("gives the same corners and triangles as built anew", () => {
    const shapes = moved(bricks(40));
    const first = shapes.map((shape) => meshForShape(shape));
    const again = shapes.map((shape) => meshForShape(shape));
    shapes.forEach((shape, at) => {
      expect(again[at], shape.id).toEqual(first[at]);
      clearUnplacedMeshCache();
      expect(meshForShape(shape), shape.id).toEqual(first[at]);
    });
  });
});
