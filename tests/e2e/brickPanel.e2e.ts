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
 * The building brick in the settings panel: the type, the common sizes, the studs and plates it counts in, a line with
 * its real size, the warnings, and the box that follows the settings with the middle of its underside in place.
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

function mount(assetId = "brick", fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = libraryShapeAssets.find((entry) => entry.id === assetId)!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return { panel: container, shape };
}

const rows = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")];
const rowNamed = (panel: HTMLElement, name: string) => rows(panel).find((row) => row.querySelector(".range-property-name")?.textContent === name);
const field = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const hint = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.nextElementSibling?.textContent ?? "";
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

describe("the building brick in the settings panel", () => {
  it("counts in studs and plates and gives the real size", () => {
    const { panel } = mount();
    const names = rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(names).toEqual(["Length (studs)", "Width (studs)", "Height (plates)", "Fit (mm)"]);
    expect(Number(field(panel, "Length (studs)").value)).toBe(4);
    expect(Number(field(panel, "Width (studs)").value)).toBe(2);
    expect(Number(field(panel, "Height (plates)").value)).toBe(3);
    expect(hint(panel, "Height (plates)")).toBe("31.8 × 15.8 mm, 11.4 mm high with the studs. One plate is a third of a brick. Fits the studs of LEGO® bricks you already have. LEGO is a trademark of the LEGO Group, which does not sponsor, authorize or endorse layerling.");
    expect(selectNamed(panel, "Common size")!.value).toBe("4x2");
    expect([...selectNamed(panel, "Studs on top")!.options].map((option) => option.textContent)).toEqual(["All", "None (smooth tile)", "One in the middle"]);
    expect(selectNamed(panel, "Type")!.options).toHaveLength(9);
  });

  it("shows the slope's angle, a diameter for round parts and the arm of a corner", () => {
    expect(hint(mount("brick-slope").panel, "Height (plates)")).toContain("The slope is about 45°.");
    act(() => root?.unmount());
    const round = mount("brick-round").panel;
    expect(rowNamed(round, "Diameter (studs)")).toBeTruthy();
    expect(rowNamed(round, "Width (studs)")).toBeUndefined();
    expect(selectNamed(round, "Common size")).toBeUndefined();
    act(() => root?.unmount());
    expect(rowNamed(mount("brick-corner").panel, "Arm width (studs)")).toBeTruthy();
  });

  it("warns about an arch too short for its opening", () => {
    const { panel } = mount("brick-arch", { brickLength: 2 });
    expect(hint(panel, "Height (plates)")).toContain("An arch needs at least 3 studs along");
  });

  it("rebuilds the box from the settings and keeps the middle of its underside in place", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel, shape } = mount("brick", {}, (patch) => patches.push(patch));
    type(field(panel, "Length (studs)"), "6");
    expect(patches.at(-1)).toMatchObject({ brickLength: 6, width: 47.8, x: shape.x, z: shape.z, elevation: shape.elevation });
    choose(selectNamed(panel, "Common size")!, "2x2");
    expect(patches.at(-1)).toMatchObject({ brickLength: 2, brickWidth: 2, width: 15.8, depth: 15.8 });
    choose(selectNamed(panel, "Studs on top")!, "none");
    expect(patches.at(-1)).toMatchObject({ brickStuds: "none" });
    expect(patches.at(-1)!.height).toBeCloseTo(9.6, 6);
  });
});
