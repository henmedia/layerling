import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { roundFaceTriangles } from "@/lib/roundFaceAxis";
import { planarFaceCentroid } from "@/lib/rotationPivot";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { pickRotationPivot, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

/* The pivot tool takes the axis of a hole when its wall is clicked, not the clicked spot on it (Discussion #2338). */

function plate() {
  const outline = new THREE.Shape([new THREE.Vector2(-20, -20), new THREE.Vector2(20, -20), new THREE.Vector2(20, 20), new THREE.Vector2(-20, 20)]);
  const hole = new THREE.Path();
  hole.absarc(8, 6, 5, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 6, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2);
  return Array.from(geometry.getAttribute("position").array);
}

function sceneState() {
  const positions = plate();
  const shape = {
    id: "plate", name: "Plate", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 6, rotation: 0,
    importedMesh: { positions, baseWidth: 40, baseDepth: 40, baseHeight: 6, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as WorkplaneShape;
  const shapeLayer = new THREE.Group();
  shapeLayer.add(createShapeObject(shape, false));
  shapeLayer.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2000);
  camera.position.set(8, 30, 20);
  camera.up.set(0, 1, 0);
  camera.lookAt(8, 3, -6);
  camera.updateMatrixWorld(true);
  return {
    camera,
    state: {
      renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } },
      pointer: new THREE.Vector2(),
      raycaster: new THREE.Raycaster(),
      camera,
      scene: new THREE.Scene(),
      shapeLayer,
      shapeRecords: new Map(),
      sectionPlane: null,
    } as unknown as ThreeState,
  };
}

function screenOf(camera: THREE.Camera, point: THREE.Vector3) {
  const p = point.clone().project(camera);
  return { x: ((p.x + 1) / 2) * 400, y: ((1 - p.y) / 2) * 400 };
}

describe("pivot click on a hole", () => {
  it("takes the hole's axis from its wall, and the face centre from the flat top", () => {
    const { state, camera } = sceneState();
    void RENDER_LAYER_SHAPES;
    const wall = screenOf(camera, new THREE.Vector3(8, 3, -11));
    const onWall = pickRotationPivot(state, wall.x, wall.y);
    expect(onWall).not.toBeNull();
    expect(onWall!.point.x).toBeCloseTo(8, 1);
    expect(onWall!.point.z).toBeCloseTo(-6, 1);
    expect(onWall!.face).toBeNull();
    const top = screenOf(camera, new THREE.Vector3(-12, 6, 12));
    const onTop = pickRotationPivot(state, top.x, top.y);
    expect(onTop).not.toBeNull();
    expect(onTop!.face).not.toBeNull();
  });
});

/** Triangles in nine numbers each of an extruded outline (depth along z), unindexed. */
function extruded(points: [number, number][], depth: number) {
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return Array.from(flat.getAttribute("position").array);
}

/** Index of the first triangle whose three corners all pass `test`. */
function triangleAt(positions: number[], test: (x: number, y: number, z: number) => boolean) {
  for (let t = 0; t < positions.length / 9; t += 1) {
    if ([0, 3, 6].every((c) => test(positions[t * 9 + c], positions[t * 9 + c + 1], positions[t * 9 + c + 2]))) return t;
  }
  return -1;
}

describe("flat faces are not taken for round walls (Discussion #2338)", () => {
  it.each([20, 30, 60])("the flat side of a box with a %i degree chamfer has no axis", (angle) => {
    const run = 3 / Math.tan((angle * Math.PI) / 180);
    const positions = extruded([[0, 0], [40, 0], [40, 20 - 3], [40 - run, 20], [0, 20]], 30);
    const top = triangleAt(positions, (_x, y) => Math.abs(y - 20) < 1e-6);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(roundFaceTriangles(positions, top)).toBeNull();
  });

  it.each([4, 5, 6])("a flat wall of a squashed %i-sided prism has no axis", (sides) => {
    const points = Array.from({ length: sides }, (_, i): [number, number] => [Math.cos((i / sides) * Math.PI * 2) * 15, Math.sin((i / sides) * Math.PI * 2) * 7]);
    const positions = extruded(points, 10);
    const wall = triangleAt(positions, (x, y, z) => Math.hypot(x - points[0][0], y - points[0][1]) < 1e-6 || Math.hypot(x - points[1][0], y - points[1][1]) < 1e-6 || z > 0);
    expect(roundFaceTriangles(positions, Math.max(wall, 0))).toBeNull();
  });

  it("a sliver of a chamfer gives no NaN middle", () => {
    const centre = planarFaceCentroid([0, 0, 0, 1, 0, 0, 2, 0, 0], 0);
    expect(centre === null || Number.isFinite(centre.x)).toBe(true);
  });
});

describe("a hole with a rounded rim still gives its axis (Discussion #2338)", () => {
  it("is found from the straight wall", () => {
    const profile: THREE.Vector2[] = [new THREE.Vector2(5, 0), new THREE.Vector2(5, 6)];
    for (let i = 1; i <= 4; i += 1) {
      const a = (i / 4) * (Math.PI / 2);
      profile.push(new THREE.Vector2(7 - 2 * Math.cos(a), 6 + 2 * Math.sin(a)));
    }
    const geometry = new THREE.LatheGeometry(profile, 32).translate(8, 0, -6);
    const flat = geometry.toNonIndexed();
    const positions = Array.from(flat.getAttribute("position").array);
    const wall = triangleAt(positions, (x, y, z) => y < 6.0001 && Math.abs(Math.hypot(x - 8, z + 6) - 5) < 1e-4);
    const round = roundFaceTriangles(positions, wall);
    expect(round).not.toBeNull();
    expect(round!.axis.point.x).toBeCloseTo(8, 1);
    expect(round!.axis.point.z).toBeCloseTo(-6, 1);
  });
});
