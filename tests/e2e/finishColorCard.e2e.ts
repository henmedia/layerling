// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { FINISH_PRESETS, SHAPE_FINISHES } from "@/lib/shapeFinish";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The material look in the colour card (Discussion #1529): a click on Solid opens the colours, and under them the finishes
 * and the ready materials. A finish keeps the colour, a material sets both, Standard takes the finish away, and a
 * locked body changes nothing.
 */
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(fields: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), color: "#3b82f6", ...fields } as WorkplaneShape;
  const patches: Partial<WorkplaneShape>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: (patch: Partial<WorkplaneShape>) => patches.push(patch),
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  // The colour card opens with a click on Solid.
  act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
  patches.length = 0;
  return { panel: container, patches };
}

const finishButton = (panel: HTMLElement, finish: string) => panel.querySelector<HTMLButtonElement>(`.finish-choice[data-finish="${finish}"]`)!;
const presetButton = (panel: HTMLElement, preset: string) => panel.querySelector<HTMLButtonElement>(`.finish-preset[data-preset="${preset}"]`)!;

describe("the material look in the colour card (Discussion #1529)", () => {
  it("lists Standard, every finish and every material, with Standard chosen for a plain body", () => {
    const { panel } = mount();
    const rows = panel.querySelector(".color-card [data-testid=finish-rows]");
    expect(rows).not.toBeNull();
    expect(panel.querySelectorAll(".finish-choice")).toHaveLength(SHAPE_FINISHES.length + 1);
    expect(panel.querySelectorAll(".finish-preset")).toHaveLength(FINISH_PRESETS.length);
    expect(finishButton(panel, "standard").getAttribute("aria-pressed")).toBe("true");
    expect(finishButton(panel, "metal").getAttribute("aria-pressed")).toBe("false");
    expect(rows!.textContent).toContain("Brushed metal");
    expect(rows!.textContent).toContain("Walnut");
    expect(rows!.textContent).toContain("Only for the view");
  });

  it("sets a finish and keeps the colour, and Standard takes it away", () => {
    const { panel, patches } = mount();
    act(() => finishButton(panel, "wood").click());
    expect(patches).toEqual([{ finish: "wood", hole: false }]);
    act(() => finishButton(panel, "standard").click());
    expect(patches[1]).toEqual({ finish: undefined, hole: false });
  });

  it("sets finish and colour together from a material, and shows the one a body matches", () => {
    const { panel, patches } = mount();
    act(() => presetButton(panel, "brass").click());
    expect(patches[0]).toMatchObject({ finish: "metal", color: "#c9a446", hole: false });
    act(() => root?.unmount());
    container?.remove();
    const again = mount({ finish: "metal", color: "#c9a446" });
    expect(presetButton(again.panel, "brass").getAttribute("aria-pressed")).toBe("true");
    expect(presetButton(again.panel, "steel").getAttribute("aria-pressed")).toBe("false");
    expect(finishButton(again.panel, "metal").getAttribute("aria-pressed")).toBe("true");
  });

  it("offers nothing on a locked body, whose colour card stays shut", () => {
    const { panel } = mount({ locked: true });
    expect(panel.querySelector("[data-testid=finish-rows]")).toBeNull();
  });
});
