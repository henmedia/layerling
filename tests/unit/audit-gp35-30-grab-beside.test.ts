// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA_FOV } from "@/components/workplane/cameraRig";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { pickShapeAt, pressedSpotOf, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import type { WorkplaneShape } from "@/types/layerling";

const W = 1200;
const H = 800;
const HEIGHT = 100;

function body(id: string, x = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, HEIGHT, 20), new THREE.MeshBasicMaterial());
  mesh.position.set(x, HEIGHT / 2, 0);
  mesh.userData.shapeId = id;
  mesh.layers.set(RENDER_LAYER_SHAPES);
  return { mesh, shape: { id, kind: "box", x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: HEIGHT } as unknown as WorkplaneShape };
}

/** A tall body seen from 20 degrees above the plate, and the screen place of the upper right edge of its front. */
function scene(bodies: ReturnType<typeof body>[]) {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, W / H, 0.1, 5000);
  const angle = THREE.MathUtils.degToRad(20);
  camera.position.set(0, 350 * Math.sin(angle), 350 * Math.cos(angle));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const shapeLayer = new THREE.Group();
  bodies.forEach(({ mesh }) => shapeLayer.add(mesh));
  shapeLayer.updateMatrixWorld(true);
  const state = {
    camera,
    shapeLayer,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    renderer: { clippingPlanes: [], domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }) } },
    shapeRecords: new Map(bodies.map(({ mesh, shape }) => [shape.id, { shape, object: mesh, selected: false }])),
    sectionPlane: null,
  } as unknown as ThreeState;
  const edge = new THREE.Vector3(10, HEIGHT * 0.8, 10).project(camera);
  return { state, shapes: bodies.map(({ shape }) => shape), x: ((edge.x + 1) / 2) * W, y: ((1 - edge.y) / 2) * H };
}

describe("Audit gp35-30: a body taken hold of just beside its edge", () => {
  it.each([["touch", 12], ["mouse", 4]] as const)("is held at the spot that was found, not on the plate behind it (%s)", (pointerType, beside) => {
    const { state, shapes, x, y } = scene([body("a")]);
    expect(pickShapeAt(state, shapes, x + beside, y, pointerType)).toBe("a");
    const spot = pressedSpotOf(state, shapes, x + beside, y, pointerType, "a");
    expect(spot?.y).toBeGreaterThan(HEIGHT * 0.65);
    expect(spot?.y).toBeLessThan(HEIGHT * 0.95);
  });

  it("stays at the pointer's own spot on its surface", () => {
    const { state, shapes, x, y } = scene([body("a")]);
    const spot = pressedSpotOf(state, shapes, x - 5, y, "touch", "a");
    expect(spot!.y).toBeCloseTo(HEIGHT * 0.8, 6);
    expect(spot!.z).toBeCloseTo(10, 6);
  });

  it("has no spot where another body is under the pointer, or none is near", () => {
    const { state, shapes, x, y } = scene([body("a"), body("b", 21)]);
    // On b, 1 mm beside a.
    const onB = new THREE.Vector3(13, HEIGHT * 0.8, 10).project(state.camera);
    expect(pickShapeAt(state, shapes, ((onB.x + 1) / 2) * W, y, "touch")).toBe("b");
    expect(pressedSpotOf(state, shapes, ((onB.x + 1) / 2) * W, y, "touch", "a")).toBeNull();
    expect(pressedSpotOf(state, shapes, x + 300, y, "touch", "a")).toBeNull();
  });

  it("is what both drags use: over the workplane and along the shape's own axes", () => {
    const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    expect(source).toContain("heldAt ?? pressedSpotOf(state, shapes, clientX, clientY, pointerType, shapeId)");
    expect(source).toContain("dragWorkplaneAtGrab(state, shapesRef.current, event.clientX, event.clientY, event.pointerType, id,");
    expect(source).toContain("shapeDragFrameAtGrab(state, shapesRef.current, event.clientX, event.clientY, event.pointerType, id,");
  });
});
