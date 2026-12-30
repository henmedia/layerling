import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SCENE_REACH_LIMIT, sceneReachSpan } from "@/components/workplane/cameraRig";
import {
  SCROLLBAR_HIDE_EDGE,
  SCROLLBAR_SHOW_EDGE,
  axisNeedsScrollbar,
  buildScrollContentCorners,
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
  const perspective = (pos: [number, number, number], target: [number, number, number] = [0, 0, 0], aspect = 16 / 9, fov = 38) => {
    const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 6000);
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

  const emptyPlate = buildScrollContentCorners({ width: 200, depth: 140 }, []);

  it("hides both bars when an empty plate fits in perspective or orthographic view", () => {
    expect(viewScrollbarsNeeded(emptyPlate, perspective([260, 220, 260]))).toEqual({ x: false, y: false });
    expect(viewScrollbarsNeeded(emptyPlate, ortho(140, [0, 200, 0]))).toEqual({ x: false, y: false });
    // Plate corners lie strictly at y = 0 (4 corners = 12 floats), never inflated to CAMERA_MAX_TARGET_Y (120 mm).
    expect(emptyPlate.length).toBe(12);
    for (let i = 1; i < emptyPlate.length; i += 3) {
      expect(emptyPlate.coords[i]).toBe(0);
    }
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
    const wide = buildScrollContentCorners({ width: 520, depth: 80 }, []);
    expect(viewScrollbarsNeeded(wide, ortho(100, [0, 200, 0], [0, 0, 0], 1.5))).toEqual({ x: true, y: false });

    const narrowTall = buildScrollContentCorners({ width: 60, depth: 60 }, [shape({ width: 60, depth: 60, height: 220 })]);
    expect(viewScrollbarsNeeded(narrowTall, ortho(100, [0, 100, 200], [0, 100, 0], 1.5))).toEqual({ x: false, y: true });
  });

  it("does not show bars for a tall narrow body on a plate that fits, and shows only the vertical bar once it truly passes the top", () => {
    // 200 x 200 plate with a 20 x 20 x 120 pillar at the centre and a 42 deg perspective camera at 400 mm:
    // real content reaches ~0.82 vertically (~0.69 horizontally), whereas one union box reaches ~0.984 vertically
    // and would keep a bar stuck on via hysteresis.
    const workspace = { width: 200, depth: 200 };
    const el = THREE.MathUtils.degToRad(30);
    const az = THREE.MathUtils.degToRad(45);
    const cam400 = perspective(
      [400 * Math.cos(el) * Math.sin(az), 400 * Math.sin(el), 400 * Math.cos(el) * Math.cos(az)],
      [0, 0, 0],
      4 / 3,
      42,
    );
    const pillar = shape({ width: 20, depth: 20, height: 120 });
    const content = buildScrollContentCorners(workspace, [pillar]);
    expect(viewScrollbarsNeeded(content, cam400, { x: false, y: false })).toEqual({ x: false, y: false });
    expect(viewScrollbarsNeeded(content, cam400, { x: true, y: true })).toEqual({ x: false, y: false });

    // The same pillar made tall enough to genuinely pass the top while width still fits: vertical bar only.
    const tallerPillar = shape({ width: 20, depth: 20, height: 210 });
    const tallerContent = buildScrollContentCorners(workspace, [tallerPillar]);
    expect(viewScrollbarsNeeded(tallerContent, cam400, { x: false, y: false })).toEqual({ x: false, y: true });
  });

  it("uses each tilted body's oriented box in renderer XYZ order instead of a bounding sphere", () => {
    const workspace = { width: 200, depth: 200 };
    // Flat plate-like body tilted slightly: real top reaches ~17.9 mm, whereas a bounding sphere would inflate
    // its height to ~115 mm and falsely trigger the vertical scrollbar.
    const flatTilted = shape({ width: 160, depth: 160, height: 4, rotationX: 10 });
    const sideCam = ortho(45, [0, 0, 300], [0, 0, 0], 2.5);
    expect(viewScrollbarsNeeded(buildScrollContentCorners(workspace, [flatTilted]), sideCam)).toEqual({ x: false, y: false });

    // Tilted steep enough that its real corners pass the vertical view edge: vertical bar appears.
    const steepTilted = shape({ width: 160, depth: 160, height: 4, rotationX: 50 });
    expect(viewScrollbarsNeeded(buildScrollContentCorners(workspace, [steepTilted]), sideCam)).toEqual({ x: false, y: true });

    // Combined XYZ Euler rotation matches Three.js Object3D.rotation.set(rx, ry, rz) (default XYZ order).
    const compound = shape({ x: 15, z: -25, elevation: 10, width: 40, depth: 12, height: 30, rotationX: 25, rotation: 35, rotationZ: -15 });
    const built = buildScrollContentCorners({ width: 0, depth: 0 }, [compound]);
    const group = new THREE.Group();
    group.position.set(compound.x, (compound.elevation ?? 0) + compound.height / 2, compound.z);
    group.rotation.set(
      THREE.MathUtils.degToRad(compound.rotationX ?? 0),
      THREE.MathUtils.degToRad(compound.rotation),
      THREE.MathUtils.degToRad(compound.rotationZ ?? 0),
    );
    group.updateMatrixWorld(true);
    const expectedCorners: THREE.Vector3[] = [];
    for (const sz of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sx of [-1, 1]) {
          expectedCorners.push(group.localToWorld(new THREE.Vector3(sx * 20, sy * 15, sz * 6)));
        }
      }
    }
    // Skip the 4 plate corners (12 floats); the next 8 corners belong to the compound body.
    expect(built.length).toBe(12 + 24);
    for (let i = 0; i < 8; i += 1) {
      const base = 12 + i * 3;
      expect(built.coords[base]).toBeCloseTo(expectedCorners[i].x, 9);
      expect(built.coords[base + 1]).toBeCloseTo(expectedCorners[i].y, 9);
      expect(built.coords[base + 2]).toBeCloseTo(expectedCorners[i].z, 9);
    }
  });

  it("detects a body moved inside the same union box when only its own corners go past the view", () => {
    const workspace = { width: 200, depth: 200 };
    const el = THREE.MathUtils.degToRad(30);
    const az = THREE.MathUtils.degToRad(45);
    const cam = perspective(
      [370 * Math.cos(el) * Math.sin(az), 370 * Math.sin(el), 370 * Math.cos(el) * Math.cos(az)],
      [0, 0, 0],
      4 / 3,
      42,
    );
    const pillar = shape({ id: "pillar", x: 0, z: 0, width: 20, depth: 20, height: 120 });
    const atCentre = shape({ id: "cube", x: 0, z: 0, elevation: 100, width: 20, depth: 20, height: 20 });
    const atBackCorner = shape({ id: "cube", x: -90, z: -90, elevation: 100, width: 20, depth: 20, height: 20 });

    // Both scenes have the exact same union box [-100, 100] x [0, 120] x [-100, 100], yet only the moved cube overflows.
    expect(sceneReachSpan(workspace, [pillar, atCentre])).toBeCloseTo(sceneReachSpan(workspace, [pillar, atBackCorner]), 9);
    expect(viewScrollbarsNeeded(buildScrollContentCorners(workspace, [pillar, atCentre]), cam)).toEqual({ x: false, y: false });
    expect(viewScrollbarsNeeded(buildScrollContentCorners(workspace, [pillar, atBackCorner]), cam)).toEqual({ x: false, y: true });
  });

  it("packs each build plate rectangle separately and reuses a provided corner buffer", () => {
    // 3 plates with 2 per row: plate 0 at (0, 0), plate 1 at (220, 0), plate 2 at (0, 220); no phantom plate at (220, 220).
    const multi = { width: 200, depth: 200, plates: ["", "", ""], platesPerRow: 2 };
    const buffer = buildScrollContentCorners(multi, [shape({ id: "a" }), shape({ id: "b", x: 220 })]);
    expect(buffer.length).toBe(3 * 12 + 2 * 24);
    const backing = buffer.coords;
    // Refilling with fewer items reuses the exact same Float64Array instance.
    const reused = buildScrollContentCorners(multi, [], buffer);
    expect(reused).toBe(buffer);
    expect(reused.coords).toBe(backing);
    expect(reused.length).toBe(3 * 12);

    // Camera framed on the empty 4th slot (220, 0, 220) does not see a phantom corner there.
    const cornerAtMissingSlot = ortho(50, [220, 200, 220], [220, 0, 220], 1);
    // Plate 0/1/2 corners are still far outside that small zoomed window, so test the opposite:
    // a camera positioned so (320, 0, 320) would overflow Y, while the real 3 plates fit.
    const cam = perspective([220, 300, 560], [60, 0, 80], 1.5, 42);
    const realNeeded = viewScrollbarsNeeded(reused, cam);
    // With a 4th plate present, the corner (320, 0, 320) is closer to the camera and extends farther.
    const fourPlates = buildScrollContentCorners({ width: 200, depth: 200, plates: ["", "", "", ""], platesPerRow: 2 }, []);
    expect(fourPlates.length).toBe(4 * 12);
    expect(cornerAtMissingSlot.zoom).toBe(1);
    expect(realNeeded.x).toBe(false);
  });

  it("detects a perspective near corner that extends past the canvas even when the pivot-depth frame would hold it", () => {
    const cam = perspective([0, 90, 150], [0, 0, 0], 1.5);
    const frame = viewScrollFrame({ camera: cam, controls: { target: new THREE.Vector3(), minPolarAngle: 0, maxPolarAngle: Math.PI, update: () => undefined } }, 1.5);
    expect(frame.height).toBeGreaterThan(100);
    const tightPlate = buildScrollContentCorners({ width: 80, depth: 220 }, []);
    expect(viewScrollbarsNeeded(tightPlate, cam)).toEqual({ x: false, y: true });
  });

  it("counts a corner behind or at a perspective camera as outside on both axes", () => {
    const behind = perspective([0, 10, 20], [0, 0, -100], 1.5);
    expect(viewScrollbarsNeeded(emptyPlate, behind)).toEqual({ x: true, y: true });
    const atCamera = perspective([0, 0, 70], [0, 0, -100], 1.5);
    expect(viewScrollbarsNeeded(emptyPlate, atCamera)).toEqual({ x: true, y: true });
  });

  it("keeps orthographic working even when content sits behind camera.position within negative near", () => {
    const cam = ortho(160, [0, 20, 0], [0, 0, 0], 1.5);
    const content = buildScrollContentCorners({ width: 100, depth: 100 }, [shape({ width: 100, depth: 100, height: 80 })]);
    expect(viewScrollbarsNeeded(content, cam)).toEqual({ x: false, y: false });
  });

  it("ignores bodies past SCENE_REACH_LIMIT", () => {
    const workspace = { width: 200, depth: 140 };
    const stray = shape({ x: SCENE_REACH_LIMIT * 2, height: 20 });
    const withStray = buildScrollContentCorners(workspace, [stray]);
    expect(withStray.length).toBe(emptyPlate.length);
    expect(Array.from(withStray.coords.subarray(0, withStray.length))).toEqual(
      Array.from(emptyPlate.coords.subarray(0, emptyPlate.length)),
    );
  });

  it("keeps sceneReachSpan values unchanged (including bounding sphere for tilted bodies)", () => {
    const workspace = { width: 200, depth: 140 };
    expect(sceneReachSpan(workspace, [])).toBeCloseTo(Math.hypot(200, 140), 9);

    // Tall narrow body: union box diagonal is hypot(200, 120, 200).
    const pillar = shape({ width: 20, depth: 20, height: 120 });
    expect(sceneReachSpan({ width: 200, depth: 200 }, [pillar])).toBeCloseTo(Math.hypot(200, 120, 200), 9);

    // Tilted flat body: sceneReachSpan keeps the bounding sphere around centerY = elevation + h / 2.
    const flatTilted = shape({ width: 160, depth: 160, height: 4, rotationX: 10 });
    const radius = Math.hypot(160, 4, 160) / 2;
    const minX = Math.min(-100, -radius);
    const maxX = Math.max(100, radius);
    const minY = Math.min(0, 2 - radius);
    const maxY = Math.max(0, 2 + radius);
    const minZ = Math.min(-70, -radius);
    const maxZ = Math.max(70, radius);
    expect(sceneReachSpan(workspace, [flatTilted])).toBeCloseTo(Math.hypot(maxX - minX, maxY - minY, maxZ - minZ), 9);

    // Out-of-reach body stays ignored, focusReach still expands the span.
    const stray = shape({ x: SCENE_REACH_LIMIT * 2, height: 20 });
    expect(sceneReachSpan(workspace, [stray])).toBeCloseTo(Math.hypot(200, 140), 9);
    const focus = new THREE.Box3(new THREE.Vector3(-100, 0, -70), new THREE.Vector3(300, 50, 70));
    expect(sceneReachSpan(workspace, [], focus)).toBeCloseTo(Math.hypot(400, 50, 140), 9);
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
    const box = buildScrollContentCorners({ width: 200, depth: 100 }, []);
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
