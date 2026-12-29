import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SCENE_REACH_LIMIT, sceneContentBounds } from "@/components/workplane/cameraRig";
import {
  SCROLLBAR_HIDE_EDGE,
  SCROLLBAR_SHOW_EDGE,
  axisNeedsScrollbar,
  pivotBoxCorners,
  rangeNeedsScrollbar,
  scrollAxisMetrics,
  scrollDistance,
  scrollRangeMetrics,
  scrollViewAlong,
  viewScrollFrame,
  viewScrollbarsNeeded,
  wheelScrollFraction,
} from "@/lib/viewScroll";
import type { WorkplaneShape } from "@/types/layerling";

/** Scrollbars for the 3D view (Discussion #1241): what the thumbs show and how far a drag moves the view. */
describe("view scrollbars", () => {
  const plate = pivotBoxCorners({ halfWidth: 100, halfDepth: 100, minY: 0, maxY: 0 });
  const right = new THREE.Vector3(1, 0, 0);

  it("puts the thumb in the middle for a view centred on the plate, as long as its share of the track", () => {
    const m = scrollAxisMetrics(plate, right, new THREE.Vector3(0, 0, 0), 50);
    // The track: the plate's 200 mm widened by half the view at each end.
    expect(m.length).toBeCloseTo(250);
    expect(m.size).toBeCloseTo(50 / 250);
    expect(m.start + m.size / 2).toBeCloseTo(0.5);
  });

  it("runs the thumb to the ends when the view's centre stands on the plate's edges", () => {
    expect(scrollAxisMetrics(plate, right, new THREE.Vector3(-100, 0, 0), 50).start).toBeCloseTo(0);
    const atRight = scrollAxisMetrics(plate, right, new THREE.Vector3(100, 0, 0), 50);
    expect(atRight.start + atRight.size).toBeCloseTo(1);
  });

  it("keeps a thumb that is easy to catch when zoomed in close", () => {
    expect(scrollAxisMetrics(plate, right, new THREE.Vector3(0, 0, 0), 0.5).size).toBeGreaterThanOrEqual(0.06);
  });

  it("takes in a view that stands past the plate, so the thumb stays on the track", () => {
    const m = scrollAxisMetrics(plate, right, new THREE.Vector3(160, 0, 0), 50);
    expect(m.start).toBeGreaterThanOrEqual(0);
    expect(m.start + m.size).toBeLessThanOrEqual(1 + 1e-9);
  });

  it("moves the view so that the thumb follows the pointer", () => {
    const pivot = new THREE.Vector3(0, 0, 0);
    const before = scrollAxisMetrics(plate, right, pivot, 50);
    // A drag over a tenth of the track.
    const moved = scrollDistance(before, 50, 0.1);
    const after = scrollAxisMetrics(plate, right, pivot.clone().addScaledVector(right, moved), 50);
    expect(after.start - before.start).toBeCloseTo(0.1);
    // Also with a thumb held at its shortest, longer than the view's share.
    const close = scrollAxisMetrics(plate, right, pivot, 0.5);
    const step = scrollDistance(close, 0.5, 0.1);
    expect(scrollAxisMetrics(plate, right, pivot.clone().addScaledVector(right, step), 0.5).start - close.start).toBeCloseTo(0.1);
  });

  it("slides camera and pivot together, so nothing turns", () => {
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 100, 100);
    const target = new THREE.Vector3(0, 0, 0);
    let updates = 0;
    const view = { camera, controls: { target, minPolarAngle: 0, maxPolarAngle: Math.PI, update: () => (updates += 1) } };
    const offsetBefore = camera.position.clone().sub(target);
    scrollViewAlong(view, right, 12);
    expect(target.x).toBeCloseTo(12);
    expect(camera.position.clone().sub(target).distanceTo(offsetBefore)).toBeCloseTo(0);
    expect(updates).toBe(1);
    scrollViewAlong(view, right, 0);
    expect(updates).toBe(1);
  });

  it("slides the view as far as the wheel turned over a bar, so a Mac's tiny wheel events do not throw it away (Discussion #1361)", () => {
    // A view 700 px high: forty events of 2 px, as a resting finger on a Magic Mouse sends, move it 80 px, not 40 fixed steps.
    let moved = 0;
    for (let i = 0; i < 40; i += 1) moved += wheelScrollFraction(2, 0, 700);
    expect(moved).toBeCloseTo(80 / 700, 9);
    // A mouse notch of 100 px moves 100 px, up as well as down.
    expect(wheelScrollFraction(100, 0, 700)).toBeCloseTo(100 / 700, 9);
    expect(wheelScrollFraction(-100, 0, 700)).toBeCloseTo(-100 / 700, 9);
    // Firefox counts lines (16 px each) or pages (the whole view).
    expect(wheelScrollFraction(3, 1, 800)).toBeCloseTo(48 / 800, 9);
    expect(wheelScrollFraction(1, 2, 800)).toBe(1);
    // One event moves at most a whole view, and nothing comes of a canvas without size or a broken delta.
    expect(wheelScrollFraction(5000, 0, 700)).toBe(1);
    expect(wheelScrollFraction(-5000, 0, 700)).toBe(-1);
    expect(wheelScrollFraction(10, 0, 0)).toBe(1);
    expect(wheelScrollFraction(Number.NaN, 0, 700)).toBe(0);
  });
});

/** The same bars in the sketch (Discussion #2135): the board is the room, the view's middle stays on it. */
describe("sketch scrollbars", () => {
  it("reads the same thumb along one line as the 3D view does along a screen axis", () => {
    const corners = pivotBoxCorners({ halfWidth: 100, halfDepth: 60, minY: 0, maxY: 0 });
    const inSpace = scrollAxisMetrics(corners, new THREE.Vector3(1, 0, 0), new THREE.Vector3(30, 0, 0), 50);
    expect(scrollRangeMetrics(-100, 100, 30, 50)).toEqual(inSpace);
  });

  it("shows a whole board as a thumb in the middle and runs it to the ends at the board's edges", () => {
    const whole = scrollRangeMetrics(-110, 110, 0, 300);
    expect(whole.start + whole.size / 2).toBeCloseTo(0.5);
    expect(scrollRangeMetrics(-110, 110, -110, 40).start).toBeCloseTo(0);
    const atEnd = scrollRangeMetrics(-110, 110, 110, 40);
    expect(atEnd.start + atEnd.size).toBeCloseTo(1);
  });

  it("carries the view from one edge of the board to the other over the thumb's whole travel", () => {
    const atStart = scrollRangeMetrics(-110, 110, -110, 40);
    expect(scrollDistance(atStart, 40, 1 - atStart.size)).toBeCloseTo(220);
  });

  it("shows each sketch bar only when the board extends past the view, with hysteresis", () => {
    expect(rangeNeedsScrollbar(-100, 100, 0, 240, false)).toBe(false);
    expect(rangeNeedsScrollbar(-100, 100, 0, 200, false)).toBe(false);
    expect(rangeNeedsScrollbar(-100, 100, 0, 180, false)).toBe(true);
    // Fits when centred, overflows once panned partly out of view.
    expect(rangeNeedsScrollbar(-100, 100, 30, 240, false)).toBe(true);
    // Hysteresis: stays shown just inside the edge, hides once clearly inside.
    expect(rangeNeedsScrollbar(-100, 100, 0, 202, true)).toBe(true);
    expect(rangeNeedsScrollbar(-100, 100, 0, 210, true)).toBe(false);
  });
});

describe("scrollbar auto-visibility decision", () => {
  const perspective = (pos: [number, number, number], target: [number, number, number] = [0, 0, 0], aspect = 16 / 9) => {
    const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 6000);
    camera.position.set(...pos);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    return camera;
  };

  const ortho = (halfHeight: number, pos: [number, number, number], target: [number, number, number] = [0, 0, 0], aspect = 16 / 9) => {
    const camera = new THREE.OrthographicCamera(-halfHeight * aspect, halfHeight * aspect, halfHeight, -halfHeight, -9000, 9000);
    camera.position.set(...pos);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    return camera;
  };

  const shape = (over: Partial<WorkplaneShape>): WorkplaneShape => ({
    id: "s1",
    name: "Box",
    kind: "box",
    color: "#cc6600",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...over,
  });

  const emptyPlate = { minX: -100, maxX: 100, minY: 0, maxY: 0, minZ: -70, maxZ: 70 };

  it("hides both bars when an empty plate fits in perspective or orthographic view", () => {
    expect(viewScrollbarsNeeded(emptyPlate, perspective([260, 220, 260]))).toEqual({ x: false, y: false });
    expect(viewScrollbarsNeeded(emptyPlate, ortho(140, [0, 200, 0]))).toEqual({ x: false, y: false });
    // Real content bounds stay at plate height (y = 0), never inflated to CAMERA_MAX_TARGET_Y (120 mm).
    expect(sceneContentBounds({ width: 200, depth: 140 }, [])).toEqual(emptyPlate);
  });

  it("shows both bars when zoomed in on the plate", () => {
    expect(viewScrollbarsNeeded(emptyPlate, perspective([60, 50, 60]))).toEqual({ x: true, y: true });
    expect(viewScrollbarsNeeded(emptyPlate, ortho(40, [0, 200, 0]))).toEqual({ x: true, y: true });
  });

  it("shows a bar when content that fits is panned partly out of view", () => {
    const cam = ortho(140, [0, 200, 0], [0, 0, 0], 1);
    expect(viewScrollbarsNeeded(emptyPlate, cam)).toEqual({ x: false, y: false });
    // Pan right by 60 mm: left edge of plate (-100) sits at -160 relative to target, outside [-140, 140].
    const pannedX = ortho(140, [60, 200, 0], [60, 0, 0], 1);
    expect(viewScrollbarsNeeded(emptyPlate, pannedX)).toEqual({ x: true, y: false });
    const pannedY = ortho(140, [0, 200, 90], [0, 0, 90], 1);
    expect(viewScrollbarsNeeded(emptyPlate, pannedY)).toEqual({ x: false, y: true });
  });

  it("decides horizontal and vertical axes independently", () => {
    const wide = { minX: -260, maxX: 260, minY: 0, maxY: 0, minZ: -40, maxZ: 40 };
    expect(viewScrollbarsNeeded(wide, ortho(100, [0, 200, 0], [0, 0, 0], 1.5))).toEqual({ x: true, y: false });

    const narrowTall = { minX: -30, maxX: 30, minY: 0, maxY: 220, minZ: -30, maxZ: 30 };
    expect(viewScrollbarsNeeded(narrowTall, ortho(100, [0, 100, 200], [0, 100, 0], 1.5))).toEqual({ x: false, y: true });
  });

  it("detects a perspective near corner that extends past the canvas even when the pivot-depth frame would hold it", () => {
    // Straight front-elevated view where the plate spans 140 mm in Z; at pivot depth the view is wider than the plate,
    // yet the closer front corner projects past the bottom edge of the perspective frustum.
    const cam = perspective([0, 90, 150], [0, 0, 0], 1.5);
    const frame = viewScrollFrame({ camera: cam, controls: { target: new THREE.Vector3(), minPolarAngle: 0, maxPolarAngle: Math.PI, update: () => undefined } }, 1.5);
    // At pivot depth, the plate's projected half-height is smaller than frame.height / 2, yet NDC catches the near corner.
    expect(frame.height).toBeGreaterThan(100);
    const tightPlate = { minX: -40, maxX: 40, minY: 0, maxY: 0, minZ: -110, maxZ: 110 };
    expect(viewScrollbarsNeeded(tightPlate, cam)).toEqual({ x: false, y: true });
  });

  it("counts a corner behind or at a perspective camera as outside on both axes", () => {
    // Camera sits inside/above the plate so the near corner lies behind it (w <= 0).
    const behind = perspective([0, 10, 20], [0, 0, -100], 1.5);
    expect(viewScrollbarsNeeded(emptyPlate, behind)).toEqual({ x: true, y: true });
    // Corner right at the camera's own plane (w = 0).
    const atCamera = perspective([0, 0, 70], [0, 0, -100], 1.5);
    expect(viewScrollbarsNeeded(emptyPlate, atCamera)).toEqual({ x: true, y: true });
  });

  it("keeps orthographic working even when content sits behind camera.position within negative near", () => {
    const cam = ortho(160, [0, 20, 0], [0, 0, 0], 1.5);
    expect(viewScrollbarsNeeded({ minX: -50, maxX: 50, minY: 0, maxY: 80, minZ: -50, maxZ: 50 }, cam)).toEqual({ x: false, y: false });
  });

  it("includes tall and rotated bodies and ignores bodies past SCENE_REACH_LIMIT", () => {
    const workspace = { width: 200, depth: 140 };
    const cam = ortho(110, [0, 50, 300], [0, 50, 0], 1.5);
    expect(viewScrollbarsNeeded(sceneContentBounds(workspace, []), cam)).toEqual({ x: false, y: false });
    const tall = shape({ height: 260 });
    expect(viewScrollbarsNeeded(sceneContentBounds(workspace, [tall]), cam)).toEqual({ x: false, y: true });
    const rotated = shape({ x: 80, width: 120, depth: 20, height: 20, rotation: 45 });
    const rotatedBounds = sceneContentBounds(workspace, [rotated]);
    expect(rotatedBounds.maxX).toBeGreaterThan(100);
    const stray = shape({ x: SCENE_REACH_LIMIT * 2, height: 20 });
    expect(sceneContentBounds(workspace, [stray])).toEqual(emptyPlate);
  });

  it("applies hysteresis around the canvas edge so bars do not flicker", () => {
    expect(SCROLLBAR_SHOW_EDGE).toBeGreaterThan(1);
    expect(SCROLLBAR_HIDE_EDGE).toBeLessThan(1);
    expect(axisNeedsScrollbar(1.005, false)).toBe(false);
    expect(axisNeedsScrollbar(SCROLLBAR_SHOW_EDGE + 0.005, false)).toBe(true);
    expect(axisNeedsScrollbar(0.995, true)).toBe(true);
    expect(axisNeedsScrollbar(SCROLLBAR_HIDE_EDGE - 0.005, true)).toBe(false);
    expect(axisNeedsScrollbar(Number.POSITIVE_INFINITY, false)).toBe(true);

    // Same hysteresis through viewScrollbarsNeeded in orthographic view.
    const box = { minX: -100, maxX: 100, minY: 0, maxY: 0, minZ: -50, maxZ: 50 };
    // At halfWidth = 100 / 1.005: reach = 1.005 -> hidden stays hidden, shown stays shown.
    const edgeCam = ortho(100 / 1.005, [0, 200, 0], [0, 0, 0], 1);
    expect(viewScrollbarsNeeded(box, edgeCam, { x: false, y: false })).toEqual({ x: false, y: false });
    expect(viewScrollbarsNeeded(box, edgeCam, { x: true, y: false })).toEqual({ x: true, y: false });
    // Clearly past the edge -> appears.
    const outCam = ortho(95, [0, 200, 0], [0, 0, 0], 1);
    expect(viewScrollbarsNeeded(box, outCam, { x: false, y: false })).toEqual({ x: true, y: false });
    // Clearly inside -> disappears.
    const inCam = ortho(105, [0, 200, 0], [0, 0, 0], 1);
    expect(viewScrollbarsNeeded(box, inCam, { x: true, y: false })).toEqual({ x: false, y: false });
  });
});
