import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { liftHandleOffset, syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { TransformOverlayState } from "@/components/workplane/transformOverlayTypes";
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
