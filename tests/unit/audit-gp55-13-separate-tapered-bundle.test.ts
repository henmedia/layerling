import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { groupedShape, separateBundleParts } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Separate Parts takes a tapered, twisted or leaning bundle apart into the parts it shows, whether or not it holds a
 * hole: without one its parts came out straight.
 */
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
});

const part = (kind: string, x: number, fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.kind === kind)!, { x, z: 0, elevation: 0 }), ...fields, id: `${kind}${x}` } as WorkplaneShape);
const bundle = (parts: WorkplaneShape[], fields: Partial<WorkplaneShape>) => canonicalizeShape({ ...groupedShape(parts)!, id: "bundle", groupOperation: "bundle", ...fields } as WorkplaneShape);
const measures = (shapes: WorkplaneShape[]) => {
  let volume = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { vertices, faces } of shapes.map(meshForShape)) for (const face of faces) {
    const [a, b, c] = face.map((index) => vertices[index]);
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (const point of [a, b, c]) for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], point[axis]);
      max[axis] = Math.max(max[axis], point[axis]);
    }
  }
  return { volume, size: max.map((value, axis) => value - min[axis]) };
};

describe("separating a bundle that is tapered, twisted or leaning", () => {
  const parts = () => [part("box", 0), part("cylinder", 30)];
  it.each([
    ["tapered", { taperTopWidth: 20, taperTopDepth: 10 }],
    ["leaning", { extrudeTopOffsetX: 8 }],
    ["twisted", { extrudeTwist: 45 }],
    ["tapered and turned", { taperTopWidth: 20, taperTopDepth: 10, rotation: 30, rotationX: 20 }],
  ] as [string, Partial<WorkplaneShape>][])("gives the parts as shown: %s", (_name, fields) => {
    const whole = bundle(parts(), fields);
    const apart = separateBundleParts(whole);
    expect(apart).toHaveLength(2);
    const [shown, got] = [measures([whole]), measures(apart)];
    expect(Math.abs(got.volume / shown.volume - 1)).toBeLessThan(5e-4);
    got.size.forEach((value, axis) => expect(value).toBeCloseTo(shown.size[axis], 2));
  });

  it("leaves the parts of a straight one what they are", () => {
    expect(separateBundleParts(bundle(parts(), {})).map((entry) => entry.kind)).toEqual(["box", "cylinder"]);
  });
});
