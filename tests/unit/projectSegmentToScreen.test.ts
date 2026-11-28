import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { projectPolylineToScreenRuns, projectSegmentToScreen, screenRunsPath, syncCornerRulerToolOverlay, syncTapeOverlay, TapeOverlay, type TapeModel, type TapeOverlayState } from "@/components/workplane/ViewportOverlays";
import type { CornerRulerInstance, CornerRulerOverlayState, ThreeState } from "@/components/workplane/ViewportOverlays";
import { cornerRulerTicks } from "@/lib/rulerDimensions";

function stateFor(camera: THREE.Camera) {
  return {
    camera,
    renderer: { domElement: { getBoundingClientRect: () => ({ width: 800, height: 600 }) } },
  } as unknown as ThreeState;
}

describe("projectSegmentToScreen", () => {
  // The camera hovers above the start of a ruler arm that runs along x, looking at the arm's far end:
  // the first part of the arm lies behind it (the fan of lines in the forum, 14.10.2026).
  const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 1000);
  camera.position.set(0, 20, 0);
  camera.lookAt(100, 0, 0);
  const state = stateFor(camera);

  it("cuts a segment off where it passes behind the camera", () => {
    const line = projectSegmentToScreen(new THREE.Vector3(-100, 0, 0), new THREE.Vector3(100, 0, 0), state);
    expect(line).not.toBeNull();
    for (const value of [line!.x1, line!.y1, line!.x2, line!.y2]) expect(Number.isFinite(value)).toBe(true);
    // The end that lies behind the camera is not drawn where it would project (mirrored) but where the arm meets the camera plane.
    const mirrored = new THREE.Vector3(-100, 0, 0).project(camera);
    const mirroredY = ((1 - mirrored.y) / 2) * 600;
    expect(Math.abs(line!.y1 - mirroredY)).toBeGreaterThan(1);
    // The arm runs away from the camera, down towards the horizon: the cut end is lower on the screen than the far end.
    expect(line!.y1).toBeGreaterThan(line!.y2);
  });

  it("drops a segment that is wholly behind the camera", () => {
    expect(projectSegmentToScreen(new THREE.Vector3(-50, 0, 0), new THREE.Vector3(-10, 0, 0), state)).toBeNull();
  });

  it("keeps a segment that is wholly in front as it is", () => {
    const line = projectSegmentToScreen(new THREE.Vector3(20, 0, 0), new THREE.Vector3(60, 0, 0), state)!;
    const a = new THREE.Vector3(20, 0, 0).project(camera);
    expect(line.x1).toBeCloseTo(((a.x + 1) / 2) * 800, 6);
    expect(line.y1).toBeCloseTo(((1 - a.y) / 2) * 600, 6);
  });

  it("does not cut anything for a flat (orthographic) camera", () => {
    const ortho = new THREE.OrthographicCamera(-50, 50, 50, -50, 0.1, 1000);
    ortho.position.set(0, 20, 0);
    ortho.lookAt(100, 0, 0);
    expect(projectSegmentToScreen(new THREE.Vector3(-100, 0, 0), new THREE.Vector3(100, 0, 0), stateFor(ortho))).not.toBeNull();
  });
});

// Discussion #2204: a measured hole circle partly behind the camera drew long mirrored lines across the view.
describe("a measured circle partly behind the camera", () => {
  const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 1000);
  camera.position.set(0, 5, 0);
  camera.lookAt(100, 5, 0);
  const state = stateFor(camera);
  // A circle of 20 mm round the camera's foot: half of it lies behind the camera.
  const circle = Array.from({ length: 65 }, (_, index) => {
    const angle = (index / 64) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * 20, 0, Math.sin(angle) * 20);
  });

  it("draws only the part in front, nothing mirrored from behind", () => {
    const runs = projectPolylineToScreenRuns(circle, state);
    expect(runs.length).toBe(1);
    // Every drawn point lies below the horizon, in the lower half of the view, as the floor in front does.
    for (const point of runs[0]) {
      expect(Number.isFinite(point.x + point.y)).toBe(true);
      expect(point.y).toBeGreaterThan(300);
    }
    expect(screenRunsPath(runs).startsWith("M")).toBe(true);
  });

  it("draws nothing of a circle wholly behind the camera", () => {
    const behind = circle.map((point) => point.clone().add(new THREE.Vector3(-60, 0, 0)));
    expect(projectPolylineToScreenRuns(behind, state)).toEqual([]);
    expect(screenRunsPath([])).toBe("");
  });

  it("is drawn by the tape measure without lines across the view", () => {
    const body = new THREE.Group();
    body.userData.tapeDimensions = [1, 1, 1];
    body.updateMatrixWorld(true);
    const tapeState = { ...state, shapeRecords: new Map([["tube", { object: body }]]), shapeLayer: new THREE.Group(), raycaster: new THREE.Raycaster() } as unknown as ThreeState;
    const normalizedPoints = circle.map((point) => [point.x, point.y, point.z] as [number, number, number]);
    const model: TapeModel = {
      points: [
        { id: "a", x: 20, y: 0, z: 0, attachment: { shapeId: "tube", normalized: [20, 0, 0] } },
        { id: "b", x: -20, y: 0, z: 0, attachment: { shapeId: "tube", normalized: [-20, 0, 0] } },
      ],
      segments: [{ id: "hole", startId: "a", endId: "b", edge: { key: "rim", shapeId: "tube", normalizedPoints } }],
      startPointId: null,
      hover: null,
    };
    let overlay: TapeOverlayState | null = null;
    syncTapeOverlay(tapeState, model, { current: null }, (next) => { overlay = next as TapeOverlayState; }, 2 as never, { shapes: [], selectedIds: [] });
    const drawn = overlay as unknown as TapeOverlayState;
    expect(drawn.segments).toHaveLength(1);
    expect(drawn.segments[0].label).toBe("Ø 40.00");
    const numbers = drawn.segments[0].screenPath.match(/-?[0-9.]+(e[-+]?[0-9]+)?/g)!.map(Number);
    // Every point of the line lies in the lower half of the view, below the horizon: nothing mirrored up across it.
    numbers.forEach((value, index) => { if (index % 2 === 1) expect(value).toBeGreaterThan(300); });
    const markup = renderToStaticMarkup(createElement(TapeOverlay, { overlay: drawn, startPointId: null, active: false, deleteMode: false, moveMode: false, onPointPointerDown: () => {}, onPointPointerMove: () => {}, onPointPointerUp: () => {}, onSegmentPointerDown: () => {} }));
    // The point behind the camera is not drawn; the one in front is.
    expect(markup.match(/class="tape-point /g)).toHaveLength(1);
    expect(markup).toContain('class="tape-segment"');
  });

  it("keeps a circle wholly in front in one piece", () => {
    const ahead = circle.map((point) => point.clone().add(new THREE.Vector3(80, 0, 0)));
    const runs = projectPolylineToScreenRuns(ahead, state);
    expect(runs.length).toBe(1);
    expect(runs[0].length).toBe(65);
  });
});

describe("the corner ruler with the camera hovering above it", () => {
  it("keeps no label that was mirrored from behind the camera, and draws its lines in the room", () => {
    const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 1000);
    camera.position.set(0, 15, 40);
    camera.lookAt(0, 0, -100);
    const ruler: CornerRulerInstance = {
      id: "corner-ruler-1",
      corner: { x: 0, y: 0, z: 0 },
      workplane: { kind: "base" } as unknown as CornerRulerInstance["workplane"],
      frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } },
      armLengthX: 100,
      armLengthZ: 80,
    };
    const layer = new THREE.Group();
    const state = { ...stateFor(camera), cornerRulerLayer: layer, shapeLayer: new THREE.Group(), raycaster: new THREE.Raycaster() } as unknown as ThreeState;
    let overlay: CornerRulerOverlayState | null = null;
    syncCornerRulerToolOverlay(state, [ruler], [], [], { current: null }, (next) => {
      overlay = typeof next === "function" ? next(overlay) : next;
    }, "0.01" as never);
    const item = overlay!.items[0];
    const allLabels = [100, 80].reduce((sum, length) => sum + cornerRulerTicks(length).filter((tick) => tick.label).length, 0);
    expect(item.labels.length).toBeGreaterThan(0);
    // The part of the z arm behind the camera (z > 40) has no numbers.
    expect(item.labels.length).toBeLessThan(allLabels);
    for (const label of item.labels) {
      for (const value of [label.x, label.y]) expect(Math.abs(value)).toBeLessThan(100000);
    }
    // The ticks and the arms are lines in the room, which the graphics card cuts at the camera: no mirrored fan.
    expect(layer.children.length).toBe(2);
    // A ruler that hides behind bodies tests the depth; one that stays in view does not.
    expect(item.occlude).toBe(true);
    const material = (layer.children[0] as THREE.Mesh).material as THREE.Material;
    expect(material.depthTest).toBe(true);
    syncCornerRulerToolOverlay(state, [{ ...ruler, occlude: false }], [], [], { current: null }, (next) => {
      overlay = typeof next === "function" ? next(overlay) : next;
    }, "0.01" as never);
    expect(overlay!.items[0].occlude).toBe(false);
    expect(((layer.children[0] as THREE.Mesh).material as THREE.Material).depthTest).toBe(false);
  });
});
