// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ShellWallsPlan } from "@/components/workplane/ShellWallsPlan";
import { FavoritesRibbonGroup } from "@/components/workplane/FavoritesBar";
import { FAVORITES_BAR_POSITION_KEY } from "@/lib/favoriteTools";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pointerEvent(type: string, init: { button?: number; pointerId?: number; clientX?: number; clientY?: number } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    clientX: init.clientX ?? 20,
    clientY: init.clientY ?? 20,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 7 });
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  return event;
}

describe("lostpointercapture cleanup (audit gp10-05)", () => {
  it("ends ShellWallsPlan wall drag and notifies onDragActiveChange(false) on lostpointercapture", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const dragStates: boolean[] = [];
    const onWallChange = vi.fn();

    try {
      act(() => {
        root.render(
          createElement(ShellWallsPlan, {
            room: {
              width: 80,
              depth: 60,
              outline: [
                { x: 0, z: 0 },
                { x: 80, z: 0 },
                { x: 80, z: 60 },
                { x: 0, z: 60 },
              ],
              compartments: [],
            },
            walls: [{ dir: "x", at: 40, from: 0, to: 60 }],
            thickness: 2,
            pick: null,
            label: "Walls",
            wallLabel: () => "Wall 1",
            compartmentLabel: () => "C1",
            onPick: () => {},
            onWallChange,
            onWallRemove: () => {},
            onDragActiveChange: (active) => dragStates.push(active),
          }),
        );
      });

      const svg = host.querySelector<SVGSVGElement>('[data-testid="shell-walls-plan"]');
      expect(svg).not.toBeNull();
      const wallHit = svg!.querySelector<SVGElement>('[data-testid="shell-walls-wall"]');
      expect(wallHit).not.toBeNull();

      act(() => {
        wallHit!.dispatchEvent(pointerEvent("pointerdown", { pointerId: 7, clientX: 40, clientY: 30 }));
      });
      expect(dragStates).toEqual([true]);

      act(() => {
        svg!.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 7 }));
      });
      expect(dragStates).toEqual([true, false]);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("clears FavoritesRibbonGroup press state on lostpointercapture", () => {
    const stage = document.createElement("div");
    stage.className = "workplane-stage";
    stage.getBoundingClientRect = () => ({ left: 0, top: 0, right: 500, bottom: 500, width: 500, height: 500, x: 0, y: 0, toJSON: () => ({}) });
    document.body.appendChild(stage);
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    window.localStorage.removeItem(FAVORITES_BAR_POSITION_KEY);

    try {
      act(() => {
        root.render(
          createElement(FavoritesRibbonGroup, {
            items: [],
            foldBox: null,
            sectionProps: {},
          }),
        );
      });

      const grip = host.querySelector<HTMLElement>(".favorites-section-grip");
      expect(grip).not.toBeNull();

      act(() => {
        grip!.dispatchEvent(pointerEvent("pointerdown", { pointerId: 3, clientX: 10, clientY: 10 }));
        grip!.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 3 }));
        // A later pointerup inside the stage must not float the bar after capture was lost.
        grip!.dispatchEvent(pointerEvent("pointerup", { pointerId: 3, clientX: 200, clientY: 200 }));
      });
      expect(window.localStorage.getItem(FAVORITES_BAR_POSITION_KEY)).toBeNull();
    } finally {
      act(() => root.unmount());
      host.remove();
      stage.remove();
      window.localStorage.removeItem(FAVORITES_BAR_POSITION_KEY);
    }
  });

  it("wires onLostPointerCapture on both ToolInsertPanel drag surfaces", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/workplane/ToolInsertPanel.tsx"), "utf8");
    const sheetIdx = source.indexOf('data-testid="tool-insert-sheet"');
    const pocketsIdx = source.indexOf('data-testid="tool-insert-pockets"');
    expect(sheetIdx).toBeGreaterThan(-1);
    expect(pocketsIdx).toBeGreaterThan(-1);
    expect(source.slice(sheetIdx, source.indexOf("<rect", sheetIdx))).toMatch(/onLostPointerCapture=\{[^\n]*\bdropCorner\(\)/);
    expect(source.slice(pocketsIdx, source.indexOf("<rect", pocketsIdx))).toMatch(/onLostPointerCapture=\{[^\n]*\bsetGripDrag\(null\)/);
  });
});
