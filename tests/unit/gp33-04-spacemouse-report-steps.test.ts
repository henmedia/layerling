// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createNavlibCameraModel, NAVLIB_PAN_ZOOM_SCALE, type NavlibCameraHost } from "@/lib/navlibCamera";
import { spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport } from "@/lib/spaceMouseReport";

/** A camera that looks at the middle from the front right and above, square to no side, and its model for 3DxWare. */
function view(extra: Partial<NavlibCameraHost> = {}) {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  camera.position.set(170, 120, 210);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const target = new THREE.Vector3();
  const host: NavlibCameraHost = {
    camera: () => camera,
    target: () => target,
    zoomRange: () => ({ min: 0.01, max: 100 }),
    minDistance: () => 3,
    modelBox: () => null,
    selectionBox: () => null,
    hitTest: () => null,
    pointer: () => null,
    changed: vi.fn(),
    showPivot: vi.fn(),
    moving: vi.fn(),
    ...extra,
  };
  const model = createNavlibCameraModel(host);
  const base = (model.read("view.affine") as number[]).slice();
  /** 3DxWare's camera, slid `x` mm to the right of where the view began. */
  const slid = (x: number) => { const next = base.slice(); next[12] += x; return next; };
  return { camera, model, slid };
}

afterEach(() => stopSpaceMouseReport());

describe("the 3D mouse report's steps when the view did not take one of them (gp33-04)", () => {
  it("measures a step from the one 3DxWare sent just before, also when a dialog or a drag held the view then", () => {
    let held = false;
    const { model, slid } = view({ held: () => held });
    startSpaceMouseReport(10);
    model.write("motion", true);
    model.read("view.affine");
    model.write("view.affine", slid(1));
    held = true;
    for (let x = 2; x < 10; x += 1) {
      model.read("view.affine");
      model.write("view.affine", slid(x));
    }
    held = false;
    model.write("view.affine", slid(10));
    stopSpaceMouseReport();
    const { frames } = spaceMouseReportState().result!.data;
    expect(frames).toHaveLength(2);
    // From 9 mm to 10 mm, not from the first step's 1 mm (page took 1 * NAVLIB_PAN_ZOOM_SCALE mm on the first step).
    expect(frames[1].fromItsLast!.mm).toBeCloseTo(1, 3);
    expect(frames[1].fromPage.mm).toBeCloseTo(10 - NAVLIB_PAN_ZOOM_SCALE, 3);
    // It read the page's camera before the step at 9 mm, not again before this one.
    expect(frames[1].readFirst).toBe(false);
  });

  it("measures the step after one of 3DxWare's own view buttons from that button's camera", () => {
    const { model, slid } = view({ squareView: vi.fn() });
    const front = new THREE.Matrix4().makeTranslation(0, 0, 300).elements.slice();
    startSpaceMouseReport(10);
    model.write("motion", true);
    model.write("view.affine", slid(1));
    model.write("view.affine", front);
    const next = front.slice();
    // A turn of 0.6 degrees from the front, about the camera itself.
    const turn = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(0.6)).elements;
    for (const index of [0, 1, 2, 4, 5, 6, 8, 9, 10]) next[index] = turn[index];
    model.write("view.affine", next);
    stopSpaceMouseReport();
    const { frames } = spaceMouseReportState().result!.data;
    expect(frames).toHaveLength(2);
    expect(frames[1].fromItsLast!.deg).toBeCloseTo(0.6, 3);
    expect(frames[1].fromItsLast!.mm).toBeCloseTo(0, 3);
  });

  it("starts a motion anew after a view button or a late frame that came without one", () => {
    const { model, slid } = view({ squareView: vi.fn() });
    const front = new THREE.Matrix4().makeTranslation(0, 0, 300).elements.slice();
    startSpaceMouseReport(10);
    model.write("view.affine", front);
    model.write("motion", true);
    model.write("view.affine", slid(1));
    model.write("motion", false);
    model.write("view.affine", slid(200));
    model.write("motion", true);
    model.write("view.affine", slid(2));
    model.write("motion", true);
    model.write("view.affine", slid(3));
    stopSpaceMouseReport();
    const { frames } = spaceMouseReportState().result!.data;
    expect(frames).toHaveLength(4);
    expect(frames[0].fromItsLast).toBeNull();
    expect(frames[2].fromItsLast).toBeNull();
    // Told once more that it moves, 3DxWare is still in the same motion.
    expect(frames[3].fromItsLast!.mm).toBeCloseTo(1, 3);
  });

  it("still knows the step before a recording started in the middle of a motion", () => {
    const { model, slid } = view();
    model.write("motion", true);
    model.write("view.affine", slid(1));
    startSpaceMouseReport(10);
    model.write("view.affine", slid(3));
    model.write("motion", false);
    model.write("motion", true);
    model.write("view.affine", slid(4));
    stopSpaceMouseReport();
    const { frames } = spaceMouseReportState().result!.data;
    expect(frames[0].fromItsLast!.mm).toBeCloseTo(2, 3);
    // A new motion starts anew.
    expect(frames[1].fromItsLast).toBeNull();
  });
});
