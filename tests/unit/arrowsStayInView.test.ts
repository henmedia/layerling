import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { liftHandleOffset, syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { TransformOverlayState } from "@/components/workplane/TransformOverlay";
import { ARROW_CLUSTER_MARGIN, arrowAnchorInView, reachWithinArea } from "@/lib/arrowAnchor";
import type { WorkplaneShape } from "@/types/layerling";

const VIEW = { width: 1000, height: 700 };
type Vec = [number, number, number];

function box(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "s1", name: "Box", kind: "box", color: "#ff8800", x: 0, z: 0, elevation: 0, size: 100, width: 100, depth: 100, height: 100, rotation: 0, rotationX: 0, rotationZ: 0, ...extra } as WorkplaneShape;
}

function perspective(position: Vec, target: Vec) {
  const camera = new THREE.PerspectiveCamera(40, VIEW.width / VIEW.height, 0.1, 5000);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return camera;
}

/** The flat view: `span` mm of the model across the height of the picture. */
function flat(position: Vec, target: Vec, span: number) {
  const half = span / 2;
  const wide = half * (VIEW.width / VIEW.height);
  const camera = new THREE.OrthographicCamera(-wide, wide, half, -half, -5000, 5000);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return camera;
}

type Panel = { className: string; left: number; right: number; top?: number; bottom?: number };

/** What the overlay draws for `shapes`; `panels` lie over the canvas, `previous` was drawn before, `dragging` a drag runs. */
function overlayFor(shapes: WorkplaneShape[], camera: THREE.Camera, options: { panels?: Panel[]; previous?: TransformOverlayState | null; dragging?: boolean } = {}) {
  const panels = (options.panels ?? []).map((panel) => ({
    getBoundingClientRect: () => {
      const { left, right, top = 0, bottom = VIEW.height } = panel;
      return { left, right, top, bottom, width: right - left, height: bottom - top };
    },
  }));
  const state = {
    camera,
    renderer: { domElement: {
      ownerDocument: { querySelectorAll: () => panels },
      getBoundingClientRect: () => ({ left: 0, top: 0, right: VIEW.width, bottom: VIEW.height, width: VIEW.width, height: VIEW.height }),
      closest: () => null,
    } },
    scene: new THREE.Scene(),
    transformGuideLayer: new THREE.Group(),
  } as unknown as ThreeState;
  let overlay = options.previous ?? null;
  const ref = { current: overlay };
  syncTransformOverlay(state, shapes, shapes.map((shape) => shape.id), ref, (next) => { overlay = typeof next === "function" ? next(overlay) : next; }, "normal" as never, options.dragging ?? false);
  return overlay!;
}

const lift = (overlay: TransformOverlayState) => overlay.handles.find((handle) => handle.kind === "lift");
const arrows = (overlay: TransformOverlayState) => [lift(overlay), ...overlay.slideHandles].filter((handle) => handle !== undefined);
const shift = (overlay: TransformOverlayState) => new THREE.Vector3(overlay.arrowPlace!.shift.x, overlay.arrowPlace!.shift.y, overlay.arrowPlace!.shift.z);

function expectInView(overlay: TransformOverlayState, right = VIEW.width, left = 0) {
  for (const arrow of arrows(overlay)) {
    expect(arrow.x, arrow.key).toBeGreaterThanOrEqual(left + 14);
    expect(arrow.x, arrow.key).toBeLessThanOrEqual(right - 14);
    expect(arrow.y, arrow.key).toBeGreaterThanOrEqual(14);
    expect(arrow.y, arrow.key).toBeLessThanOrEqual(VIEW.height - 14);
  }
}

describe("the lift arrow and the X and Y arrows stay in view close up (Discussion #2978)", () => {
  it("stand at the middle of the top while that is in view, as before", () => {
    for (const position of [[0, 220, 380], [260, 240, 260], [-300, 150, 200], [0, -200, 300]] as Vec[]) {
      const overlay = overlayFor([box()], perspective(position, [0, 50, 0]));
      expect(shift(overlay).length()).toBe(0);
      expect(overlay.arrowPlace!.liftOffset).toBe(liftHandleOffset(100));
      expect(arrows(overlay)).toHaveLength(3);
    }
  });

  it("come along to a corner", () => {
    const overlay = overlayFor([box()], perspective([70, 120, 75], [50, 100, 50]));
    expect(arrows(overlay)).toHaveLength(3);
    expectInView(overlay);
    expect(shift(overlay).length()).toBeGreaterThan(10);
    // On the top of the box still, not in the air beside it.
    expect(shift(overlay).y).toBeCloseTo(0, 6);
    expect(Math.abs(shift(overlay).x)).toBeLessThanOrEqual(50 + 1e-6);
  });

  it("stay together there", () => {
    const [up, ...slides] = arrows(overlayFor([box()], perspective([70, 120, 75], [50, 100, 50])));
    for (const slide of slides) expect(Math.hypot(up.x - slide.x, up.y - slide.y)).toBeLessThan(100);
  });

  it("come along when the middle of the box is behind the camera", () => {
    // Over the top, looking along it at the far corner.
    const camera = perspective([30, 112, 30], [50, 100, 50]);
    expect(new THREE.Vector3(0, 50, 0).applyMatrix4(camera.matrixWorldInverse).z).toBeGreaterThan(0);
    const overlay = overlayFor([box()], camera);
    expect(lift(overlay)).toBeDefined();
    expect(overlay.slideHandles.length).toBeGreaterThan(0);
    expectInView(overlay);
  });

  it("are there with the camera inside the box, as in a hollow body", () => {
    const overlay = overlayFor([box()], perspective([0, 60, 20], [40, 5, -40]));
    expect(lift(overlay)).toBeDefined();
    expect(overlay.slideHandles.length).toBeGreaterThan(0);
    expectInView(overlay);
  });

  it("go down a side that fills the view while the top is out of it", () => {
    const overlay = overlayFor([box()], perspective([0, 20, 100], [0, 20, 50]));
    expect(lift(overlay)).toBeDefined();
    expectInView(overlay);
    expect(shift(overlay).y).toBeLessThan(-10);
    expect(shift(overlay).z).toBeCloseTo(50, 6);
  });

  it("come along in the flat view", () => {
    for (const camera of [flat([200, 200, 200], [50, 100, 50], 30), flat([45, 300, 45.001], [45, 0, 45], 25), flat([40, 20, 300], [40, 20, 0], 20)]) {
      const overlay = overlayFor([box()], camera);
      expect(lift(overlay)).toBeDefined();
      expect(overlay.slideHandles.length).toBeGreaterThan(0);
      expectInView(overlay);
    }
  });

  it("do not go under the panels beside the view", () => {
    const panels = [{ className: "camera-controls", left: 0, right: 60 }, { className: "shape-inspector", left: 680, right: 1000 }];
    // The middle of the top lies on the canvas, but under the properties panel.
    const camera = perspective([-60, 150, 90], [-35, 100, 0]);
    const open = overlayFor([box()], camera);
    expect(shift(open).length()).toBe(0);
    expect(Math.max(...arrows(open).map((arrow) => arrow.x))).toBeGreaterThan(680);
    const covered = overlayFor([box()], camera, { panels });
    expect(shift(covered).length()).toBeGreaterThan(0);
    expectInView(covered, 680, 60);
  });

  it("stay at the middle of the top beside a panel that covers only part of its side", () => {
    // The middle of the top at the right of the view, about halfway down, and at its left.
    const right = perspective([-60, 150, 90], [-35, 100, 0]);
    const left = perspective([60, 150, 90], [35, 100, 0]);
    const usual = [overlayFor([box()], right), overlayFor([box()], left)];
    const at = usual.map((overlay) => Math.round(arrows(overlay)[1].x));
    expect(at[0]).toBeGreaterThan(680);
    expect(at[1]).toBeLessThan(320);
    const minimized = { className: "shape-inspector minimized", left: 680, right: 1000, top: 0, bottom: 48 };
    const loose = { className: "shape-inspector floating", left: 540, right: 640, top: 40, bottom: 660 };
    const bar = { className: "camera-controls collapsed", left: 10, right: 330, top: 0, bottom: 60 };
    for (const [camera, overlay, panel] of [[right, usual[0], minimized], [right, usual[0], loose], [left, usual[1], bar]] as const) {
      const beside = overlayFor([box()], camera, { panels: [panel] });
      expect(shift(beside).length()).toBe(0);
      expect(arrows(beside).map((arrow) => [arrow.x, arrow.y])).toEqual(arrows(overlay).map((arrow) => [arrow.x, arrow.y]));
    }
  });

  it("do not go under the view cube or a minimized panel at the edge they come to", () => {
    const cube = { className: "view-cube", left: 10, right: 92, top: 22, bottom: 104 };
    const minimized = { className: "shape-inspector minimized", left: 680, right: 1000, top: 0, bottom: 48 };
    let near = 0;
    for (let step = 0; step <= 60; step += 1) {
      const across = -40 + (step / 60) * 80;
      const camera = perspective([across, 120, 75], [across * 1.3, 97, 50]);
      const overlay = overlayFor([box()], camera, { panels: [cube, minimized] });
      const bare = overlayFor([box()], camera);
      const under = (list: ReturnType<typeof arrows>) => list.some((arrow) => [cube, minimized].some((panel) => arrow.x > panel.left - 12 && arrow.x < panel.right + 12 && arrow.y > panel.top - 12 && arrow.y < panel.bottom + 12));
      if (under(arrows(bare))) near += 1;
      expect(arrows(overlay)).toHaveLength(3);
      expect(under(arrows(overlay))).toBe(false);
    }
    // Without them in the way some of these views would have put an arrow there.
    expect(near).toBeGreaterThan(0);
  });

  it("bring the lift arrow into the view where only it reaches out", () => {
    const overlay = overlayFor([box()], perspective([0, 118, 22], [0, 99, 0]));
    expect(shift(overlay).length()).toBe(0);
    expect(overlay.arrowPlace!.liftOffset).toBeLessThan(liftHandleOffset(100));
    expectInView(overlay);
  });

  it("work for several selected bodies as for one", () => {
    const overlay = overlayFor([box({ x: -100 }), box({ id: "s2", x: 100 })], perspective([170, 120, 75], [150, 100, 50]));
    expect(arrows(overlay)).toHaveLength(3);
    expectInView(overlay);
  });

  it("ride on the body while a drag runs instead of sticking to the edge of the view", () => {
    const camera = perspective([70, 120, 75], [50, 100, 50]);
    const before = overlayFor([box()], camera);
    const during = overlayFor([box({ x: 4 })], camera, { previous: before, dragging: true });
    expect(during.arrowPlace).toEqual(before.arrowPlace);
    const place = new THREE.Vector3(0, 100, 0).add(shift(before));
    const screen = (point: THREE.Vector3) => {
      const ndc = point.clone().project(camera);
      return { x: ((ndc.x + 1) / 2) * VIEW.width, y: ((1 - ndc.y) / 2) * VIEW.height };
    };
    const from = screen(place);
    const to = screen(place.clone().add(new THREE.Vector3(4, 0, 0)));
    const arrow = (overlay: TransformOverlayState) => overlay.slideHandles.find((handle) => handle.key === "slide-x")!;
    // The arrow keeps its few pixels from the point it stands at, so it goes the way that point goes.
    expect(arrow(during).x - arrow(before).x).toBeCloseTo(to.x - from.x, 0);
    expect(arrow(during).y - arrow(before).y).toBeCloseTo(to.y - from.y, 0);
    // Let go, they look for a place in view again.
    expectInView(overlayFor([box({ x: 4 })], camera, { previous: during }));
  });

  it("take no arrow away while a drag runs, even with the body pulled past the camera", () => {
    const camera = perspective([70, 120, 75], [50, 100, 50]);
    let overlay = overlayFor([box()], camera);
    const keys = arrows(overlay).map((handle) => handle.key).sort();
    for (const moved of [{ z: 20 }, { z: 60 }, { z: 200 }, { elevation: 20 }, { elevation: 200 }]) {
      overlay = overlayFor([box(moved)], camera, { previous: overlay, dragging: true });
      expect(arrows(overlay).map((handle) => handle.key).sort()).toEqual(keys);
      for (const arrow of arrows(overlay)) expect(Number.isFinite(arrow.x) && Number.isFinite(arrow.y)).toBe(true);
    }
  });
});

describe("the point the arrows stand at", () => {
  const cube = { center: new THREE.Vector3(0, 50, 0), xAxis: new THREE.Vector3(1, 0, 0), yAxis: new THREE.Vector3(0, 1, 0), zAxis: new THREE.Vector3(0, 0, 1), width: 100, height: 100, depth: 100 };
  const base = new THREE.Vector3(0, 100, 0);
  const area = { left: 0, right: VIEW.width, top: 0, bottom: VIEW.height };

  it("moves without a jump as the view goes past the middle of the top", () => {
    let last: THREE.Vector3 | null = null;
    for (let x = 0; x <= 45; x += 0.25) {
      const point = arrowAnchorInView(base, cube, { camera: perspective([x, 130, 30], [x, 100, 0]), ...VIEW, areas: [area] })!;
      expect(point).not.toBeNull();
      if (last) expect(point.distanceTo(last)).toBeLessThan(1);
      last = point;
    }
    expect(last!.distanceTo(base)).toBeGreaterThan(10);
  });

  it("stands straight under a top that has left the view, not off to one side", () => {
    // From a corner, close to the foot: the middle of the top is out of view right above.
    const camera = perspective([120, 60, 120], [50, 10, 50]);
    const ndc = arrowAnchorInView(base, cube, { camera, ...VIEW, areas: [area] })!.project(camera);
    expect(((ndc.x + 1) / 2) * VIEW.width).toBeCloseTo(VIEW.width / 2, 3);
    expect(((1 - ndc.y) / 2) * VIEW.height).toBeCloseTo(ARROW_CLUSTER_MARGIN, 3);
  });

  it("stays on the side the middle of the top lies to as that goes behind the camera", () => {
    let behind = 0;
    let last: { x: number; y: number } | null = null;
    for (let z = 45; z >= -10; z -= 0.5) {
      // Low over the top, flying towards its far right corner.
      const camera = perspective([20 - z / 4, 112, z], [50, 96, z - 40]);
      if (base.clone().applyMatrix4(camera.matrixWorldInverse).z > 0) behind += 1;
      const ndc = arrowAnchorInView(base, cube, { camera, ...VIEW, areas: [area] })!.project(camera);
      const at = { x: ((ndc.x + 1) / 2) * VIEW.width, y: ((1 - ndc.y) / 2) * VIEW.height };
      if (last) expect(Math.hypot(at.x - last.x, at.y - last.y), `at ${z}`).toBeLessThan(120);
      last = at;
    }
    expect(behind).toBeGreaterThan(3);
  });

  it("lies on the box", () => {
    for (const [position, target] of [[[70, 120, 75], [50, 100, 50]], [[120, 60, 120], [50, 10, 50]], [[0, 20, 100], [0, 20, 50]], [[-90, 30, 20], [-50, 40, -30]]] as [Vec, Vec][]) {
      const point = arrowAnchorInView(base, cube, { camera: perspective(position, target), ...VIEW, areas: [area] })!.clone().sub(cube.center);
      const reach = Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z));
      expect(reach).toBeCloseTo(50, 5);
    }
  });

  it("lies on the face of a box without thickness, not on its rim", () => {
    const camera = perspective([70, 20, 75], [50, 0, 50]);
    const at = (height: number) => arrowAnchorInView(new THREE.Vector3(0, height / 2, 0), { ...cube, center: new THREE.Vector3(), height }, { camera, ...VIEW, areas: [area] })!;
    expect(at(0).distanceTo(at(0.01))).toBeLessThan(0.1);
    expect(Math.max(Math.abs(at(0).x), Math.abs(at(0).z))).toBeLessThan(49);
  });

  it("keeps the room the arrows need from the edge", () => {
    const camera = perspective([70, 120, 75], [50, 100, 50]);
    const ndc = arrowAnchorInView(base, cube, { camera, ...VIEW, areas: [area] })!.project(camera);
    const x = ((ndc.x + 1) / 2) * VIEW.width;
    const y = ((1 - ndc.y) / 2) * VIEW.height;
    expect(Math.min(x, VIEW.width - x)).toBeGreaterThanOrEqual(ARROW_CLUSTER_MARGIN - 0.01);
    expect(Math.min(y, VIEW.height - y)).toBeGreaterThanOrEqual(ARROW_CLUSTER_MARGIN - 0.01);
  });

  it("is none for a box out of view", () => {
    expect(arrowAnchorInView(base, cube, { camera: perspective([300, 120, 75], [400, 100, 50]), ...VIEW, areas: [area] })).toBeNull();
  });

  it("limits a reach at each edge, but not under the least", () => {
    const from = { x: 100, y: 100 };
    expect(reachWithinArea(from, { x: 0, y: -1 }, 500, 30, area)).toBe(100);
    expect(reachWithinArea(from, { x: -1, y: 0 }, 40, 30, area)).toBe(40);
    expect(reachWithinArea({ x: 100, y: 10 }, { x: 0, y: -1 }, 500, 30, area)).toBe(30);
    expect(reachWithinArea(from, { x: 1, y: 0 }, Infinity, 30, area)).toBe(900);
  });
});
