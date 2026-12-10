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
 * The caged ladder (Discussion #2571) in the settings panel: the ladder, its wall brackets and its cage, a line that
 * gives the clear width, the rungs, the hoops and the depth, and the box that follows the settings.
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
  const asset = libraryShapeAssets.find((entry) => entry.kind === "cagedLadder")!;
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
const hint = (panel: HTMLElement, name = "First rung at") => rowNamed(panel, name)!.nextElementSibling?.textContent ?? "";

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("the caged ladder in the settings panel", () => {
  it("shows the ladder, the brackets and the cage, with the clear width, the rungs, the hoops and the depth", () => {
    const panel = mount();
    const names = rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(names).toEqual(expect.arrayContaining(["Ladder height", "Ladder width", "Rail thickness", "Rung spacing", "First rung at", "Wall brackets", "Distance from the wall", "Cage from", "Cage up to", "Hoop spacing", "Vertical bars"]));
    expect(Number(field(panel, "Ladder height").value)).toBe(45);
    expect(hint(panel)).toBe("3.5 mm clear between the rails, 14 rungs, 4 hoops, 9.65 mm deep from the wall.");
    expect(hint(panel, "Bar thickness")).toBe("Hoops at 15, 24, 33, 42 mm.");
  });

  it("hides the cage's rows when the cage is off, and warns about what does not fit", () => {
    const off = mount({ ladderCage: false });
    expect(rowNamed(off, "Cage from")).toBeUndefined();
    expect(hint(off)).toContain("0 hoops, 2.15 mm deep");
    act(() => root?.unmount());
    expect(hint(mount({ ladderCageWidth: 3 }))).toContain("The cage is narrower than the ladder");
  });

  it("sends a setting with the box that fits it, and the height as the ladder's height", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    type(field(panel, "Cage inside depth"), "9");
    expect(patches.at(-1)).toMatchObject({ ladderCageDepth: 9, width: 8 });
    expect(patches.at(-1)!.depth).toBeCloseTo(11.65, 9);
    type(field(panel, "Vertical bars"), "6.4");
    expect(patches.at(-1)).toMatchObject({ ladderCageBars: 6 });
    type(field(panel, "Ladder height"), "51");
    expect(patches.at(-1)).toMatchObject({ height: 51 });
  });
});
