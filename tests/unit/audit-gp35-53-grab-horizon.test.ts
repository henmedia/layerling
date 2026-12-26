// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA_FOV } from "@/components/workplane/cameraRig";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import * as picking from "@/components/workplane/viewportPicking";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

const W = 1200;
const H = 800;

function boxBody(id: string, { x = 0, z = 0, elevation = 0, width = 20, depth = 20, height = 100 } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshBasicMaterial());
  mesh.position.set(x, elevation + height / 2, z);
  mesh.userData.shapeId = id;
  mesh.layers.set(picking.RENDER_LAYER_SHAPES);
  return {
    mesh,
    shape: { id, kind: "box", x, z, elevation, size: width, width, depth, height } as unknown as WorkplaneShape,
  };
}

function makeScene(deg: number, bodies: ReturnType<typeof boxBody>[], radius = 350) {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, W / H, 0.1, 5000);
  const angle = THREE.MathUtils.degToRad(deg);
  camera.position.set(0, radius * Math.sin(angle), radius * Math.cos(angle));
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
  const project = (p: THREE.Vector3) => {
    const ndc = p.clone().project(camera);
    return { x: ((ndc.x + 1) / 2) * W, y: ((1 - ndc.y) / 2) * H };
  };
  return { state, shapes: bodies.map(({ shape }) => shape), camera, project };
}

describe("Audit gp35-53: pressedSpotOf beside-hit near camera eye-level", () => {
  it("keeps the horizontal ring level at low angles instead of shifting up toward camY", () => {
    for (const deg of [9, 12, 15]) {
      const { state, shapes, camera, project } = makeScene(deg, [boxBody("a", { height: 120 })]);
      const targetY = camera.position.y - 5;
      const edge = project(new THREE.Vector3(10, targetY, 10));
      for (const beside of [6, 10, 14]) {
        const px = edge.x + beside;
        const py = edge.y;
        expect(picking.pickShapeAt(state, shapes, px, py, "touch")).toBe("a");
        const spot = picking.pressedSpotOf(state, shapes, px, py, "touch", "a");
        expect(spot).not.toBeNull();
        // Compare drag ratio = distance along pointer ray to lifted plane / distance to spot.
        const ray = picking.pointerRayFor(state, px, py);
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -spot!.y);
        const hit = ray.intersectPlane(plane, new THREE.Vector3());
        expect(hit).not.toBeNull();
        const tPlane = hit!.distanceTo(ray.origin);
        const tSpot = spot!.distanceTo(ray.origin);
        const ratio = tPlane / tSpot;
        expect(ratio, `deg=${deg} beside=${beside} spotY=${spot!.y.toFixed(2)} targetY=${targetY.toFixed(2)}`).toBeGreaterThan(0.85);
        expect(ratio, `deg=${deg} beside=${beside} spotY=${spot!.y.toFixed(2)} targetY=${targetY.toFixed(2)}`).toBeLessThan(1.15);
      }
    }
  });

  it("lifts the drag plane onto the pointer's own ray when pressing just below a floating box above camera eye-level", () => {
    const { state, shapes, camera, project } = makeScene(15, [boxBody("f", { elevation: 92, height: 20 })]);
    // camY is ~90.59 mm; bottom of box is at y = 92 mm (above camY).
    expect(camera.position.y).toBeLessThan(92);
    const bottomEdge = project(new THREE.Vector3(0, 92, 10));
    const px = bottomEdge.x;
    const py = bottomEdge.y + 12; // below bottom edge -> ray points below camY
    const ray = picking.pointerRayFor(state, px, py);
    expect(ray.direction.y).toBeLessThan(0);

    expect(picking.pickShapeAt(state, shapes, px, py, "touch")).toBe("f");
    const spot = picking.pressedSpotOf(state, shapes, px, py, "touch", "f");
    expect(spot).not.toBeNull();
    // Point lies on the pointer's own downward ray at the depth of the floating box, so just below camY (not on the plate at y=0).
    expect(spot!.y).toBeLessThan(camera.position.y);
    expect(spot!.y).toBeGreaterThan(80);

    const base = horizontalPlacementWorkplane();
    const chosen = picking.liftedDragWorkplane(base, spot!);
    const normal = new THREE.Vector3(chosen.normal.x, chosen.normal.y, chosen.normal.z);
    const origin = new THREE.Vector3(chosen.origin.x, chosen.origin.y, chosen.origin.z);
    const hit = picking.pointerRayFor(state, px, py).intersectPlane(new THREE.Plane(normal, -normal.dot(origin)), new THREE.Vector3());
    expect(hit).not.toBeNull();
    expect(chosen.origin.y).toBeCloseTo(spot!.y, 5);
    expect(hit!.distanceTo(spot!)).toBeLessThan(1e-4);
  });

  it("keeps lifted plane when the pointer hits the body or beside a standing body on a horizontal or tilted workplane", () => {
    const { state, shapes, project } = makeScene(25, [boxBody("a", { height: 100 })]);
    const edge = project(new THREE.Vector3(10, 75, 10));
    const spot = picking.pressedSpotOf(state, shapes, edge.x + 10, edge.y, "touch", "a");
    expect(spot).not.toBeNull();
    const base = horizontalPlacementWorkplane();
    const lifted = picking.liftedDragWorkplane(base, spot!);
    expect(lifted.origin.y).toBeCloseTo(spot!.y, 5);
    // 30 deg tilted workplane around X
    const rad = THREE.MathUtils.degToRad(30);
    const tilted: PlacementWorkplane = {
      origin: { x: 0, y: 0, z: 0 },
      normal: { x: 0, y: Math.cos(rad), z: Math.sin(rad) },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: -Math.sin(rad), z: Math.cos(rad) },
    };
    const liftedTilted = picking.liftedDragWorkplane(tilted, spot!);
    const expectedLift = spot!.y * Math.cos(rad) + spot!.z * Math.sin(rad);
    expect(liftedTilted.origin.y).toBeCloseTo(expectedLift * Math.cos(rad), 5);
    expect(liftedTilted.origin.z).toBeCloseTo(expectedLift * Math.sin(rad), 5);
  });

  it("still picks the front body when another body stands further behind", () => {
    // Front body slightly higher/left (hit by diagonal), back body directly left at z = -150.
    const { state, shapes, project } = makeScene(20, [
      boxBody("front", { x: -12, z: 40, elevation: 60, width: 20, depth: 20, height: 30 }),
      boxBody("back", { x: -12, z: -150, elevation: 0, width: 20, depth: 20, height: 120 }),
    ]);
    const corner = project(new THREE.Vector3(-2, 60, 50));
    const px = corner.x + 8;
    const py = corner.y + 8;
    expect(picking.pickShapeAt(state, shapes, px, py, "touch")).toBe("front");
    const spot = picking.pressedSpotOf(state, shapes, px, py, "touch", "front");
    expect(spot).not.toBeNull();
    expect(spot!.z).toBeGreaterThan(25);
  });
});
