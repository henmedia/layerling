// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { VaseDrawingWindow } from "@/components/workplane/VaseDrawingWindow";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { dropVases, finishVases, vaseDrawingAsAsked } from "@/lib/vaseDraft";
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

const css = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");

afterEach(() => {
  dropVases(true);
  document.body.replaceChildren();
});

describe("Audit gp39-06: VaseDrawingWindow low/narrow layout and Done/Escape/X close law (Discussion #3113)", () => {
  it("caps min-height to the viewport in wide windows and resets min-height in narrow windows so Done stays visible", () => {
    const baseStart = css.indexOf(".edge-modifier-panel.vase-drawing-window {");
    expect(baseStart).toBeGreaterThan(-1);
    const baseRule = css.slice(baseStart, css.indexOf("}", baseStart) + 1);
    expect(baseRule).toMatch(/min-height:\s*min\(380px,\s*calc\(100dvh\s*-/);
    expect(baseRule).not.toMatch(/min-height:\s*380px;/);

    const narrowStart = css.indexOf("@media (max-width: 900px) {\n  .edge-modifier-panel.vase-drawing-window {");
    expect(narrowStart).toBeGreaterThan(-1);
    const narrowRule = css.slice(narrowStart, css.indexOf("}", narrowStart) + 1);
    expect(narrowRule).toContain("min-width: 0;");
    expect(narrowRule).toContain("min-height: 0;");
  });

  it("keeps an edited vase identical when closed with Done, Escape or X and reopened", () => {
    const vaseAsset = toolbarShapeAssets.find((asset) => asset.kind === "vase")!;
    const initial = normalizeVaseSettings({ profile: "gezeichnet" });
    let shape: WorkplaneShape = {
      ...makeShapeFromAsset(vaseAsset, { x: 0, z: 0, elevation: 0 }),
      id: "vase-gp39-06",
      ...vaseShapePatch({ width: 80, depth: 80, height: 120 }, initial),
      height: 120,
    };

    for (const method of ["done", "escape", "x"] as const) {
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
      const addPoint = [...panel.querySelectorAll<HTMLButtonElement>("button")].find((button) => /add/i.test(button.textContent ?? ""))!;
      const beforeCount = vaseDrawingAsAsked(shape).profilePoints?.length ?? 0;
      act(() => { addPoint.click(); });
      const edited = JSON.stringify(vaseDrawingAsAsked(shape).profilePoints);
      expect(vaseDrawingAsAsked(shape).profilePoints?.length).toBeGreaterThan(beforeCount);

      if (method === "done") {
        act(() => { panel.querySelector<HTMLButtonElement>(".edge-modifier-footer button.primary")!.click(); });
      } else if (method === "x") {
        act(() => { panel.querySelector<HTMLButtonElement>(".panel-header-actions button")!.click(); });
      } else {
        act(() => { panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
      }
      expect(closed).toBe(true);
      act(() => { root.unmount(); });
      host.remove();
      finishVases(undefined, true);
      expect(JSON.stringify(vaseDrawingAsAsked(shape).profilePoints)).toBe(edited);
    }
  });
});
