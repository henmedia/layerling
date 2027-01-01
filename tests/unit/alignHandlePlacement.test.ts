import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { equalGapsDot, inArea, placeAlignLines, slideAlignHandles, type AlignLineSide, type AlignTriple, type ScreenArea } from "@/lib/alignHandlePlacement";
import { MIN_ALIGN_HANDLE_GAP, type ScreenPoint } from "@/lib/alignHandleSpread";
import { syncAlignOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { AlignOverlayState } from "@/components/workplane/ActionOverlays";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { AlignAxis, AlignHandleStatus, WorkplaneShape } from "@/types/layerling";

const view: ScreenArea = { left: 10, top: 10, right: 990, bottom: 790 };
const slideArea: ScreenArea = { left: 108, top: 64, right: 980, bottom: 676 };
const side = (x1: number, y1: number, x2: number, y2: number): AlignLineSide => ({
  dots: [{ x: x1, y: y1 }, { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, { x: x2, y: y2 }],
  line: { from: { x: x1, y: y1 }, to: { x: x2, y: y2 } },
});
const distance = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y);

function expectPickable(dots: AlignTriple<ScreenPoint>, line: AlignLineSide["line"], area = slideArea) {
  const along = { x: line.to.x - line.from.x, y: line.to.y - line.from.y };
  const place = (dot: ScreenPoint) => dot.x * along.x + dot.y * along.y;
  dots.forEach((dot) => expect(inArea(dot, { left: area.left - 0.01, top: area.top - 0.01, right: area.right + 0.01, bottom: area.bottom + 0.01 })).toBe(true));
  expect(place(dots[0])).toBeLessThan(place(dots[1]));
  expect(place(dots[1])).toBeLessThan(place(dots[2]));
  expect(distance(dots[0], dots[1])).toBeGreaterThan(MIN_ALIGN_HANDLE_GAP - 0.01);
  expect(distance(dots[1], dots[2])).toBeGreaterThan(MIN_ALIGN_HANDLE_GAP - 0.01);
}

describe("alignment handles stay in sight (Discussion #3318)", () => {
  it("leaves a line that is in sight exactly where it is, whatever the other sides show", () => {
    const usual = side(200, 300, 600, 320);
    const [place] = placeAlignLines([{ sides: [usual, side(300, 300, 500, 300)], shown: 1 }], view, slideArea);
    expect(place).toEqual({ side: 0, dots: usual.dots, slid: false });
  });

  it("moves a line under the panel or off the screen to the side that shows all its handles", () => {
    const [place] = placeAlignLines([{ sides: [side(1100, 300, 1200, 600), side(300, 300, 280, 600)] }], view, slideArea);
    expect(place!.side).toBe(1);
    expect(place!.slid).toBe(false);
  });

  it("slides the handles along the line, in order and apart, when no side shows all of them", () => {
    const usual = side(-900, 300, 1500, 420);
    const [place] = placeAlignLines([{ sides: [usual, side(-900, -500, 1500, -500)] }], view, slideArea);
    expect(place!.side).toBe(0);
    expect(place!.slid).toBe(true);
    expectPickable(place!.dots, usual.line);
    // The middle one was in sight and stays.
    expect(distance(place!.dots[1], usual.dots[1]!)).toBeLessThan(0.01);
  });

  it("brings in a line that misses the view or only cuts a corner of it", () => {
    for (const line of [side(-500, -400, 1500, -400), side(2000, 100, 2000, 300), side(980, -300, 1400, 200), side(-3000, 5000, 4000, 9000), side(500, 400, 500, 400)]) {
      expectPickable(slideAlignHandles(line, slideArea), line.line.from.x === line.line.to.x && line.line.from.y === line.line.to.y ? { from: { x: 0, y: 0 }, to: { x: 1, y: 0 } } : line.line);
    }
  });

  it("keeps a line that runs past the camera", () => {
    const passing: AlignLineSide = { dots: [{ x: 400, y: 300 }, null, null], line: { from: { x: 400, y: 300 }, to: { x: 9000, y: 2500 } } };
    const [place] = placeAlignLines([{ sides: [passing, null] }], view, slideArea);
    expectPickable(place!.dots, passing.line);
    expect(distance(place!.dots[0], { x: 400, y: 300 })).toBeLessThan(0.01);
  });

  it("keeps the side shown last on a tie, and the one a preview runs on even if another is better", () => {
    const sides = [side(1100, 300, 1200, 600), side(300, 300, 280, 600), side(500, 300, 520, 600)];
    expect(placeAlignLines([{ sides, shown: 2 }], view, slideArea)[0]!.side).toBe(2);
    expect(placeAlignLines([{ sides, shown: 0, locked: 0 }], view, slideArea)[0]!.side).toBe(0);
    const back = [side(300, 300, 280, 600), side(500, 300, 520, 600)];
    expect(placeAlignLines([{ sides: back, shown: 1, locked: 1 }], view, slideArea)[0]!.side).toBe(1);
  });

  it("does not put the handles of one line onto those of another", () => {
    const usual = side(200, 300, 600, 300);
    const off = side(1500, 300, 1500, 500);
    const places = placeAlignLines([{ sides: [usual] }, { sides: [off, side(200, 300, 200, 500), side(700, 300, 700, 500)] }], view, slideArea);
    expect(places[1]!.side).toBe(2);
    const slid = placeAlignLines([{ sides: [side(-900, 300, 1500, 300)] }, { sides: [side(-900, 305, 1500, 305)] }], view, slideArea);
    for (const a of slid[0]!.dots) for (const b of slid[1]!.dots) expect(distance(a, b)).toBeGreaterThanOrEqual(20);
  });

  it("leaves everything as it was in a hidden view", () => {
    const usual = side(200, 300, 600, 300);
    const nothing = { left: 10, top: 10, right: -10, bottom: -10 };
    expect(placeAlignLines([{ sides: [usual] }], nothing, nothing)[0]).toEqual({ side: 0, dots: usual.dots, slid: false });
  });

  it("puts the equal-gaps dot on the other side of the line where its own is out of sight", () => {
    const [min, middle, max] = [{ x: 300, y: 785 }, { x: 400, y: 785 }, { x: 500, y: 785 }];
    const place = { side: 0, dots: [min, middle, max] as AlignTriple<ScreenPoint>, slid: false };
    expect(equalGapsDot(place, { x: 0, y: 12 }, 26, view)).toEqual({ x: 400, y: 759 });
    expect(equalGapsDot(place, { x: 0, y: -12 }, 26, view)).toEqual({ x: 400, y: 759 });
    // On a slid line the way out from the box may run along the line, onto the other handles.
    const slid = equalGapsDot({ ...place, slid: true }, { x: 50, y: -1 }, 26, view);
    expect(slid.x).toBeCloseTo(400, 6);
    expect(slid.y).toBeCloseTo(759, 6);
  });
});

describe("the align overlay of a view zoomed in close (Discussion #3318)", () => {
  const axes: AlignAxis[] = ["x", "y", "z"];
  const statuses = axes.flatMap((axis) => (["min", "center", "max"] as const).map((target) => ({ axis, target, title: "", disabled: false, aligned: false }) as unknown as AlignHandleStatus));
  const world = { x: { x: 1, y: 0, z: 0 }, y: { x: 0, y: 1, z: 0 }, z: { x: 0, y: 0, z: 1 } };

  function overlayFor(eye: [number, number, number], target: [number, number, number], more: Partial<ThreeState> = {}, flat = false) {
    const camera = flat ? new THREE.OrthographicCamera(-50, 50, 40, -40, 0.1, 2000) : new THREE.PerspectiveCamera(45, 1000 / 800, 0.1, 2000);
    camera.position.set(...eye);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const state = {
      camera,
      renderer: { domElement: { getBoundingClientRect: () => ({ width: 1000, height: 800 }) } },
      alignFrameInfo: { axes: world, bounds: { minX: -40, maxX: 40, minY: 0, maxY: 20, minZ: -10, maxZ: 10 } },
      ...more,
    } as unknown as ThreeState;
    const ref: { current: AlignOverlayState | null } = { current: null };
    const sync = () => {
      syncAlignOverlay(state, [] as WorkplaneShape[], ["a", "b"], true, null, statuses, ref, () => {});
      return ref.current!;
    };
    return { state, sync };
  }

  const all = (overlay: AlignOverlayState, right: number) => {
    expect(overlay.handles).toHaveLength(9);
    overlay.handles.forEach((handle) => {
      expect(handle.x).toBeGreaterThanOrEqual(9.9);
      expect(handle.x).toBeLessThanOrEqual(right);
      expect(handle.y).toBeGreaterThanOrEqual(9.9);
      expect(handle.y).toBeLessThanOrEqual(790.1);
    });
  };

  it("shows all nine handles from afar, close up, beside the panel and with the camera between the parts", () => {
    for (const flat of [false, true]) {
      for (const coveredRight of [0, 320]) {
        for (const eye of [[60, 120, 160], [-10, 30, 45], [-30, 25, 20], [10, 60, -40], [0, 12, 9], [70, 15, 0]] as Array<[number, number, number]>) {
          all(overlayFor(eye, [0, 8, 0], { coveredRight }, flat).sync(), 990.1 - coveredRight);
        }
      }
    }
  });

  it("keeps its sides while a preview runs, also when the view is zoomed meanwhile", () => {
    const { state, sync } = overlayFor([60, 120, 160], [0, 8, 0]);
    sync();
    expect(state.alignSides!.sides).toEqual({ x: 0, y: 0, z: 0 });
    state.alignPreviewActive = true;
    state.camera.position.set(-30, 25, 20);
    state.camera.lookAt(-30, 8, 0);
    state.camera.updateMatrixWorld();
    all(sync(), 990.1);
    expect(state.alignSides!.sides).toEqual({ x: 0, y: 0, z: 0 });
    state.alignPreviewActive = false;
    sync();
    expect(state.alignSides!.sides.z).toBe(1);
  });

  it("leaves every handle under the pointer when a preview begins", () => {
    const { state, sync } = overlayFor([-94.4, 66.3, 12.6], [-9.7, 10, -0.9], {
      coveredRight: 320,
      alignFrameInfo: { axes: world, bounds: { minX: -120, maxX: 120, minY: 0, maxY: 20, minZ: -10, maxZ: 10 } },
    });
    sync();
    const before = sync().handles;
    state.alignPreviewActive = true;
    expect(sync().handles).toEqual(before);
  });

  it("never turns a line round whose end lies right at the camera's limit", () => {
    const run = (minZ: number) => {
      const { sync } = overlayFor([0, 0, 0], [0, 0, -10], { alignFrameInfo: { axes: world, bounds: { minX: -20, maxX: 20, minY: -5, maxY: 5, minZ, maxZ: 10 } } });
      const at = (target: string) => sync().handles.find((handle) => handle.axis === "z" && handle.target === target);
      const [min, max] = [at("min"), at("max")];
      return min && max ? { x: max.x - min.x, y: max.y - min.y } : null;
    };
    const usual = run(-0.2)!;
    for (const minZ of [-0.1502, -0.15016]) {
      const line = run(minZ)!;
      expect(line.x * usual.x + line.y * usual.y).toBeGreaterThan(0);
    }
    // As good as wholly behind the camera: no line at all.
    expect(run(-0.15005)).toBeNull();
  });

  it("keeps the handles of a tiny box apart when only the box reaches behind the camera", () => {
    const { sync } = overlayFor([0, 0, 0], [0, 0, 10], { alignFrameInfo: { axes: world, bounds: { minX: -0.01, maxX: 0.01, minY: -0.1, maxY: 0.1, minZ: -1, maxZ: 0.1 } } });
    const line = sync().handles.filter((handle) => handle.axis === "x");
    expect(distance(line[0], line[1])).toBeGreaterThan(MIN_ALIGN_HANDLE_GAP - 0.01);
    expect(distance(line[1], line[2])).toBeGreaterThan(MIN_ALIGN_HANDLE_GAP - 0.01);
  });

  it("keeps the handles of a small box apart when only their places beside it lie behind the camera", () => {
    const { sync } = overlayFor([0, 0, 0], [-10, 0, 0.5], { alignFrameInfo: { axes: world, bounds: { minX: -3.202, maxX: -3.152, minY: -0.05, maxY: 0.05, minZ: -0.05, maxZ: 0.05 } } });
    for (const axis of axes) {
      const line = sync().handles.filter((handle) => handle.axis === axis);
      expect(distance(line[0], line[1])).toBeGreaterThan(MIN_ALIGN_HANDLE_GAP - 0.01);
      expect(distance(line[1], line[2])).toBeGreaterThan(MIN_ALIGN_HANDLE_GAP - 0.01);
    }
  });

  it("takes no handle under the camera buttons on the left", () => {
    for (const eye of [[-10, 30, 45], [-30, 25, 20], [10, 30, 30], [0, 12, 9]] as Array<[number, number, number]>) {
      overlayFor(eye, [0, 8, 0]).sync().handles.forEach((handle) => expect(handle.x).toBeGreaterThanOrEqual(117.9));
    }
  });
});
