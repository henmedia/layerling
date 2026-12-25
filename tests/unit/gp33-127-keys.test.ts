// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VaseDrawingWindow } from "@/components/workplane/VaseDrawingWindow";
import { detailSnapshot } from "@/lib/detailLevel";
import { blocksToolEnter } from "@/lib/editorKeyTargets";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { setShapeAxisKeyHeld, shapeAxisKeyHeld, useShapeAxisKey } from "@/lib/shapeAxisKey";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { useDetailPeekKey } from "@/lib/useDetailLevel";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(SVGElement.prototype as unknown as { getScreenCTM: () => null }).getScreenCTM ??= () => null;

const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Enter while a tool is open", () => {
  it("opens the guide from the question mark and folds a section instead of applying the tool", () => {
    document.body.innerHTML = '<a href="/guide/" id="link"><svg><path id="icon"/></svg></a><details><summary id="fold">More</summary></details><a id="bare">x</a>';
    expect(blocksToolEnter(document.getElementById("link"))).toBe(true);
    expect(blocksToolEnter(document.getElementById("fold"))).toBe(true);
    // An anchor without an address has no Enter of its own.
    expect(blocksToolEnter(document.getElementById("bare"))).toBe(false);
  });

  it("applies the split and the edge tool once, not again while the key that opened them is still down", () => {
    const enters = [...editor.matchAll(/event\.key === "Enter" && (!event\.repeat)?/g)].map((match) => match[1]);
    expect(enters.length).toBeGreaterThanOrEqual(2);
    expect(enters.every(Boolean)).toBe(true);
  });
});

describe("the vase's drawing window", () => {
  it("keeps the keys that would change the design behind it, and leaves them to its own fields", () => {
    const shape = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "vase")!, { x: 0, z: 0 }) as WorkplaneShape;
    const onClose = vi.fn();
    const heard: string[] = [];
    const onWindow = (event: KeyboardEvent) => heard.push(`${event.shiftKey ? "Shift+" : ""}${event.key}`);
    const root = createRoot(document.body.appendChild(document.createElement("div")));
    act(() => root.render(createElement(VaseDrawingWindow, { shape: { ...shape, id: "vase-1" }, disabled: false, onUpdate: () => {}, onClose })));
    window.addEventListener("keydown", onWindow);
    try {
      const panel = document.querySelector<HTMLElement>(".vase-drawing-window")!;
      const press = (key: string, more: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more });
        act(() => { panel.dispatchEvent(event); });
        return event;
      };
      for (const key of ["a", "c", "d", "g", "v", "x", "Delete"]) {
        // Kept, but not taken from the browser: copying and pasting in a field goes on.
        expect(press(key, { ctrlKey: true }).defaultPrevented).toBe(false);
        press(key, { metaKey: true });
      }
      expect(heard).toEqual([]);
      press("s", { ctrlKey: true });
      press("z", { ctrlKey: true });
      press("Z", { ctrlKey: true, shiftKey: true });
      press("y", { metaKey: true });
      press("k", { ctrlKey: true });
      expect(heard).toEqual(["s", "z", "Shift+Z", "y", "k"]);
      // The Escape that ends an input method's word is not this window's.
      press("Escape", { isComposing: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(escapeWasHandled(press("Escape"))).toBe(true);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(heard).toHaveLength(5);
    } finally {
      window.removeEventListener("keydown", onWindow);
      act(() => root.unmount());
    }
  });
});

describe("J and V held", () => {
  function Probe() {
    useShapeAxisKey();
    useDetailPeekKey("editor");
    return null;
  }
  const press = (type: "keydown" | "keyup", key: string) => act(() => {
    document.body.dispatchEvent(new KeyboardEvent(type, { key, code: `Key${key.toUpperCase()}`, bubbles: true, cancelable: true }));
  });
  const held = () => [shapeAxisKeyHeld(), detailSnapshot("editor").peeking];

  it("do nothing behind an open dialog or the start page, and let go as ever", () => {
    const stage = document.body.appendChild(document.createElement("div"));
    stage.className = "editor-stage active";
    const root = createRoot(stage.appendChild(document.createElement("div")));
    act(() => root.render(createElement(Probe)));
    try {
      press("keydown", "j");
      press("keydown", "v");
      expect(held()).toEqual([true, true]);
      // A dialog that opens meanwhile does not leave them down.
      const dialog = document.body.appendChild(document.createElement("div"));
      dialog.setAttribute("aria-modal", "true");
      press("keyup", "j");
      press("keyup", "v");
      expect(held()).toEqual([false, false]);
      press("keydown", "j");
      press("keydown", "v");
      expect(held()).toEqual([false, false]);
      press("keyup", "j");
      press("keyup", "v");
      dialog.remove();
      stage.classList.remove("active");
      press("keydown", "j");
      press("keydown", "v");
      expect(held()).toEqual([false, false]);
      press("keyup", "j");
      press("keyup", "v");
      stage.classList.add("active");
      // The presentation keeps the view's own keys.
      document.documentElement.setAttribute("data-view-mode", "presentation");
      press("keydown", "v");
      expect(held()[1]).toBe(true);
      press("keyup", "v");
    } finally {
      document.documentElement.removeAttribute("data-view-mode");
      setShapeAxisKeyHeld(false);
      act(() => root.unmount());
    }
  });
});

describe("the layer view's buttons", () => {
  it("name their keys as the keyboard of the language does", () => {
    const panel = readFileSync("apps/web/src/components/workplane/LayerCheckPanel.tsx", "utf8");
    expect(panel).toContain('comboLabel("Shift+N")');
    expect(panel).not.toContain("⇧");
  });
});
