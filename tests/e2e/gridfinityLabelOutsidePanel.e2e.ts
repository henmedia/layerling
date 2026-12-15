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
 * Wall labels in a Gridfinity bin's settings (Discussion #2509): a choice for each wall that can take one, the wall's
 * text under it once the pocket is built, a note where it is not, and Add labels with its hint, also without
 * Swappable labels.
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

/** A bin of 2 x 1 x 3 units. */
const bin: Partial<WorkplaneShape> = { width: 83.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" };

function mount(fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, actions: Partial<Parameters<typeof ShapeInspector>[0]> = {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...bin, ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {}, ...actions }));
  });
  return container;
}

const toggleNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent?.startsWith(name));
const selectNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.querySelector("span")?.textContent === name)?.querySelector("select");
function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
const addLabels = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>("button.inspector-action-button")].find((button) => button.textContent === "Add labels");
const textFields = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLInputElement>("input[type=text]")].filter((input) => input.closest("label")?.textContent?.startsWith("Text"));
const hints = (panel: HTMLElement) => [...panel.querySelectorAll(".property-hint, .select-property-hint")].map((note) => note.textContent ?? "");

describe("a Gridfinity bin's wall labels (Discussion #2509)", () => {
  it("offers a choice for each wall and sets a pocket in one change, without Swappable labels", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({}, (patch) => patches.push(patch));
    for (const name of ["Wall label at the back", "Wall label at the front", "Wall label on the left", "Wall label on the right"]) {
      expect(selectNamed(panel, name)!.value, name).toBe("none");
    }
    choose(selectNamed(panel, "Wall label at the front")!, "wall");
    expect(patches).toEqual([{ gridfinityLabelOutsideFront: "wall" }]);
  });

  it("takes it off as not set", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({ gridfinityLabelOutsideFront: "wall" }, (patch) => patches.push(patch));
    choose(selectNamed(panel, "Wall label at the front")!, "none");
    expect(patches).toEqual([{ gridfinityLabelOutsideFront: undefined }]);
  });

  it("shows the wall's text under the choice once the pocket is built, and writes it to the wall's text", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    expect(textFields(mount({}))).toHaveLength(0);
    act(() => root?.unmount());
    const panel = mount({ gridfinityLabelOutsideFront: "wall", gridfinityLabelFrontText: "M3" }, (patch) => patches.push(patch));
    const [field] = textFields(panel);
    expect(field.value).toBe("M3");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "M4 x 12");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(patches.at(-1)).toEqual({ gridfinityLabelFrontText: "M4 x 12" });
  });

  it("says why a wall gets no pocket: a label shelf on it, or no room", () => {
    const shelf = mount({ gridfinityLabelOutsideFront: "wall", gridfinityLabelFront: true });
    expect(hints(shelf)).toContain("This wall has a label shelf, so it takes no pocket. Choose On a wedge instead.");
    act(() => root?.unmount());
    // A text too long for the label's capitals to stay 3 mm high: the note under the wall's Text.
    expect(hints(mount({ gridfinityLabelOutsideFront: "wall", gridfinityLabelFrontText: "M".repeat(24) }))).toContain("On this wall's label the capitals would be under 3 mm high, so the label is made without the text. Use a shorter text.");
    act(() => root?.unmount());
    // On the half grid a wall one cell long (20.5 mm) leaves a label under 10 mm; the wall beside it takes one.
    const narrow = mount({ width: 20.5, gridfinityHalfGrid: true, gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLeft: "wall" });
    expect(hints(narrow)).toContain("No room for a wall label on this wall: its straight part between the corners needs to be at least 13.2 mm long. Make the wall longer or the corner radius smaller.");
    expect(textFields(narrow)).toHaveLength(1);
    act(() => root?.unmount());
    // Under 3 units the label rows go, and the note under Units high says the wall labels come back at 3.
    const low = mount({ gridfinityLabelOutsideFront: "wall", height: 14 + GRIDFINITY_LIP_HEIGHT });
    expect(selectNamed(low, "Wall label at the front")).toBeUndefined();
    expect(hints(low)).toContain("A bin under 3 units high has no label shelves or wall labels; the ones you set come back at 3 units.");
  });

  it("offers no choice on a side switched open or with an overhang, nor on a tray, and offers it where label shelves have no room", () => {
    const open = mount({ gridfinityOpenFront: true, gridfinityOverhangLeft: 10 });
    expect(selectNamed(open, "Wall label at the front")).toBeUndefined();
    expect(selectNamed(open, "Wall label on the left")).toBeUndefined();
    expect(selectNamed(open, "Wall label at the back")).toBeDefined();
    act(() => root?.unmount());
    expect(selectNamed(mount({ gridfinityType: "tray", height: 20 }), "Wall label at the back")).toBeUndefined();
    act(() => root?.unmount());
    // A floor raised to 16 mm leaves no room for a label shelf: no shelf switch, but the wall label's choice, built.
    const raised = mount({ gridfinityFloorHeight: 16, gridfinityLabelOutsideFront: "wall" });
    expect(toggleNamed(raised, "Label shelf at the front")).toBeUndefined();
    expect(selectNamed(raised, "Wall label at the front")?.value).toBe("wall");
  });

  it("offers Add labels with the wall labels' hint, also without Swappable labels", () => {
    let made = 0;
    const panel = mount({ gridfinityLabelOutsideFront: "wall" }, undefined, { onGridfinityLabels: () => { made += 1; } });
    expect(panel.textContent).toContain("Wall labels: a pocket in the outside of the wall");
    expect(panel.textContent).not.toContain("Swappable labels: each shelf with room has a slot");
    act(() => addLabels(panel)!.click());
    expect(made).toBe(1);
    act(() => root?.unmount());
    // Both kinds of slot: both hints.
    const both = mount({ gridfinityLabelOutsideFront: "wall", gridfinityLabelBack: true, gridfinityLabelSwap: true, height: 42 + GRIDFINITY_LIP_HEIGHT }, undefined, { onGridfinityLabels: () => {} });
    expect(both.textContent).toContain("Wall labels: a pocket in the outside of the wall");
    expect(both.textContent).toContain("Swappable labels: each shelf with room has a slot");
    act(() => root?.unmount());
    // A shelf too narrow for a slot keeps its note beside a wall label.
    const noSlot = mount({ gridfinityLabelOutsideFront: "wall", gridfinityLabelBack: true, gridfinityLabelBackWidth: 5, gridfinityLabelSwap: true });
    expect(hints(noSlot).some((hint) => hint.startsWith("No shelf takes a slot"))).toBe(true);
  });
});
