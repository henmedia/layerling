// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The flare at a shape's foot and top in the settings panel (a comment on PR #2486): a switch, and once it is on
 * (Discussion #2753) two sizes in mm and the choice between a fillet and a chamfer. Only shapes with straight walls offer it.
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

function mount(kind: WorkplaneShape["kind"], fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, saved?: Partial<WorkplaneShape>) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: saved ? { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { [kind]: saved } } : DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const rowNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((row) => row.querySelector(".range-property-name")?.textContent === name);
const field = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const selectNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.querySelector("span")?.textContent === name)?.querySelector("select");

const switchNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent === name)?.querySelector<HTMLInputElement>("input");
const FLARE = "Flare at bottom or top";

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

describe("the flare at the foot and top in the settings panel", () => {
  it("shows only a switch on a shape without a flare, which starts one at the foot", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount("cylinder", { height: 20 }, (patch) => patches.push(patch));
    expect(rowNamed(panel, "Bottom flare")).toBeUndefined();
    expect(rowNamed(panel, "Top flare")).toBeUndefined();
    expect(selectNamed(panel, "Flare style")).toBeUndefined();
    expect(switchNamed(panel, FLARE)!.checked).toBe(false);
    act(() => switchNamed(panel, FLARE)!.click());
    expect(patches).toEqual([{ flareBottom: 2 }]);
    act(() => root?.unmount());
    const low = mount("cylinder", { height: 1 }, (patch) => patches.push(patch));
    act(() => switchNamed(low, FLARE)!.click());
    expect(patches.at(-1)).toEqual({ flareBottom: 0.5 });
  });

  it("switched off, takes both flares and the style away", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount("box", { flareBottom: 2, flareTop: 1, flareChamfer: true }, (patch) => patches.push(patch));
    const flare = [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent?.startsWith(FLARE))!.querySelector<HTMLInputElement>("input")!;
    expect(flare.checked).toBe(true);
    act(() => flare.click());
    expect(patches).toEqual([{ flareBottom: undefined, flareTop: undefined, flareChamfer: undefined }]);
  });

  it("resets a flare within its range: none for the last one left, none right after switching on, never above the height", () => {
    const reset = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.querySelector<HTMLElement>(".property-reset");
    expect(reset(mount("box", { flareTop: 1 }), "Top flare")).toBeNull();
    act(() => root?.unmount());
    expect(reset(mount("box", { height: 1, flareBottom: 0.5 }), "Bottom flare")).toBeNull();
    act(() => root?.unmount());
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount("box", { height: 1, flareBottom: 0.7 }, (patch) => patches.push(patch));
    act(() => reset(panel, "Bottom flare")!.click());
    expect(patches.at(-1)).toEqual({ flareBottom: 0.5 });
    act(() => root?.unmount());
    const low = mount("box", { height: 1, flareBottom: 0.5 }, (patch) => patches.push(patch), { flareBottom: 3 });
    act(() => reset(low, "Bottom flare")!.click());
    expect(patches.at(-1)).toEqual({ flareBottom: 1 });
  });

  it("starts with the flare saved as the default, by the switch and by its reset arrow", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount("box", { flareBottom: undefined, flareTop: undefined, flareChamfer: undefined }, (patch) => patches.push(patch), { flareBottom: 3, flareTop: 1.5, flareChamfer: true });
    const row = [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((entry) => entry.textContent?.startsWith(FLARE))!;
    act(() => row.querySelector<HTMLElement>(".property-reset")!.click());
    expect(patches.at(-1)).toEqual({ flareBottom: 3, flareTop: 1.5, flareChamfer: true });
    act(() => row.querySelector<HTMLInputElement>("input")!.click());
    expect(patches).toHaveLength(2);
    expect(patches[1]).toEqual(patches[0]);
    act(() => root?.unmount());
    const low = mount("box", { height: 1, flareBottom: undefined }, (patch) => patches.push(patch), { flareBottom: 3 });
    act(() => [...low.querySelectorAll<HTMLLabelElement>("label.check-property")].find((entry) => entry.textContent?.startsWith(FLARE))!.querySelector<HTMLInputElement>("input")!.click());
    expect(patches.at(-1)).toEqual({ flareBottom: 1 });
  });

  it("chooses a fillet or a chamfer once a flare is set; one of two goes at 0, the last one only with the switch", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount("box", { flareBottom: 2 }, (patch) => patches.push(patch));
    expect(field(panel, "Bottom flare").value).toBe("2.00");
    const style = selectNamed(panel, "Flare style")!;
    expect(style.value).toBe("fillet");
    expect([...style.options].map((option) => option.textContent)).toEqual(["Rounded", "Chamfer (45°)"]);
    choose(style, "chamfer");
    expect(patches.at(-1)).toEqual({ flareChamfer: true });
    choose(style, "fillet");
    expect(patches.at(-1)).toEqual({ flareChamfer: undefined });
    type(field(panel, "Top flare"), "0.5");
    expect(patches.at(-1)).toEqual({ flareTop: 0.5 });
    type(field(panel, "Bottom flare"), "0");
    expect(patches.at(-1)).toEqual({ flareBottom: 0.1 });
    act(() => root?.unmount());
    type(field(mount("box", { flareBottom: 2, flareTop: 1 }, (patch) => patches.push(patch)), "Bottom flare"), "0");
    expect(patches.at(-1)).toEqual({ flareBottom: undefined });
    act(() => root?.unmount());
    expect(selectNamed(mount("box", { flareTop: 1, flareChamfer: true }), "Flare style")!.value).toBe("chamfer");
  });

  it("is on the ellipse, polygon, slot and a flat rounded box, but not on a sphere, a box with rounded corners or a roof", () => {
    for (const kind of ["ellipse", "polygon", "slot"] as const) {
      expect(switchNamed(mount(kind, {}), FLARE)).toBeTruthy();
      act(() => root?.unmount());
    }
    expect(switchNamed(mount("roundedBox", { topBottomFillet: 0 }), FLARE)).toBeTruthy();
    act(() => root?.unmount());
    expect(switchNamed(mount("roundedBox", { topBottomFillet: 2 }), FLARE)).toBeUndefined();
    act(() => root?.unmount());
    expect(switchNamed(mount("sphere", {}), FLARE)).toBeUndefined();
    act(() => root?.unmount());
    expect(switchNamed(mount("box", { radius: 2 }), FLARE)).toBeUndefined();
    act(() => root?.unmount());
    expect(switchNamed(mount("polygon", { polygonRoof: true }), FLARE)).toBeUndefined();
  });
});
