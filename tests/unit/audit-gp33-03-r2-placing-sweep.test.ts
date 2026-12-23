import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { freePlacementPoint } from "@/components/WorkplaneViewport";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { CAMERA_FOV, CAMERA_MAX_DISTANCE, SCENE_REACH_LIMIT, applyCameraReach, fitCameraDepthRange, sceneReachSpan } from "@/components/workplane/cameraRig";
import { setPickRayFromCamera } from "@/lib/cameraRay";
import { EDGE_ON_WORKPLANE_SINE, horizontalPlacementWorkplane, placementWorkplaneCoordinates, placementWorkplanePoint, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkspaceSettings } from "@/types/layerling";

const ASPECT = 1.6;
const degrees = THREE.MathUtils.degToRad;

const plates = (size: number, count: number) => ({ ...DEFAULT_WORKPLANE_WORKSPACE, width: size, depth: size, plates: count > 1 ? Array.from({ length: count }, (_, index) => `P${index + 1}`) : undefined }) as unknown as WorkspaceSettings;
const box = (place: Partial<WorkplaneShape>) => ({ id: "b", name: "b", kind: "box", color: "#fff", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...place }) as WorkplaneShape;

/** A workplane at `origin` whose normal is Y turned by the given angles, as one set on a face. */
function turned(origin: [number, number, number], tilt: number, about: number): PlacementWorkplane {
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(degrees(tilt), degrees(about), 0, "YXZ"));
  const axis = (x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z).applyQuaternion(quaternion); return { x: v.x, y: v.y, z: v.z }; };
  return { origin: { x: origin[0], y: origin[1], z: origin[2] }, xAxis: axis(1, 0, 0), normal: axis(0, 1, 0), zAxis: axis(0, 0, 1) };
}

/** A view of `target` from `distance` along `direction`, in the normal or the flat view, with the limits of the editor. */
function look(target: THREE.Vector3, direction: THREE.Vector3, distance: number, flat: boolean, workspace: WorkspaceSettings, shapes: WorkplaneShape[]) {
  const half = distance * Math.tan(degrees(CAMERA_FOV / 2));
  const camera = flat ? new THREE.OrthographicCamera(-half * ASPECT, half * ASPECT, half, -half, 0.1, 6000) : new THREE.PerspectiveCamera(CAMERA_FOV, ASPECT, 0.1, 6000);
  if (Math.abs(direction.y) > 0.9999) camera.up.set(0, 0, -1);
  camera.position.copy(target).addScaledVector(direction, distance);
  camera.lookAt(target);
  const state = { camera, controls: { target: target.clone(), maxDistance: CAMERA_MAX_DISTANCE, minZoom: 0, maxZoom: Infinity }, raycaster: new THREE.Raycaster() } as unknown as ThreeState;
  const span = sceneReachSpan(workspace, shapes);
  applyCameraReach(state, span);
  fitCameraDepthRange(camera, target, span);
  camera.updateMatrixWorld();
  return state;
}

function aim(state: ThreeState, x: number, y: number) {
  return setPickRayFromCamera(state.raycaster, new THREE.Vector2(x, y), state.camera);
}

const SCENES: { name: string; workspace: WorkspaceSettings; shapes: WorkplaneShape[]; workplane: PlacementWorkplane; targets: [number, number, number][] }[] = [
  { name: "one plate", workspace: plates(200, 1), shapes: [box({})], workplane: horizontalPlacementWorkplane(), targets: [[0, 0, 0], [70, 20, -80]] },
  { name: "a small plate", workspace: plates(60, 1), shapes: [], workplane: horizontalPlacementWorkplane(), targets: [[0, 0, 0]] },
  { name: "the side of a tower", workspace: plates(60, 1), shapes: [box({ height: 500 })], workplane: turned([0, 0, 10], 90, 0), targets: [[0, 450, 10], [0, 20, 10]] },
  { name: "the other side of a tower", workspace: plates(60, 1), shapes: [box({ height: 500 })], workplane: turned([10, 250, 0], 90, 90), targets: [[10, 480, 0]] },
  { name: "the top of a tower", workspace: plates(60, 1), shapes: [box({ height: 500 })], workplane: horizontalPlacementWorkplane(500), targets: [[0, 500, 0], [0, 100, 0]] },
  { name: "the plate from high up a tower", workspace: plates(60, 1), shapes: [box({ height: 500 })], workplane: horizontalPlacementWorkplane(), targets: [[0, 450, 0]] },
  { name: "six plates, the workplane turned", workspace: plates(200, 6), shapes: [], workplane: turned([0, 0, 0], 0, 90), targets: [[1100, 0, 0], [440, 10, 0]] },
  { name: "twelve large plates", workspace: plates(1000, 12), shapes: [], workplane: horizontalPlacementWorkplane(), targets: [[0, 0, 0], [11000, 0, 0]] },
  { name: "parts far beside the plate", workspace: plates(200, 1), shapes: [box({ x: 800 }), box({ x: -800 })], workplane: { ...horizontalPlacementWorkplane(20), origin: { x: 800, y: 20, z: 0 } }, targets: [[-800, 0, 0], [800, 20, 0]] },
  { name: "a slope", workspace: plates(200, 1), shapes: [box({ height: 100 })], workplane: turned([30, 60, -20], 35, 40), targets: [[0, 50, 0]] },
];

describe("Audit gp33-03, round 2: what is set down lies under the pointer", () => {
  it.each(SCENES)("$name: exactly where the ray meets the workplane, unless the view is edge-on", ({ workspace, shapes, workplane, targets }) => {
    const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
    const plane = new THREE.Plane(normal, -normal.dot(new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z)));
    let compared = 0;
    let missed = 0;
    let worst = 0;
    for (const at of targets) for (const distance of [15, 80, 180, 600, 4000]) for (const flat of [false, true]) {
      for (const pitch of [9, 15, 30, 55, 89.99]) for (const azimuth of [0, 45, 100, 200, 290]) {
        const target = new THREE.Vector3(...at);
        const direction = new THREE.Vector3().setFromSphericalCoords(1, degrees(90 - pitch), degrees(azimuth));
        const state = look(target, direction, distance, flat, workspace, shapes);
        if (Math.abs(state.camera.getWorldDirection(new THREE.Vector3()).dot(normal)) < EDGE_ON_WORKPLANE_SINE) continue;
        for (const step of [0, 1]) for (let x = -0.9; x <= 0.91; x += 0.45) for (let y = -0.9; y <= 0.91; y += 0.3) {
          const ray = aim(state, x, y);
          const plain = ray.intersectPlane(plane, new THREE.Vector3());
          const got = freePlacementPoint(state, workplane, step);
          if (!plain) { expect(got).toBeNull(); missed += 1; continue; }
          expect(got).not.toBeNull();
          const local = placementWorkplaneCoordinates(workplane, plain);
          // A ray along the horizon (less than a degree) may be held back, and goes nowhere near the end of the world.
          if (Math.abs(ray.direction.dot(normal)) < Math.sin(degrees(1))) {
            expect(Math.max(Math.abs(got!.x), Math.abs(got!.y), Math.abs(got!.z))).toBeLessThan(SCENE_REACH_LIMIT);
            continue;
          }
          const round = (value: number) => (step > 0 ? Math.round(value / step) * step : value);
          const wanted = placementWorkplanePoint(workplane, round(local.x), round(local.z));
          worst = Math.max(worst, Math.hypot(got!.x - wanted.x, got!.y - wanted.y, got!.z - wanted.z));
          compared += 1;
        }
      }
    }
    expect(compared).toBeGreaterThan(500);
    expect(worst, `${compared} points compared, ${missed} rays beside the workplane`).toBe(0);
  });

  it("holds a ray along the horizon back in its own direction, and steadily", () => {
    const state = look(new THREE.Vector3(500, 0, 300), new THREE.Vector3(1, 0.2, 0).normalize(), 200, false, plates(200, 1), []);
    const plate = horizontalPlacementWorkplane();
    let before = 0;
    let held = 0;
    for (let y = 0; y < 1; y += 0.0005) {
      aim(state, 0, y);
      const got = freePlacementPoint(state, plate, 0);
      if (!got) break;
      const away = 500 - got.x;
      expect(got.z).toBeCloseTo(300, 6);
      expect(away).toBeGreaterThanOrEqual(before - 1e-6);
      if (Math.abs(away - before) < 1e-6) held += 1;
      before = away;
    }
    expect(held).toBeGreaterThan(0);
    expect(before).toBeGreaterThan(9000);
    expect(before).toBeLessThan(50_000);
  });
});

describe("Audit gp33-03, round 2: a view edge-on to the workplane sets down at what is being looked at", () => {
  it.each([[false], [true]])("on the third of four plates from the left side (flat view: %s)", (flat) => {
    const workspace = plates(200, 4);
    for (const at of [440, 660, -40]) {
      const state = look(new THREE.Vector3(at, 10, 0), new THREE.Vector3(-1, 0, 0), 150, flat, workspace, []);
      for (const x of [-0.6, 0, 0.35]) for (const y of [-0.5, -0.05, 0, 0.1, 0.6]) {
        aim(state, x, y);
        const got = freePlacementPoint(state, horizontalPlacementWorkplane(), 0);
        expect(got, `pointer ${x}, ${y}`).not.toBeNull();
        expect(got!.x).toBeCloseTo(at, 6);
        expect(got!.y).toBeCloseTo(0, 9);
        // Sideways exactly under the pointer.
        expect(new THREE.Vector3(got!.x, 10, got!.z).project(state.camera).x).toBeCloseTo(x, 6);
      }
    }
  });

  it("on an upright workplane seen from above, at the height that is looked at", () => {
    const state = look(new THREE.Vector3(5, 80, 60), new THREE.Vector3(0, 1, 0), 150, false, plates(200, 1), []);
    const workplane = turned([0, 0, 10], 90, 0);
    for (const x of [-0.5, 0, 0.5]) {
      aim(state, x, 0.1);
      const got = freePlacementPoint(state, workplane, 0)!;
      expect(got.y).toBeCloseTo(80, 6);
      expect(got.z).toBeCloseTo(10, 6);
      expect(new THREE.Vector3(got.x, 80, 60).project(state.camera).x).toBeCloseTo(x, 6);
    }
  });
});
