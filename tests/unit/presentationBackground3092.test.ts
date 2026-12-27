// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewModeExit } from "@/components/workplane/ViewModeExit";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { openTurnPictures } from "@/components/workplane/turnPictures";
import { setOwnBackground } from "@/components/workplane/viewportScene";
import { applySettingsFile, browserSettingsFile } from "@/lib/applySettingsFile";
import {
  getPresentationBackground,
  normalizePresentationBackground,
  PRESENTATION_BACKGROUND_STORAGE_KEY,
  setPresentationBackground,
  subscribeToPresentationBackground,
} from "@/lib/presentationBackground";
import type { TurnSaving } from "@/lib/useTurnRecording";
import { parseSettingsFile, settingsFileText } from "@/lib/settingsFile";

/* Discussion #3092: a background of its own for the presentation, which the editor does not take over. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  setPresentationBackground("");
  window.localStorage.clear();
});

describe("the presentation's background", () => {
  it("reads colours and the editor's own, and nothing else", () => {
    expect(normalizePresentationBackground(" #8A949C ")).toBe("#8a949c");
    expect(normalizePresentationBackground("#8a9")).toBe("#88aa99");
    expect(normalizePresentationBackground("")).toBe("");
    for (const wrong of ["grey", "#12345", "#1234567", "8a949c", null, 5, undefined]) expect(normalizePresentationBackground(wrong)).toBeNull();
  });

  it("is kept in the browser, told to its readers, and taken back", () => {
    const told = vi.fn();
    cleanups.push(subscribeToPresentationBackground(told));
    setPresentationBackground("#8A949C");
    expect(getPresentationBackground()).toBe("#8a949c");
    expect(window.localStorage.getItem(PRESENTATION_BACKGROUND_STORAGE_KEY)).toBe("#8a949c");
    setPresentationBackground("#8a949c");
    setPresentationBackground("no colour");
    expect(told).toHaveBeenCalledTimes(1);
    setPresentationBackground("");
    expect(window.localStorage.getItem(PRESENTATION_BACKGROUND_STORAGE_KEY)).toBeNull();
    expect(told).toHaveBeenCalledTimes(2);
  });

  it("follows another tab", () => {
    const told = vi.fn();
    cleanups.push(subscribeToPresentationBackground(told));
    expect(getPresentationBackground()).toBe("");
    window.localStorage.setItem(PRESENTATION_BACKGROUND_STORAGE_KEY, "#3a3f44");
    window.dispatchEvent(new StorageEvent("storage", { key: PRESENTATION_BACKGROUND_STORAGE_KEY, newValue: "#3a3f44" }));
    expect(getPresentationBackground()).toBe("#3a3f44");
    expect(told).toHaveBeenCalledTimes(1);
    // Also with no presentation on, when nobody listens.
    cleanups.pop()!();
    window.localStorage.setItem(PRESENTATION_BACKGROUND_STORAGE_KEY, "#ffffff");
    window.dispatchEvent(new StorageEvent("storage", { key: PRESENTATION_BACKGROUND_STORAGE_KEY, newValue: "#ffffff" }));
    expect(getPresentationBackground()).toBe("#ffffff");
    expect(told).toHaveBeenCalledTimes(1);
  });

  it("goes along in the settings file; a file from before leaves this browser's", () => {
    setPresentationBackground("#9db7cf");
    const file = parseSettingsFile(settingsFileText(browserSettingsFile()))!;
    expect(file.browser.presentationBackground).toBe("#9db7cf");
    setPresentationBackground("#000000");
    const older = { ...file, browser: { ...file.browser } };
    delete older.browser.presentationBackground;
    applySettingsFile(parseSettingsFile(settingsFileText(older))!);
    expect(getPresentationBackground()).toBe("#000000");
    applySettingsFile(file);
    expect(getPresentationBackground()).toBe("#9db7cf");
    const wrong = JSON.parse(settingsFileText(file));
    wrong.browser.presentationBackground = "url(x)";
    expect(parseSettingsFile(JSON.stringify(wrong))!.browser).not.toHaveProperty("presentationBackground");
  });
});

describe("the view", () => {
  const hex = (state: ThreeState) => `#${(state.scene.background as THREE.Color).getHexString()}`;

  it("shows the presentation's colour and gives the editor's back", () => {
    const state = { scene: new THREE.Scene(), editorBackground: "#f8fbfc", needsRender: false } as unknown as ThreeState;
    state.scene.background = new THREE.Color("#f8fbfc");
    setOwnBackground(state, "#3a3f44");
    expect(hex(state)).toBe("#3a3f44");
    expect(state.needsRender).toBe(true);
    // The theme changed meanwhile: the editor's new background comes back, not the old one.
    state.editorBackground = "#141210";
    setOwnBackground(state, "");
    expect(hex(state)).toBe("#141210");
    setOwnBackground(null, "#ffffff");
  });

  it("keeps one background through a whole film", () => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 400 });
    Object.defineProperty(canvas, "clientHeight", { value: 300 });
    const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: () => {},
    } as never);
    cleanups.push(() => context.mockRestore());
    const scene = new THREE.Scene();
    const layer = () => { const group = new THREE.Group(); scene.add(group); return group; };
    const camera = new THREE.PerspectiveCamera(45, 4 / 3, 0.1, 1000);
    camera.position.set(100, 100, 100);
    const head = new THREE.DirectionalLight();
    camera.add(head, head.target);
    const shapeLayer = layer();
    const body = new THREE.Group();
    body.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshStandardMaterial()));
    shapeLayer.add(body);
    const drawn: string[] = [];
    const state = {
      scene, camera, shapeLayer, editorBackground: "#ffffff", needsRender: false, sectionPlane: null,
      controls: { target: new THREE.Vector3() }, lights: { head }, raycaster: new THREE.Raycaster(),
      shapeRecords: new Map([["a", { shape: { id: "a", kind: "box", hole: false, hidden: false }, object: body, selected: false }]]),
      renderer: {
        domElement: canvas, clippingPlanes: [], getContext: () => ({ isContextLost: () => false }), getRenderTarget: () => null, setRenderTarget: () => {},
        getSize: (size: THREE.Vector2) => size.set(400, 300), readRenderTargetPixels: () => {},
        render: (shown: THREE.Scene) => { drawn.push(`#${(shown.background as THREE.Color).getHexString()}`); },
      },
      workplaneLayer: layer(), workplanePreviewLayer: layer(), flushHatchLayer: layer(), helperLayer: layer(), splitLayer: layer(), transformGuideLayer: layer(),
      moveDimensionLayer: layer(), originDimensionLayer: layer(), cornerRulerLayer: layer(), modifierLayer: layer(), sectionPlaneHelper: layer(),
    } as unknown as ThreeState;
    scene.background = new THREE.Color("#ffffff");
    setOwnBackground(state, "#8a949c");
    const film = openTurnPictures(state, 640)!;
    film.draw(0);
    setOwnBackground(state, "#000000");
    film.draw(90);
    expect(drawn).toEqual(["#8a949c", "#8a949c"]);
    expect(hex(state)).toBe("#000000");
    film.close();
  });
});

describe("the button \"Background\"", () => {
  function show(sketch = false) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    function Bar() {
      const [open, setOpen] = useState(false);
      const [menuOpen, setMenuOpen] = useState(false);
      const saving = { state: { phase: "idle" }, menuOpen, setMenuOpen, videoKind: "mp4", save: async () => {}, cancel: () => {}, escape: () => false } as unknown as TurnSaving;
      return createElement(ViewModeExit, { mode: "presentation", onLeave: () => {}, turntable: false, onTurntable: sketch ? undefined : () => {}, saving, backgroundOpen: open, onBackgroundOpenChange: setOpen });
    }
    act(() => root.render(createElement(Bar)));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const button = () => host.querySelector<HTMLButtonElement>(".view-mode-background > button")!;
    return { host, button, dialog: () => host.querySelector<HTMLElement>("[role=dialog]") };
  }
  const press = (target: Element, key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    act(() => { target.dispatchEvent(event); });
    return event;
  };

  it("sets a ready colour and takes it back", () => {
    const { button, dialog } = show();
    act(() => button().click());
    const own = dialog()!.querySelector<HTMLButtonElement>(".view-mode-background-editor")!;
    expect(own.getAttribute("aria-pressed")).toBe("true");
    act(() => dialog()!.querySelectorAll<HTMLButtonElement>(".workspace-color-presets button")[2].click());
    expect(getPresentationBackground()).toBe("#8a949c");
    expect(own.getAttribute("aria-pressed")).toBe("false");
    act(() => own.click());
    expect(getPresentationBackground()).toBe("");
  });

  it("leaves a hex value as it is typed", () => {
    const { button, dialog } = show();
    act(() => button().click());
    const field = dialog()!.querySelector<HTMLInputElement>("input")!;
    const type = (text: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    type("#8a9");
    expect(field.value).toBe("#8a9");
    expect(getPresentationBackground()).toBe("#88aa99");
    type("#8a949c");
    expect(field.value).toBe("#8a949c");
    expect(getPresentationBackground()).toBe("#8a949c");
  });

  it("closes by Esc in its field and by a press beside it, and keeps the arrow keys from the view", () => {
    const outside = vi.fn();
    window.addEventListener("keydown", outside);
    cleanups.push(() => window.removeEventListener("keydown", outside));
    const { host, button, dialog } = show();
    act(() => button().click());
    expect(host.querySelector(".view-mode-exit")!.className).not.toContain("resting");
    expect(press(dialog()!.querySelector("button")!, "ArrowLeft").defaultPrevented).toBe(true);
    expect(press(dialog()!.querySelector("input")!, "ArrowLeft").defaultPrevented).toBe(false);
    const back = new KeyboardEvent("keydown", { key: "ArrowLeft", altKey: true, bubbles: true, cancelable: true });
    act(() => { dialog()!.querySelector("input")!.dispatchEvent(back); });
    expect(back.defaultPrevented).toBe(true);
    press(dialog()!.querySelector("input")!, "Escape");
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(outside).not.toHaveBeenCalled();
    act(() => button().click());
    act(() => { document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(dialog()).toBeNull();
  });

  it("never stands open together with Save, by the keys either", () => {
    const { host, button, dialog } = show();
    const save = () => host.querySelector<HTMLButtonElement>(".view-mode-save > button")!;
    const menu = () => host.querySelector("[role=menu]");
    act(() => button().click());
    act(() => save().click());
    expect([Boolean(dialog()), Boolean(menu())]).toEqual([false, true]);
    act(() => button().click());
    expect([Boolean(dialog()), Boolean(menu())]).toEqual([true, false]);
  });

  it("stays away in a sketch, which lies on a sheet with a colour of its own", () => {
    expect(show(true).button()).toBeNull();
  });
});
