// @vitest-environment jsdom
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InteractiveHelp, helpKeyAction } from "@/components/InteractiveHelp";
import { FocusModeBar } from "@/components/workplane/FocusModeBar";
import { LISTED_SHORTCUTS, ShortcutsModal } from "@/components/workplane/ShortcutsModal";
import { orthographicZoomRange } from "@/components/workplane/cameraRig";
import { useSpaceMouse, type HidDevice } from "@/components/workplane/useSpaceMouse";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import {
  customShortcutRecording,
  expandShortcutCombo,
  forgetCustomShortcutsCache,
  isAssignableCombo,
  normalizeCustomShortcuts,
  setCustomShortcutCommandSource,
  type RunnableCommand,
} from "@/lib/customShortcuts";
import { moveCameraBySpaceMouse, SPACE_MOUSE_NO_INVERT, SPACE_MOUSE_REST } from "@/lib/spaceMouse";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const repo = join(__dirname, "..", "..");
const source = (path: string) => readFileSync(join(repo, "apps", "web", "src", path), "utf8");

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const mount = (element: ReturnType<typeof createElement>) => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
};
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  document.querySelectorAll("[aria-modal]").forEach((element) => element.remove());
});

describe("#11 Interactive Help", () => {
  const key = (key: string, init: Partial<KeyboardEvent> = {}, target: EventTarget | null = document.body) =>
    helpKeyAction({ key, code: init.code ?? "", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, target, ...init });

  it("holds the Ctrl and Alt keys that change the design, and keeps the browser's own use of the editor's", () => {
    expect(key("d", { code: "KeyD", ctrlKey: true })).toEqual({ action: "hold", quiet: true });
    expect(key("z", { code: "KeyZ", ctrlKey: true })).toEqual({ action: "hold", quiet: true });
    expect(key("g", { code: "KeyG", metaKey: true })).toEqual({ action: "hold", quiet: true });
    expect(key("x", { code: "KeyX", altKey: true }).action).toBe("hold");
    expect(key("Delete").action).toBe("hold");
  });

  it("lets save, copy, the command search, focus mode and the keys that move the focus go on", () => {
    for (const [name, init] of [["s", { code: "KeyS", ctrlKey: true }], ["c", { code: "KeyC", ctrlKey: true }], ["k", { code: "KeyK", ctrlKey: true }], ["F", { code: "KeyF", ctrlKey: true, shiftKey: true }]] as const) {
      expect(key(name, init).action).toBe("pass");
    }
    expect(key("Tab").action).toBe("pass");
    expect(key("F1", { shiftKey: true }).action).toBe("pass");
    expect(key("Escape").action).toBe("exit");
  });

  it("leaves a text field's own Ctrl keys to the field", () => {
    const input = document.createElement("input");
    expect(key("a", { code: "KeyA", ctrlKey: true }, input)).toEqual({ action: "hold", quiet: false });
  });

  it("lets an open dialog be used while it is on, and explains again once it is closed", () => {
    mount(createElement(InteractiveHelp, { onExit: () => {} }));
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    const button = document.createElement("button");
    const clicked = vi.fn();
    button.addEventListener("click", clicked);
    dialog.appendChild(button);
    document.body.appendChild(dialog);
    act(() => button.click());
    expect(clicked).toHaveBeenCalledTimes(1);
    const down = new PointerEvent("pointerdown", { bubbles: true, cancelable: true });
    button.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(false);
    // Esc belongs to the dialog first.
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    button.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(false);

    dialog.remove();
    const plain = document.createElement("button");
    const plainClicked = vi.fn();
    plain.addEventListener("click", plainClicked);
    document.body.appendChild(plain);
    act(() => plain.click());
    expect(plainClicked).not.toHaveBeenCalled();
    plain.remove();
  });

  it("explains the focus bar's buttons; only its way back still works", () => {
    mount(createElement(FocusModeBar, {
      toolbarMode: "geometry",
      sketchDisabled: false,
      onSelectMode: () => {},
      homeDisabled: false,
      onSearch: () => {},
      onSettings: () => {},
      onLeave: () => {},
      showSearch: true,
    }));
    const bar = host!.querySelector(".focus-mode-bar")!;
    expect(bar.hasAttribute("data-help-exempt")).toBe(false);
    expect([...bar.querySelectorAll("[data-help-exempt]")].map((element) => element.className)).toEqual(["action-icon-button focus-mode-leave"]);
  });

  it("keeps the keys of your own from running while it is on", () => {
    expect(source("components/workplane/SecondaryToolbar.tsx")).toMatch(/blocked: splitActiveRef\.current \|\| interactiveHelpActiveRef\.current \|\| Boolean\(interactionActiveRefRef\.current\?\.current\)/);
  });
});

describe("#12 keys of your own", () => {
  beforeEach(() => {
    window.localStorage.clear();
    forgetCustomShortcutsCache();
  });

  it("an imported key the editor or the browser has is left out, the others come in", () => {
    const imported = normalizeCustomShortcuts({
      save: { combo: "Ctrl+S", label: "a" },
      undo: { combo: "Ctrl+Z", label: "b" },
      frame: { combo: "F", label: "c" },
      one: { combo: "1", label: "d" },
      reload: { combo: "F5", label: "e" },
      "center-workplane": { combo: "Shift+C", label: "Center" },
      "shapes-panel": { combo: "G", label: "Shapes" },
    });
    expect(imported).toEqual({
      "center-workplane": { combo: "Shift+C", label: "Center" },
      "shapes-panel": { combo: "G", label: "Shapes" },
    });
  });

  it("an imported key is refused wherever recording would refuse it, the shortcut list's own keys too", () => {
    const listed = [...new Set(LISTED_SHORTCUTS.flatMap((line) => line.combos.flatMap(expandShortcutCombo)).filter(isAssignableCombo))];
    expect(listed).toEqual(expect.arrayContaining(["Alt+X", "Ctrl+Shift+F", "Ctrl+S"]));
    const imported = normalizeCustomShortcuts(Object.fromEntries(listed.map((combo, index) => [`command-${index}`, { combo, label: combo }])));
    expect(imported).toEqual({});
  });

  it("stops waiting for a key when the focus goes to the window's search, and leaves the focus there", () => {
    const commands = (): (RunnableCommand & { group: string })[] => [
      { id: "center-workplane", label: "Center on workplane", group: "Arrange", enabled: true, run: () => {} },
    ];
    setCustomShortcutCommandSource(commands);
    // jsdom has no window that is in front; a browser in front has.
    const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
    const onClose = vi.fn();
    mount(createElement(ShortcutsModal, { sketchMode: false, onClose }));
    act(() => host!.querySelector<HTMLButtonElement>(".shortcuts-custom-add")!.click());
    const find = host!.querySelector<HTMLInputElement>(".shortcuts-custom-find input")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(find, "center");
      find.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => host!.querySelector<HTMLButtonElement>(".shortcuts-custom-results button")!.click());
    const record = host!.querySelector<HTMLDivElement>(".shortcuts-custom-record")!;
    expect(document.activeElement).toBe(record);
    expect(customShortcutRecording()).toBe(true);
    // Cancel inside the field leaves it waiting.
    act(() => host!.querySelector<HTMLButtonElement>(".shortcuts-custom-cancel")!.focus());
    expect(customShortcutRecording()).toBe(true);
    act(() => record.focus());
    const search = [...host!.querySelectorAll<HTMLInputElement>(".shortcuts-search-input")].find((input) => !input.closest(".shortcuts-custom"))!;
    act(() => search.focus());
    expect(host!.querySelector(".shortcuts-custom-record")).toBeNull();
    expect(customShortcutRecording()).toBe(false);
    expect(document.activeElement).toBe(search);
    setCustomShortcutCommandSource(null);
    hasFocus.mockRestore();
  });
});

describe("#15 the 3D mouse", () => {
  it("zooms the flat view only as far as the wheel may", () => {
    const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, -1000, 1000);
    const range = orthographicZoomRange(camera);
    const target = new THREE.Vector3();
    camera.position.set(0, 0, 100);
    camera.zoom = range.max * 0.99;
    for (let i = 0; i < 50; i += 1) moveCameraBySpaceMouse(camera, target, { ...SPACE_MOUSE_REST, ty: 350 }, 0.05, SPACE_MOUSE_NO_INVERT);
    expect(camera.zoom).toBeCloseTo(range.max);
    camera.zoom = range.min * 1.01;
    for (let i = 0; i < 50; i += 1) moveCameraBySpaceMouse(camera, target, { ...SPACE_MOUSE_REST, ty: -350 }, 0.05, SPACE_MOUSE_NO_INVERT);
    expect(camera.zoom).toBeCloseTo(range.min);
  });

  describe("in the editor", () => {
    let focused = true;
    let frames: FrameRequestCallback[] = [];
    let device: HidDevice;
    let update: ReturnType<typeof vi.fn>;
    let state: ThreeState;
    const Probe = ({ three }: { three: ThreeState }) => {
      useSpaceMouse({ current: three });
      return null;
    };
    const runFrames = (rounds = 3) => {
      for (let round = 0; round < rounds; round += 1) {
        const pending = frames;
        frames = [];
        pending.forEach((callback) => callback(performance.now() + 16 * (round + 1)));
      }
    };
    const push = () => {
      const data = new DataView(new ArrayBuffer(12));
      data.setInt16(2, 300, true);
      device.dispatchEvent(Object.assign(new Event("inputreport"), { reportId: 1, data }));
      runFrames();
    };

    beforeEach(async () => {
      focused = true;
      frames = [];
      update = vi.fn();
      vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
        frames.push(callback);
        return frames.length;
      });
      vi.stubGlobal("cancelAnimationFrame", () => {});
      device = Object.assign(new EventTarget(), { opened: true, productName: "SpaceMouse", collections: [{ usagePage: 1, usage: 8 }], open: async () => {}, close: async () => {} });
      Object.defineProperty(navigator, "hid", { configurable: true, value: Object.assign(new EventTarget(), { getDevices: async () => [device], requestDevice: async () => [device] }) });
      const camera = new THREE.PerspectiveCamera();
      camera.position.set(0, 0, 100);
      state = { camera, controls: { target: new THREE.Vector3(), update, enabled: true }, cameraTurn: null, needsRender: false } as unknown as ThreeState;
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);
      await act(async () => root!.render(createElement(Probe, { three: state })));
    });
    afterEach(() => {
      Reflect.deleteProperty(navigator, "hid");
      Reflect.deleteProperty(navigator, "getGamepads");
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it("moves the view when nothing holds it", () => {
      push();
      expect(update).toHaveBeenCalled();
    });

    it("leaves the view alone while a drag holds it", () => {
      (state.controls as { enabled: boolean }).enabled = false;
      push();
      expect(update).not.toHaveBeenCalled();
    });

    it("leaves the view alone behind a dialog", () => {
      const dialog = document.createElement("div");
      dialog.setAttribute("aria-modal", "true");
      document.body.appendChild(dialog);
      push();
      expect(update).not.toHaveBeenCalled();
      dialog.remove();
    });

    it("lets the 3D mouse move the view live behind the editor settings window unless a blocking dialog sits on top (#2257)", () => {
      const settings = document.createElement("div");
      settings.setAttribute("aria-modal", "true");
      settings.setAttribute("data-allow-spacemouse", "true");
      document.body.appendChild(settings);
      push();
      const callsAfterSettings = update.mock.calls.length;
      expect(callsAfterSettings).toBeGreaterThan(0);

      const confirmDialog = document.createElement("div");
      confirmDialog.setAttribute("aria-modal", "true");
      document.body.appendChild(confirmDialog);
      push();
      expect(update).toHaveBeenCalledTimes(callsAfterSettings);

      confirmDialog.remove();
      settings.remove();
    });
  });

  it("does not ask for the game controller every frame while another program is in front", async () => {
    let focused = false;
    let frames: FrameRequestCallback[] = [];
    vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const pad = { id: "SpaceMouse Compact (Vendor: 256f Product: c635)", connected: true, axes: [0, 0, 0, 0, 0, 0] };
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [pad] });
    const camera = new THREE.PerspectiveCamera();
    const three = { camera, controls: { target: new THREE.Vector3(), update: vi.fn(), enabled: true }, cameraTurn: null, needsRender: false } as unknown as ThreeState;
    const Probe = () => {
      useSpaceMouse({ current: three });
      return null;
    };
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => root!.render(createElement(Probe)));
    expect(frames.length).toBe(1);
    const first = frames;
    frames = [];
    first.forEach((callback) => callback(16));
    // Unfocused: the poll ran once and did not plan the next one.
    expect(frames.length).toBe(0);
    focused = true;
    window.dispatchEvent(new Event("focus"));
    expect(frames.length).toBe(1);
    const second = frames;
    frames = [];
    second.forEach((callback) => callback(32));
    expect(frames.length).toBe(1);
    Reflect.deleteProperty(navigator, "getGamepads");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});
