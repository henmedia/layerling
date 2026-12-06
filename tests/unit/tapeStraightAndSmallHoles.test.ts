import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { pickModelTapeCandidate, tapeCentreOwnRimReach, tapeCentresNear } from "@/components/workplane/viewportTape";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { axisPointsOnPlane, axisPointsOnSegment } from "@/lib/tapeCircle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2464: measuring hole to hole a hundred times a day, the centre of a 3 mm bolt hole in a large part was
 * caught only by zooming far in, and from the end of one part to the end of another the second point did not go
 * straight across.
 */

function stateFor(shapes: WorkplaneShape[], camera: THREE.Camera, withEdges: boolean) {
  const shapeLayer = new THREE.Group();
  const shapeRecords = new Map<string, { object: THREE.Group }>();
  shapes.forEach((shape) => {
    const object = createShapeObject(shape, withEdges);
    shapeLayer.add(object);
    shapeRecords.set(shape.id, { object });
  });
  shapeLayer.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  return {
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } },
    pointer: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    camera,
    scene: new THREE.Scene(),
    shapeLayer,
    shapeRecords,
    sectionPlane: null,
  } as unknown as ThreeState;
}

function screenOf(state: ThreeState, point: THREE.Vector3) {
  const projected = point.clone().project(state.camera);
  return { x: ((projected.x + 1) / 2) * 400, y: ((1 - projected.y) / 2) * 400 };
}

describe("points straight along an axis (Discussion #2464)", () => {
  const from = new THREE.Vector3(10, 20, 10);

  it("on a segment: where the line along X, Y or Z crosses it", () => {
    const found = axisPointsOnSegment(from, new THREE.Vector3(50, 0, 10), new THREE.Vector3(50, 30, 10));
    expect(found).toHaveLength(1);
    expect(found[0].point.toArray()).toEqual([50, 20, 10]);
    expect(found[0].amount).toBeCloseTo(2 / 3, 9);
  });

  it("none on a segment the line misses, or one that runs along the axis", () => {
    expect(axisPointsOnSegment(from, new THREE.Vector3(50, 0, 11), new THREE.Vector3(50, 30, 11))).toEqual([]);
    expect(axisPointsOnSegment(from, new THREE.Vector3(50, 0, 10), new THREE.Vector3(50, 15, 10))).toEqual([]);
    expect(axisPointsOnSegment(from, new THREE.Vector3(30, 20, 10), new THREE.Vector3(60, 20, 10))).toEqual([]);
  });

  it("none at the first point itself", () => {
    expect(axisPointsOnSegment(from, new THREE.Vector3(10, 0, 10), new THREE.Vector3(10, 30, 10)).filter((entry) => entry.point.distanceTo(from) < 1e-6)).toEqual([]);
  });

  it("on a plane: one for each axis that crosses it", () => {
    expect(axisPointsOnPlane(from, new THREE.Vector3(50, 0, 0), new THREE.Vector3(1, 0, 0)).map((point) => point.toArray())).toEqual([[50, 20, 10]]);
    expect(axisPointsOnPlane(from, new THREE.Vector3(10, 0, 0), new THREE.Vector3(1, 0, 0))).toEqual([]);
    expect(axisPointsOnPlane(from, new THREE.Vector3(50, 0, 0), new THREE.Vector3(1, 1, 0))).toHaveLength(2);
  });
});

describe("the second point goes straight across to another part (Discussion #2464)", () => {
  const boxA = { id: "a", name: "A", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0 } as WorkplaneShape;
  const boxB = { id: "b", name: "B", kind: "box", color: "#1a73e8", x: 60, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 30, rotation: 0 } as WorkplaneShape;
  const ids = [boxA.id, boxB.id];
  function scene(withEdges: boolean) {
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
    camera.position.set(30, 80, 120);
    camera.lookAt(35, 10, 0);
    return stateFor([boxA, boxB], camera, withEdges);
  }
  function pick(state: ThreeState, start: THREE.Vector3, at: THREE.Vector3, dx: number, dy: number, shiftKey = false) {
    const { x, y } = screenOf(state, at);
    return pickModelTapeCandidate(state, ids, x + dx, y + dy, start, null, shiftKey);
  }

  it("onto the near face of the other part, along X alone", () => {
    const state = scene(false);
    const start = new THREE.Vector3(10, 20, 0);
    const picked = pick(state, start, new THREE.Vector3(50, 20, 0), 5, -4);
    expect(picked?.attachment?.shapeId).toBe("b");
    expect(picked!.x).toBeCloseTo(50, 3);
    expect(picked!.y).toBeCloseTo(20, 6);
    expect(picked!.z).toBeCloseTo(0, 6);
  });

  it("onto the far end of the other part, end to end, on its edge", () => {
    const state = scene(true);
    const start = new THREE.Vector3(10, 20, 10);
    const picked = pick(state, start, new THREE.Vector3(70, 20, 10), 4, 5);
    expect(picked?.attachment?.shapeId).toBe("b");
    expect(picked?.attachment?.kind).toBe("edge");
    expect(picked!.x).toBeCloseTo(70, 3);
    expect(picked!.y).toBeCloseTo(20, 4);
    expect(picked!.z).toBeCloseTo(10, 4);
  });

  it("leaves a corner the pointer is on, for a slanted measurement corner to corner", () => {
    const state = scene(true);
    const start = new THREE.Vector3(10, 20, 10);
    const corner = new THREE.Vector3(70, 30, -10);
    const picked = pick(state, start, corner, 1, 0);
    expect(picked?.attachment?.kind).toBe("vertex");
    expect(new THREE.Vector3(picked!.x, picked!.y, picked!.z).distanceTo(corner)).toBeLessThan(1e-3);
  });

  it("does not pull the point across from far away", () => {
    const state = scene(false);
    const start = new THREE.Vector3(10, 20, 0);
    const picked = pick(state, start, new THREE.Vector3(50, 5, -5), 0, 0);
    expect(picked?.attachment?.shapeId).toBe("b");
    expect(picked!.y).toBeLessThan(10);
  });
});

describe("the centre of a hole that is small on the screen (Discussion #2464)", () => {
  it("wins over its own rim further out the smaller the hole is, never less than half its radius, and only as far as the rim of a hole about half the reach wide", () => {
    expect(tapeCentreOwnRimReach(2, 14)).toBe(12);
    expect(tapeCentreOwnRimReach(0, 14)).toBe(14);
    expect(tapeCentreOwnRimReach(7, 14)).toBe(7);
    expect(tapeCentreOwnRimReach(10, 14)).toBe(5);
    expect(tapeCentreOwnRimReach(40, 14)).toBe(14);
  });

  /** A 200 x 120 plate, 6 thick, with a 3 mm hole through it at (40, 30), seen whole from straight above. */
  function plateScene() {
    const outline = new THREE.Shape([new THREE.Vector2(-100, -60), new THREE.Vector2(100, -60), new THREE.Vector2(100, 60), new THREE.Vector2(-100, 60)]);
    const hole = new THREE.Path();
    hole.absarc(40, 30, 1.5, 0, Math.PI * 2, true);
    outline.holes.push(hole);
    const positions = Array.from(new THREE.ExtrudeGeometry(outline, { depth: 6, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2).getAttribute("position").array);
    const plate = {
      id: "plate", name: "Plate", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 200, width: 200, depth: 120, height: 6, rotation: 0,
      importedMesh: { positions, baseWidth: 200, baseDepth: 120, baseHeight: 6, triangleCount: positions.length / 9, sourceFormat: "json" },
    } as WorkplaneShape;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 5000);
    camera.position.set(0, 450, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    return { state: stateFor([plate], camera, false), centre: new THREE.Vector3(40, 6, -30) };
  }

  it("is caught from a few pixels off, not only from its very middle, also where whole edges are measured", () => {
    const { state, centre } = plateScene();
    const at = screenOf(state, centre);
    const radius = screenOf(state, centre.clone().add(new THREE.Vector3(1.5, 0, 0))).x - at.x;
    expect(radius).toBeLessThan(4);
    for (const [dx, dy] of [[0, 0], [2, 1], [-3, 2], [4, -3]]) {
      const near = tapeCentresNear(state, ["plate"], at.x + dx, at.y + dy);
      for (const wholeEdges of [false, true]) {
        const picked = pickModelTapeCandidate(state, ["plate"], at.x + dx, at.y + dy, null, null, false, false, wholeEdges, near.snap);
        expect(picked?.centre).toBe("hole");
        expect(picked?.edge).toBeUndefined();
        expect(new THREE.Vector3(picked!.x, picked!.y, picked!.z).distanceTo(centre)).toBeLessThan(1e-3);
      }
    }
  });

  it("leaves a corner of another body that lies as far from the hole's axis (Antigravity, round 1)", () => {
    const { state, centre } = plateScene();
    const post = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshBasicMaterial());
    post.position.set(centre.x + 1.5 + 2, 30, centre.z);
    post.layers.set(RENDER_LAYER_SHAPES);
    post.userData.shapeId = "post";
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(post.geometry));
    post.add(edges);
    state.shapeLayer.add(post);
    (state as unknown as { shapeRecords: Map<string, { object: THREE.Object3D }> }).shapeRecords.set("post", { object: post });
    state.shapeLayer.updateMatrixWorld(true);
    const corner = new THREE.Vector3(centre.x + 1.5, 32, centre.z + 2);
    const at = screenOf(state, corner);
    const near = tapeCentresNear(state, ["plate", "post"], at.x, at.y);
    const picked = pickModelTapeCandidate(state, ["plate", "post"], at.x, at.y, null, null, false, false, false, near.snap);
    expect(picked?.attachment?.shapeId).toBe("post");
    expect(picked?.centre).toBeUndefined();
  });

  it("keeps the rim of a large hole seen at a slant for its diameter, on its narrow side too (Antigravity, round 1)", () => {
    const outline = new THREE.Shape([new THREE.Vector2(-40, -40), new THREE.Vector2(40, -40), new THREE.Vector2(40, 40), new THREE.Vector2(-40, 40)]);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 8, 0, Math.PI * 2, true);
    outline.holes.push(hole);
    const positions = Array.from(new THREE.ExtrudeGeometry(outline, { depth: 6, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2).getAttribute("position").array);
    const plate = {
      id: "plate", name: "Plate", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 80, width: 80, depth: 80, height: 6, rotation: 0,
      importedMesh: { positions, baseWidth: 80, baseDepth: 80, baseHeight: 6, triangleCount: positions.length / 9, sourceFormat: "json" },
    } as WorkplaneShape;
    // Low, at about 25 degrees: the hole is a flat ellipse, its near rim close to the middle.
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 5000);
    camera.position.set(0, 6 + 220 * Math.tan(THREE.MathUtils.degToRad(25)), 220);
    camera.lookAt(0, 6, 0);
    const state = stateFor([plate], camera, false);
    const nearRim = new THREE.Vector3(0, 6, 8);
    const at = screenOf(state, nearRim);
    const middle = screenOf(state, new THREE.Vector3(0, 6, 0));
    expect(Math.hypot(at.x - middle.x, at.y - middle.y)).toBeLessThan(14);
    const near = tapeCentresNear(state, ["plate"], at.x, at.y);
    expect(near.snap?.rim).toBeDefined();
    expect(near.snap!.rim!.screenRadius).toBeLessThan(Math.hypot(at.x - middle.x, at.y - middle.y) + 0.5);
    const picked = pickModelTapeCandidate(state, ["plate"], at.x, at.y, null, null, false, false, true, near.snap);
    expect(picked?.centre).toBeUndefined();
    expect(picked?.edge).toBeDefined();
  });

  it("keeps the near rim of a wide through hole seen at a slant, not its far rim's middle (Antigravity, round 2)", () => {
    const outline = new THREE.Shape([new THREE.Vector2(-40, -40), new THREE.Vector2(40, -40), new THREE.Vector2(40, 40), new THREE.Vector2(-40, 40)]);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 8, 0, Math.PI * 2, true);
    outline.holes.push(hole);
    const positions = Array.from(new THREE.ExtrudeGeometry(outline, { depth: 4, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2).getAttribute("position").array);
    const plate = {
      id: "plate", name: "Plate", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 80, width: 80, depth: 80, height: 4, rotation: 0,
      importedMesh: { positions, baseWidth: 80, baseDepth: 80, baseHeight: 4, triangleCount: positions.length / 9, sourceFormat: "json" },
    } as WorkplaneShape;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 5000);
    camera.position.set(0, 4 + 220 * Math.tan(THREE.MathUtils.degToRad(28)), 220);
    camera.lookAt(0, 4, 0);
    const state = stateFor([plate], camera, false);
    const middle = screenOf(state, new THREE.Vector3(0, 4, 0));
    const side = screenOf(state, new THREE.Vector3(8, 4, 0));
    expect(Math.hypot(side.x - middle.x, side.y - middle.y)).toBeGreaterThan(14);
    // On the near rim, where the far rim's middle lies close by on the screen.
    for (const x of [0, 3, -5]) {
      const rimPoint = new THREE.Vector3(x, 4, Math.sqrt(64 - x * x));
      const at = screenOf(state, rimPoint);
      const near = tapeCentresNear(state, ["plate"], at.x, at.y);
      const picked = pickModelTapeCandidate(state, ["plate"], at.x, at.y, null, null, false, false, true, near.snap);
      expect(picked?.centre).toBeUndefined();
      expect(picked?.edge).toBeDefined();
    }
  });

  it("as the second point too, hole to hole", () => {
    const { state, centre } = plateScene();
    const at = screenOf(state, centre);
    const near = tapeCentresNear(state, ["plate"], at.x + 3, at.y - 2);
    const picked = pickModelTapeCandidate(state, ["plate"], at.x + 3, at.y - 2, new THREE.Vector3(-40, 6, -30), null, false, false, false, near.snap);
    expect(picked?.centre).toBe("hole");
  });
});
