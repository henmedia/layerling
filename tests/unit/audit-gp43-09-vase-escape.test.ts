// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { VaseDrawingWindow } from "@/components/workplane/VaseDrawingWindow";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { dropVases, finishVases } from "@/lib/vaseDraft";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { vaseShapePatch } from "@/lib/vaseShape";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
(globalThis as { DOMPoint?: unknown }).DOMPoint = class {
  constructor(public x: number, public y: number) {}
  matrixTransform() { return { x: this.x, y: -this.y }; }
};

afterEach(() => {
  dropVases(true);
  finishVases(undefined, true);
  document.body.replaceChildren();
});

describe("Audit gp43-09: Escape exits vase point tool from anywhere inside VaseDrawingWindow", () => {
  it("turns off Add or Remove Points on first Escape even when focus is on the dialog shell or tabs, then closes on second Escape", () => {
    const vaseAsset = toolbarShapeAssets.find((asset) => asset.kind === "vase")!;
    let shape: WorkplaneShape = {
      ...makeShapeFromAsset(vaseAsset, { x: 0, z: 0, elevation: 0 }),
      id: "vase-gp43-09-esc",
      ...vaseShapePatch({ width: 80, depth: 80, height: 120 }, normalizeVaseSettings({ profile: "gezeichnet" })),
      height: 120,
    };
    let closed = false;
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => {
      root.render(createElement(VaseDrawingWindow, {
        shape,
        disabled: false,
        onUpdate: (patch) => { shape = { ...shape, ...patch }; },
        onClose: () => { closed = true; },
      }));
    });

    const panel = document.querySelector<HTMLElement>(".vase-drawing-window")!;
    const toolBtn = [...panel.querySelectorAll<HTMLButtonElement>(".vz-group button")]
      .find((button) => button.getAttribute("aria-pressed") === "false" && !button.disabled)!;
    expect(toolBtn).toBeTruthy();

    act(() => { toolBtn.click(); });
    expect(toolBtn.getAttribute("aria-pressed")).toBe("true");

    // Move focus out of .vz onto a tab button (still inside the drawing window).
    const tabBtn = panel.querySelector<HTMLButtonElement>(".vase-drawing-tabs button")!;
    act(() => {
      tabBtn.focus();
      tabBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(closed).toBe(false);
    expect(toolBtn.getAttribute("aria-pressed")).toBe("false");

    // Re-activate tool and press Escape while focus is on the dialog container itself.
    act(() => { toolBtn.click(); });
    expect(toolBtn.getAttribute("aria-pressed")).toBe("true");
    act(() => {
      panel.focus();
      panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(closed).toBe(false);
    expect(toolBtn.getAttribute("aria-pressed")).toBe("false");

    // With the snap menu open and a tool in hand, Escape closes the menu first and leaves the tool.
    act(() => { toolBtn.click(); });
    const snapBtn = panel.querySelector<HTMLButtonElement>(".snap-row button")!;
    act(() => { snapBtn.click(); });
    expect(document.querySelector(".snap-menu")).not.toBeNull();
    const escapeOnSnap = () => act(() => { snapBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    escapeOnSnap();
    expect(document.querySelector(".snap-menu")).toBeNull();
    expect([toolBtn.getAttribute("aria-pressed"), closed]).toEqual(["true", false]);
    escapeOnSnap();
    expect([toolBtn.getAttribute("aria-pressed"), closed]).toEqual(["false", false]);

    // Next Escape closes the window now that no tool is active.
    act(() => {
      panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(closed).toBe(true);

    act(() => { root.unmount(); });
    host.remove();
  });
});
