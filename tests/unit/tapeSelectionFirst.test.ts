import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { pickModelTapeCandidate, pickTapeSelectionFirst } from "@/components/workplane/viewportTape";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2123: a small box sits on a big one, the small one is selected. The first point goes on the foot of the
 * small box; the second, over the big box, used to fall through to the plate under it, as the tape measure only
 * looked at the selection. It now lands on the big box, square across from the first point.
 */

const big = { id: "big", name: "Rounded Box", kind: "roundedBox", color: "#e74c3c", x: 0, z: 0, elevation: 0, size: 90, width: 90, depth: 90, height: 18, rotation: 0, cornerFillet: 5, topBottomFillet: 0, roundedBoxQuality: 8 } as unknown as WorkplaneShape;
const small = { id: "small", name: "Rounded Box", kind: "roundedBox", color: "#18b99a", x: 0, z: 0, elevation: 18, size: 68, width: 52, depth: 68, height: 7, rotation: 0, cornerFillet: 5, topBottomFillet: 0, roundedBoxQuality: 8 } as unknown as WorkplaneShape;

function scene(selected: string[]) {
  const shapeLayer = new THREE.Group();
  const shapeRecords = new Map<string, { object: THREE.Group }>();
  [big, small].forEach((shape) => {
    const object = createShapeObject(shape, selected.includes(shape.id));
    shapeLayer.add(object);
    shapeRecords.set(shape.id, { object });
  });
  shapeLayer.updateMatrixWorld(true);
  // From above and to the side, as in the screenshots.
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2000);
  camera.position.set(140, 90, 70);
  camera.lookAt(35, 18, 0);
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

// On the foot of the small box, in the middle of its long side.
const start = new THREE.Vector3(26, 18, 0);
const ids = [big.id, small.id];

function pickSecond(state: ThreeState, at: THREE.Vector3, shiftKey: boolean) {
  const { x, y } = screenOf(state, at);
  return pickTapeSelectionFirst([small.id], ids, (shapeIds) => ({ candidate: pickModelTapeCandidate(state, shapeIds, x, y, start, null, shiftKey) })).candidate;
}

describe("the tape measure with a body selected (Discussion #2123)", () => {
  it("finds nothing over the big box on the selection alone: that was the point on the plate", () => {
    const state = scene([small.id]);
    const { x, y } = screenOf(state, new THREE.Vector3(45, 17, 1.5));
    expect(pickModelTapeCandidate(state, [small.id], x, y, start, null, false)).toBeNull();
  });

  it("puts the second point on the big box's top edge, square across from the first", () => {
    const state = scene([small.id]);
    const point = pickSecond(state, new THREE.Vector3(45, 17, 1.5), false);
    expect(point?.attachment?.shapeId).toBe(big.id);
    expect(point?.x).toBeCloseTo(45, 4);
    expect(point?.y).toBeCloseTo(18, 4);
    expect(point?.z).toBeCloseTo(0, 4);
  });

  it("holds it square from anywhere on the side face with Shift", () => {
    const state = scene([small.id]);
    const point = pickSecond(state, new THREE.Vector3(45, 8, 6), true);
    expect(point && new THREE.Vector3(point.x, point.y, point.z).distanceTo(start)).toBeCloseTo(19, 4);
  });

  it("still takes the selected body first where the pointer finds it", () => {
    const state = scene([small.id]);
    const { x, y } = screenOf(state, new THREE.Vector3(10, 25, 5));
    const calls: string[][] = [];
    const picked = pickTapeSelectionFirst([small.id], ids, (shapeIds) => {
      calls.push(shapeIds);
      return { candidate: pickModelTapeCandidate(state, shapeIds, x, y) };
    });
    expect(picked.candidate?.attachment?.shapeId).toBe(small.id);
    expect(calls).toEqual([[small.id]]);
  });

  it("picks once when nothing or everything is selected", () => {
    const calls: string[][] = [];
    const pickOn = (shapeIds: string[]) => {
      calls.push(shapeIds);
      return { candidate: null };
    };
    pickTapeSelectionFirst([], ids, pickOn);
    pickTapeSelectionFirst(ids, ids, pickOn);
    expect(calls).toEqual([ids, ids]);
  });

  it("searches only the other bodies the second time, and keeps what the selection offered", () => {
    const calls: string[][] = [];
    const picked = pickTapeSelectionFirst(
      [small.id],
      ids,
      (shapeIds) => {
        calls.push(shapeIds);
        return { candidate: shapeIds.includes(big.id) ? "on big" : null, offers: [shapeIds.join()] };
      },
      (onSelection, onOthers) => ({ ...onOthers, offers: [...onSelection.offers, ...onOthers.offers] }),
    );
    expect(calls).toEqual([[small.id], [big.id]]);
    expect(picked).toEqual({ candidate: "on big", offers: [small.id, big.id] });
  });

  it("puts no point on an edge the section view has cut away", () => {
    const state = scene([small.id]);
    // Keep what lies below 20 mm: the small box's top edge at 25 mm is cut away.
    (state as unknown as { sectionPlane: THREE.Plane }).sectionPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 20);
    const { x, y } = screenOf(state, new THREE.Vector3(26, 25, 0));
    const point = pickModelTapeCandidate(state, [small.id], x, y);
    expect(point === null || point.y <= 20.001).toBe(true);
  });

  it("does not snap across with Shift from an edge the section view has cut away", () => {
    const state = scene([small.id]);
    // Keep what lies at x up to 20 mm: the small box's side at x = 26 is cut away.
    (state as unknown as { sectionPlane: THREE.Plane }).sectionPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 20);
    const pointer = screenOf(state, new THREE.Vector3(26, 25, 0));
    const point = pickModelTapeCandidate(state, [small.id], pointer.x, pointer.y, new THREE.Vector3(0, 18, 0), null, true);
    // It used to land on the far side, at (0, 25, -34) or (-26, 25, 0); now on what the cut leaves under the pointer,
    // the inside of the small box's floor straight in from the cut-away side.
    expect(point).not.toBeNull();
    expect(point!.x).toBeGreaterThan(0);
    expect(point!.x).toBeLessThanOrEqual(20.001);
    expect(point!.z).toBeCloseTo(0, 4);
  });
});
