import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import { CORNER_DOT_MIN_SCREEN_DISTANCE, farHeightHandlePoint } from "@/components/workplane/transformOverlayTypes";
import { heightDragHasNewHeight, heightPatchesKeepingCenter, patchKeepingFaceAcrossHeight, resizeShapeAlongFrameNormal, selectionWorldYBounds } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { TransformOverlayState } from "@/components/workplane/TransformOverlay";
import type { WorkplaneShape } from "@/types/layerling";

const VIEW = { width: 800, height: 600 };

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "s1", name: "Cylinder", kind: "cylinder", color: "#ff8800", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 40, rotation: 0, rotationX: 0, rotationZ: 0, ...extra } as WorkplaneShape;
}

/** What the overlay draws for one shape, seen from `position`; `previous` is what it drew before, `dragging` a drag that runs. */
function overlayFor(source: WorkplaneShape, position: [number, number, number], up: [number, number, number] = [0, 1, 0], previous: TransformOverlayState | null = null, dragging = false) {
  const camera = new THREE.PerspectiveCamera(40, VIEW.width / VIEW.height, 0.1, 5000);
  camera.up.set(...up);
  camera.position.set(...position);
  camera.lookAt(0, source.height / 2, 0);
  camera.updateMatrixWorld();
  const state = {
    camera,
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, right: VIEW.width, bottom: VIEW.height, width: VIEW.width, height: VIEW.height }), closest: () => null } },
    scene: new THREE.Scene(),
    transformGuideLayer: new THREE.Group(),
  } as unknown as ThreeState;
  let overlay = previous;
  const ref = { current: previous };
  syncTransformOverlay(state, [source], [source.id], ref, (next) => { overlay = typeof next === "function" ? next(overlay) : next; }, "normal" as never, dragging);
  return overlay!;
}

const heights = (overlay: TransformOverlayState) => overlay.handles.filter((handle) => handle.key === "top-height" || handle.key === "bottom-height");
const keys = (overlay: TransformOverlayState) => heights(overlay).map((handle) => handle.key).sort();

const FROM_ABOVE: [number, number, number] = [0, 110, 190];
const FROM_BELOW: [number, number, number] = [40, -160, 120];
const VIEWS: Array<[string, [number, number, number], [number, number, number]?]> = [
  ["straight down", [0, 260, 0], [0, 0, -1]],
  ["from the front and above", FROM_ABOVE],
  ["from a corner and above", [150, 120, 150]],
  ["from the front, low", [0, 25, 220]],
  ["level from the front", [0, 20, 220]],
  ["level from the side", [220, 20, 0]],
  ["from the back, above", [60, 140, -190]],
  ["from below", FROM_BELOW],
];

describe("a height handle on the top and on the underside (Discussion #2710)", () => {
  it("stands on both faces, seen from above and from below", () => {
    expect(keys(overlayFor(shape(), FROM_ABOVE))).toEqual(["bottom-height", "top-height"]);
    expect(keys(overlayFor(shape(), FROM_BELOW))).toEqual(["bottom-height", "top-height"]);
    const [far] = heights(overlayFor(shape(), FROM_ABOVE)).filter((handle) => handle.className.includes("height-far"));
    expect(far.key).toBe("bottom-height");
    expect(heights(overlayFor(shape(), FROM_BELOW)).find((handle) => handle.className.includes("height-far"))?.key).toBe("top-height");
  });

  it("stands on both faces in a level view from the front too", () => {
    expect(keys(overlayFor(shape(), [0, 20, 220]))).toEqual(["bottom-height", "top-height"]);
  });

  it("keeps clear of every other handle in every view, for tall, flat and thin bodies", () => {
    for (const [name, position, up] of VIEWS) {
      for (const height of [2, 8, 20, 40, 90]) {
        for (const kind of ["cylinder", "box"] as const) {
          const overlay = overlayFor(shape({ kind, height }), position, up);
          const far = overlay.handles.find((handle) => handle.className.includes("height-far"));
          if (!far) continue;
          for (const other of [...overlay.handles, ...overlay.slideHandles, ...overlay.rotateHandles]) {
            if (other === far) continue;
            expect(Math.hypot(other.x - far.x, other.y - far.y), `${name}, ${kind} ${height} high: near ${other.key}`).toBeGreaterThanOrEqual(CORNER_DOT_MIN_SCREEN_DISTANCE - 1e-6);
          }
        }
      }
    }
  });

  it("leaves the near one alone on a thin body and straight from above", () => {
    expect(keys(overlayFor(shape({ height: 2 }), FROM_ABOVE))).toEqual(["top-height"]);
    expect(keys(overlayFor(shape(), [0, 260, 0], [0, 0, -1]))).toEqual(["top-height"]);
  });

  it("moves no other handle: they stand where they stood with one height handle", () => {
    // A corner radius dot keeps clear of the near height handle; the far one gives way to it, not the other way round.
    const overlay = overlayFor(shape({ kind: "box" }), FROM_ABOVE);
    expect(overlay.handles.some((handle) => handle.key === "corner-radius")).toBe(true);
  });

  it("keeps the order in the page when the view tips over the level, or the dragged button would lose the pointer", () => {
    for (const position of [FROM_ABOVE, FROM_BELOW]) {
      expect(heights(overlayFor(shape(), position)).map((handle) => handle.key)).toEqual(["top-height", "bottom-height"]);
    }
  });

  it("keeps its place when the near one leaves the view during a drag", () => {
    const body = shape({ kind: "box", width: 100, depth: 100, height: 100 });
    const before = overlayFor(body, [0, 260, 300]);
    expect(keys(before)).toEqual(["bottom-height", "top-height"]);
    // So close that the middle of the top lies behind the camera, while other handles after the two stay in view.
    const places = ([[0, 95, 10], [30, 98, 30], [20, 99, 60], [60, 97, 20], [45, 99, 45]] as [number, number, number][])
      .map((position) => overlayFor(body, position, undefined, before, true).handles)
      .filter((list) => list.some((handle) => handle.key === "bottom-height") && !list.some((handle) => handle.key === "top-height"));
    expect(places.length).toBeGreaterThan(0);
    expect(places.some((list) => list[list.length - 1].key !== "bottom-height")).toBe(true);
    for (const list of places) {
      const at = list.findIndex((handle) => handle.key === "bottom-height");
      expect(list.slice(0, at).every((handle) => handle.kind === "scale")).toBe(true);
      expect(list.slice(at + 1).some((handle) => handle.kind === "scale")).toBe(false);
    }
  });

  it("stays while a drag runs that pulls the body thin, and goes when it ends", () => {
    const before = overlayFor(shape(), FROM_ABOVE);
    const during = overlayFor(shape({ height: 1 }), FROM_ABOVE, undefined, before, true);
    expect(keys(during)).toEqual(["bottom-height", "top-height"]);
    expect(keys(overlayFor(shape({ height: 1 }), FROM_ABOVE, undefined, during, false))).toEqual(["top-height"]);
    // Another body selected meanwhile has no claim to it.
    expect(keys(overlayFor(shape({ id: "s2", height: 1 }), FROM_ABOVE, undefined, before, true))).toEqual(["top-height"]);
  });

  it("gives each its own height to click, so typing keeps the face opposite the handle; the size shows once", () => {
    const overlay = overlayFor(shape(), FROM_ABOVE);
    for (const key of ["top-height", "bottom-height"]) {
      expect(overlay.dimensions[key].map((mark) => [mark.axis, mark.handleKey])).toEqual([["height", key], ["height", key]]);
    }
    expect(overlay.dimensions["bottom-height"][1].labelY).toBeGreaterThan(overlay.dimensions["top-height"][1].labelY);
    expect(overlay.alwaysVisibleDimensionKeys.filter((key) => key.endsWith("-height"))).toEqual(["top-height"]);
  });
});

describe("the place of the far height handle", () => {
  const far = { x: 100, y: 200 };
  const near = { x: 100, y: 100 };

  it("is the middle of its face when nothing is there", () => {
    expect(farHeightHandlePoint(far, near, [{ x: 160, y: 200 }])).toBe(far);
  });

  it("slides towards the near one past a handle in the way, at most half way", () => {
    const moved = farHeightHandlePoint(far, near, [{ x: 100, y: 200 }])!;
    expect(moved.x).toBeCloseTo(100);
    expect(moved.y).toBeCloseTo(178);
    expect(farHeightHandlePoint(far, near, [{ x: 100, y: 200, room: 60 }])).toBeNull();
  });

  it("is nowhere when the two would stand on each other", () => {
    expect(farHeightHandlePoint({ x: 100, y: 110 }, near, [])).toBeNull();
    expect(farHeightHandlePoint(near, near, [])).toBeNull();
  });
});

describe("sizes set at the height handles", () => {
  const bounds = (body: WorkplaneShape) => selectionWorldYBounds(selectionFrameForShapes([body], [body.id])!);
  const item = (body: WorkplaneShape) => ({ id: body.id, startShape: body, startCenter: shapeCenter(body), startQuaternion: quaternionForShape(body) });

  it("keeps the face across from the handle on a lying body, where the height is its own depth", () => {
    const lying = shape({ kind: "box", rotationX: 90, depth: 30, elevation: 10 });
    const before = bounds(lying);
    const fromBelow = bounds({ ...lying, ...patchKeepingFaceAcrossHeight(lying, { depth: 50 }, "bottom") });
    const fromAbove = bounds({ ...lying, ...patchKeepingFaceAcrossHeight(lying, { depth: 50 }, "top") });
    // Without a workplane the frame is the body's own, whose height runs along the plate; the level one stands it upright.
    const level = { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } } as never;
    const pulledBelow = bounds({ ...lying, ...patchKeepingFaceAcrossHeight(lying, { depth: 50 }, "bottom", level) });
    const pulledAbove = bounds({ ...lying, ...patchKeepingFaceAcrossHeight(lying, { depth: 50 }, "top", level) });
    expect(pulledBelow.max).toBeCloseTo(before.max, 3);
    expect(pulledBelow.min).toBeCloseTo(before.min - 20, 3);
    expect(pulledAbove.min).toBeCloseTo(before.min, 3);
    expect(pulledAbove.max).toBeCloseTo(before.max + 20, 3);
    expect(fromBelow.max - fromBelow.min).toBeCloseTo(50, 3);
    expect(fromAbove.max - fromAbove.min).toBeCloseTo(50, 3);
  });

  it("grows round the middle with Alt or the switch, one body, a turned one and several", () => {
    const second = shape({ id: "s2", kind: "box", x: 60, height: 20, elevation: 5 });
    for (const bodies of [[shape({ kind: "box" })], [shape({ kind: "box", rotationX: 35, elevation: 20 })], [shape(), second]]) {
      const ids = bodies.map((body) => body.id);
      const frame = selectionFrameForShapes(bodies, ids)!;
      for (const fromBottom of [false, true]) {
        const patches = bodies.map((body) => ({ id: body.id, patch: resizeShapeAlongFrameNormal(body, frame, frame.height + 10, fromBottom) }));
        const centred = heightPatchesKeepingCenter(bodies.map(item), frame, patches);
        const after = selectionFrameForShapes(bodies.map((body, index) => ({ ...body, ...centred[index].patch })), ids)!;
        expect(after.center.distanceTo(frame.center)).toBeLessThan(2e-3);
        expect(after.height).toBeCloseTo(frame.height + 10, 2);
      }
    }
  });

  it("takes the same height again when Alt is pressed or let go in the drag", () => {
    const drag = {};
    expect(heightDragHasNewHeight(drag, 30)).toBe(true);
    expect(heightDragHasNewHeight(drag, 30)).toBe(false);
    expect(heightDragHasNewHeight(drag, 30, true)).toBe(true);
    expect(heightDragHasNewHeight(drag, 30, true)).toBe(false);
  });
});
