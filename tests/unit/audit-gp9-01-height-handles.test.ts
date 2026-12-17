import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { TransformOverlayState } from "@/components/workplane/TransformOverlay";
import type { WorkplaneShape } from "@/types/layerling";

const VIEW = { width: 800, height: 600 };

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "s1",
    name: "Box",
    kind: "cylinder",
    color: "#ff8800",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 40,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...extra,
  } as WorkplaneShape;
}

function overlayFor(source: WorkplaneShape, position: [number, number, number], up: [number, number, number] = [0, 1, 0]) {
  const camera = new THREE.PerspectiveCamera(40, VIEW.width / VIEW.height, 0.1, 5000);
  camera.up.set(...up);
  camera.position.set(...position);
  camera.lookAt(0, source.height / 2, 0);
  camera.updateMatrixWorld();
  const state = {
    camera,
    renderer: {
      domElement: {
        getBoundingClientRect: () => ({ left: 0, top: 0, right: VIEW.width, bottom: VIEW.height, width: VIEW.width, height: VIEW.height }),
        closest: () => null,
      },
    },
    scene: new THREE.Scene(),
    transformGuideLayer: new THREE.Group(),
  } as unknown as ThreeState;
  let overlay: TransformOverlayState | null = null;
  const ref = { current: null as TransformOverlayState | null };
  syncTransformOverlay(state, [source], [source.id], ref, (next) => {
    overlay = typeof next === "function" ? next(overlay) : next;
  }, "normal" as never, false);
  return overlay!;
}

describe("Audit gp9-01: height handle labels and multi-selection Grow from the middle", () => {
  it("anchors the far height handle's height-at-handle label to the slid handle position", () => {
    // Low cylinder viewed from a corner forces the far height handle to slide clear of nearby handles.
    const overlay = overlayFor(shape({ height: 12 }), [150, 120, 150]);
    const far = overlay.handles.find((handle) => handle.className.includes("height-far"));
    expect(far).toBeDefined();
    const atHandle = overlay.dimensions[far!.key]?.find((mark) => mark.key === "height-at-handle");
    expect(atHandle).toBeDefined();
    expect(atHandle!.labelX).toBeCloseTo(far!.x, 5);
    expect(Math.abs(atHandle!.labelY - far!.y)).toBeCloseTo(30, 5);
  });

  it("places height-at-handle labels outward on an upside-down (180 deg) body", () => {
    const overlay = overlayFor(shape({ height: 40, rotationX: 180 }), [0, 110, 190]);
    const topHandle = overlay.handles.find((h) => h.key === "top-height");
    const bottomHandle = overlay.handles.find((h) => h.key === "bottom-height");
    expect(topHandle).toBeDefined();
    expect(bottomHandle).toBeDefined();

    // At rotationX = 180, top-height is lower on screen (larger y) and bottom-height is higher on screen (smaller y).
    const upper = topHandle!.y < bottomHandle!.y ? topHandle! : bottomHandle!;
    const lower = topHandle!.y < bottomHandle!.y ? bottomHandle! : topHandle!;
    const upperMark = overlay.dimensions[upper.key]?.find((m) => m.key === "height-at-handle");
    const lowerMark = overlay.dimensions[lower.key]?.find((m) => m.key === "height-at-handle");
    expect(upperMark!.labelY).toBeLessThan(upper.y);
    expect(lowerMark!.labelY).toBeGreaterThan(lower.y);
  });

  it("passes aroundCenter from commitDimensionEdit to applyTypedSelectionSize for multi-selection Grow from the middle", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
      "utf8",
    );
    expect(src).toMatch(/applyTypedSelectionSize\(\[\{ axis: edit\.axis, text: edit\.value \}\],\s*keepProportions,\s*aroundCenter\)/);
    expect(src).toMatch(/aroundCenter \? heightPatchesKeepingCenter\(/);
  });
});
