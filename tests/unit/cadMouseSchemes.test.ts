// @vitest-environment jsdom
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { describe, expect, it } from "vitest";
import { cameraButtonsFor, installDragZoom, slicerLeftTurn } from "@/lib/cameraMouseButtons";
import { isSketchPanGesture } from "@/lib/sketchPointerControls";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { MouseScheme } from "@/types/layerling";

/*
 * Mouse buttons as in Fusion and SolidWorks (Discussion #469), driven through OrbitControls itself, which swaps
 * turning and shifting while a key is held: what counts is what the camera does.
 */

type Keys = { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean };

function view(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera) {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: 800 });
  Object.defineProperty(element, "clientHeight", { value: 600 });
  element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) });
  camera.position.set(0, 100, 200);
  const controls = new OrbitControls(camera, element);
  installDragZoom(controls);
  controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  controls.update();
  return controls;
}

/** What a drag of 60 px to the right and up does to the camera. */
function drag(scheme: MouseScheme, button: number, keys: Keys = {}, dy = -60) {
  const controls = view(new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 6000));
  const before = { distance: controls.getDistance(), turn: controls.getAzimuthalAngle(), target: controls.target.clone() };
  const orbit = controls as unknown as { _onMouseDown: (event: object) => void; _onMouseMove: (event: object) => void };
  const at = (x: number, y: number) => ({ button, clientX: x, clientY: y, shiftKey: false, ctrlKey: false, metaKey: false, ...keys });
  Object.assign(controls.mouseButtons, { LEFT: null }, cameraButtonsFor(scheme, { shiftKey: false, ctrlKey: false, metaKey: false, ...keys }));
  orbit._onMouseDown(at(400, 300));
  orbit._onMouseMove(at(460, 300 + dy));
  const turned = Math.abs(controls.getAzimuthalAngle() - before.turn) > 1e-3;
  const nearer = controls.getDistance() - before.distance;
  if (turned) return "turns";
  if (Math.abs(nearer) > 1e-3) return nearer < 0 ? "comes closer" : "moves away";
  return controls.target.distanceTo(before.target) > 1e-3 ? "shifts" : "nothing";
}

describe("mouse buttons as in a CAD program (#469)", () => {
  it.each<[MouseScheme, number, Keys, string]>([
    ["layerling", 2, {}, "turns"],
    ["layerling", 2, { ctrlKey: true }, "shifts"],
    ["layerling", 1, {}, "shifts"],
    ["fusion", 1, {}, "shifts"],
    ["fusion", 1, { shiftKey: true }, "turns"],
    ["fusion", 1, { ctrlKey: true, shiftKey: true }, "comes closer"],
    ["fusion", 1, { metaKey: true, shiftKey: true }, "comes closer"],
    ["fusion", 2, {}, "turns"],
    ["solidworks", 1, {}, "turns"],
    ["solidworks", 1, { ctrlKey: true }, "shifts"],
    ["solidworks", 1, { metaKey: true }, "shifts"],
    ["solidworks", 1, { shiftKey: true }, "comes closer"],
    ["solidworks", 2, {}, "turns"],
    ["slicer", 2, {}, "shifts"],
    ["slicer", 1, {}, "shifts"],
  ])("%s: button %i with %o %s", (scheme, button, keys, expected) => {
    expect(drag(scheme, button, keys)).toBe(expected);
  });

  it("moves away when dragged down", () => {
    expect(drag("solidworks", 1, { shiftKey: true }, 60)).toBe("moves away");
  });

  it.each([
    ["perspective", () => new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 6000)],
    ["orthographic", () => new THREE.OrthographicCamera(-200, 200, 150, -150, 0.1, 6000)],
  ])("keeps what lay under the pointer there through a whole drag, with frames drawn between (%s, Antigravity)", (_name, make) => {
    const camera = make();
    const controls = view(camera);
    const orbit = controls as unknown as { _onMouseDown: (event: object) => void; _onMouseMove: (event: object) => void };
    const ndc = new THREE.Vector2((640 / 800) * 2 - 1, -(120 / 600) * 2 + 1);
    camera.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const facing = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), controls.target);
    const point = ray.ray.intersectPlane(facing, new THREE.Vector3())!;
    Object.assign(controls.mouseButtons, cameraButtonsFor("solidworks", { shiftKey: true, ctrlKey: false, metaKey: false }));
    const at = (y: number) => ({ button: 1, clientX: 640, clientY: y, shiftKey: true, ctrlKey: false, metaKey: false });
    orbit._onMouseDown(at(120));
    for (let step = 1; step <= 10; step += 1) {
      controls.update();
      orbit._onMouseMove(at(120 - step * 10));
    }
    camera.updateMatrixWorld();
    const seen = point.project(camera);
    expect(Math.hypot((seen.x - ndc.x) * 400, (seen.y - ndc.y) * 300)).toBeLessThan(1);
  });

  it("leaves the left button to the editor, and the middle one shifting a sketch", () => {
    const left = { button: 0, pointerType: "mouse", shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
    for (const scheme of ["fusion", "solidworks"] as const) {
      expect(slicerLeftTurn(scheme, left)).toBe(false);
      expect(isSketchPanGesture({ ...left, button: 1 }, scheme)).toBe(true);
      expect(isSketchPanGesture({ ...left, button: 2 }, scheme)).toBe(false);
    }
  });

  it("keeps the chosen scheme in the settings", () => {
    for (const scheme of ["layerling", "fusion", "solidworks", "slicer"] as const) expect(normalizeWorkspaceSettings({ mouseScheme: scheme }).mouseScheme).toBe(scheme);
    expect(normalizeWorkspaceSettings({ mouseScheme: "constructor" }).mouseScheme).toBe("layerling");
  });
});
