import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { frameObjects, setCameraOntoPlane, setCameraToViewDirection, type CameraRig } from "@/components/workplane/cameraRig";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

/*
 * layerling_saved_view frame: F for an assistant. A head of 406 x 459 x 270 mm loaded into a view
 * that looks at the plate from close by filled the picture with one surface; framing must leave the
 * whole of it inside the view, from the angle the camera has, and from any face turned to afterwards.
 */

type FramingRig = CameraRig & Pick<ThreeState, "shapeRecords">;

function rig(position = new THREE.Vector3(118, 96, 118), target = new THREE.Vector3(0, 0, 0)): FramingRig {
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 20000);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = { target: target.clone(), update: () => false } as unknown as CameraRig["controls"];
  const renderer = { domElement: { clientWidth: 1600, clientHeight: 900 } } as unknown as CameraRig["renderer"];
  return { renderer, camera, controls, needsRender: false, focusReach: null, shapeRecords: new Map() as FramingRig["shapeRecords"] };
}

function addBox(view: FramingRig, id: string, size: [number, number, number], center: [number, number, number], visible = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size));
  mesh.position.set(...center);
  mesh.visible = visible;
  mesh.updateMatrixWorld(true);
  view.shapeRecords.set(id, { object: mesh } as unknown as FramingRig["shapeRecords"] extends Map<string, infer R> ? R : never);
  return mesh;
}

/** Every corner of the box lies inside the camera's frustum. */
function wholeInView(view: FramingRig, box: THREE.Box3) {
  view.camera.updateMatrixWorld(true);
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(
    i & 1 ? box.max.x : box.min.x,
    i & 2 ? box.max.y : box.min.y,
    i & 4 ? box.max.z : box.min.z,
  ));
  return corners.every((corner) => {
    const ndc = corner.clone().project(view.camera);
    return Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z > -1 && ndc.z < 1;
  });
}

function lookDirection(view: FramingRig) {
  return view.camera.position.clone().sub(view.controls.target).normalize();
}

describe("frame objects for MCP (layerling_saved_view frame)", () => {
  it("brings a head larger than the view wholly into it, keeping the angle", () => {
    // The camera 20 mm from the head's middle: the picture is one surface.
    const view = rig(new THREE.Vector3(60, 140, 20), new THREE.Vector3(50, 135, 0));
    const head = addBox(view, "head", [406, 270, 459], [50, 135, 0]);
    const box = new THREE.Box3().setFromObject(head);
    expect(wholeInView(view, box)).toBe(false);
    const before = lookDirection(view);

    expect(frameObjects(view, ["head"])).not.toBeNull();
    expect(wholeInView(view, box)).toBe(true);
    expect(lookDirection(view).angleTo(before)).toBeLessThan(1e-9);
    expect(view.controls.target.distanceTo(box.getCenter(new THREE.Vector3()))).toBeLessThan(1e-9);
  });

  it("frames every visible object without ids, and leaves hidden ones out", () => {
    const view = rig();
    const pieces = [
      addBox(view, "cap", [406, 120, 459], [0, 210, 0]),
      addBox(view, "eye", [50, 50, 37], [120, 140, 230]),
      addBox(view, "neck", [120, 80, 120], [-30, 40, 0]),
    ];
    addBox(view, "far", [10, 10, 10], [4000, 0, 4000], false);
    const all = new THREE.Box3();
    pieces.forEach((piece) => all.expandByObject(piece));

    const framed = frameObjects(view);
    expect(framed?.equals(all)).toBe(true);
    expect(wholeInView(view, all)).toBe(true);
    // The hidden one far away did not pull the camera back to a speck.
    expect(view.camera.position.distanceTo(view.controls.target)).toBeLessThan(3000);
  });

  it("frames only the ids given", () => {
    const view = rig();
    addBox(view, "big", [400, 400, 400], [0, 200, 0]);
    const small = addBox(view, "small", [20, 20, 20], [300, 10, 0]);
    const box = new THREE.Box3().setFromObject(small);
    frameObjects(view, ["small"]);
    expect(view.controls.target.distanceTo(box.getCenter(new THREE.Vector3()))).toBeLessThan(1e-9);
    expect(view.camera.position.distanceTo(view.controls.target)).toBeLessThan(200);
  });

  it("stays whole from every face of the view cube turned to afterwards", () => {
    const view = rig(new THREE.Vector3(60, 140, 20), new THREE.Vector3(50, 135, 0));
    const head = addBox(view, "head", [406, 270, 459], [50, 135, 0]);
    const box = new THREE.Box3().setFromObject(head);
    frameObjects(view, ["head"]);
    const directions = [
      [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0.0001], [1, 1, 1], [-1, 1, 1], [1, -1, -1],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
    directions.forEach((direction) => {
      setCameraToViewDirection(view, direction.clone(), false);
      expect(wholeInView(view, box)).toBe(true);
    });
  });

  it("ends a turn under way first, so the angle turned to is the one framed from", () => {
    const view = rig();
    addBox(view, "part", [80, 40, 60], [0, 20, 0]);
    // lookOntoWorkplane in the same call starts a turn; framing must not cut it short.
    // A workplane on a face tipped forward by 35 degrees, as in lookOntoWorkplane.test.ts.
    const normal = new THREE.Vector3(0, Math.cos((35 * Math.PI) / 180), Math.sin((35 * Math.PI) / 180));
    setCameraOntoPlane(view, new THREE.Vector3(0, 33.19, 5.74), normal);
    expect(view.cameraTurn).toBeTruthy();
    frameObjects(view);
    expect(view.cameraTurn).toBeNull();
    expect(lookDirection(view).angleTo(normal)).toBeLessThan(1e-6);
  });

  it("answers null when nothing is drawn, and leaves the camera alone", () => {
    const view = rig();
    addBox(view, "hidden", [10, 10, 10], [0, 5, 0], false);
    const position = view.camera.position.clone();
    expect(frameObjects(view)).toBeNull();
    expect(frameObjects(view, ["missing"])).toBeNull();
    expect(view.camera.position.equals(position)).toBe(true);
  });
});
