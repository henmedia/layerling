import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  syncCornerRulerToolOverlay, syncRulerDimensionOverlay, type CornerRulerInstance, type CornerRulerOverlayState, type RulerDimensionOverlayState, type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A ruler laid beside a body says how long the body is along it. It added up the sides of the body's box, turned with it:
 * beside a post of 20 mm turned 45 degrees about its own axis it said 28.28.
 */

const body = (id: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "cylinder", color: "#d41721", x: 5, z: 12, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...more,
} as WorkplaneShape);
const straight = (more: Partial<WorkplaneShape> = {}) => ({ id: "ruler", name: "Ruler", kind: "ruler", color: "#888", x: 0, z: 0, elevation: 0, size: 100, width: 100, depth: 12, height: 2, rotation: 0, ...more }) as WorkplaneShape;

function viewState() {
  const camera = new THREE.PerspectiveCamera(50, 800 / 600, 0.1, 1000);
  camera.position.set(0, 200, 60);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return {
    camera, raycaster: new THREE.Raycaster(), shapeLayer: new THREE.Group(), cornerRulerLayer: new THREE.Group(), sectionPlane: null,
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } },
  } as unknown as ThreeState;
}

function rulerReads(shape: WorkplaneShape, ruler = straight()) {
  let out: RulerDimensionOverlayState | null = null;
  syncRulerDimensionOverlay(viewState(), [ruler, shape], { current: null }, (value) => { out = typeof value === "function" ? value(out) : value; }, 2);
  return (out as RulerDimensionOverlayState | null)!.items[0];
}

function cornerNeighbours(shape: WorkplaneShape) {
  const square = {
    id: "square", corner: { x: 0, y: 0, z: 0 }, workplane: horizontalPlacementWorkplane(), armLengthX: 100, armLengthZ: 100,
    frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } },
  } as CornerRulerInstance;
  let out: CornerRulerOverlayState | null = null;
  syncCornerRulerToolOverlay(viewState(), [square], [shape], [], { current: null }, (value) => { out = typeof value === "function" ? value(out) : value; }, 2);
  return (out as CornerRulerOverlayState | null)!.items[0].neighborLabels.map((label) => label.text);
}

describe("a ruler beside a turned round body", () => {
  it("says the post's width, not its box's diagonal", () => {
    expect(rulerReads(body("post", { rotation: 45 })).value).toBeCloseTo(20, 2);
    expect(rulerReads(body("post", { rotation: 45 })).label).toBe("20.00");
    expect(rulerReads(body("ball", { kind: "sphere", rotationX: 30, rotation: 45 })).value).toBeCloseTo(20, 1);
    expect(cornerNeighbours(body("post", { rotation: 45 }))).toEqual(["20.00", "20.00"]);
  });

  it("says it along a turned ruler, and for an oval as it lies", () => {
    // Drawn with 100 corners, the post is 0.01 mm narrower between two of them.
    expect(Math.abs(rulerReads(body("post"), straight({ rotation: 45 })).value - 20)).toBeLessThan(0.01);
    // An oval of 20 by 12 turned 45 degrees: 2 * sqrt((10 cos 45)^2 + (6 sin 45)^2).
    expect(rulerReads(body("oval", { kind: "ellipse", depth: 12, rotation: 45 })).value).toBeCloseTo(2 * Math.sqrt(50 + 18), 1);
  });

  it("stays as it was for a box and for bodies along the ruler", () => {
    expect(rulerReads(body("box", { kind: "box", rotation: 45 })).value).toBeCloseTo(20 * Math.SQRT2, 6);
    for (const kind of ["cylinder", "torus", "star", "box"] as const) {
      const straightOn = rulerReads(body(kind, { kind, width: 20, depth: 20, height: 9 }));
      expect(straightOn).toMatchObject({ value: 20, field: "width" });
      expect(rulerReads(body(kind, { kind, width: 20, depth: 20, height: 9, rotationZ: 90 }))).toMatchObject({ value: expect.closeTo(9, 9), field: "height" });
    }
  });

  it("puts the number at the middle of what it measures, and the copy handle at its end", () => {
    const post = rulerReads(body("post", { rotation: 45 }));
    const upright = rulerReads(body("post"));
    expect(post.labelX).toBeCloseTo(upright.labelX, 1);
    expect(post.handleX).toBeCloseTo(upright.handleX, 0);
  });
});
