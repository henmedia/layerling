// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { ARCH_PART_SCALE_STORAGE_KEY, readArchPartScale } from "@/lib/archPartScaleMemory";
import { archPartNaturalSize } from "@/lib/archPartShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * A building part's model scale and "Keep proportions" (Discussion #2855): the part's own width and height are not
 * the box's, so the switch did nothing for them, and there was no scale. The scale makes the part smaller or larger as
 * a whole and is kept for the next part; with the switch on, a typed width takes the height and the relief along.
 */
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => window.localStorage.removeItem(ARCH_PART_SCALE_STORAGE_KEY));

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(overrides: Partial<WorkplaneShape>, proportionLock: boolean, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = libraryShapeAssets.find((entry) => entry.id === "archPart")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...overrides } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate,
      onSnapChange: () => {}, onSnapOpenChange: () => {}, proportionLock, onProportionLockChange: () => {},
    }));
  });
  return { panel: container, shape };
}

const row = (panel: HTMLElement, name: string) =>
  [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((label) => label.querySelector(".range-property-name")?.textContent === name) ?? null;
const field = (panel: HTMLElement, name: string) => row(panel, name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const scaleSelect = (panel: HTMLElement) =>
  [...panel.querySelectorAll<HTMLSelectElement>("select")].find((select) => [...select.options].some((option) => option.textContent === "H0 (1:87)"))!;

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

describe("a building part's scale in its properties", () => {
  it("offers O, H0, TT, N and an own scale, and starts at O", () => {
    const { panel } = mount({}, false);
    const select = scaleSelect(panel);
    expect([...select.options].map((option) => option.textContent)).toEqual(["O (1:45)", "H0 (1:87)", "TT (1:120)", "N (1:160)", "Own scale"]);
    expect(select.value).toBe("45");
    expect(row(panel, "Own scale 1 :")).toBeNull();
  });

  it("brings the part to the scale chosen, its box following, and keeps the scale for the next part", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel, shape } = mount({}, false, (patch) => patches.push(patch));
    choose(scaleSelect(panel), "87");
    const patch = patches.at(-1)!;
    expect(patch.archPartScale).toBe(87);
    expect(patch.width).toBeCloseTo(archPartNaturalSize({ archPartModel: shape.archPartModel, archPartScale: 87 }).width, 6);
    expect(patch.width!).toBeLessThan(shape.width * 0.7);
    expect(readArchPartScale()).toBe(87);
  });

  it("takes a size set by hand along to the new scale", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount({ archPartWidth: 45, archPartHeight: 60 }, false, (patch) => patches.push(patch));
    choose(scaleSelect(panel), "160");
    expect(patches.at(-1)).toMatchObject({ archPartScale: 160, archPartWidth: 12.66, archPartHeight: 16.88 });
  });

  it("starts an own scale at 1:100 and takes any other typed there, within the limits", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const first = mount({}, false, (patch) => patches.push(patch));
    choose(scaleSelect(first.panel), "own");
    expect(patches.at(-1)?.archPartScale).toBe(100);
    act(() => root?.unmount());
    container?.remove();
    const { panel } = mount({ archPartScale: 100 }, false, (patch) => patches.push(patch));
    expect(scaleSelect(panel).value).toBe("own");
    expect(field(panel, "Own scale 1 :").value).toBe("100");
    type(field(panel, "Own scale 1 :"), "76");
    expect(patches.at(-1)?.archPartScale).toBe(76);
    expect(readArchPartScale()).toBe(76);
    type(field(panel, "Own scale 1 :"), "9000");
    expect(patches.at(-1)?.archPartScale).toBe(500);
  });

  it("goes back to the scale the catalogue is drawn at, which is kept as none", () => {
    window.localStorage.setItem(ARCH_PART_SCALE_STORAGE_KEY, "87");
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount({ archPartScale: 87 }, false, (patch) => patches.push(patch));
    expect(scaleSelect(panel).value).toBe("87");
    choose(scaleSelect(panel), "45");
    expect(patches.at(-1)).toHaveProperty("archPartScale", undefined);
    expect(readArchPartScale()).toBeUndefined();
  });
});

describe("keep proportions for a building part's own width and height", () => {
  it("takes the height and the relief along with a typed width when it is on", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount({ archPartWidth: 20, archPartHeight: 30, archPartRelief: 2 }, true, (patch) => patches.push(patch));
    type(field(panel, "Part width"), "40");
    expect(patches.at(-1)).toMatchObject({ archPartWidth: 40, archPartHeight: 60, archPartRelief: 4 });
    type(field(panel, "Part height"), "15");
    expect(patches.at(-1)).toMatchObject({ archPartWidth: 10, archPartHeight: 15, archPartRelief: 1 });
  });

  it("changes the one size only when it is off", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount({ archPartWidth: 20, archPartHeight: 30, archPartRelief: 2 }, false, (patch) => patches.push(patch));
    type(field(panel, "Part width"), "40");
    expect(patches.at(-1)).toMatchObject({ archPartWidth: 40 });
    expect(patches.at(-1)).not.toHaveProperty("archPartHeight");
    expect(patches.at(-1)).not.toHaveProperty("archPartRelief");
  });

  it("leaves the other settings alone when it is on", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount({ archPartWidth: 20, archPartHeight: 30, archPartRelief: 2 }, true, (patch) => patches.push(patch));
    type(field(panel, "Relief depth"), "3");
    expect(patches.at(-1)).toMatchObject({ archPartRelief: 3 });
    expect(patches.at(-1)).not.toHaveProperty("archPartWidth");
  });

  it("has the switch under the part's own sizes", () => {
    const { panel } = mount({}, true);
    const switchRow = [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((label) => label.textContent === "Keep proportions")!;
    expect(switchRow.querySelector<HTMLInputElement>("input")?.checked).toBe(true);
    const below = (name: string) => Boolean(row(panel, name)!.compareDocumentPosition(switchRow) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(below("Part width")).toBe(true);
    expect(below("Relief depth")).toBe(true);
  });
});
