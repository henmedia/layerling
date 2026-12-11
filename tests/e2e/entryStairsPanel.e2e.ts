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
 * The entry stairs (Discussion #2602) in the settings panel: the measures, the style and the handrails, a line that
 * gives each riser, the width over all and the reach from the wall, and the box that follows the settings.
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
  const asset = libraryShapeAssets.find((entry) => entry.kind === "entryStairs")!;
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
const hint = (panel: HTMLElement, name = "Landing depth") => rowNamed(panel, name)!.nextElementSibling?.textContent ?? "";
const selectNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.querySelector("span")?.textContent === name)?.querySelector("select");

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

describe("the entry stairs in the settings panel", () => {
  it("shows the measures, the style and the handrails, with each riser, the width over all and the reach from the wall", () => {
    const panel = mount();
    const names = rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(names).toEqual(["Height to the threshold", "Risers", "Clear width", "Tread depth", "Landing depth", "Handrail height", "Handrail thickness"]);
    expect(Number(field(panel, "Height to the threshold").value)).toBe(3.6);
    expect(hint(panel)).toBe("Each riser 1.2 mm, 7.3 mm wide over all, reaching 6.6 mm from the wall.");
    expect([...selectNamed(panel, "Style")!.options].map((option) => option.textContent)).toEqual(["Solid concrete", "Open wood"]);
    expect([...selectNamed(panel, "Handrail")!.options].map((option) => option.textContent)).toEqual(["None", "Left", "Right", "Both sides"]);
  });

  it("shows the planks and stringers for wood, hides the handrail's rows without one, and warns about thick planks", () => {
    const wood = mount({ stairsStyle: "wood", stairsRailing: "none", stairsPlank: 1.5 });
    expect(rowNamed(wood, "Plank thickness")).toBeDefined();
    expect(rowNamed(wood, "Stringer thickness")).toBeDefined();
    expect(rowNamed(wood, "Handrail height")).toBeUndefined();
    expect(hint(wood)).toContain("The planks are thicker than a riser is high");
  });

  it("sends a setting with the box that fits it, the landing kept at the threshold", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    type(field(panel, "Risers"), "4");
    expect(patches.at(-1)).toMatchObject({ stairsRisers: 4 });
    expect(patches.at(-1)!.depth).toBeCloseTo(7.9, 9);
    expect(patches.at(-1)!.height).toBeCloseTo(9.2, 9);
    choose(selectNamed(panel, "Handrail")!, "none");
    expect(patches.at(-1)).toMatchObject({ stairsRailing: "none", width: 6.5 });
    expect(patches.at(-1)!.height).toBeCloseTo(3.6, 9);
    choose(selectNamed(panel, "Style")!, "wood");
    expect(patches.at(-1)).toMatchObject({ stairsStyle: "wood" });
  });
});
