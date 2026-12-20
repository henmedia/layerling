// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset, vesaPlate100Asset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The VESA plate (Discussion #2590) in the settings panel: the hole pattern (75 or 100), the plate's size, its thickness,
 * the hole's diameter and the corner radius, and a line that says what the plate needs for its holes.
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

function mount(id = "vesaPlate75", fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = id === "vesaPlate100" ? vesaPlate100Asset : libraryShapeAssets.find((entry) => entry.id === id)!;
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
const hint = (panel: HTMLElement) => rowNamed(panel, "Hole diameter")!.nextElementSibling?.textContent ?? "";

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("the VESA plate in the settings panel", () => {
  it("shows the pattern, the plate's size, thickness, hole diameter and corner radius", () => {
    const panel = mount();
    const names = rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(names).toEqual(expect.arrayContaining(["Width", "Length", "Plate thickness", "Hole diameter", "Corner radius"]));
    expect(Number(field(panel, "Width").value)).toBe(95);
    expect(Number(field(panel, "Length").value)).toBe(95);
    expect(Number(field(panel, "Plate thickness").value)).toBe(5);
    expect(Number(field(panel, "Hole diameter").value)).toBe(4.5);
    expect(hint(panel)).toContain("75 mm × 75 mm centre to centre");
    expect(panel.textContent).toContain("Hole pattern");
    const select = panel.querySelector("select")!;
    expect([...select.options].map((option) => option.textContent)).toEqual(["75 × 75 mm", "100 × 100 mm"]);
    expect(select.value).toBe("75");
  });

  it("starts a plate of the 100 pattern at 120 mm", () => {
    const panel = mount("vesaPlate100");
    expect(panel.querySelector("select")!.value).toBe("100");
    expect(Number(field(panel, "Width").value)).toBe(120);
    expect(hint(panel)).toContain("100 mm × 100 mm centre to centre");
  });

  it("switches the pattern and moves the sides with it, so the margin round the holes stays", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount("vesaPlate75", {}, (patch) => patches.push(patch));
    const select = panel.querySelector("select")!;
    act(() => {
      select.value = "100";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(patches.at(-1)).toMatchObject({ vesaSpacing: 100, width: 120, depth: 120 });
  });

  it("says when the plate has no room for the holes and what size it needs", () => {
    expect(hint(mount("vesaPlate75", { width: 80, depth: 95 }))).toBe("No room for the holes: with a 4.5 mm hole the plate must be at least 83.5 mm × 83.5 mm. It stays closed until it is.");
  });

  it("sends the thickness, the hole diameter and the corner radius typed in, within their limits", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount("vesaPlate75", {}, (patch) => patches.push(patch));
    type(field(panel, "Plate thickness"), "6");
    expect(patches.at(-1)).toEqual({ height: 6 });
    type(field(panel, "Hole diameter"), "5.5");
    expect(patches.at(-1)).toMatchObject({ vesaHole: 5.5 });
    type(field(panel, "Hole diameter"), "40");
    expect(patches.at(-1)).toMatchObject({ vesaHole: 10 });
    type(field(panel, "Corner radius"), "0");
    expect(patches.at(-1)).toEqual({ vesaCorner: 0 });
  });
});
