// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { GRIDFINITY_LIP_HEIGHT } from "@/lib/gridfinityGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Swappable labels in a Gridfinity bin's settings (Discussion #2509): a switch below the shelves' corner settings, Add
 * labels with its hint once a shelf has a slot, a note where none could be cut, and the font row for the labels' letters.
 */
beforeAll(async () => {
  // jsdom lays nothing out; the panel only scrolls itself back to the top.
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  await loadTextFonts();
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

/** A bin of 2 x 3 x 6 units with a shelf on its back wall. */
const shelved: Partial<WorkplaneShape> = { width: 83.5, depth: 125.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin", gridfinityLabelBack: true };

function mount(fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, actions: Partial<Parameters<typeof ShapeInspector>[0]> = {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...shelved, ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {}, ...actions }));
  });
  return container;
}

const toggleNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent?.startsWith(name));
const addLabels = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>("button.inspector-action-button")].find((button) => button.textContent === "Add labels");
const fontRow = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLElement>("label, .font-picker, div")].find((row) => row.textContent?.startsWith("Font") && row.querySelector("button, select"));

describe("a Gridfinity bin's Swappable labels switch (Discussion #2509)", () => {
  it("shows the switch off once a shelf is on, and switches it on in one change", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({}, (patch) => patches.push(patch));
    const toggle = toggleNamed(panel, "Swappable labels")!;
    expect(toggle.querySelector("input")!.checked).toBe(false);
    act(() => toggle.querySelector("input")!.click());
    expect(patches).toEqual([{ gridfinityLabelSwap: true }]);
    act(() => root?.unmount());
    expect(toggleNamed(mount({ gridfinityLabelBack: false }), "Swappable labels")).toBeUndefined();
  });

  it("offers Add labels with its hint when the editor hands it in, disabled on a locked bin, and hands the click on", () => {
    let made = 0;
    const panel = mount({ gridfinityLabelSwap: true }, undefined, { onGridfinityLabels: () => { made += 1; } });
    expect(panel.textContent).toContain("Swappable labels: each shelf with room has a slot");
    act(() => addLabels(panel)!.click());
    expect(made).toBe(1);
    act(() => root?.unmount());
    expect(addLabels(mount({ gridfinityLabelSwap: true, locked: true }, undefined, { onGridfinityLabels: () => {} }))!.disabled).toBe(true);
    act(() => root?.unmount());
    expect(addLabels(mount({ gridfinityLabelSwap: true }))).toBeUndefined();
    act(() => root?.unmount());
    expect(addLabels(mount({}, undefined, { onGridfinityLabels: () => {} }))).toBeUndefined();
  });

  it("says so where no shelf takes a slot, and offers no Add labels then", () => {
    const panel = mount({ gridfinityLabelSwap: true, gridfinityLabelBackLength: 12 }, undefined, { onGridfinityLabels: () => {} });
    expect(panel.textContent).toContain("No shelf takes a slot");
    expect(addLabels(panel)).toBeUndefined();
  });

  it("keeps the font row for a text that goes on the label rather than the shelf", () => {
    expect(fontRow(mount({ gridfinityLabelSwap: true, gridfinityLabelBackText: "Screws" }))).toBeTruthy();
    act(() => root?.unmount());
    expect(fontRow(mount({ gridfinityLabelSwap: true }))).toBeFalsy();
  });
});
