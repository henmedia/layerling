import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { TransformOverlayState } from "@/components/workplane/TransformOverlay";
import { arrowAnchorInView } from "@/lib/arrowAnchor";
import type { WorkplaneShape } from "@/types/layerling";

function box(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "s1", name: "Box", kind: "box", color: "#ff8800",
    x: 0, z: 0, elevation: 0, size: 100, width: 100, depth: 100, height: 100,
    rotation: 0, rotationX: 0, rotationZ: 0, ...extra,
  } as WorkplaneShape;
}

function overlayFor(
  shapes: WorkplaneShape[],
  camera: THREE.Camera,
  width: number,
  height: number,
  panels: Array<{ left: number; right: number; top: number; bottom: number }> = [],
) {
  const domPanels = panels.map((panel) => ({
    getBoundingClientRect: () => ({
      left: panel.left,
      right: panel.right,
      top: panel.top,
      bottom: panel.bottom,
      width: panel.right - panel.left,
      height: panel.bottom - panel.top,
    }),
  }));
  const state = {
    camera,
    renderer: {
      domElement: {
        ownerDocument: { querySelectorAll: () => domPanels },
        getBoundingClientRect: () => ({ left: 0, top: 0, right: width, bottom: height, width, height }),
        closest: () => null,
      },
    },
    scene: new THREE.Scene(),
    transformGuideLayer: new THREE.Group(),
  } as unknown as ThreeState;
  let overlay: TransformOverlayState | null = null;
  const ref = { current: overlay };
  syncTransformOverlay(state, shapes, shapes.map((s) => s.id), ref, (next) => {
    overlay = typeof next === "function" ? next(overlay) : next;
  }, "normal" as never);
  return overlay!;
}

describe("Audit gp33-03: move arrows stay inside narrow 390px views and match exact results", () => {
  it("keeps the lift arrow inside the top edge in a tall narrow strip at 390px width", () => {
    const camera = new THREE.PerspectiveCamera(40, 390 / 700, 0.1, 5000);
    camera.position.set(70, 120, 75);
    camera.lookAt(50, 100, 50);
    camera.updateMatrixWorld();

    // Free strip is 40x700 (x in [56, 96], y in [0, 700]) and 80x700 (x in [56, 136], y in [0, 700]).
    for (const rightStart of [96, 136]) {
      const overlay = overlayFor([box()], camera, 390, 700, [
        { left: 0, right: 56, top: 0, bottom: 700 },
        { left: rightStart, right: 390, top: 0, bottom: 700 },
      ]);
      const lift = overlay.handles.find((h) => h.kind === "lift");
      expect(lift).toBeDefined();
      expect(lift!.y).toBeGreaterThanOrEqual(14);
      expect(lift!.y).toBeLessThanOrEqual(700 - 14);
    }
  });

  it("matches exact results across normal, zoomed-in, flat and tilted views while fast-pathing in-view anchors", () => {
    const cube = {
      center: new THREE.Vector3(0, 50, 0),
      xAxis: new THREE.Vector3(1, 0, 0),
      yAxis: new THREE.Vector3(0, 1, 0),
      zAxis: new THREE.Vector3(0, 0, 1),
      width: 100,
      height: 100,
      depth: 100,
    };
    const base = new THREE.Vector3(0, 100, 0);
    const full = [{ left: 0, right: 1000, top: 0, bottom: 700 }];

    // In-view normal angles return base exactly.
    for (let angle = 0; angle < 36; angle += 1) {
      const rad = (angle / 36) * Math.PI * 2;
      const camera = new THREE.PerspectiveCamera(40, 1000 / 700, 0.1, 5000);
      camera.position.set(Math.cos(rad) * 320, 160 + (angle % 3) * 40, Math.sin(rad) * 320);
      camera.lookAt(0, 50, 0);
      camera.updateMatrixWorld();
      const got = arrowAnchorInView(base, cube, { camera, width: 1000, height: 700, areas: full });
      expect(got).not.toBeNull();
      expect(got!.x).toBe(0);
      expect(got!.y).toBe(100);
      expect(got!.z).toBe(0);
    }

    // Flat (orthographic) close-up and normal views still stay inside the box and free area.
    for (const span of [350, 40]) {
      const half = span / 2;
      const wide = half * (1000 / 700);
      const camera = new THREE.OrthographicCamera(-wide, wide, half, -half, -5000, 5000);
      camera.position.set(200, 200, 200);
      camera.lookAt(span < 100 ? 48 : 0, span < 100 ? 96 : 50, span < 100 ? 48 : 0);
      camera.updateMatrixWorld();
      const got = arrowAnchorInView(base, cube, { camera, width: 1000, height: 700, areas: full });
      expect(got).not.toBeNull();
      const rel = got!.clone().sub(cube.center);
      expect(Math.max(Math.abs(rel.x), Math.abs(rel.y), Math.abs(rel.z))).toBeCloseTo(50, 5);
    }
  });
});
