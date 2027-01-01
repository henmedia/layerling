import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createShapeObject, syncShapeObjectAppearance } from "@/components/workplane/viewportShapeObjects";
import { groupedShape, visibleExportShapes } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { threadCounterpartShape } from "@/lib/threadCounterpart";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A bundle with a screw and its matching nut (Discussion #3213), made larger: the view shows the threads that the file,
 * the cut and the checks have, built at their new size and not pulled out of shape.
 */
beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

type Facts = { volume: number; box: THREE.Box3 };
function facts(triangles: (visit: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => void) => void): Facts {
  const out = { volume: 0, box: new THREE.Box3() };
  triangles((a, b, c) => {
    out.volume += a.dot(b.clone().cross(c)) / 6;
    for (const point of [a, b, c]) out.box.expandByPoint(point);
  });
  return out;
}
const meshFacts = (shapes: readonly WorkplaneShape[]) => facts((visit) => {
  for (const shape of shapes) {
    const { vertices, faces } = meshForShape(shape);
    for (const [a, b, c] of faces) visit(...([a, b, c].map((index) => new THREE.Vector3(...vertices[index])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
  }
});
const viewFacts = (object: THREE.Object3D) => facts((visit) => {
  object.updateMatrixWorld(true);
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.userData.shapeSurface) return;
    const position = child.geometry.getAttribute("position");
    const index = child.geometry.getIndex();
    const at = (corner: number) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(corner) : corner).applyMatrix4(child.matrixWorld);
    const turned = child.matrixWorld.determinant() < 0;
    for (let corner = 0; corner + 2 < (index?.count ?? position.count); corner += 3) visit(at(corner), at(corner + (turned ? 2 : 1)), at(corner + (turned ? 1 : 2)));
  });
});
function sizedBundle(patch: Partial<WorkplaneShape> = {}, stretch = [1.3, 0.8, 1]) {
  const screw = makeShapeFromAsset(libraryShapeAssets.find(({ kind }) => kind === "thread")!, { x: 0, z: 0, elevation: 0 });
  const nut = canonicalizeShape({ ...threadCounterpartShape(screw), id: "nut", x: 20, z: 3, rotation: 90 } as WorkplaneShape);
  const bundle = groupedShape([screw, nut])!;
  const width = shapeWidth(bundle) * stretch[0], depth = shapeDepth(bundle) * stretch[2];
  return canonicalizeShape({ ...bundle, groupOperation: "bundle", width, depth, size: Math.max(width, depth), height: bundle.height * stretch[1], ...patch });
}
function expectSame(view: Facts, mesh: Facts) {
  expect(Math.abs(view.volume / mesh.volume - 1)).toBeLessThan(0.002);
  for (const end of ["min", "max"] as const) for (const axis of ["x", "y", "z"] as const) expect(view.box[end][axis]).toBeCloseTo(mesh.box[end][axis], 1);
}

describe("threads in a resized bundle", () => {
  it.each([
    ["as they stand", {}, [1.3, 0.8, 1]],
    ["larger all round", {}, [1.5, 1.5, 1.5]],
    ["turned and mirrored", { rotation: 35, rotationX: 20, mirrorX: true }, [1.3, 0.8, 1]],
    ["at their first size", {}, [1, 1, 1]],
  ] as const)("are drawn as they are exported: %s", (_, patch, stretch) => {
    const bundle = sizedBundle(patch, [...stretch]);
    const view = viewFacts(createShapeObject(bundle, false, undefined, false, undefined, 0, true));
    expectSame(view, meshFacts([bundle]));
    expectSame(view, meshFacts(visibleExportShapes([bundle]).visible));
  });

  it("still take a new colour and the choice", () => {
    const bundle = sizedBundle();
    const object = createShapeObject(bundle, false, undefined, false);
    const red = { ...bundle, groupedShapes: bundle.groupedShapes!.map((part) => ({ ...part, color: "#ff0000" })) };
    syncShapeObjectAppearance(object, red, true, true);
    const colors: string[] = [];
    object.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.shapeSurface) colors.push((child.material as THREE.MeshStandardMaterial).color.getHexString());
    });
    expect(colors).toEqual(["ff0000", "ff0000"]);
  });
});
