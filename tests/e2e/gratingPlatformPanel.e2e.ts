// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The grating platform (Discussion #2637) in the settings panel: the deck, the grating and the railings, a line that
 * gives the bars and their real gap, the warnings, and the box that follows the settings.
 */
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "gratingPlatform")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const rows = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")];
const rowNamed = (panel: HTMLElement, name: string) => rows(panel).find((row) => row.querySelector(".range-property-name")?.textContent === name);
const field = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const hint = (panel: HTMLElement, name = "Print minimum") => rowNamed(panel, name)!.nextElementSibling?.textContent ?? "";
const selectNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.querySelector("span")?.textContent === name)?.querySelector("select");
const switchNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent?.includes(name))?.querySelector<HTMLInputElement>("input");

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("the grating platform in the settings panel", () => {
  it("shows the deck, the grating and the railings, with the bars and their real gap", () => {
    const panel = mount();
    const names = rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(names).toEqual([
      "Length", "Width", "Deck thickness", "Frame width", "Main bar width", "Gap between bars", "Cross bar width", "Cross bar spacing", "Relief depth", "Print minimum",
      "Railing height", "Railing thickness", "Post spacing", "Toe plate height", "Opening width", "Opening from the corner",
    ]);
    expect(Number(field(panel, "Length").value)).toBe(12);
    expect(hint(panel)).toBe("7 main bars with 0.54 mm gaps, 6 cross bars 1.49 mm apart.");
    expect([...selectNamed(panel, "Grating")!.options].map((option) => option.textContent)).toEqual(["Relief on a plate", "Open"]);
    expect([...selectNamed(panel, "Opening for ladder or stairs")!.options].map((option) => option.textContent)).toEqual(["None", "Front", "Back", "Left", "Right"]);
    for (const name of ["Railing at the front", "Railing at the back", "Railing on the left", "Railing on the right", "Middle rail", "Toe plate"]) expect(switchNamed(panel, name)!.checked).toBe(true);
  });

  it("hides the relief's depth for an open grating and warns about its thin bars, and hides the railing's rows without one", () => {
    const open = mount({ platformGrating: "open" });
    expect(rowNamed(open, "Relief depth")).toBeUndefined();
    expect(hint(open)).toContain("A bar under 0.4 mm may not print as an open grating.");
    act(() => root?.unmount());
    container?.remove();
    const bare = mount({ platformRailFront: false, platformRailBack: false, platformRailLeft: false, platformRailRight: false });
    expect(rowNamed(bare, "Railing height")).toBeUndefined();
    expect(selectNamed(bare, "Opening for ladder or stairs")).toBeUndefined();
  });

  it("sends a setting with the box that fits it", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    type(field(panel, "Length"), "20");
    expect(patches.at(-1)).toMatchObject({ platformLength: 20, width: 20, depth: 8 });
    choose(selectNamed(panel, "Grating")!, "open");
    expect(patches.at(-1)).toMatchObject({ platformGrating: "open" });
    expect(patches.at(-1)!.height).toBeCloseTo(7.7, 9);
    act(() => switchNamed(panel, "Railing on the left")!.click());
    expect(patches.at(-1)).toMatchObject({ platformRailLeft: false });
  });
});
