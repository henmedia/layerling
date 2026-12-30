// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { type GridfinityLabelTextControls, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { GRIDFINITY_LIP_HEIGHT } from "@/lib/gridfinityGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Swappable labels in a Gridfinity bin's settings (Discussion #2509): a switch below the shelves' settings, Add
 * labels with its hint once a shelf has a slot, a note where none could be cut, and the font row for the labels' letters;
 * Square shelf corners, and the notes under Units high and under a text too long for its label; a label's own Text field.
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
const cornerSelect = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLElement>(".select-property")].find((row) => row.querySelector("span")?.textContent === "Shelf corners")?.querySelector("select");
const cornerSize = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((row) => row.querySelector(".range-property-name")?.textContent === "Corner size");
const hints = (panel: HTMLElement) => [...panel.querySelectorAll(".property-hint, .select-property-hint")].map((note) => note.textContent ?? "");

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function press(input: HTMLInputElement, key: string) {
  act(() => input.focus());
  act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })); });
}

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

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

describe("what a Gridfinity bin's settings say about its label shelves (Discussion #2509, round 2)", () => {
  it("offers Square beside Round and Chamfer, which leaves the corners out and hides their size", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({}, (patch) => patches.push(patch));
    expect([...cornerSelect(panel)!.options].map((option) => option.text)).toEqual(["Square", "Round", "Chamfer"]);
    expect(cornerSelect(panel)!.value).toBe("round");
    // From 0.5 mm, so a drag ends at a corner and only Square leaves it out; a smaller size set through the MCP stays in reach.
    expect(cornerSize(panel)!.querySelector<HTMLInputElement>("input[type=range]")!.min).toBe("0.5");
    act(() => root?.unmount());
    expect(cornerSize(mount({ gridfinityLabelCornerSize: 0.3 }))!.querySelector<HTMLInputElement>("input[type=range]")!.min).toBe("0.3");
    act(() => root?.unmount());
    const panelAgain = mount({}, (patch) => patches.push(patch));
    choose(cornerSelect(panelAgain)!, "square");
    expect(patches).toEqual([{ gridfinityLabelCornerSize: 0 }]);
  });

  it("shows corners of size 0 as Square without their size, and brings the size back with Round or Chamfer", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({ gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 0 }, (patch) => patches.push(patch));
    expect(cornerSelect(panel)!.value).toBe("square");
    expect(cornerSize(panel)).toBeUndefined();
    choose(cornerSelect(panel)!, "round");
    choose(cornerSelect(panel)!, "chamfer");
    expect(patches).toEqual([{ gridfinityLabelCorner: "round", gridfinityLabelCornerSize: 2 }, { gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 2 }]);
  });

  it("leaves the corner rows out where the bin leaves no room for a corner", () => {
    // A half-size bin 20.5 mm across with a 5.25 mm wall still takes a shelf, but no corner beside it.
    const panel = mount({ width: 20.5, gridfinityHalfGrid: true, gridfinityWallThickness: 5.25 });
    expect(toggleNamed(panel, "Swappable labels")).toBeTruthy();
    expect(cornerSelect(panel)).toBeUndefined();
  });

  it("keeps the size when only the kind of corner changes", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    choose(cornerSelect(mount({ gridfinityLabelCornerSize: 4 }, (patch) => patches.push(patch)))!, "chamfer");
    expect(patches).toEqual([{ gridfinityLabelCorner: "chamfer" }]);
  });

  it("says under Units high that label shelves need 3 units, only while a shelf is set on a lower bin", () => {
    const note = "A bin under 3 units high has no label shelves; the shelves you set come back at 3 units.";
    const units = (count: number) => ({ height: 7 * count + GRIDFINITY_LIP_HEIGHT });
    const compartmentLabel = { gridfinityLabelBack: false, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" as const }] };
    // Shown for shelves that come back at 3 units; not without shelves set, for a wall's in a bin with dividers (also at
    // 1 unit, where they are not built), a compartment's in one without or of a compartment the count leaves out, one on
    // a wall switched open, or where a raised floor leaves no room at 3 units.
    for (const [fields, shown] of [
      [units(2), true],
      [{ ...units(2), ...compartmentLabel }, true],
      [{ ...units(2), gridfinityLabelBack: false }, false],
      [{ ...units(1), gridfinityCompartmentsX: 2 }, false],
      [{ ...units(2), gridfinityCompartmentsX: 2 }, false],
      [{ ...units(1), ...compartmentLabel }, true],
      [{ ...units(2), gridfinityLabelBack: false, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" as const }] }, false],
      [{ ...units(2), ...compartmentLabel, gridfinityCompartmentLabels: [{ column: 4, row: 0, side: "back" as const }] }, false],
      [{ ...units(2), gridfinityOpenBack: true }, false],
      // A floor of 16 mm leaves no room at 3 units (they come at 4); one of 13 mm still does.
      [{ ...units(2), gridfinityFloorHeight: 16 }, false],
      [{ ...units(2), gridfinityFloorHeight: 13 }, true],
    ] as const) {
      expect(hints(mount(fields)).includes(note)).toBe(shown);
      act(() => root?.unmount());
    }
    expect(hints(mount(units(3)))).not.toContain(note);
  });

  it("words the note under a too long text for the label where the shelf has a slot", () => {
    const long = { gridfinityLabelBackLength: 30, gridfinityLabelBackText: "W".repeat(24) };
    expect(hints(mount({ ...long, gridfinityLabelSwap: true })).some((note) => note.startsWith("On this shelf's label the capitals would be under 3 mm high"))).toBe(true);
    act(() => root?.unmount());
    expect(hints(mount(long)).some((note) => note.startsWith("On this shelf the capitals would be under 3 mm high"))).toBe(true);
  });
});

describe("a swappable label's Text field (Discussion #2509)", () => {
  // A shape without a shelf of its own, so the only Text row is the label's.
  const plain: Partial<WorkplaneShape> = { gridfinityLabelBack: false };
  const textRow = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label.text-property")].find((row) => row.querySelector("span")?.textContent?.startsWith("Text"));
  const controls = (fields: Partial<GridfinityLabelTextControls> = {}): GridfinityLabelTextControls => ({ value: "M3", lettersLeftOut: false, ready: true, onChange: () => {}, ...fields });

  function type(input: HTMLInputElement, text: string) {
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  it("shows the label's text and hands what is typed on", () => {
    const typed: string[] = [];
    const panel = mount(plain, undefined, { gridfinityLabelText: controls({ onChange: (text) => typed.push(text) }) });
    const input = textRow(panel)!.querySelector("input")!;
    expect(input.value).toBe("M3");
    expect(input.maxLength).toBe(24);
    type(input, "Washers");
    expect(typed).toEqual(["Washers"]);
    // Its explanation sits behind the i until the letters are left out.
    expect(hints(panel).some((note) => note.includes("This label's own text"))).toBe(true);
  });

  it("says so under the field when the letters are left out, and is off until the plates are built or on a locked label", () => {
    expect(hints(mount(plain, undefined, { gridfinityLabelText: controls({ lettersLeftOut: true }) }))).toContainEqual(expect.stringContaining("capitals would be under 3 mm"));
    act(() => root?.unmount());
    expect(textRow(mount(plain, undefined, { gridfinityLabelText: controls({ ready: false }) }))!.querySelector("input")!.disabled).toBe(true);
    act(() => root?.unmount());
    expect(textRow(mount({ ...plain, locked: true }, undefined, { gridfinityLabelText: controls() }))!.querySelector("input")!.disabled).toBe(true);
    act(() => root?.unmount());
    expect(textRow(mount(plain))).toBeUndefined();
  });
});

describe("the Label catch switch (Discussion #2509)", () => {
  it("shows once a label has a slot, below Swappable labels or below the wall labels, and once only", () => {
    const rows = (fields: Partial<WorkplaneShape>) => {
      const panel = mount(fields);
      const count = [...panel.querySelectorAll("label.check-property")].filter((row) => row.textContent?.startsWith("Label catch")).length;
      act(() => root?.unmount());
      return count;
    };
    expect(rows({})).toBe(0);
    expect(rows({ gridfinityLabelSwap: true })).toBe(1);
    expect(rows({ gridfinityLabelOutsideFront: "wall" })).toBe(1);
    expect(rows({ gridfinityLabelSwap: true, gridfinityLabelOutsideFront: "wall" })).toBe(1);
    // A bin with its floor raised to the top is solid: no label shelves, only a wedge.
    expect(rows({ gridfinityLabelBack: false, gridfinityFloorHeight: 42, gridfinityLabelOutsideFront: "wedge" })).toBe(1);
    // Two units high, the walls have no room for the label still set on one.
    expect(rows({ gridfinityLabelBack: false, height: 14 + 4.4, gridfinityLabelOutsideFront: "wall" })).toBe(0);
    // Set, but not built: a shelf too narrow for a slot, and a pocket too wide for its wall.
    expect(rows({ gridfinityLabelSwap: true, gridfinityLabelBackWidth: 5 })).toBe(0);
    expect(rows({ gridfinityLabelBack: false, height: 21 + 4.4, gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideWidthFront: 40 })).toBe(0);
  });

  it("is off to begin with, and switches on in one change", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const toggle = toggleNamed(mount({ gridfinityLabelSwap: true }, (patch) => patches.push(patch)), "Label catch")!.querySelector("input")!;
    expect(toggle.checked).toBe(false);
    act(() => toggle.click());
    expect(patches).toEqual([{ gridfinityLabelCatch: true }]);
  });

  it("has a height for the shelves' ridges and one for the wall labels', each with such a label and the switch on", () => {
    const names = (fields: Partial<WorkplaneShape>) => {
      const text = mount(fields).textContent ?? "";
      act(() => root?.unmount());
      return ["Shelf ridge (mm)", "Pocket ridge (mm)"].filter((name) => text.includes(name));
    };
    const swap = { gridfinityLabelSwap: true } as const;
    const wall = { gridfinityLabelOutsideFront: "wall" } as const;
    expect(names({ ...swap, ...wall })).toEqual([]);
    expect(names({ ...swap, gridfinityLabelCatch: true })).toEqual(["Shelf ridge (mm)"]);
    expect(names({ ...wall, gridfinityLabelCatch: true })).toEqual(["Pocket ridge (mm)"]);
    expect(names({ ...swap, ...wall, gridfinityLabelCatch: true })).toEqual(["Shelf ridge (mm)", "Pocket ridge (mm)"]);
  });

  it.each([["Shelf ridge (mm)", "gridfinityLabelCatchShelf", "0.25"], ["Pocket ridge (mm)", "gridfinityLabelCatchWall", "0.15"]] as const)("sets the %s in one change each, 0 for none", (name, key, start) => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const field = (fields: Partial<WorkplaneShape> = {}, workspace = DEFAULT_WORKPLANE_WORKSPACE) => {
      const panel = mount({ gridfinityLabelSwap: true, gridfinityLabelOutsideFront: "wall", gridfinityLabelCatch: true, ...fields }, (patch) => patches.push(patch), { workspace });
      return [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((row) => row.querySelector(".range-property-name")?.textContent === name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    };
    const input = field();
    expect(input.value).toBe(start);
    for (const [typed, height] of [["0.4", 0.4], ["0.05", 0.1], ["5", 0.6], ["0.42", 0.4], ["0", 0]] as const) {
      patches.length = 0;
      type(input, typed);
      expect(patches, typed).toEqual([{ [key]: height }]);
    }
    for (const [from, arrow, to] of [[0.1, "ArrowDown", 0], [0, "ArrowUp", 0.1], [0.25, "ArrowUp", 0.3]] as const) {
      act(() => root?.unmount());
      patches.length = 0;
      press(field({ [key]: from }), arrow);
      expect(patches, arrow).toEqual([{ [key]: to }]);
    }
    // In mm in an inch workspace too, so that a low ridge does not read as 0 and 0 can be typed over it.
    act(() => root?.unmount());
    patches.length = 0;
    const inches = field({}, { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)" });
    expect(inches.value).toBe(start);
    type(inches, "0");
    expect(patches).toEqual([{ [key]: 0 }]);
  });
});
