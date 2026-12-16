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
 * Wall labels on wedges in a Gridfinity bin's settings (Discussion #2509): the wedge as a wall's third choice, written
 * with the box it grows and the bin moved so its feet stay put, its pull and text under it, one angle for all wedges,
 * and a note where a wedge or pocket is set but not built.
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
/** The same bin with a front wedge at 45 degrees, its box 10.8 mm deeper and set 5.4 mm forward. */
const wedged: Partial<WorkplaneShape> = { ...bin, depth: 52.3, z: 5.4, gridfinityLabelOutsideFront: "wedge" };

function mount(fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...bin, ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const selectNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.select-property")].find((row) => row.querySelector("span")?.textContent === name)?.querySelector("select");
const toggleNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent?.startsWith(name))?.querySelector("input");
const rangeNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((row) => row.querySelector(".range-property-name")?.textContent === name);
const textFields = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLInputElement>("input[type=text]")].filter((input) => input.closest("label")?.textContent?.startsWith("Text"));
const sideNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].find((input) => (input.closest("label")?.textContent ?? "").includes(name));
const hints = (panel: HTMLElement) => [...panel.querySelectorAll(".property-hint, .select-property-hint")].map((note) => note.textContent ?? "");

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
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

describe("a Gridfinity bin's wall labels on wedges (Discussion #2509)", () => {
  it("offers the wedge beside the pocket, and sets it with the box it grows in one change, the feet staying put", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({}, (patch) => patches.push(patch));
    const front = selectNamed(panel, "Wall label at the front")!;
    expect([...front.options].map((option) => option.textContent)).toEqual(["None", "In the wall", "On a wedge"]);
    choose(front, "wedge");
    expect(patches).toEqual([{ gridfinityLabelOutsideFront: "wedge", width: 83.5, depth: 52.3, size: 83.5, x: 0, z: 5.4 }]);
  });

  it("takes the wedge off, or puts the label in the wall instead, giving the box back", () => {
    for (const value of ["none", "wall"]) {
      const patches: Array<Partial<WorkplaneShape>> = [];
      choose(selectNamed(mount(wedged, (patch) => patches.push(patch)), "Wall label at the front")!, value);
      expect(patches).toEqual([{ gridfinityLabelOutsideFront: value === "wall" ? "wall" : undefined, width: 83.5, depth: 41.5, size: 83.5, x: 0, z: 0 }]);
      act(() => root?.unmount());
    }
  });

  it("shows the wedge's reach, its pull, the wall's text and one angle for all wedges", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({ ...wedged, gridfinityLabelFrontText: "M3" }, (patch) => patches.push(patch));
    expect(hints(panel)).toContain("The wedge stands 10.8 mm out of the wall, so leave the next cell on this side free.");
    expect(textFields(panel).map((field) => field.value)).toEqual(["M3"]);
    const pull = rangeNamed(panel, "Pull")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    expect(pull.value).toBe("0.00");
    // A height typed is one change, to 0.1 mm, at least 0.4 mm and at most 2 mm.
    for (const [typed, height] of [["1.5", 1.5], ["0.2", 0.4], ["5", 2], ["1.04", 1]] as const) {
      const before = patches.length;
      type(pull, typed);
      expect(patches.slice(before), typed).toEqual([{ gridfinityLabelWedgePullFront: height }]);
    }
    const angle = rangeNamed(panel, "Wedge angle")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    type(angle, "30");
    // 2.3 mm further out at 30 degrees: the box grows and the bin moves half of it.
    expect(patches.at(-1)).toMatchObject({ gridfinityLabelWedgeAngle: 30, depth: 54.6, z: expect.closeTo(6.55, 9) });
    act(() => root?.unmount());
    // No angle without a wedge, and no pull on a pocket.
    const plain = mount({ gridfinityLabelOutsideFront: "wall" });
    expect(rangeNamed(plain, "Wedge angle")).toBeUndefined();
    expect(rangeNamed(plain, "Pull")).toBeUndefined();
  });

  it("shows a pull's height and takes it off at 0, in one change", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const pull = rangeNamed(mount({ ...wedged, gridfinityLabelWedgePullFront: 1.5 }, (patch) => patches.push(patch)), "Pull")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    expect(pull.value).toBe("1.50");
    type(pull, "0");
    expect(patches).toEqual([{ gridfinityLabelWedgePullFront: undefined }]);
  });

  it("takes a height typed under 0.4 mm over a pull as 0.4 mm, not as none", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const pull = rangeNamed(mount({ ...wedged, gridfinityLabelWedgePullFront: 1.5 }, (patch) => patches.push(patch)), "Pull")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    type(pull, "0.2");
    expect(patches).toEqual([{ gridfinityLabelWedgePullFront: 0.4 }]);
  });

  it("steps between none and the lowest pull with Up and Down in one step each", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const down = rangeNamed(mount({ ...wedged, gridfinityLabelWedgePullFront: 0.4 }, (patch) => patches.push(patch)), "Pull")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    press(down, "ArrowDown");
    expect([patches, down.value]).toEqual([[{ gridfinityLabelWedgePullFront: undefined }], "0.00"]);
    act(() => root?.unmount());
    patches.length = 0;
    const up = rangeNamed(mount(wedged, (patch) => patches.push(patch)), "Pull")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    press(up, "ArrowUp");
    expect([patches, up.value]).toEqual([[{ gridfinityLabelWedgePullFront: 0.4 }], "0.40"]);
  });

  it("says why a wedge is not built: a bin too low for it, or a side that has since taken an overhang or been switched open", () => {
    const kept = "The wedge keeps its room beside the bin all the same, so leave the next cell free.";
    // Too low without the stacking lip, or with a lip chamfer over 0.1 mm: each says what to change, and that the room stays.
    for (const [fields, note] of [
      [{ gridfinityLip: false, height: 21 }, "The bin is too low for the wedge: it would reach below the top of the feet. Make the bin 4 units high or switch Stacking lip on."],
      [{ gridfinityLipChamfer: 0.5 }, "The bin is too low for the wedge with this lip chamfer: it would reach below the top of the feet. Make the bin taller or set Lip chamfer to 0.1 mm or less."],
    ] as const) {
      const low = mount({ ...wedged, ...fields });
      expect(hints(low), note).toContain(`${note} ${kept}`);
      expect(textFields(low), note).toHaveLength(0);
      expect(rangeNamed(low, "Pull"), note).toBeUndefined();
      act(() => root?.unmount());
    }
    // A wall too short for the label: a half-grid bin one cell deep, its left wedge 10.8 mm out.
    const room = "No room for a wall label on this wall: its straight part between the corners needs to be at least 13.2 mm long. Make the wall longer or the corner radius smaller.";
    const short = mount({ ...bin, gridfinityHalfGrid: true, width: 41.5 + 10.8, depth: 20.5, gridfinityLabelOutsideLeft: "wedge" });
    expect(hints(short)).toContain(`${room} ${kept}`);
    act(() => root?.unmount());
    // A pocket there takes no room, so its note stands alone.
    const pocket = mount({ ...bin, gridfinityHalfGrid: true, width: 41.5, depth: 20.5, gridfinityLabelOutsideLeft: "wall" });
    expect(hints(pocket)).toContain(room);
    act(() => root?.unmount());
    const blocked = "This side is switched open or has an overhang, so it takes no wall label. Close the side or take the overhang off to have it back.";
    // A pocket or a wedge alike keeps its row there, with the note and its value, and nothing under it.
    for (const label of ["wall", "wedge"] as const) {
      for (const fields of [{ depth: 51.75, gridfinityOverhangFront: 10 }, { gridfinityOpenFront: true }]) {
        const panel = mount({ ...bin, ...fields, gridfinityLabelOutsideFront: label, gridfinityLabelFrontText: "M3" });
        const context = `${label} ${JSON.stringify(fields)}`;
        expect(selectNamed(panel, "Wall label at the front")?.value, context).toBe(label);
        expect(hints(panel), context).toContain(blocked);
        expect(textFields(panel), context).toHaveLength(0);
        expect(rangeNamed(panel, "Wedge angle"), context).toBeUndefined();
        act(() => root?.unmount());
      }
    }
    // Not set, such a side shows no row.
    expect(selectNamed(mount({ ...bin, gridfinityOpenFront: true }), "Wall label at the front")).toBeUndefined();
  });

  it("says under Units high that a wedge keeps its room on a bin under 3 units, where its row is gone", () => {
    const kept = "A wall's wedge is not built on a bin this low, but keeps its room beside the bin, so leave the next cell free.";
    const low = mount({ ...wedged, height: 14 + GRIDFINITY_LIP_HEIGHT });
    expect(selectNamed(low, "Wall label at the front")).toBeUndefined();
    expect(rangeNamed(low, "Wedge angle")).toBeUndefined();
    expect(hints(low)).toContain(`A bin under 3 units high has no label shelves or wall labels; the ones you set come back at 3 units. ${kept}`);
    act(() => root?.unmount());
    // Without the lip, or with a lip chamfer over 0.1 mm, 3 units are still too low for the wedge: its own note stands alone.
    for (const fields of [{ gridfinityLip: false, height: 14 }, { height: 14 + GRIDFINITY_LIP_HEIGHT, gridfinityLipChamfer: 0.5 }]) {
      expect(hints(mount({ ...wedged, ...fields })), JSON.stringify(fields)).toContain(kept);
      act(() => root?.unmount());
    }
    // A pocket takes no room, so the note stays as it was.
    const pocket = mount({ ...bin, gridfinityLabelOutsideFront: "wall", height: 14 + GRIDFINITY_LIP_HEIGHT });
    expect(hints(pocket).some((note) => note.includes(kept))).toBe(false);
    act(() => root?.unmount());
    expect(hints(mount(wedged)).some((note) => note.includes(kept))).toBe(false);
  });

  it("keeps the feet in place when Units high or the stacking lip changes, as the wedge's room does not depend on them", () => {
    // A filled bin with a side still switched open from before, its wedge taking no room, is changed the same way.
    for (const fields of [wedged, { ...bin, gridfinityFloorHeight: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityOpenFront: true, gridfinityLabelOutsideFront: "wedge" as const }]) {
      const context = JSON.stringify(fields);
      const patches: Array<Partial<WorkplaneShape>> = [];
      const units = rangeNamed(mount(fields, (patch) => patches.push(patch)), "Units high")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
      type(units, "4");
      act(() => toggleNamed(container!, "Stacking lip")!.click());
      act(() => root?.unmount());
      expect(patches, context).toHaveLength(2);
      for (const patch of patches) {
        expect(patch, context).toMatchObject({ width: 83.5, depth: fields.depth });
        expect(patch.x, context).toBeUndefined();
        expect(patch.z, context).toBeUndefined();
      }
    }
  });

  it("gives a wedge's room back when its side is switched open, and takes it again when the side is closed", () => {
    const patches: Array<Partial<WorkplaneShape>> = [];
    const switchSide = (fields: Partial<WorkplaneShape>, name: string) => {
      const side = sideNamed(mount(fields, (patch) => patches.push(patch)), name)!;
      act(() => side.click());
      act(() => root?.unmount());
      return patches.at(-1);
    };
    expect(switchSide(wedged, "Open at the front")).toEqual({ gridfinityOpenFront: true, width: 83.5, depth: 41.5, size: 83.5, x: 0, z: 0 });
    expect(switchSide({ ...bin, gridfinityOpenFront: true, gridfinityLabelOutsideFront: "wedge" }, "Open at the front")).toEqual({ gridfinityOpenFront: false, width: 83.5, depth: 52.3, size: 83.5, x: 0, z: 5.4 });
    // Another side's switch moves nothing.
    expect(switchSide(wedged, "Open at the back")).toEqual({ gridfinityOpenBack: true });
  });

  it("switches a side's opening off when its wall is given a pocket or a wedge, in the same change", () => {
    for (const value of ["wall", "wedge"]) {
      const patches: Array<Partial<WorkplaneShape>> = [];
      const panel = mount({ ...bin, gridfinityOpenFront: true, gridfinityLabelOutsideFront: value === "wall" ? "wedge" : "wall" }, (patch) => patches.push(patch));
      choose(selectNamed(panel, "Wall label at the front")!, value);
      act(() => root?.unmount());
      expect(patches, value).toEqual([{ gridfinityLabelOutsideFront: value, gridfinityOpenFront: false, ...(value === "wedge" ? { width: 83.5, depth: 52.3, size: 83.5, x: 0, z: 5.4 } : {}) }]);
    }
    // Taking the label off leaves the opening as it is.
    const patches: Array<Partial<WorkplaneShape>> = [];
    choose(selectNamed(mount({ ...bin, gridfinityOpenFront: true, gridfinityLabelOutsideFront: "wall" }, (patch) => patches.push(patch)), "Wall label at the front")!, "none");
    expect(patches).toEqual([{ gridfinityLabelOutsideFront: undefined }]);
  });

  it("shows the switch of a side still switched open on a bin that cannot open, so the wall's label can have it back", () => {
    const filled = { ...bin, gridfinityFloorHeight: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityLabelOutsideFront: "wedge" as const };
    const panel = mount({ ...filled, gridfinityOpenFront: true });
    expect(hints(panel)).toContain("This side is switched open or has an overhang, so it takes no wall label. Close the side or take the overhang off to have it back.");
    expect(sideNamed(panel, "Open at the front")?.checked).toBe(true);
    expect(sideNamed(panel, "Open at the back")).toBeUndefined();
    act(() => root?.unmount());
    expect(sideNamed(mount(filled), "Open at the front")).toBeUndefined();
  });

  it("offers only the wedge on a solid bin, and a wedge beside a label shelf on the same wall", () => {
    const solid = mount({ width: 41.5, gridfinityWallThickness: 20.5 });
    expect([...selectNamed(solid, "Wall label at the front")!.options].map((option) => option.value)).toEqual(["none", "wedge"]);
    act(() => root?.unmount());
    // A pocket set before the bin went solid keeps its row, with a note pointing to the wedge.
    const pocket = mount({ width: 41.5, gridfinityWallThickness: 20.5, gridfinityLabelOutsideFront: "wall" });
    expect([...selectNamed(pocket, "Wall label at the front")!.options].map((option) => option.value)).toEqual(["none", "wall", "wedge"]);
    expect(hints(pocket)).toContain("This bin is solid, so it has no wall to take a pocket. Choose On a wedge instead.");
    expect(textFields(pocket)).toHaveLength(0);
    act(() => root?.unmount());
    const shelfNote = "This wall has a label shelf, so it takes no pocket. Choose On a wedge instead.";
    const shelf = mount({ ...wedged, gridfinityLabelFront: true });
    expect(hints(shelf)).not.toContain(shelfNote);
    expect(rangeNamed(shelf, "Pull")).toBeDefined();
    act(() => root?.unmount());
    expect(hints(mount({ ...bin, gridfinityLabelFront: true, gridfinityLabelOutsideFront: "wall" }))).toContain(shelfNote);
  });
});
