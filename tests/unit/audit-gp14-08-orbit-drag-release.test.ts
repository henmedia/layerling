// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { describe, expect, it } from "vitest";
import { cameraButtonsFor, guardOrbitCameraDrags, installDragZoom, leftButtonCameraAction } from "@/lib/cameraMouseButtons";
import type { MouseScheme } from "@/types/layerling";

class FakePointerEvent extends MouseEvent {
  readonly pointerId: number;
  readonly pointerType: string;
  readonly isPrimary: boolean;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? "mouse";
    this.isPrimary = init.isPrimary ?? true;
  }
}

function makeOrbitCanvas() {
  if (typeof window.PointerEvent === "undefined") {
    Object.defineProperty(window, "PointerEvent", { value: FakePointerEvent, configurable: true });
  }
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: 800 });
  Object.defineProperty(canvas, "clientHeight", { value: 600 });
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) });
  const captured = new Set<number>();
  canvas.setPointerCapture = (id: number) => { captured.add(id); };
  canvas.releasePointerCapture = (id: number) => { captured.delete(id); };
  canvas.hasPointerCapture = (id: number) => captured.has(id);
  document.body.appendChild(canvas);

  const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 6000);
  camera.position.set(0, 100, 200);
  const controls = new OrbitControls(camera, canvas);
  installDragZoom(controls);
  controls.enableDamping = false;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  controls.update();

  return {
    canvas,
    controls,
    cleanup() {
      controls.dispose();
      canvas.remove();
    },
  };
}

function pointer(type: string, init: PointerEventInit) {
  return new (window.PointerEvent ?? FakePointerEvent)(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, ...init });
}

describe("full mouse scheme x modifier x button table (#469)", () => {
  type Mod = { shiftKey?: boolean; ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean };
  const mods: Array<[string, Mod]> = [
    ["none", {}],
    ["Shift", { shiftKey: true }],
    ["Ctrl", { ctrlKey: true }],
    ["Alt", { altKey: true }],
    ["Meta", { metaKey: true }],
    ["Ctrl+Shift", { ctrlKey: true, shiftKey: true }],
  ];

  function actionFor(scheme: MouseScheme, button: number, mod: Mod, mac = false) {
    const { controls, cleanup } = makeOrbitCanvas();
    try {
      const ev = { button, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...mod };
      controls.mouseButtons.LEFT = leftButtonCameraAction(ev, mac);
      Object.assign(controls.mouseButtons, cameraButtonsFor(scheme, ev));
      const before = { dist: controls.getDistance(), turn: controls.getAzimuthalAngle(), target: controls.target.clone() };
      const orbit = controls as unknown as { _onMouseDown: (e: object) => void; _onMouseMove: (e: object) => void };
      orbit._onMouseDown({ ...ev, clientX: 400, clientY: 300 });
      orbit._onMouseMove({ ...ev, clientX: 460, clientY: 240 });
      if (Math.abs(controls.getAzimuthalAngle() - before.turn) > 1e-3) return "rotate";
      if (Math.abs(controls.getDistance() - before.dist) > 1e-3) return "zoom";
      if (controls.target.distanceTo(before.target) > 1e-3) return "pan";
      return "none";
    } finally {
      cleanup();
    }
  }

  it("matches the documented Fusion, SolidWorks, layerling, and slicer actions across all modifiers", () => {
    const expectedMiddle: Record<MouseScheme, Record<string, string>> = {
      layerling: { none: "pan", Shift: "rotate", Ctrl: "rotate", Alt: "pan", Meta: "rotate", "Ctrl+Shift": "rotate" },
      fusion: { none: "pan", Shift: "rotate", Ctrl: "rotate", Alt: "pan", Meta: "rotate", "Ctrl+Shift": "zoom" },
      solidworks: { none: "rotate", Shift: "zoom", Ctrl: "pan", Alt: "rotate", Meta: "pan", "Ctrl+Shift": "pan" },
      slicer: { none: "pan", Shift: "rotate", Ctrl: "rotate", Alt: "pan", Meta: "rotate", "Ctrl+Shift": "rotate" },
    };
    const expectedRight: Record<MouseScheme, Record<string, string>> = {
      layerling: { none: "rotate", Shift: "pan", Ctrl: "pan", Alt: "rotate", Meta: "pan", "Ctrl+Shift": "pan" },
      fusion: { none: "rotate", Shift: "pan", Ctrl: "pan", Alt: "rotate", Meta: "pan", "Ctrl+Shift": "pan" },
      solidworks: { none: "rotate", Shift: "pan", Ctrl: "pan", Alt: "rotate", Meta: "pan", "Ctrl+Shift": "pan" },
      slicer: { none: "pan", Shift: "rotate", Ctrl: "rotate", Alt: "pan", Meta: "rotate", "Ctrl+Shift": "rotate" },
    };

    for (const scheme of ["layerling", "fusion", "solidworks", "slicer"] as const) {
      for (const [label, mod] of mods) {
        expect(actionFor(scheme, 1, mod), `${scheme} middle+${label}`).toBe(expectedMiddle[scheme][label]);
        expect(actionFor(scheme, 2, mod), `${scheme} right+${label}`).toBe(expectedRight[scheme][label]);
      }
    }
  });
});

describe("guardOrbitCameraDrags ends stuck OrbitControls drags cleanly", () => {
  it.each(["lostpointercapture", "blur", "pagehide", "move-without-button"] as const)(
    "stops orbiting on the next plain mouse move after %s",
    (trigger) => {
      const { canvas, controls, cleanup } = makeOrbitCanvas();
      controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
      const guard = guardOrbitCameraDrags(controls, canvas);
      try {
        canvas.dispatchEvent(pointer("pointerdown", { button: 2, buttons: 2, clientX: 400, clientY: 300 }));
        document.dispatchEvent(pointer("pointermove", { button: 0, buttons: 2, clientX: 440, clientY: 300 }));
        const afterDrag = controls.getAzimuthalAngle();
        expect(Math.abs(afterDrag)).toBeGreaterThan(1e-3);

        if (trigger === "lostpointercapture") {
          canvas.dispatchEvent(pointer("lostpointercapture", { button: 2, buttons: 0, clientX: 440, clientY: 300 }));
        } else if (trigger === "blur") {
          window.dispatchEvent(new Event("blur"));
        } else if (trigger === "pagehide") {
          window.dispatchEvent(new Event("pagehide"));
        } else {
          window.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 460, clientY: 300 }));
        }

        // Subsequent plain mouse move with no button held must NOT keep orbiting.
        document.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 540, clientY: 300 }));
        expect(controls.getAzimuthalAngle()).toBeCloseTo(afterDrag, 6);
      } finally {
        guard.dispose();
        cleanup();
      }
    },
  );

  it("keeps orbiting when pointerdown and subsequent pointermoves report buttons 0 (Mac trackpad, #2838)", () => {
    const { canvas, controls, cleanup } = makeOrbitCanvas();
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
    const guard = guardOrbitCameraDrags(controls, canvas);
    try {
      canvas.dispatchEvent(pointer("pointerdown", { button: 2, buttons: 0, clientX: 400, clientY: 300 }));
      window.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 440, clientY: 300 }));
      document.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 440, clientY: 300 }));
      const afterFirstMove = controls.getAzimuthalAngle();
      expect(Math.abs(afterFirstMove)).toBeGreaterThan(1e-3);

      // Even after a lostpointercapture with buttons 0 and more buttons-0 moves, the drag continues.
      canvas.dispatchEvent(pointer("lostpointercapture", { button: 2, buttons: 0, clientX: 440, clientY: 300 }));
      window.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 500, clientY: 300 }));
      document.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 500, clientY: 300 }));
      const afterSecondMove = controls.getAzimuthalAngle();
      expect(Math.abs(afterSecondMove - afterFirstMove)).toBeGreaterThan(1e-3);

      // pointerup still ends the drag cleanly.
      document.dispatchEvent(pointer("pointerup", { button: 2, buttons: 0, clientX: 500, clientY: 300 }));
      canvas.dispatchEvent(pointer("pointerup", { button: 2, buttons: 0, clientX: 500, clientY: 300 }));
      document.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 580, clientY: 300 }));
      expect(controls.getAzimuthalAngle()).toBeCloseTo(afterSecondMove, 6);
    } finally {
      guard.dispose();
      cleanup();
    }
  });

  it("still ends a buttons-0 orbit drag on blur", () => {
    const { canvas, controls, cleanup } = makeOrbitCanvas();
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
    const guard = guardOrbitCameraDrags(controls, canvas);
    try {
      canvas.dispatchEvent(pointer("pointerdown", { button: 2, buttons: 0, clientX: 400, clientY: 300 }));
      document.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 440, clientY: 300 }));
      const afterDrag = controls.getAzimuthalAngle();
      expect(Math.abs(afterDrag)).toBeGreaterThan(1e-3);

      window.dispatchEvent(new Event("blur"));
      document.dispatchEvent(pointer("pointermove", { button: 0, buttons: 0, clientX: 520, clientY: 300 }));
      expect(controls.getAzimuthalAngle()).toBeCloseTo(afterDrag, 6);
    } finally {
      guard.dispose();
      cleanup();
    }
  });

  it("is wired into every OrbitControls viewport host", () => {
    const hosts = [
      "apps/web/src/components/workplane/viewportScene.ts",
      "apps/web/src/components/SketchRevolvePreview.tsx",
      "apps/web/src/components/workplane/MeshSimplifyPanel.tsx",
      "apps/web/src/components/workplane/SecondViewWindow.tsx",
    ];
    for (const rel of hosts) {
      const source = readFileSync(resolve(process.cwd(), rel), "utf8");
      expect(source, rel).toContain("guardOrbitCameraDrags(");
    }
  });
});
