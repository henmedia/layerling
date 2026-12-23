import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { sketchReferencePictureOnWorkplane, type SketchMirrorAbout } from "@/lib/editorSketchCad";
import { horizontalPlacementWorkplane, placementWorkplaneFromSurface, REVOLVE_REFERENCE_WORKPLANE, revolveReferenceWorkplaneFor, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { referenceImageShape } from "@/lib/referenceImage";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2993: a reference image that stands upright shows its picture in a sketch on a wall, where the 3D view shows it.
const image = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  ...referenceImageShape({ dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 400, pixelHeight: 300 }, "Picture", "picture", 100),
  x: 12,
  z: -7,
  elevation: 40,
  ...overrides,
});

const front: PlacementWorkplane = { origin: { x: 3, y: 2, z: 5 }, normal: { x: 0, y: 0, z: 1 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: -1, z: 0 } };
const right: PlacementWorkplane = { origin: { x: 9, y: 0, z: 1 }, normal: { x: 1, y: 0, z: 0 }, xAxis: { x: 0, y: 0, z: -1 }, zAxis: { x: 0, y: -1, z: 0 } };

/** A point of the picture where the sketch draws it. */
function inSketch(transform: string, local: { x: number; z: number }) {
  const [a, b, c, d, e, f] = /^matrix\(([^)]*)\)$/.exec(transform)![1].split(" ").map(Number);
  return { x: a * local.x + c * local.z + e, z: b * local.x + d * local.z + f };
}

/** The same point where the 3D view has it (the box turned about its middle, as WorkplaneViewport sets it), dropped onto the plane. */
function onPlane(shape: WorkplaneShape, plane: PlacementWorkplane, local: { x: number; z: number }) {
  const object = new THREE.Object3D();
  object.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  object.rotation.set(THREE.MathUtils.degToRad(shape.rotationX ?? 0), THREE.MathUtils.degToRad(shape.rotation), THREE.MathUtils.degToRad(shape.rotationZ ?? 0));
  object.scale.set(shape.mirrorX ? -1 : 1, shape.mirrorY ? -1 : 1, shape.mirrorZ ? -1 : 1);
  object.updateMatrixWorld();
  const point = new THREE.Vector3(local.x, shape.height / 2, local.z).applyMatrix4(object.matrixWorld)
    .sub(new THREE.Vector3(plane.origin.x, plane.origin.y, plane.origin.z));
  return {
    x: point.dot(new THREE.Vector3(plane.xAxis.x, plane.xAxis.y, plane.xAxis.z)),
    z: point.dot(new THREE.Vector3(plane.zAxis.x, plane.zAxis.y, plane.zAxis.z)),
  };
}

function expectInPlace(shape: WorkplaneShape, plane: PlacementWorkplane, mirrorAbout?: SketchMirrorAbout) {
  const picture = sketchReferencePictureOnWorkplane(shape, plane, mirrorAbout);
  expect(picture).not.toBeNull();
  expect(picture!.width).toBeCloseTo(shape.width);
  expect(picture!.depth).toBeCloseTo(shape.depth);
  for (const corner of [{ x: -50, z: -37.5 }, { x: 50, z: -37.5 }, { x: -50, z: 37.5 }]) {
    const sketch = inSketch(picture!.transform, corner);
    const view = onPlane(shape, plane, corner);
    expect(sketch.x).toBeCloseTo(mirrorAbout?.x !== undefined ? 2 * mirrorAbout.x - view.x : view.x, 5);
    expect(sketch.z).toBeCloseTo(mirrorAbout?.z !== undefined ? 2 * mirrorAbout.z - view.z : view.z, 5);
  }
  return picture!;
}

describe("a standing reference image in a sketch on a face (Discussion #2993)", () => {
  it("shows upright and the right way round on the front of a house", () => {
    const picture = expectInPlace(image({ rotationX: 90 }), front);
    // Its left edge left and its top edge up: the sketch's z runs down the screen.
    expect(inSketch(picture.transform, { x: -50, z: 0 }).x).toBeLessThan(inSketch(picture.transform, { x: 50, z: 0 }).x);
    expect(inSketch(picture.transform, { x: 0, z: -37.5 }).z).toBeLessThan(inSketch(picture.transform, { x: 0, z: 37.5 }).z);
  });

  it("shows on a side wall, for a picture that faces along x", () => {
    expectInPlace(image({ rotationZ: -90 }), right);
  });

  it("keeps the turn it has in the 3D view", () => {
    expectInPlace(image({ rotationX: 90, rotation: 30 }), front);
  });

  for (const mirror of [{ mirrorX: true }, { mirrorZ: true }, { mirrorX: true, mirrorZ: true }]) {
    it(`mirrored: ${Object.keys(mirror).join(", ")}`, () => {
      expectInPlace(image({ rotationX: 90, ...mirror }), front);
    });
  }

  it("shows a lying picture in a sketch on top of a body, and on a plane inside its own thin plate", () => {
    const top = horizontalPlacementWorkplane(25);
    expectInPlace(image({ elevation: 0, rotation: 30 }), top);
    expectInPlace(image({ elevation: 0 }), horizontalPlacementWorkplane(0.1));
  });

  it("shows on a workplane set on the picture itself", () => {
    const shape = image({ rotationX: 90 });
    const plane = placementWorkplaneFromSurface({ x: shape.x, y: shape.elevation!, z: shape.z + 0.1 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }, false, true);
    expectInPlace(shape, plane);
  });

  it("is mirrored with the other bodies in the sketch of a mirrored body (#896)", () => {
    expectInPlace(image({ rotationX: 90 }), front, { x: 10 });
    expectInPlace(image({ elevation: 0, rotation: 30 }), horizontalPlacementWorkplane(), { x: 10, z: -4 });
  });

  it("shows in the side view of a revolve, seen from the front though that plane's normal points away", () => {
    expectInPlace(image({ rotationX: 90 }), REVOLVE_REFERENCE_WORKPLANE);
    expectInPlace(image({ rotationX: 90 }), revolveReferenceWorkplaneFor({ x: 20, z: 5 }));
    expect(sketchReferencePictureOnWorkplane(image({ rotationX: -90 }), REVOLVE_REFERENCE_WORKPLANE)).toBeNull();
  });

  it("keeps its outline from behind, edge-on, askew, and mirrored to its back", () => {
    expect(sketchReferencePictureOnWorkplane(image({ rotationX: -90 }), front)).toBeNull();
    expect(sketchReferencePictureOnWorkplane(image(), front)).toBeNull();
    expect(sketchReferencePictureOnWorkplane(image({ rotationX: 90 }), horizontalPlacementWorkplane())).toBeNull();
    expect(sketchReferencePictureOnWorkplane(image({ rotationX: 85 }), front)).toBeNull();
    expect(sketchReferencePictureOnWorkplane(image({ rotationX: 90, mirrorY: true }), front)).toBeNull();
  });

  it("is still shown on a wall a hair off, and a body is no picture", () => {
    expect(sketchReferencePictureOnWorkplane(image({ rotationX: 89.5 }), front)).not.toBeNull();
    expect(sketchReferencePictureOnWorkplane(image({ rotationX: 90, imagePlate: undefined }), front)).toBeNull();
  });
});
