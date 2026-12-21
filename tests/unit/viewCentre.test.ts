// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyViewCentre, cameraRightInset, coveredRightInset, glideInset, LENS_HOLD_AFTER_POINTER_MS, lensMayGlide, MAX_COVERED_SHARE, withLensCentred, DOCKED_PANEL_WIDTH, INSPECTOR_POSITION_KEY, reservedRightInset, watchViewCover } from "@/components/workplane/viewCentre";
import { frameBoundsToView, updateCameraViewport, type CameraRig } from "@/components/workplane/cameraRig";
import { useHeldPointers } from "@/components/workplane/TransformOverlay";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { createNavlibCameraModel, type NavlibCameraHost } from "@/lib/navlibCamera";
import { readViewHabits, storeViewHabits } from "@/lib/viewHabits";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

/** Where a world point lands across a view `width` pixels wide. */
function screenX(camera: THREE.Camera, point: THREE.Vector3, width: number) {
  camera.updateMatrixWorld();
  return ((point.clone().project(camera).x + 1) / 2) * width;
}

function lookingAtOrigin<T extends THREE.PerspectiveCamera | THREE.OrthographicCamera>(camera: T): T {
  camera.position.set(0, 40, 300);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

/** The 3D view centred on the part the properties panel leaves open, so the horizon does not look tilted. */
describe("the view centred on its open area", () => {
  afterEach(() => window.localStorage.clear());

  it("puts what the camera looks at in the middle of the open part, at the same size", () => {
    const camera = lookingAtOrigin(new THREE.PerspectiveCamera(38, 1000 / 500, 0.1, 6000));
    const edge = new THREE.Vector3(0, 0, 0).addScaledVector(new THREE.Vector3(1, 0, 0), 20);
    const before = screenX(camera, edge, 1000) - screenX(camera, new THREE.Vector3(), 1000);
    applyViewCentre(camera, 1000, 500, 320);
    expect(screenX(camera, new THREE.Vector3(), 1000)).toBeCloseTo((1000 - 320) / 2, 6);
    expect(screenX(camera, edge, 1000) - screenX(camera, new THREE.Vector3(), 1000)).toBeCloseTo(before, 6);
    expect(cameraRightInset(camera)).toBe(320);
  });

  it("does the same for the flat view", () => {
    const camera = lookingAtOrigin(new THREE.OrthographicCamera(-200, 200, 100, -100, 0.1, 6000));
    applyViewCentre(camera, 800, 400, 200);
    expect(screenX(camera, new THREE.Vector3(), 800)).toBeCloseTo(300, 6);
  });

  it("takes the shift away when nothing covers the view", () => {
    const camera = lookingAtOrigin(new THREE.PerspectiveCamera(38, 2, 0.1, 6000));
    applyViewCentre(camera, 1000, 500, 320);
    applyViewCentre(camera, 1000, 500, 0);
    expect(camera.view?.enabled ?? false).toBe(false);
    expect(screenX(camera, new THREE.Vector3(), 1000)).toBeCloseTo(500, 6);
  });

  it("keeps the shift through a resize of the view", () => {
    const camera = lookingAtOrigin(new THREE.PerspectiveCamera(38, 2, 0.1, 6000));
    applyViewCentre(camera, 1000, 500, 300);
    updateCameraViewport(camera, 1200, 600);
    expect(camera.aspect).toBeCloseTo(2);
    expect(screenX(camera, new THREE.Vector3(), 1200)).toBeCloseTo((1200 - 300) / 2, 6);
  });

  it("counts a panel docked on the right over most of the height, not a minimized or loose one", () => {
    const view = { left: 0, right: 1000, top: 0, bottom: 600 };
    expect(coveredRightInset(view, [{ left: 680, right: 1000, top: 0, bottom: 600 }])).toBe(320);
    expect(coveredRightInset(view, [{ left: 680, right: 1000, top: 0, bottom: 120 }])).toBe(0);
    expect(coveredRightInset(view, [{ left: 300, right: 620, top: 0, bottom: 600 }])).toBe(0);
    expect(coveredRightInset(view, [{ left: 680, right: 1000, top: 0, bottom: 600 }, { left: 600, right: 1001, top: 0, bottom: 500 }])).toBe(400);
    expect(coveredRightInset(view, [{ left: 0, right: 1000, top: 0, bottom: 600 }])).toBe(1000 * MAX_COVERED_SHARE);
  });

  it("keeps the panel's room while nothing is selected, unless it is loose, away or too wide for the view", () => {
    const view = { left: 0, right: 1000, top: 0, bottom: 600 };
    expect(reservedRightInset(view)).toBe(DOCKED_PANEL_WIDTH);
    expect(reservedRightInset({ ...view, right: DOCKED_PANEL_WIDTH * 2 })).toBe(0);
    document.documentElement.style.setProperty("--toolbar-scale", "1.25");
    expect(reservedRightInset(view)).toBe(400);
    document.documentElement.style.removeProperty("--toolbar-scale");
    window.localStorage.setItem(INSPECTOR_POSITION_KEY, JSON.stringify({ left: 40, top: 60 }));
    expect(reservedRightInset(view)).toBe(0);
    window.localStorage.removeItem(INSPECTOR_POSITION_KEY);
    document.documentElement.setAttribute("data-view-mode", "presentation");
    expect(reservedRightInset(view)).toBe(0);
    document.documentElement.removeAttribute("data-view-mode");
    expect(reservedRightInset(view)).toBe(DOCKED_PANEL_WIDTH);
  });

  it("reports the same width before and after a panel comes, and none for a minimized one", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    const stage = document.createElement("main");
    const view = document.createElement("div");
    stage.append(view);
    view.getBoundingClientRect = () => ({ left: 0, right: 1000, top: 0, bottom: 600 } as DOMRect);
    const seen: number[] = [];
    const stop = watchViewCover(view, stage, (inset) => seen.push(inset));
    const panel = document.createElement("aside");
    panel.className = "shape-inspector";
    panel.getBoundingClientRect = () => ({ left: 680, right: 1000, top: 0, bottom: 600 } as DOMRect);
    stage.append(panel);
    await Promise.resolve();
    panel.remove();
    await Promise.resolve();
    expect(seen).toEqual([320]);
    panel.classList.add("minimized");
    stage.append(panel);
    await Promise.resolve();
    expect(seen).toEqual([320, 0]);
    stop();
    vi.unstubAllGlobals();
  });

  it("glides to a new width and settles on it", () => {
    let inset = 0;
    inset = glideInset(inset, 320, 1 / 60);
    expect(inset).toBeGreaterThan(0);
    expect(inset).toBeLessThan(320);
    for (let frame = 0; frame < 60; frame += 1) inset = glideInset(inset, 320, 1 / 60);
    expect(inset).toBe(320);
    expect(glideInset(100, 320, 0)).toBe(100);
  });

  it("tells 3DxWare the shifted view, so it moves what is seen", () => {
    const camera = lookingAtOrigin(new THREE.PerspectiveCamera(38, 2, 0.1, 6000));
    const host = {
      camera: () => camera, target: () => new THREE.Vector3(), zoomRange: () => ({ min: 0.01, max: 100 }), minDistance: () => 3,
      modelBox: () => null, selectionBox: () => null, hitTest: () => null, pointer: () => null,
      changed: vi.fn(), showPivot: vi.fn(), moving: vi.fn(),
    } satisfies NavlibCameraHost;
    const model = createNavlibCameraModel(host);
    const [left, right] = model.read("view.frustum") as number[];
    expect(left).toBeCloseTo(-right);
    applyViewCentre(camera, 1000, 500, 400);
    const [shiftedLeft, shiftedRight] = model.read("view.frustum") as number[];
    // A fifth of the width (200 of 1000 pixels) moved to the right.
    expect(shiftedLeft).toBeCloseTo(left + (right - left) * 0.2);
    expect(shiftedRight).toBeCloseTo(right + (right - left) * 0.2);
  });

  // A drag measures from the lens it began with: moved under it, a 20 px drag threw a body about 25 mm (#2927).
  it("does not move the lens while a pointer is down, nor between the two clicks of a double click", () => {
    expect(lensMayGlide(1, -Infinity, 10_000)).toBe(false);
    expect(lensMayGlide(0, 10_000, 10_000 + LENS_HOLD_AFTER_POINTER_MS - 1)).toBe(false);
    expect(lensMayGlide(0, 10_000, 10_000 + LENS_HOLD_AFTER_POINTER_MS)).toBe(true);
    expect(lensMayGlide(0, -Infinity, 0)).toBe(true);
  });

  it("draws a picture with the lens in the middle and puts the shift back, also when drawing fails", () => {
    const camera = lookingAtOrigin(new THREE.PerspectiveCamera(38, 1000 / 500, 0.1, 6000));
    applyViewCentre(camera, 1000, 500, 300);
    expect(withLensCentred(camera, 1000, 500, () => screenX(camera, new THREE.Vector3(), 1000))).toBeCloseTo(500);
    expect(cameraRightInset(camera)).toBe(300);
    expect(screenX(camera, new THREE.Vector3(), 1000)).toBeCloseTo(350);
    expect(() => withLensCentred(camera, 1000, 500, () => { throw new Error("no picture"); })).toThrow("no picture");
    expect(cameraRightInset(camera)).toBe(300);
  });

  // The second view's window has no panel over it, but a clone carries the main view's shift along.
  it("takes the shift off a cloned camera", () => {
    const main = lookingAtOrigin(new THREE.PerspectiveCamera(38, 1000 / 500, 0.1, 6000));
    applyViewCentre(main, 1000, 500, 300);
    const second = main.clone();
    expect(cameraRightInset(second)).toBe(300);
    applyViewCentre(second, 1000, 500, 0);
    updateCameraViewport(second, 800, 500);
    expect(screenX(second, new THREE.Vector3(), 800)).toBeCloseTo(400);
    expect(cameraRightInset(main)).toBe(300);
  });

  it("frames a wide body into the open part, not under the panel", () => {
    const camera = lookingAtOrigin(new THREE.PerspectiveCamera(38, 1000 / 600, 0.1, 6000));
    applyViewCentre(camera, 1000, 600, 320);
    const state = {
      camera,
      controls: { target: new THREE.Vector3(), update: () => {} },
      renderer: { domElement: { clientWidth: 1000, clientHeight: 600 } },
      cameraTurn: null, sceneSpan: 0, focusReach: null, needsRender: false,
    } as unknown as CameraRig;
    frameBoundsToView(state, new THREE.Box3(new THREE.Vector3(-100, -10, -20), new THREE.Vector3(100, 10, 20)));
    camera.updateMatrixWorld();
    for (const x of [-100, 100]) {
      for (const y of [-10, 10]) {
        for (const z of [-20, 20]) {
          const at = screenX(camera, new THREE.Vector3(x, y, z), 1000);
          expect(at).toBeGreaterThanOrEqual(0);
          expect(at).toBeLessThanOrEqual(680);
        }
      }
    }
  });

  // A release outside the window never arrives; the lens must not wait for it forever.
  it("lets go of a mouse that moves with no button down", () => {
    const held = { current: new Set<number>() };
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const root = createRoot(document.createElement("div"));
    function Watch() {
      useHeldPointers(held);
      return null;
    }
    act(() => root.render(createElement(Watch)));
    const send = (type: string, buttons: number) => {
      const event = new Event(type);
      Object.assign(event, { pointerId: 1, pointerType: "mouse", buttons });
      window.dispatchEvent(event);
    };
    send("pointerdown", 1);
    send("pointermove", 1);
    expect(held.current.size).toBe(1);
    send("pointermove", 0);
    expect(held.current.size).toBe(0);
    // A Mac trackpad's tap-and-drag names no button at all: it stays held (#2838).
    send("pointerdown", 0);
    send("pointermove", 0);
    expect(held.current.size).toBe(1);
    act(() => root.unmount());
  });

  it("is on by default and, once switched, holds for every design in this browser", () => {
    expect(DEFAULT_WORKPLANE_WORKSPACE.viewCentredOnOpenArea).toBe(true);
    expect(normalizeWorkspaceSettings({}).viewCentredOnOpenArea).toBe(true);
    storeViewHabits({ viewCentredOnOpenArea: false });
    expect(readViewHabits().viewCentredOnOpenArea).toBe(false);
    expect(normalizeWorkspaceSettings({ viewCentredOnOpenArea: true }).viewCentredOnOpenArea).toBe(false);
  });
});
