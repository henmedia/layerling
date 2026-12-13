// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { pickModelTapeCandidate, tapeCentresNear, tapeWorldPaths } from "@/components/workplane/viewportTape";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { regularPolygonLoops } from "@/lib/tapeCircle";

function makeState(): ThreeState {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(0, 0, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });

  return {
    renderer: { domElement: canvas } as unknown as THREE.WebGLRenderer,
    camera,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    shapeLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
  } as unknown as ThreeState;
}

function addLineShape(state: ThreeState, id: string, coords: number[], visible = true) {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
  const line = new THREE.LineSegments(geom, new THREE.LineBasicMaterial());
  line.userData.shapeId = id;
  line.layers.set(RENDER_LAYER_SHAPES);

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshStandardMaterial());
  mesh.userData.shapeId = id;
  mesh.layers.set(RENDER_LAYER_SHAPES);

  const group = new THREE.Group();
  group.userData.shapeId = id;
  group.visible = visible;
  group.add(mesh, line);
  group.updateMatrixWorld(true);
  state.shapeLayer.add(group);
  state.shapeRecords.set(id, { shape: { id, hidden: !visible }, object: group } as never);
  return { group, line };
}

describe("audit gp-07: tape edge cases (visibility, behind-camera projection, 180-degree chaining, off-origin polygons)", () => {
  it("does not chain 180-degree backtracking line segments", () => {
    const geom = new THREE.BufferGeometry();
    // Segment 1: (0,0,0) -> (10,0,0); Segment 2: (10,0,0) -> (2,0,0) (180-degree reversal!)
    geom.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 10, 0, 0, 10, 0, 0, 2, 0, 0], 3));
    const line = new THREE.LineSegments(geom, new THREE.LineBasicMaterial());
    line.updateMatrixWorld(true);
    const paths = tapeWorldPaths(line, geom.getAttribute("position"));
    expect(paths.length).toBe(2);
    expect(paths[0].length).toBe(2);
    expect(paths[1].length).toBe(2);
  });

  it("ignores hidden shapes in pickModelTapeCandidate and tapeCentresNear", () => {
    const state = makeState();
    addLineShape(state, "hidden-1", [-10, 0, 0, 10, 0, 0], false);
    expect(pickModelTapeCandidate(state, ["hidden-1"], 100, 100)).toBeNull();
    expect(tapeCentresNear(state, ["hidden-1"], 100, 100).offers).toEqual([]);
  });

  it("does not snap to edges behind the camera whose perspective projection mirrors onto the screen", () => {
    const state = makeState();
    // Camera is at z = +100 looking toward z = 0; place the shape at z = +200 (behind the camera).
    const { group } = addLineShape(state, "behind-1", [-10, 0, 0, 10, 0, 0], true);
    group.position.set(0, 0, 200);
    group.updateMatrixWorld(true);
    expect(pickModelTapeCandidate(state, ["behind-1"], 100, 100)).toBeNull();
  });

  it("regularPolygonLoops finds identical hexagon far from origin (no 16-bit lane overflow)", () => {
    const makeHex = (ox: number, oy: number, oz: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const b = ((i + 1) / 6) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(ox + Math.cos(a) * 5, oy, oz + Math.sin(a) * 5),
          new THREE.Vector3(ox + Math.cos(b) * 5, oy, oz + Math.sin(b) * 5),
        );
      }
      const paths: THREE.Vector3[][] = [];
      for (let i = 0; i < pts.length; i += 2) paths.push([pts[i], pts[i + 1]]);
      return paths;
    };
    const atOrigin = regularPolygonLoops(makeHex(0, 0, 0));
    const farAway = regularPolygonLoops(makeHex(500, 500, 500));
    expect(atOrigin.length).toBe(1);
    expect(farAway.length).toBe(1);
    expect(farAway[0].sides).toBe(6);
    expect(farAway[0].center.distanceTo(new THREE.Vector3(500, 500, 500))).toBeLessThan(1e-6);
  });
});
