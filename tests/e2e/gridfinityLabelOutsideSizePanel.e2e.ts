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
 * A wall label's Label length and Label width in a Gridfinity bin's or tray's settings (Discussion #2509): the rows under
 * a built label with their limits in the notes, one change for each value typed, the box growing with a wedge's width,
 * and the notes where a bin or tray is too low for the label.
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

/** A bin of 2 x 1 x 4 units, and a tray of 120 x 80 x 30 mm. */
const bin: Partial<WorkplaneShape> = { width: 83.5, depth: 41.5, height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" };
const tray: Partial<WorkplaneShape> = { width: 120, depth: 80, height: 30, gridfinityType: "tray" };

function mount(fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const rangeNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].filter((row) => row.querySelector(".range-property-name")?.textContent === name);
const fieldOf = (row: HTMLLabelElement) => row.querySelector<HTMLInputElement>("input:not([type=range])")!;
const hints = (panel: HTMLElement) => [...panel.querySelectorAll(".property-hint, .select-property-hint")].map((note) => note.textContent ?? "");

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("a wall label's length and width in the settings (Discussion #2509)", () => {
  it("shows today's sizes under a pocket, its limits and the lip it cuts, and sets each in one change within them", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({ ...bin, gridfinityLabelOutsideFront: "wall" }, (patch) => patches.push(patch));
    const [length] = rangeNamed(panel, "Label length");
    const [width] = rangeNamed(panel, "Label width");
    expect([fieldOf(length).value, fieldOf(width).value]).toEqual(["30", "17.00"]);
    expect(hints(panel)).toContain("Up to 72.8 mm on this wall, as much as its straight part between the corners leaves room for. The stacking lip is cut away over the label's length, so a bin or tray stacked on this one sits less firmly on this side.");
    expect(hints(panel)).toContain("How far down the wall the label reaches: up to 24.05 mm here.");
    type(fieldOf(length), "70");
    type(fieldOf(width), "22");
    type(fieldOf(length), "200");
    expect(patches).toEqual([{ gridfinityLabelOutsideLengthFront: 70 }, { gridfinityLabelOutsideWidthFront: 22 }, { gridfinityLabelOutsideLengthFront: 72.8 }]);
  });

  it("grows the box and moves the bin when a wedge's label is made wider, its reach in the note", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({ ...bin, depth: 41.5 + 10.8, gridfinityLabelOutsideFront: "wedge" }, (patch) => patches.push(patch));
    const [width] = rangeNamed(panel, "Label width");
    expect(fieldOf(width).value).toBe("8.01");
    expect(hints(panel).some((note) => note.startsWith("A wider label makes the slope longer, so the wedge stands further out: up to "))).toBe(true);
    // No lip note on a wedge, which leaves the lip whole.
    expect(hints(panel)).toContain("Up to 72.8 mm on this wall, as much as its straight part between the corners leaves room for.");
    type(fieldOf(width), "12");
    expect(patches.at(-1)).toMatchObject({ gridfinityLabelOutsideWidthFront: 12, depth: 41.5 + 13.62, z: expect.closeTo(1.41, 9) });
  });

  it("says how many units a bin too low for its label's width needs, and keeps the rows to make it narrower", () => {
    const panel = mount({ ...bin, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideWidthFront: 22 });
    expect(hints(panel)).toContain("The bin is too low for a label this wide: make it at least 4 units high, or the label 17.05 mm wide or less.");
    expect(rangeNamed(panel, "Label width")).toHaveLength(1);
  });
});

describe("wall labels in a tray's settings (Discussion #2509)", () => {
  it("offers them, says the wedge stands beyond the tray's size, and keeps the Width row the body's", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({ ...tray, width: 120 + 13.62, gridfinityLabelOutsideRight: "wedge", gridfinityLabelOutsideWidthRight: 12 }, (patch) => patches.push(patch));
    expect(hints(panel)).toContain("The wedge stands 13.62 mm out of the wall, outside the tray's Length and Width.");
    // Its pull is the tray's, not a bin's.
    expect(hints(panel)).toContain("The height of a ridge at the wedge's foot, to pull the tray out by like a drawer: 0 for none, up to 2 mm.");
    const [width] = rangeNamed(panel, "Width");
    expect(fieldOf(width).value).toBe("120.00");
    type(fieldOf(width), "100");
    expect(patches.at(-1)).toMatchObject({ width: 113.62 });
  });

  it("writes the Length row as the body's, the box taking in the back and front wedges' reach", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    // The 12 mm label's wedge on the back stands 13.62 mm out, the default one on the front 10.8 mm.
    const panel = mount({ ...tray, depth: 80 + 13.62 + 10.8, gridfinityLabelOutsideBack: "wedge", gridfinityLabelOutsideWidthBack: 12, gridfinityLabelOutsideFront: "wedge" }, (patch) => patches.push(patch));
    const [length] = rangeNamed(panel, "Length");
    expect(fieldOf(length).value).toBe("80.00");
    type(fieldOf(length), "60");
    expect(patches.at(-1)).toMatchObject({ depth: expect.closeTo(60 + 13.62 + 10.8, 9) });
  });

  it("says how tall a tray too low for its label has to be, or how narrow the label must be", () => {
    const low = mount({ ...tray, height: 10, gridfinityLabelOutsideFront: "wall" });
    expect(hints(low)).toContain("The tray is too low for this label: make it at least 16.2 mm high, or the label 10.8 mm wide or less.");
    act(() => root?.unmount());
    const flat = mount({ ...tray, height: 3, gridfinityLabelOutsideFront: "wall" });
    expect(hints(flat)).toContain("The tray is too low for this label: make it at least 16.2 mm high.");
    // A wall that takes no label at all gives the Label width row no width to go up to.
    expect(hints(flat)).toContain("How far down the wall the label reaches.");
    expect(hints(flat).some((note) => note.startsWith("How far down the wall the label reaches: up to"))).toBe(false);
  });
});
