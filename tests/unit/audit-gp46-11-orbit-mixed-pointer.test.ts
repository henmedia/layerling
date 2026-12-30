// @vitest-environment jsdom
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { guardOrbitCameraDrags } from "@/lib/cameraMouseButtons";

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
    }
  };
  const proto = Element.prototype as unknown as Record<string, unknown>;
  proto.setPointerCapture ??= () => undefined;
  proto.releasePointerCapture ??= () => undefined;
  proto.hasPointerCapture ??= () => false;
});

function pointerEvent(type: string, init: PointerEventInit & { pageX?: number; pageY?: number }) {
  const ev = new PointerEvent(type, { bubbles: true, cancelable: true, ...init });
  if (init.pageX !== undefined) Object.defineProperty(ev, "pageX", { value: init.pageX, configurable: true });
  if (init.pageY !== undefined) Object.defineProperty(ev, "pageY", { value: init.pageY, configurable: true });
  return ev;
}

describe("Audit gp46-11: OrbitControls mixed touch and mouse/pen pointers", () => {
  const cleanups: Array<() => void> = [];
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
  });

  function setup() {
    const canvas = document.createElement("canvas");
    canvas.setPointerCapture = () => undefined;
    canvas.releasePointerCapture = () => undefined;
    canvas.hasPointerCapture = () => false;
    document.body.appendChild(canvas);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(100, 100, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.mouseButtons = { LEFT: null as unknown as THREE.MOUSE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
    const guard = guardOrbitCameraDrags(controls, canvas);
    cleanups.push(() => {
      guard.dispose();
      controls.dispose();
      canvas.remove();
    });
    return { canvas, controls };
  }

  it("does not throw when a mouse right-press overlaps a touch drag and touch ends first", () => {
    const { canvas } = setup();
    const errors: unknown[] = [];
    const onError = (ev: ErrorEvent) => {
      errors.push(ev.error ?? ev.message);
      ev.preventDefault();
    };
    window.addEventListener("error", onError);
    cleanups.push(() => window.removeEventListener("error", onError));

    canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 10, pointerType: "touch", button: 0, buttons: 1, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
    canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, pointerType: "mouse", button: 2, buttons: 2, clientX: 120, clientY: 90, pageX: 120, pageY: 90 }));
    document.dispatchEvent(pointerEvent("pointerup", { pointerId: 10, pointerType: "touch", button: 0, buttons: 0, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
    document.dispatchEvent(pointerEvent("pointerup", { pointerId: 1, pointerType: "mouse", button: 2, buttons: 0, clientX: 120, clientY: 90, pageX: 120, pageY: 90 }));

    expect(errors).toEqual([]);
  });

  it("does not throw when a touch press overlaps a mouse right-drag and touch ends first", () => {
    const { canvas } = setup();
    const errors: unknown[] = [];
    const onError = (ev: ErrorEvent) => {
      errors.push(ev.error ?? ev.message);
      ev.preventDefault();
    };
    window.addEventListener("error", onError);
    cleanups.push(() => window.removeEventListener("error", onError));

    canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, pointerType: "mouse", button: 2, buttons: 2, clientX: 120, clientY: 90, pageX: 120, pageY: 90 }));
    canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 11, pointerType: "touch", button: 0, buttons: 1, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
    document.dispatchEvent(pointerEvent("pointerup", { pointerId: 11, pointerType: "touch", button: 0, buttons: 0, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
    document.dispatchEvent(pointerEvent("pointerup", { pointerId: 1, pointerType: "mouse", button: 2, buttons: 0, clientX: 120, clientY: 90, pageX: 120, pageY: 90 }));

    expect(errors).toEqual([]);
  });

  it("still allows normal two-finger touch gestures without interference", () => {
    const { canvas, controls } = setup();
    const internal = controls as unknown as { _pointers: number[] };
    canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 20, pointerType: "touch", button: 0, buttons: 1, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
    canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 21, pointerType: "touch", button: 0, buttons: 1, clientX: 150, clientY: 50, pageX: 150, pageY: 50 }));
    expect(internal._pointers).toEqual([20, 21]);
    document.dispatchEvent(pointerEvent("pointerup", { pointerId: 21, pointerType: "touch", button: 0, buttons: 0, clientX: 150, clientY: 50, pageX: 150, pageY: 50 }));
    expect(internal._pointers).toEqual([20]);
    document.dispatchEvent(pointerEvent("pointerup", { pointerId: 20, pointerType: "touch", button: 0, buttons: 0, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
    expect(internal._pointers).toEqual([]);
  });

  it("lets the mouse turn the view again after a finger whose end never came", () => {
    for (const how of ["blur", "next finger"] as const) {
      const { canvas, controls } = setup();
      canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 10, pointerType: "touch", isPrimary: true, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
      if (how === "blur") {
        window.dispatchEvent(new Event("blur"));
      } else {
        canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 11, pointerType: "touch", isPrimary: true, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
        document.dispatchEvent(pointerEvent("pointerup", { pointerId: 11, pointerType: "touch", isPrimary: true, clientX: 50, clientY: 50, pageX: 50, pageY: 50 }));
      }
      const orbit = controls as unknown as { _pointers: number[]; state: number };
      expect(orbit._pointers, how).toEqual([]);
      expect(orbit.state, how).toBe(-1);
      canvas.dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, pointerType: "mouse", button: 2, buttons: 2, clientX: 50, clientY: 50 }));
      expect(orbit._pointers, how).toEqual([1]);
    }
  });
});
