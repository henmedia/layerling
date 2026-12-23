import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { liftHandleOffset, syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { sizeNumberClearOfArrows, type TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
import type { WorkplaneShape } from "@/types/layerling";

const VIEW = { width: 1600, height: 900 };
type Vec = [number, number, number];

function box(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "s1", name: "Box", kind: "box", color: "#ff8800", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 40, rotation: 0, rotationX: 0, rotationZ: 0, ...extra } as WorkplaneShape;
}

function perspective(position: Vec, target: Vec) {
  const camera = new THREE.PerspectiveCamera(40, VIEW.width / VIEW.height, 0.1, 5000);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return camera;
}

/** The flat view, looking down at 45 degrees with `at` in the middle, `span` mm across the height of the picture. */
function flat(at: Vec, span: number) {
  const half = span / 2;
  const wide = half * (VIEW.width / VIEW.height);
  const camera = new THREE.OrthographicCamera(-wide, wide, half, -half, -5000, 5000);
  camera.position.set(at[0], at[1] + 100, at[2] + 100);
  camera.lookAt(...at);
  camera.updateMatrixWorld();
  return camera;
}

function overlayFor(shape: WorkplaneShape, camera: THREE.Camera, previous: TransformOverlayState | null = null, dragging = false) {
  const state = {
    camera,
    renderer: { domElement: {
      ownerDocument: { querySelectorAll: () => [] },
      getBoundingClientRect: () => ({ left: 0, top: 0, right: VIEW.width, bottom: VIEW.height, width: VIEW.width, height: VIEW.height }),
      closest: () => null,
    } },
    scene: new THREE.Scene(),
    transformGuideLayer: new THREE.Group(),
  } as unknown as ThreeState;
  const ref = { current: previous };
  syncTransformOverlay(state, [shape], [shape.id], ref, () => {}, "normal" as never, dragging);
  return ref.current!;
}

const lift = (overlay: TransformOverlayState) => overlay.handles.find((handle) => handle.kind === "lift")!;

describe("Audit gp33-19: the lift arrow while another handle is dragged", () => {
  const camera = perspective([60, 90, 140], [0, 15, 0]);

  it("keeps its distance over the top as the height is pulled, and does not jump when it is let go", () => {
    // The last from a top so near the edge of the view that the arrow was brought near.
    for (const [from, to] of [[10, 40], [40, 1], [64, 5]]) {
      let overlay = overlayFor(box({ height: from }), camera);
      expect(overlay.arrowPlace!.liftOffset < liftHandleOffset(from)).toBe(from === 64);
      for (let step = 1; step <= 10; step += 1) overlay = overlayFor(box({ height: from + ((to - from) * step) / 10 }), camera, overlay, true);
      expect(overlay.arrowPlace!.liftOffset).toBeCloseTo(liftHandleOffset(to), 9);
      const released = overlayFor(box({ height: to }), camera, overlay);
      expect(Math.hypot(lift(released).x - lift(overlay).x, lift(released).y - lift(overlay).y)).toBeLessThan(0.01);
    }
  });

  it("still keeps the place it was brought to close up", () => {
    const close = perspective([0, 47, 9], [0, 39, 0]);
    const before = overlayFor(box(), close);
    expect(before.arrowPlace!.liftOffset).toBeLessThan(liftHandleOffset(40));
    expect(overlayFor(box({ x: 1 }), close, before, true).arrowPlace).toEqual(before.arrowPlace);
  });
});

describe("Audit gp33-19: the lift arrow as the middle of the top leaves the view", () => {
  it("does not jump while the view is moved on", () => {
    for (const span of [12, 25, 45]) {
      let last: TransformOverlayState | null = null;
      let left = 0;
      let most = 0;
      // Past the bottom, the left and the right edge, a hundredth of the picture's height at a time.
      for (const [dx, dz] of [[0, -1], [1, 0], [-1, 0]]) {
        last = null;
        for (let step = 0; step <= 120; step += 1) {
          const way = (step / 100) * span;
          const overlay = overlayFor(box(), flat([dx * way, 40, dz * way], span));
          // Up to where the last strip of the box goes out of view.
          if (!overlay || !lift(overlay) || lift(overlay).y > VIEW.height || lift(overlay).x < 0 || lift(overlay).x > VIEW.width) break;
          const shifted = Math.hypot(overlay.arrowPlace!.shift.x, overlay.arrowPlace!.shift.y, overlay.arrowPlace!.shift.z) > 1e-6;
          if (last) {
            most = Math.max(most, Math.hypot(lift(overlay).x - lift(last).x, lift(overlay).y - lift(last).y));
            if (shifted) left += 1;
          }
          last = overlay;
        }
      }
      expect(left).toBeGreaterThan(5);
      expect(most, `${span} mm`).toBeLessThan(40);
    }
  });

  it("stands near the X and Y arrows once that is well out of view", () => {
    const overlay = overlayFor(box(), flat([0, 40, -32], 25));
    for (const slide of overlay.slideHandles) expect(Math.hypot(lift(overlay).x - slide.x, lift(overlay).y - slide.y)).toBeLessThan(100);
  });
});

describe("Audit gp33-19: a size number at the edge of the view gives way to the arrows", () => {
  const range = { left: 100, right: 1500, top: 16, bottom: 884 };
  const covers = (at: { x: number; y: number }, arrow: { x: number; y: number }) => arrow.x > at.x - 46 && arrow.x < at.x + 72 && Math.abs(arrow.y - at.y) < 30;

  it("slides along the edge it is held at", () => {
    const arrows = [{ x: 106, y: 876 }, { x: 153, y: 831 }, { x: 147, y: 858 }];
    const corner = sizeNumberClearOfArrows({ x: -300, y: 2000 }, range, 44, arrows);
    expect(arrows.some((arrow) => covers(corner, arrow))).toBe(false);
    const right = sizeNumberClearOfArrows({ x: 1900, y: 500 }, range, 44, [{ x: 1490, y: 505 }]);
    expect(right.x).toBe(1500);
    expect(covers(right, { x: 1490, y: 505 })).toBe(false);
    const bottom = sizeNumberClearOfArrows({ x: 700, y: 1200 }, range, 44, [{ x: 705, y: 870 }]);
    expect(bottom.y).toBe(884);
    expect(covers(bottom, { x: 705, y: 870 })).toBe(false);
  });

  it("stays where it belongs away from the edge, and where no arrow is", () => {
    expect(sizeNumberClearOfArrows({ x: 700, y: 400 }, range, 44, [{ x: 705, y: 405 }])).toEqual({ x: 700, y: 400 });
    expect(sizeNumberClearOfArrows({ x: 1900, y: 500 }, range, 44, [{ x: 800, y: 500 }])).toEqual({ x: 1500, y: 500 });
    expect(sizeNumberClearOfArrows({ x: 1900, y: 500 }, range, 44, [])).toEqual({ x: 1500, y: 500 });
  });
});
