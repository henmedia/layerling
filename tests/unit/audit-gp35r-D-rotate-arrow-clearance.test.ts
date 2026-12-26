import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA_FOV, CAMERA_HOME, CAMERA_TARGET } from "@/components/workplane/cameraRig";
import { syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import { clearRotateArrowsOfSizeBoxes, ROTATE_ARROW_BOX_CLEARANCE } from "@/lib/rotateArrowSpacing";
import { pinShiftPx } from "@/lib/pinnedSizes";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(width: number, depth: number, height: number): WorkplaneShape {
  return canonicalizeShape({
    id: "box-1",
    kind: "box",
    name: "Box",
    color: "#e63946",
    x: 0,
    z: 0,
    elevation: 0,
    size: width,
    width,
    depth,
    height,
    rotation: 0,
  } as WorkplaneShape);
}

function runOverlay(
  shape: WorkplaneShape,
  width: number,
  height: number,
  cameraPos = CAMERA_HOME,
  dimensionsAlwaysVisible = true,
  previous: TransformOverlayState | null = null,
  keepVisibleDuringInteraction = false,
): TransformOverlayState {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 6000);
  camera.position.copy(cameraPos);
  camera.lookAt(CAMERA_TARGET);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const state = {
    camera,
    scene: new THREE.Scene(),
    transformGuideLayer: new THREE.Group(),
    renderer: {
      domElement: {
        getBoundingClientRect: () => ({ left: 0, top: 0, width, height, right: width, bottom: height }),
        closest: () => null,
      },
    },
    needsRender: false,
  };
  const overlayRef = { current: previous };
  let captured: TransformOverlayState | null = previous;
  syncTransformOverlay(
    state as never,
    [shape],
    [shape.id],
    overlayRef,
    (next) => { captured = typeof next === "function" ? next(captured) : next; },
    "0.01",
    keepVisibleDuringInteraction,
    false,
    undefined,
    "light",
    dimensionsAlwaysVisible,
  );
  if (!captured) throw new Error("TransformOverlay was not produced");
  return captured;
}

function distToSizeMarkBox(px: number, py: number, labelX: number, labelY: number, label: string, hasPin: boolean) {
  const left = labelX - Math.max(43, 15 + 7.4 * label.length) / 2;
  const right = labelX + (hasPin ? pinShiftPx(label) + 11 : Math.max(43, 15 + 7.4 * label.length) / 2);
  const top = labelY - 13;
  const bottom = labelY + 13;
  const dx = Math.max(left - px, 0, px - right);
  const dy = Math.max(top - py, 0, py - bottom);
  return Math.hypot(dx, dy);
}

describe("Audit gp35r-D (1): Z turn arrow clears covering front-edge size box smoothly", () => {
  it.each([
    [40, 30, 20, 1600, 1000],
    [30, 20, 20, 1600, 1000],
    [40, 30, 20, 1280, 800],
    [30, 20, 20, 1280, 800],
    [40, 30, 20, 820, 1180],
  ])("box %dx%dx%d at %dx%d: Z turn arrow middle stands clear of front-edge size box and pin", (w, d, h, vw, vh) => {
    const overlay = runOverlay(makeBox(w, d, h), vw, vh);
    const zArrow = overlay.rotateHandles.find((handle) => handle.key === "rotate-bottom");
    expect(zArrow).toBeDefined();
    const visibleMarks = [...new Set([...overlay.alwaysVisibleDimensionKeys, ...overlay.pinnedDimensionKeys])]
      .flatMap((key) => (overlay.dimensions[key] ?? []).filter((mark) => !mark.labelOnly));
    expect(visibleMarks.length).toBeGreaterThanOrEqual(2);
    for (const mark of visibleMarks) {
      const hasPin = mark.axis === "width" || mark.axis === "depth" || mark.axis === "height";
      const clearance = distToSizeMarkBox(zArrow!.x, zArrow!.y, mark.labelX, mark.labelY, mark.label, hasPin);
      expect(clearance, `Z arrow vs ${mark.key} (${mark.label})`).toBeGreaterThanOrEqual(18);
    }
  });

  it("leaves rotate arrows at their original places when no size box is shown", () => {
    const withBoxes = runOverlay(makeBox(40, 30, 20), 1280, 800, CAMERA_HOME, true);
    const withoutBoxes = runOverlay(makeBox(40, 30, 20), 1280, 800, CAMERA_HOME, false);
    const zWith = withBoxes.rotateHandles.find((handle) => handle.key === "rotate-bottom")!;
    const zWithout = withoutBoxes.rotateHandles.find((handle) => handle.key === "rotate-bottom")!;
    // With boxes shown, the Z arrow moves further out (down-left in home view); without boxes, it stays closer in.
    expect(Math.hypot(zWith.x - zWithout.x, zWith.y - zWithout.y)).toBeGreaterThan(20);
    // Uncovered X and Y arrows do not move.
    for (const key of ["rotate-left", "rotate-right"]) {
      const a = withBoxes.rotateHandles.find((handle) => handle.key === key)!;
      const b = withoutBoxes.rotateHandles.find((handle) => handle.key === key)!;
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-6);
    }
  });

  it("does not jump while orbiting smoothly around the box (within one rotation side)", () => {
    const shape = makeBox(40, 30, 20);
    const radius = Math.hypot(CAMERA_HOME.x, CAMERA_HOME.z);
    // Keep one state across frames so rotationHandleSides hysteresis works as in the live viewport.
    const makeSharedRunner = (alwaysVisible: boolean) => {
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1280 / 800, 0.1, 6000);
      const state = {
        camera,
        scene: new THREE.Scene(),
        transformGuideLayer: new THREE.Group(),
        renderer: {
          domElement: {
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800, right: 1280, bottom: 800 }),
            closest: () => null,
          },
        },
        needsRender: false,
      };
      const overlayRef = { current: null as TransformOverlayState | null };
      return (pos: THREE.Vector3) => {
        camera.position.copy(pos);
        camera.lookAt(CAMERA_TARGET);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        let captured = overlayRef.current;
        syncTransformOverlay(state as never, [shape], [shape.id], overlayRef, (next) => {
          captured = typeof next === "function" ? next(captured) : next;
        }, "0.01", false, false, undefined, "light", alwaysVisible);
        return captured!.rotateHandles.find((handle) => handle.key === "rotate-bottom")!;
      };
    };

    const runWith = makeSharedRunner(true);
    const runWithout = makeSharedRunner(false);
    let prevPush: { x: number; y: number } | null = null;
    for (let deg = 5; deg <= 44; deg += 2) {
      const rad = (deg * Math.PI) / 180;
      const pos = new THREE.Vector3(Math.sin(rad) * radius, CAMERA_HOME.y, Math.cos(rad) * radius);
      const a = runWith(pos);
      const b = runWithout(pos);
      const push = { x: a.x - b.x, y: a.y - b.y };
      if (prevPush) {
        expect(Math.hypot(push.x - prevPush.x, push.y - prevPush.y), `azimuth ${deg}deg push jump`).toBeLessThan(6);
      }
      prevPush = push;
    }

    const runElevWith = makeSharedRunner(true);
    const runElevWithout = makeSharedRunner(false);
    prevPush = null;
    for (let elev = 18; elev <= 78; elev += 2) {
      const rad = (elev * Math.PI) / 180;
      const dist = CAMERA_HOME.length();
      const horiz = Math.cos(rad) * dist;
      const pos = new THREE.Vector3(horiz * Math.SQRT1_2, Math.sin(rad) * dist, horiz * Math.SQRT1_2);
      const a = runElevWith(pos);
      const b = runElevWithout(pos);
      const push = { x: a.x - b.x, y: a.y - b.y };
      if (prevPush) {
        expect(Math.hypot(push.x - prevPush.x, push.y - prevPush.y), `elevation ${elev}deg push jump`).toBeLessThan(6);
      }
      prevPush = push;
    }
  });

  it("does not jump while zooming smoothly in and out", () => {
    const shape = makeBox(40, 30, 20);
    let prevPush: { x: number; y: number } | null = null;
    for (let scale = 0.25; scale <= 2.4; scale += 0.02) {
      const pos = CAMERA_HOME.clone().multiplyScalar(scale);
      const a = runOverlay(shape, 1280, 800, pos, true).rotateHandles.find((handle) => handle.key === "rotate-bottom")!;
      const b = runOverlay(shape, 1280, 800, pos, false).rotateHandles.find((handle) => handle.key === "rotate-bottom")!;
      const push = { x: a.x - b.x, y: a.y - b.y };
      if (prevPush) {
        expect(Math.hypot(push.x - prevPush.x, push.y - prevPush.y), `zoom scale ${scale.toFixed(2)} push jump`).toBeLessThan(8);
      }
      prevPush = push;
    }
  });

  it("stays smooth during a drag and glides continuously across the lateral fade band", () => {
    // Dragging the box across the workplane keeps the push smooth frame to frame.
    let prevPush: { x: number; y: number } | null = null;
    for (let x = 0; x <= 30; x += 2) {
      const moved = canonicalizeShape({ ...makeBox(40, 30, 20), x } as WorkplaneShape);
      const a = runOverlay(moved, 1280, 800, CAMERA_HOME, true, null, true).rotateHandles.find((handle) => handle.key === "rotate-bottom")!;
      const b = runOverlay(moved, 1280, 800, CAMERA_HOME, false, null, true).rotateHandles.find((handle) => handle.key === "rotate-bottom")!;
      const push = { x: a.x - b.x, y: a.y - b.y };
      if (prevPush) {
        expect(Math.hypot(push.x - prevPush.x, push.y - prevPush.y), `drag x=${x} push jump`).toBeLessThan(4);
      }
      prevPush = push;
    }

    // Synthetic lateral sweep across a box edge: never jumps when leaving the clearance band.
    const arrow = { key: "z", baseX: 100, baseY: 100, x: 100, y: 135 };
    let prevY: number | null = null;
    for (let boxCenterX = 100; boxCenterX <= 220; boxCenterX += 2) {
      const box = { left: boxCenterX - 25, right: boxCenterX + 25, top: 145, bottom: 171 };
      const [placed] = clearRotateArrowsOfSizeBoxes([arrow], [box]);
      if (boxCenterX <= 125 + ROTATE_ARROW_BOX_CLEARANCE - 1) {
        const dx = Math.max(box.left - placed.x, 0, placed.x - box.right);
        const dy = Math.max(box.top - placed.y, 0, placed.y - box.bottom);
        expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(ROTATE_ARROW_BOX_CLEARANCE - 0.5);
      }
      if (prevY !== null) expect(Math.abs(placed.y - prevY), `lateral x=${boxCenterX}`).toBeLessThan(6);
      prevY = placed.y;
    }
    expect(prevY).toBeCloseTo(135, 5);
  });
});
