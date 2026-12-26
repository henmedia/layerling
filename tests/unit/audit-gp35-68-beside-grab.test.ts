// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA_FOV } from "@/components/workplane/cameraRig";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import * as picking from "@/components/workplane/viewportPicking";
import { edgeOnWorkplanePoint, horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

const W = 1200;
const H = 800;
const RADIUS = 350;

function boxBody(id: string, { x = 0, z = 0, elevation = 0, width = 20, depth = 20, height = 120 } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshBasicMaterial());
  mesh.position.set(x, elevation + height / 2, z);
  mesh.userData.shapeId = id;
  mesh.layers.set(picking.RENDER_LAYER_SHAPES);
  return {
    mesh,
    shape: { id, kind: "box", x, z, elevation, size: width, width, depth, height } as unknown as WorkplaneShape,
  };
}

function makeScene(
  elDeg: number,
  azDeg: number,
  bodies: ReturnType<typeof boxBody>[],
  projection: "perspective" | "orthographic" = "perspective",
) {
  const el = THREE.MathUtils.degToRad(elDeg);
  const az = THREE.MathUtils.degToRad(azDeg);
  const camera = projection === "perspective"
    ? new THREE.PerspectiveCamera(CAMERA_FOV, W / H, 0.1, 5000)
    : (() => {
        const halfH = RADIUS * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV) / 2);
        const halfW = halfH * (W / H);
        return new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, -9000, 9000);
      })();
  camera.position.set(
    RADIUS * Math.cos(el) * Math.sin(az),
    RADIUS * Math.sin(el),
    RADIUS * Math.cos(el) * Math.cos(az),
  );
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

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

  const project = (p: THREE.Vector3) => {
    const ndc = p.clone().project(camera);
    return { x: ((ndc.x + 1) / 2) * W, y: ((1 - ndc.y) / 2) * H };
  };
  return { state, shapes: bodies.map(({ shape }) => shape), camera, project };
}

function dragPoint(state: ThreeState, wp: PlacementWorkplane, x: number, y: number): THREE.Vector3 | null {
  const ray = picking.pointerRayFor(state, x, y);
  const view = state.camera.getWorldDirection(new THREE.Vector3());
  const edgeOn = edgeOnWorkplanePoint(wp, ray, view);
  if (edgeOn) return edgeOn;
  const n = new THREE.Vector3(wp.normal.x, wp.normal.y, wp.normal.z);
  const o = new THREE.Vector3(wp.origin.x, wp.origin.y, wp.origin.z);
  return ray.intersectPlane(new THREE.Plane(n, -n.dot(o)), new THREE.Vector3());
}

const tilted30: PlacementWorkplane = (() => {
  const rad = THREE.MathUtils.degToRad(30);
  return {
    origin: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: Math.cos(rad), z: Math.sin(rad) },
    xAxis: { x: 1, y: 0, z: 0 },
    zAxis: { x: 0, y: -Math.sin(rad), z: Math.cos(rad) },
  };
})();

const wallWorkplane: PlacementWorkplane = {
  origin: { x: 0, y: 0, z: 0 },
  normal: { x: 0, y: 0, z: 1 },
  xAxis: { x: 1, y: 0, z: 0 },
  zAxis: { x: 0, y: -1, z: 0 },
};

describe("Audit gp35-68: beside-hit drag tracks the pointer's own ray", () => {
  it("keeps factor 1 tracking on a 30-degree workplane turned 80 degrees at low elevation (Trigger A)", () => {
    for (const [el, px, py, pointerType] of [
      [9, 561, 126, "mouse"],
      [9, 561, 126, "pen"],
      [9, 554, 126, "touch"],
      [12, 560, 56, "mouse"],
      [12, 560, 63, "touch"],
    ] as const) {
      const { state, shapes, project } = makeScene(el, 80, [boxBody("tall", { height: 120 })]);
      expect(picking.pickShapeAt(state, shapes, px, py, pointerType)).toBe("tall");
      const spot = picking.pressedSpotOf(state, shapes, px, py, pointerType, "tall");
      expect(spot).not.toBeNull();

      // Spot lies strictly on the pointer's own ray.
      const ray = picking.pointerRayFor(state, px, py);
      expect(ray.distanceToPoint(spot!)).toBeLessThan(1e-6);

      // Lifted tilted plane passes through spot, so a 20 px drag keeps the held spot directly under the pointer.
      const lifted = picking.liftedDragWorkplane(tilted30, spot!);
      const p0 = dragPoint(state, lifted, px, py);
      const p1 = dragPoint(state, lifted, px + 20, py);
      expect(p0).not.toBeNull();
      expect(p1).not.toBeNull();
      expect(p0!.distanceTo(spot!)).toBeLessThan(1e-4);

      const moved = spot!.clone().add(p1!.clone().sub(p0!));
      const after = project(moved);
      expect(Math.hypot(after.x - (px + 20), after.y - py)).toBeLessThan(1e-3);
    }
  });

  it("drags a floating box above camera eye-level smoothly without falling back to the base plate (Trigger B)", () => {
    const { state, shapes, camera, project } = makeScene(15, 0, [boxBody("f", { elevation: 92, height: 20 })]);
    const bottomEdge = project(new THREE.Vector3(0, 92, 10));
    const px = bottomEdge.x;
    const py = bottomEdge.y + 12;

    expect(picking.pickShapeAt(state, shapes, px, py, "touch")).toBe("f");
    const spot = picking.pressedSpotOf(state, shapes, px, py, "touch", "f");
    expect(spot).not.toBeNull();
    expect(spot!.y).toBeLessThan(camera.position.y);
    expect(spot!.y).toBeGreaterThan(80);

    const lifted = picking.liftedDragWorkplane(horizontalPlacementWorkplane(), spot!);
    expect(lifted.origin.y).toBeCloseTo(spot!.y, 5);
    const p0 = dragPoint(state, lifted, px, py);
    const p1 = dragPoint(state, lifted, px + 20, py);
    expect(p0).not.toBeNull();
    expect(p1).not.toBeNull();
    expect(Math.abs(p0!.z)).toBeLessThan(50);

    const after = project(spot!.clone().add(p1!.clone().sub(p0!)));
    expect(Math.hypot(after.x - (px + 20), after.y - py)).toBeLessThan(1e-3);
  });

  it("works identically with the orthographic camera on flat, tilted and wall workplanes", () => {
    for (const [wpName, wp] of [
      ["flat", horizontalPlacementWorkplane()],
      ["tilted30", tilted30],
      ["wall", wallWorkplane],
    ] as const) {
      const { state, shapes, project } = makeScene(25, 40, [boxBody("tall", { height: 120 })], "orthographic");
      const edge = project(new THREE.Vector3(10, 90, 10));
      for (const [pointerType, beside] of [["mouse", 4], ["pen", 4], ["touch", 12]] as const) {
        const px = edge.x + beside;
        const py = edge.y;
        expect(picking.pickShapeAt(state, shapes, px, py, pointerType), `${wpName} ${pointerType}`).toBe("tall");
        const spot = picking.pressedSpotOf(state, shapes, px, py, pointerType, "tall");
        expect(spot).not.toBeNull();
        const ray = picking.pointerRayFor(state, px, py);
        expect(ray.distanceToPoint(spot!)).toBeLessThan(1e-6);

        const lifted = picking.liftedDragWorkplane(wp, spot!);
        const p0 = dragPoint(state, lifted, px, py);
        const p1 = dragPoint(state, lifted, px + 20, py);
        expect(p0).not.toBeNull();
        expect(p1).not.toBeNull();
        const after = project(spot!.clone().add(p1!.clone().sub(p0!)));
        expect(Math.hypot(after.x - (px + 20), after.y - py)).toBeLessThan(1e-3);
      }
    }
  });

  it("keeps direct grabs bit-for-bit identical to the 1.214.0 lifting path", () => {
    for (const projection of ["perspective", "orthographic"] as const) {
      const { state, shapes, project } = makeScene(25, 40, [boxBody("tall", { height: 120 })], projection);
      const onFace = project(new THREE.Vector3(0, 70, 10));
      for (const wp of [horizontalPlacementWorkplane(), tilted30, wallWorkplane]) {
        picking.aimPickRay(state, onFace.x, onFace.y, picking.RENDER_LAYER_SHAPES);
        const refHit = picking.firstShapeHit(state)!;
        expect(refHit.object.userData.shapeId).toBe("tall");
        const normal = new THREE.Vector3(wp.normal.x, wp.normal.y, wp.normal.z);
        const origin = new THREE.Vector3(wp.origin.x, wp.origin.y, wp.origin.z);
        const lift = normal.dot(refHit.point.clone().sub(origin));
        const refOrigin = Math.abs(lift) > 1e-6 ? origin.addScaledVector(normal, lift) : origin;

        const spot = picking.pressedSpotOf(state, shapes, onFace.x, onFace.y, "touch", "tall");
        expect(spot).not.toBeNull();
        const lifted = picking.liftedDragWorkplane(wp, spot!);
        expect(Object.is(lifted.origin.x, refOrigin.x)).toBe(true);
        expect(Object.is(lifted.origin.y, refOrigin.y)).toBe(true);
        expect(Object.is(lifted.origin.z, refOrigin.z)).toBe(true);
      }
    }
  });
});
