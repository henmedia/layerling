// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_PANEL_SCALE_SHAFT_DIAMETER, DEFAULT_PANEL_SCALE_SLOT_WIDTH } from "@/lib/panelScale";
import { panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  Element.prototype.scrollTo ??= () => {};
  await loadTextFonts();
});

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function makeScale(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "panelScale")!;
  const base = { ...makeShapeFromAsset(asset), ...patch } as WorkplaneShape;
  const layout = panelScaleResolvedLayout(base, base.height);
  return { ...base, width: layout.width, depth: layout.depth, size: Math.max(layout.width, layout.depth) };
}

function mountInspector(shape: WorkplaneShape, onUpdate = vi.fn(), onPanelScaleHole = vi.fn()) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      onPanelScaleHole,
    }));
  });
  return { container, onUpdate, onPanelScaleHole };
}

describe("Panel scale inspector panel (Discussion #2731)", () => {
  it("shows dial settings and Add shaft hole button with 7 mm default", () => {
    const { container: el, onPanelScaleHole } = mountInspector(makeScale({ panelScaleType: "dial" }));
    expect(el.textContent).toContain("Inner diameter");
    expect(el.textContent).toContain("Angle");
    expect(el.textContent).toContain("Connecting arc");
    expect(el.textContent).toContain("Show numbers");

    const holeButton = el.querySelector<HTMLButtonElement>(".panel-scale-add-hole")!;
    expect(holeButton).not.toBeNull();
    expect(holeButton.textContent).toBe("Add shaft hole");

    const diameterInput = el.querySelector<HTMLInputElement>('input[aria-label="Shaft diameter"]')!;
    expect(Number(diameterInput.value)).toBe(DEFAULT_PANEL_SCALE_SHAFT_DIAMETER);

    act(() => {
      holeButton.click();
    });
    expect(onPanelScaleHole).toHaveBeenCalledWith(7);
  });

  it("shows linear settings and Add slider slot button with 2 mm default", () => {
    const { container: el, onPanelScaleHole } = mountInspector(makeScale({ panelScaleType: "linear", panelScaleNumbers: "left" }));
    expect(el.textContent).toContain("Length");
    expect(el.textContent).toContain("Numbers");
    expect(el.textContent).not.toContain("Inner diameter");
    expect(el.textContent).not.toContain("Connecting arc");

    const slotButton = el.querySelector<HTMLButtonElement>(".panel-scale-add-hole")!;
    expect(slotButton).not.toBeNull();
    expect(slotButton.textContent).toBe("Add slider slot");

    const widthInput = el.querySelector<HTMLInputElement>('input[aria-label="Slot width"]')!;
    expect(Number(widthInput.value)).toBe(DEFAULT_PANEL_SCALE_SLOT_WIDTH);

    act(() => {
      slotButton.click();
    });
    expect(onPanelScaleHole).toHaveBeenCalledWith(2);
  });
});
