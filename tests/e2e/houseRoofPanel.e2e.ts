// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The house roof (Discussion #2924) in the settings panel: its type, the house, the overhang and the pitch, and the box that follows them. */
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
  const asset = libraryShapeAssets.find((entry) => entry.kind === "houseRoof")!;
  const shape = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields as never);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const rows = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")];
const names = (panel: HTMLElement) => rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
const field = (panel: HTMLElement, name: string) => rows(panel).find((row) => row.querySelector(".range-property-name")?.textContent === name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const typeSelect = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.querySelector("span")?.textContent === "Roof type")!.querySelector("select")!;

function set(input: HTMLInputElement | HTMLSelectElement, value: string) {
  const prototype = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("the house roof in the settings panel", () => {
  it("shows the rows each type has", () => {
    const plain = ["House length", "House width", "Overhang", "Pitch", "Edge at the eaves"];
    let panel = mount();
    expect([...typeSelect(panel).options].map((option) => option.textContent)).toEqual(["Gable", "Hip", "Half-hip", "Gambrel", "Mansard", "Shed"]);
    expect(names(panel)).toEqual(plain);
    expect(Number(field(panel, "House length").value)).toBe(80);
    expect(Number(field(panel, "House width").value)).toBe(56);
    act(() => root!.unmount());
    panel = mount({ houseRoofType: "halfHip" });
    expect(names(panel)).toEqual(["House length", "House width", "Overhang", "Pitch", "Hip on the gable (%)", "Edge at the eaves"]);
    act(() => root!.unmount());
    panel = mount({ houseRoofType: "gambrel" });
    expect(names(panel)).toEqual(["House length", "House width", "Overhang", "Upper pitch", "Lower pitch", "Steep part (%)", "Edge at the eaves"]);
  });

  it("makes the box fit the house, the overhang and the pitch", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    set(field(panel, "House length"), "120");
    expect(patches.at(-1)).toMatchObject({ width: 128, depth: 64 });
    set(field(panel, "Overhang"), "6");
    expect(patches.at(-1)).toMatchObject({ width: 92, depth: 68, houseRoofOverhang: 6 });
    set(field(panel, "Pitch"), "45");
    expect(patches.at(-1)).toMatchObject({ width: 88, depth: 64, houseRoofPitch: 45 });
    expect(patches.at(-1)!.height).toBeCloseTo(33, 6);
    set(typeSelect(panel), "shed");
    expect(patches.at(-1)).toMatchObject({ houseRoofType: "shed", width: 88 });
    expect(patches.at(-1)!.height).toBeCloseTo(1 + 64 * Math.tan((40 * Math.PI) / 180), 6);
  });
});
