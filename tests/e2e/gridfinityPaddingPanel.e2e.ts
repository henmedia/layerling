// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { SelectionInspector, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { gridfinityPlan } from "@/lib/gridfinityGeometry";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * A Gridfinity baseplate's padding in its settings (#455): a row for each side on a baseplate and
 * none on a bin, and a change of padding writes the plate's size with it, keeping the units. The
 * drawer rows show the drawer a baseplate fills and fit it to one typed in. The corner radius
 * row (#856) rounds the plate's outer corners less, down to square. The large plate switch
 * (#1061) lets a baseplate take up to 16 units (Discussion #2663), and the Swallowtail switch (#1061) puts it on a floor
 * with pockets for keys, which Add keys lays out beside it with the clearance set under the switch. The Magnet holes
 * switch above it (Discussion #2236) puts the plate on a floor with a hole in each corner of every socket.
 * A plate larger than the chosen printer's bed is offered a split into plates that fit it (#1388), joined by
 * clips when it has clip notches, or by GridFlock's puzzle when that is switched on, its fit set under the switch.
 * A plate fitted into an outline (#1061) has its size in mm and a switch to take the outline away; a
 * baseplate and another shape selected together offer the fit. A padded plate's buttons put all the padding
 * of one direction on one side in one change, the plate keeping its size and its place, and a switch puts half cells
 * into any padding of 21 mm or more (Discussion #2078). With Keep the drawer size switched on (Discussion #2242), a
 * padding typed in is taken from or given to the opposite side, so the plate keeps its size. A whole unit of the drawer in
 * the padding (Discussion #2663) is said under its drawer row, with Fill the drawer where the plate can take that unit.
 */
beforeAll(() => {
  // jsdom lays nothing out; the panel only scrolls itself back to the top.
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

/** The settings panel for a Gridfinity part with these fields, and any of the editor's actions handed in. */
function mount(fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, workspace = DEFAULT_WORKPLANE_WORKSPACE, actions: Partial<Parameters<typeof ShapeInspector>[0]> = {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {}, ...actions }));
  });
  return container;
}

const rowNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((row) => row.querySelector(".range-property-name")?.textContent === name);
const toggleNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent === name);
const buttonNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLButtonElement>("button.property-subheading-action")].find((button) => button.textContent === name);
/** The next setting under this one; its own folded explanation in between is not counted (Discussion #3140). */
const nextSetting = (row: HTMLElement) => {
  let next = row.nextElementSibling;
  while (next?.matches("p.property-hint[hidden]")) next = next.nextElementSibling;
  return next;
};
const hintOf = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.nextElementSibling!.textContent;

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

const sides = ["Padding at the back", "Padding at the front", "Padding on the left", "Padding on the right"];
const plate = { gridfinityType: "baseplate" as const, width: 252, depth: 42, height: 5 };

describe("a Gridfinity baseplate's padding in its settings", () => {
  it("has a row for each side on a baseplate, showing its padding", () => {
    const panel = mount({ ...plate, width: 266.2, gridfinityPaddingRight: 14.2 });
    sides.forEach((side) => expect(rowNamed(panel, side), side).toBeDefined());
    expect(rowNamed(panel, "Padding on the right")!.querySelector<HTMLInputElement>("input:not([type=range])")!.value).toContain("14.2");
  });

  it("has no padding or drawer rows on a bin, which keeps the setting", () => {
    const panel = mount({ gridfinityType: "bin", gridfinityPaddingRight: 14.2, gridfinityCornerRadius: 1.5 });
    [...sides, "Drawer width", "Drawer depth"].forEach((row) => expect(rowNamed(panel, row), row).toBeUndefined());
    expect(rowNamed(panel, "Corner radius")!.querySelector<HTMLInputElement>("input:not([type=range])")!.value).toContain("3.75");
  });

  it("writes the plate's size with a new padding, keeping its six units", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(plate, (patch) => updates.push(patch));
    type(rowNamed(panel, "Padding on the right")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "41");
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ gridfinityPaddingRight: 41, width: 293, depth: 42 });
  });

  it("shows the drawer a baseplate fills, and fits it to a drawer typed in, in one change", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(plate, (patch) => updates.push(patch));
    expect(rowNamed(panel, "Drawer width")!.querySelector<HTMLInputElement>("input:not([type=range])")!.value).toContain("252.5");
    // 292.1 mm: 6 units and 19.8 mm each side, the plate 0.5 mm narrower than the drawer.
    type(rowNamed(panel, "Drawer width")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "292.1");
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ gridfinityPaddingLeft: 19.8, gridfinityPaddingRight: 19.8, width: 291.6, depth: 42, size: 291.6 });
  });

  it("fits the depth to a drawer typed into Drawer depth, leaving the width", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(plate, (patch) => updates.push(patch));
    // 230 mm: 5 units and 9.75 mm at the back and the front.
    type(rowNamed(panel, "Drawer depth")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "230");
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ gridfinityPaddingBack: 9.75, gridfinityPaddingFront: 9.75, depth: 229.5, width: 252 });
  });

  it("shows the radius a baseplate has, below the padding rows, from 0 to 4 mm", () => {
    const panel = mount({ ...plate, gridfinityCornerRadius: 1.5 });
    const row = rowNamed(panel, "Corner radius")!;
    expect(row.querySelector<HTMLInputElement>("input:not([type=range])")!.value).toContain("1.5");
    const slider = row.querySelector<HTMLInputElement>("input[type=range]")!;
    expect([slider.min, slider.max]).toEqual(["0", "4"]);
    expect(rowNamed(panel, "Padding on the right")!.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("writes a radius typed in as one change, at most 4 mm", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount({ ...plate, gridfinityCornerRadius: 1.5 }, (patch) => updates.push(patch));
    type(rowNamed(panel, "Corner radius")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "7");
    expect(updates).toEqual([{ gridfinityCornerRadius: 4 }]);
  });
});

describe("a Gridfinity baseplate's padding moved to one side (Discussion #2078)", () => {
  const moves = ["All at the back", "All at the front", "All on the left", "All on the right"];
  // A drawer 230 mm deep: 5 units and 9.75 mm at the back and the front.
  const even = { ...plate, depth: 229.5, gridfinityPaddingBack: 9.75, gridfinityPaddingFront: 9.75 };

  it("offers the four buttons on a padded baseplate only, not without padding, on a bin or on a plate fitted to an outline", () => {
    const padded = mount(even);
    moves.forEach((move) => expect(buttonNamed(padded, move), move).toBeDefined());
    // An outline plate keeps the padding settings it had before the fit, but has no padding.
    const square = [{ x: -84, z: -84 }, { x: 84, z: -84 }, { x: 84, z: 84 }, { x: -84, z: 84 }];
    for (const fields of [plate, { gridfinityType: "bin" as const, gridfinityPaddingBack: 9.75 }, { ...plate, width: 168, depth: 168, gridfinityOutline: square, gridfinityPaddingBack: 9.75 }]) {
      act(() => root?.unmount());
      const panel = mount(fields);
      moves.forEach((move) => expect(buttonNamed(panel, move), move).toBeUndefined());
    }
  });

  it("moves the padding of that direction to the side in one change, the plate keeping its size and its place", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(even, (patch) => updates.push(patch));
    act(() => buttonNamed(panel, "All at the front")!.click());
    // Nothing else in the change: the plate is not moved.
    expect(updates).toEqual([{ gridfinityPaddingFront: 19.5, gridfinityPaddingBack: 0, width: 252, depth: 229.5, size: 252 }]);
  });

  it("moves the padding across to the side its button names", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount({ ...plate, width: 267, gridfinityPaddingLeft: 10, gridfinityPaddingRight: 5 }, (patch) => updates.push(patch));
    act(() => buttonNamed(panel, "All on the left")!.click());
    expect(updates).toEqual([{ gridfinityPaddingLeft: 15, gridfinityPaddingRight: 0, width: 267, depth: 42, size: 267 }]);
  });

  it("greys out a button that would change nothing", () => {
    const panel = mount({ ...even, gridfinityPaddingBack: 0, gridfinityPaddingFront: 19.5 });
    expect(moves.map((move) => buttonNamed(panel, move)!.disabled)).toEqual([false, true, true, true]);
  });

  it("is greyed out on a locked plate or one with its shape locked", () => {
    for (const lock of [{ locked: true }, { shapeLocked: true }]) {
      act(() => root?.unmount());
      const panel = mount({ ...even, ...lock });
      moves.forEach((move) => expect(buttonNamed(panel, move)!.disabled, move).toBe(true));
    }
  });
});

describe("a Gridfinity baseplate's large plate switch", () => {
  const largePlate = "Large plate (up to 16 units)";

  it("shows the switch on a baseplate, off and above its units", () => {
    const panel = mount(plate);
    const toggle = toggleNamed(panel, largePlate)!;
    expect(toggle.querySelector("input")!.checked).toBe(false);
    expect(toggle.compareDocumentPosition(rowNamed(panel, "Units across")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(hintOf(panel, "Drawer width")).toContain("334.5");
  });

  it("has no switch on a bin", () => {
    expect(toggleNamed(mount({ gridfinityType: "bin" }), largePlate)).toBeUndefined();
  });

  it("switching it on is one change that keeps the plate's size", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(plate, (patch) => updates.push(patch));
    act(() => toggleNamed(panel, largePlate)!.querySelector("input")!.click());
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ gridfinityLargePlate: true, width: 252, depth: 42 });
  });

  it("with the switch on, takes up to 16 units and fits a drawer of up to 754.5 mm", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount({ ...plate, gridfinityLargePlate: true }, (patch) => updates.push(patch));
    expect(hintOf(panel, "Units across")).toContain("Up to 16 units across and deep instead of 6");
    expect(hintOf(panel, "Drawer width")).toContain("754.5");
    type(rowNamed(panel, "Units across")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "17");
    expect(updates[0]).toMatchObject({ width: 672 });
    // 730 mm: 16 units and 57.5 mm, 28.75 each side.
    type(rowNamed(panel, "Drawer width")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "730");
    expect(updates[1]).toMatchObject({ gridfinityPaddingLeft: 28.75, gridfinityPaddingRight: 28.75, width: 729.5 });
  });

  it("switching it off brings a large plate back to 6 units in one change, its padding kept", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount({ ...plate, gridfinityLargePlate: true, width: 430, depth: 342, gridfinityPaddingLeft: 5, gridfinityPaddingRight: 5, gridfinityPaddingBack: 3, gridfinityPaddingFront: 3 }, (patch) => updates.push(patch));
    act(() => toggleNamed(panel, largePlate)!.querySelector("input")!.click());
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ gridfinityLargePlate: false, width: 262, depth: 258 });
  });
});

describe("a Gridfinity baseplate's note on a whole unit of the drawer in its padding (Discussion #2663)", () => {
  // The note's line under the row, shown without the i, or null; the row's usual hint stays behind the i.
  const noteOf = (panel: HTMLElement, name: string) => {
    const next = rowNamed(panel, name)!.nextElementSibling as HTMLElement;
    return next.hidden ? null : next.textContent;
  };
  const fill = (panel: HTMLElement) => buttonNamed(panel, "Fill the drawer");
  const field = (panel: HTMLElement, name: string) => rowNamed(panel, name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
  // A drawer 294.5 mm wide: 7 units, of which the plate takes 6, and 21 mm on the left and the right.
  const wide = { ...plate, width: 294, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21 };
  // A drawer 714.5 mm deep: 17 units, of which a large plate takes 16, and 21 mm at the back and the front.
  const deep = { ...plate, width: 672, depth: 714, gridfinityLargePlate: true, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21 };
  const inches = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)" };

  it("says under Drawer width that a full plate without Large plate may leave more of the drawer, and how to give a second plate the rest", () => {
    const panel = mount(wide);
    expect(noteOf(panel, "Drawer width")).toBe("The drawer is wide enough for at least 7 units, but this plate takes at most 6: 21 mm of padding on the left and 21 mm on the right. For a second plate, type a smaller drawer here (252.5 mm for 6 units) and give the second plate the drawer less 252 mm. Or switch on Large plate, then type the drawer's full size here again.");
    const hint = rowNamed(panel, "Drawer width")!.nextElementSibling!.nextElementSibling as HTMLElement;
    expect(hint.hidden).toBe(true);
    expect(hint.textContent).toBe(hintOf(mount(plate), "Drawer width"));
    expect(noteOf(panel, "Drawer depth")).toBeNull();
    expect(fill(panel)).toBeUndefined();
    // Uneven padding keeps each figure on its own side.
    act(() => root?.unmount());
    expect(noteOf(mount({ ...wide, gridfinityPaddingLeft: 3, gridfinityPaddingRight: 39 }), "Drawer width")).toContain("3 mm of padding on the left and 39 mm on the right");
  });

  it("says it under Drawer depth on a large plate, with the drawer to type in mm in every workspace, which typed as it reads gives this plate its most units", () => {
    for (const workspace of [DEFAULT_WORKPLANE_WORKSPACE, { ...inches, inchFormat: "decimal" as const }, inches]) {
      act(() => root?.unmount());
      const updates: Partial<WorkplaneShape>[] = [];
      const panel = mount(deep, (patch) => updates.push(patch), workspace);
      expect(noteOf(panel, "Drawer depth"), workspace.units).toBe("The drawer is deep enough for 17 units, but this plate takes at most 16: 21 mm of padding at the back and 21 mm at the front. For a second plate, type a smaller drawer here (672.5 mm for 16 units) and give the second plate the drawer less 672 mm.");
      expect(noteOf(panel, "Drawer width"), workspace.units).toBeNull();
      type(field(panel, "Drawer depth"), "672.5 mm");
      expect(updates, workspace.units).toHaveLength(1);
      const { depth, gridfinityPaddingBack: back = 0, gridfinityPaddingFront: front = 0 } = updates[0];
      // 16 units and no padding left over.
      expect(depth! - back - front, workspace.units).toBeCloseTo(672, 6);
      expect(back + front, workspace.units).toBeLessThan(1);
    }
  });

  it("fits a drawer of 9 x 13 units with one large plate, and has no note for it", () => {
    // jOethebuilder's drawer (Discussion #2663).
    const updates: Partial<WorkplaneShape>[] = [];
    // A 9 x 12 plate; a drawer 546.5 mm deep is 13 units, with no padding.
    type(field(mount({ ...plate, width: 378, depth: 504, gridfinityLargePlate: true }, (patch) => updates.push(patch)), "Drawer depth"), "546.5");
    expect(updates).toEqual([{ gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, width: 378, depth: 546, size: 546 }]);
    act(() => root?.unmount());
    const panel = mount({ ...plate, ...updates[0], gridfinityLargePlate: true });
    expect(noteOf(panel, "Drawer width")).toBeNull();
    expect(noteOf(panel, "Drawer depth")).toBeNull();
  });

  it("offers Large plate once, under the first row, when both rows have the note", () => {
    const panel = mount({ ...wide, depth: 294, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21 });
    expect(noteOf(panel, "Drawer width")).toContain("Or switch on Large plate");
    expect(noteOf(panel, "Drawer depth")).toContain("The drawer is deep enough for at least 7 units");
    expect(noteOf(panel, "Drawer depth")).not.toContain("Large plate");
  });

  it("says at least with 41 mm on both sides, also with Half cells, and asks for the drawer's full size again", () => {
    for (const [row, sides, direction, real] of [["Drawer width", { width: 334, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 41 }, "wide", "400"], ["Drawer depth", { depth: 334, gridfinityPaddingBack: 41, gridfinityPaddingFront: 41 }, "deep", "714.5"]] as const) {
      // 6 units and 41 mm a side, as a drawer typed larger than the row allows with Large plate off leaves.
      for (const halfCells of [false, true]) {
        act(() => root?.unmount());
        const off = mount({ ...plate, ...sides, gridfinityHalfCells: halfCells });
        expect(noteOf(off, row), row).toContain(`The drawer is ${direction} enough for at least 7 units, but this plate takes at most 6: 41 mm of padding`);
        expect(noteOf(off, row), row).toContain("Or switch on Large plate, then type the drawer's full size here again.");
        expect(fill(off), row).toBeUndefined();
      }
      // Large plate switched on: Fill the drawer would fill the 334.5 mm shown, so the note asks for the drawer's full size first.
      act(() => root?.unmount());
      const updates: Partial<WorkplaneShape>[] = [];
      const on = mount({ ...plate, ...sides, gridfinityLargePlate: true }, (patch) => updates.push(patch));
      expect(noteOf(on, row), row).toContain(`The drawer is ${direction} enough for at least 7 units, and this plate takes up to 16, but its padding holds a whole unit: 41 mm`);
      expect(noteOf(on, row), row).toContain("Type the drawer's full size here again or, if it is no larger than shown, click Fill the drawer.");
      expect(fill(on), row).toBeDefined();
      type(field(on, row), real);
      const [first, second] = Object.keys(sides).slice(1) as ["gridfinityPaddingLeft" | "gridfinityPaddingBack", "gridfinityPaddingRight" | "gridfinityPaddingFront"];
      const size = row === "Drawer width" ? updates[0].width! : updates[0].depth!;
      expect(Math.round((size - updates[0][first]! - updates[0][second]!) / 42), row).toBe(row === "Drawer width" ? 9 : 16);
    }
  });

  it("offers Fill the drawer under either row where the plate can take the unit, as on a large plate of 8 units, and fills it in one change", () => {
    for (const workspace of [DEFAULT_WORKPLANE_WORKSPACE, inches]) {
      for (const [row, fields, patch] of [
        ["Drawer width", { ...wide, width: 378 }, { gridfinityPaddingLeft: 0, gridfinityPaddingRight: 0, width: 378, depth: 42, size: 378 }],
        ["Drawer depth", { ...plate, depth: 378, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21 }, { gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, width: 252, depth: 378, size: 378 }],
      ] as const) {
        act(() => root?.unmount());
        const updates: Partial<WorkplaneShape>[] = [];
        const panel = mount({ ...fields, gridfinityLargePlate: true }, (patch) => updates.push(patch), workspace);
        const [first, second] = row === "Drawer width" ? ["21 mm on the left", "21 mm on the right"] : ["21 mm at the back", "21 mm at the front"];
        expect(noteOf(panel, row)).toBe(`The drawer is ${row === "Drawer width" ? "wide" : "deep"} enough for 9 units, and this plate can take them all, but its padding holds a whole unit: ${first} and ${second}. Fill the drawer gives the plate that unit.`);
        // Under the note and the row's hint, which stays behind the i, in a row of its own as the buttons that put the padding on one side.
        const note = rowNamed(panel, row)!.nextElementSibling!;
        expect(note.nextElementSibling!.nextElementSibling).toBe(fill(panel)!.parentElement);
        expect(fill(panel)!.parentElement!.className).toBe("gridfinity-padding-actions");
        act(() => fill(panel)!.click());
        // The drawer the plate fills, 378.5 mm: 9 units and no padding.
        expect(updates, `${row} ${workspace.units}`).toEqual([patch]);
      }
    }
  });

  it("says at least on a plate of 6 units with Large plate switched on, as after switching it off and on again, and Fill the drawer fills the drawer shown", () => {
    for (const [row, fields, patch] of [
      ["Drawer width", wide, { gridfinityPaddingLeft: 0, gridfinityPaddingRight: 0, width: 294, depth: 42, size: 294 }],
      ["Drawer depth", { ...plate, depth: 294, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21 }, { gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, width: 252, depth: 294, size: 294 }],
    ] as const) {
      act(() => root?.unmount());
      const updates: Partial<WorkplaneShape>[] = [];
      const panel = mount({ ...fields, gridfinityLargePlate: true }, (patch) => updates.push(patch));
      const [first, second] = row === "Drawer width" ? ["21 mm on the left", "21 mm on the right"] : ["21 mm at the back", "21 mm at the front"];
      expect(noteOf(panel, row)).toBe(`The drawer is ${row === "Drawer width" ? "wide" : "deep"} enough for at least 7 units, and this plate takes up to 16, but its padding holds a whole unit: ${first} and ${second}. Type the drawer's full size here again or, if it is no larger than shown, click Fill the drawer.`);
      act(() => fill(panel)!.click());
      // The drawer shown, 294.5 mm: 7 units and no padding.
      expect(updates, row).toEqual([patch]);
    }
  });

  it("is greyed out on a locked plate or one with its shape locked", () => {
    for (const lock of [{ locked: true }, { shapeLocked: true }]) {
      act(() => root?.unmount());
      const updates: Partial<WorkplaneShape>[] = [];
      const panel = mount({ ...wide, gridfinityLargePlate: true, ...lock }, (patch) => updates.push(patch));
      expect(fill(panel)!.disabled, JSON.stringify(lock)).toBe(true);
      act(() => fill(panel)!.click());
      expect(updates).toEqual([]);
    }
  });

  it("is not there while the padding of a direction holds less than a whole unit, or holds half cells", () => {
    for (const fields of [{ ...wide, width: 293.99, gridfinityPaddingRight: 20.99 }, { ...wide, gridfinityLargePlate: true, gridfinityHalfCells: true }]) {
      act(() => root?.unmount());
      const panel = mount(fields);
      expect(noteOf(panel, "Drawer width"), JSON.stringify(fields)).toBeNull();
      expect(fill(panel), JSON.stringify(fields)).toBeUndefined();
    }
  });

  it("writes the padding with the German decimal comma", async () => {
    await ensureLanguageLoaded("de");
    setLanguage("de");
    try {
      // A drawer 714.53 mm deep: 21.01 mm at the back and 21.02 mm at the front.
      const panel = mount({ ...deep, depth: 714.03, gridfinityPaddingBack: 21.01, gridfinityPaddingFront: 21.02 });
      expect(noteOf(panel, "Schubladentiefe")).toContain("sodass hinten 21,01 mm und vorne 21,02 mm Ausgleich bleiben. Für eine zweite Platte tippe hier eine kleinere Schublade ein (672,5 mm für 16 Einheiten)");
    } finally {
      setLanguage("en");
    }
  });

  it("writes the drawer to type with a unit the field reads in Hebrew too, in an inch workspace", async () => {
    await ensureLanguageLoaded("he");
    setLanguage("he");
    try {
      const updates: Partial<WorkplaneShape>[] = [];
      const panel = mount(deep, (patch) => updates.push(patch), inches);
      type(field(panel, "עומק המגירה"), noteOf(panel, "עומק המגירה")!.match(/\((\S+ \S+)/)![1]);
      const { depth, gridfinityPaddingBack: back = 0, gridfinityPaddingFront: front = 0 } = updates[0];
      expect(depth! - back - front).toBeCloseTo(672, 6);
    } finally {
      setLanguage("en");
    }
  });

  it("counts the units in the plural form of the language, as Czech has one for 2 to 4", async () => {
    await ensureLanguageLoaded("cs");
    setLanguage("cs");
    try {
      // 3 units and 21 mm a side: room for 4, a form of its own in Czech; 5 units and 21 mm a side: room for 6.
      expect(noteOf(mount({ ...wide, width: 168 }), "Šířka zásuvky")).toContain("Zásuvka má místo pro 4 jednotky na šířku");
      act(() => root?.unmount());
      expect(noteOf(mount({ ...wide, width: 252 }), "Šířka zásuvky")).toContain("Zásuvka má místo pro 6 jednotek na šířku");
    } finally {
      setLanguage("en");
    }
  });
});

describe("a Gridfinity baseplate's Swallowtail switch (#1061)", () => {
  const swallowtail = "Swallowtail";
  const addKeys = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>("button.inspector-action-button")].find((button) => button.textContent === "Add keys");

  it("shows the switch on a baseplate, off, and none on a bin or a plate fitted to an outline", () => {
    expect(toggleNamed(mount(plate), swallowtail)!.querySelector("input")!.checked).toBe(false);
    expect(toggleNamed(mount({ gridfinityType: "bin" }), swallowtail)).toBeUndefined();
    const l = [{ x: -84, z: -84 }, { x: 84, z: -84 }, { x: 84, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 84 }, { x: -84, z: 84 }];
    expect(toggleNamed(mount({ ...plate, width: 168, depth: 168, gridfinityOutline: l }), swallowtail)).toBeUndefined();
  });

  it("switching it on or off is one change with the plate's height, 7.4 or 5 mm", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const off = mount(plate, (patch) => updates.push(patch));
    act(() => toggleNamed(off, swallowtail)!.querySelector("input")!.click());
    act(() => root?.unmount());
    const on = mount({ ...plate, height: 7.4, gridfinitySwallowtail: true }, (patch) => updates.push(patch));
    act(() => toggleNamed(on, swallowtail)!.querySelector("input")!.click());
    expect(updates).toHaveLength(2);
    expect(updates[0]).toMatchObject({ gridfinitySwallowtail: true, width: 252, depth: 42, height: 7.4 });
    expect(updates[1]).toMatchObject({ gridfinitySwallowtail: false, width: 252, depth: 42, height: 5 });
  });

  it("shows the keys' clearance under the switch only while it is on, and writes one typed in as one change, at most 0.15 mm", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount({ ...plate, height: 7.4, gridfinitySwallowtail: true, gridfinitySwallowtailClearance: 0.08 }, (patch) => updates.push(patch));
    const row = rowNamed(panel, "Key clearance")!;
    expect(row.querySelector<HTMLInputElement>("input:not([type=range])")!.value).toContain("0.08");
    const slider = row.querySelector<HTMLInputElement>("input[type=range]")!;
    expect([slider.min, slider.max]).toEqual(["0", "0.15"]);
    expect(toggleNamed(panel, swallowtail)!.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    type(row.querySelector<HTMLInputElement>("input:not([type=range])")!, "0.4");
    expect(updates).toEqual([{ gridfinitySwallowtailClearance: 0.15 }]);
    act(() => root?.unmount());
    expect(rowNamed(mount(plate), "Key clearance")).toBeUndefined();
  });

  it("shows Corner pockets only right under the Swallowtail switch while that is on, and a click on it changes that setting alone", () => {
    const corners = "Corner pockets only";
    const updates: Partial<WorkplaneShape>[] = [];
    expect(toggleNamed(mount(plate), corners)).toBeUndefined();
    act(() => root?.unmount());
    const on = mount({ ...plate, height: 7.4, gridfinitySwallowtail: true }, (patch) => updates.push(patch));
    const row = toggleNamed(on, corners)!;
    expect(nextSetting(toggleNamed(on, swallowtail)!)).toBe(row);
    expect(row.querySelector("input")!.checked).toBe(false);
    act(() => row.querySelector("input")!.click());
    act(() => root?.unmount());
    const set = mount({ ...plate, height: 7.4, gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true }, (patch) => updates.push(patch));
    expect(toggleNamed(set, corners)!.querySelector("input")!.checked).toBe(true);
    act(() => toggleNamed(set, corners)!.querySelector("input")!.click());
    expect(updates).toEqual([{ gridfinitySwallowtailCorners: true }, { gridfinitySwallowtailCorners: false }]);
  });

  it("says what the plate becomes, and offers Add keys when the editor hands it in and hands the click on", () => {
    let made = 0;
    const on = { ...plate, height: 7.4, gridfinitySwallowtail: true };
    const panel = mount(on, undefined, undefined, { onGridfinityKeys: () => { made += 1; } });
    expect(panel.textContent).toContain("7.4 mm tall");
    act(() => addKeys(panel)!.click());
    expect(made).toBe(1);
    act(() => root?.unmount());
    expect(addKeys(mount({ ...on, locked: true }, undefined, undefined, { onGridfinityKeys: () => {} }))!.disabled).toBe(true);
    act(() => root?.unmount());
    const bare = mount(on);
    expect(bare.textContent).toContain("7.4 mm tall");
    expect(addKeys(bare)).toBeUndefined();
    act(() => root?.unmount());
    expect(mount(plate).textContent).not.toContain("7.4 mm tall");
  });
});

describe("a Gridfinity baseplate's Magnet holes switch (Discussion #2236)", () => {
  const magnets = "Magnet holes";
  const hint = "Magnet holes: the plate stands on a 3.6 mm floor";

  it("shows the switch on a baseplate, off and right above Swallowtail, and none on a plate fitted to an outline", () => {
    const panel = mount(plate);
    const toggle = toggleNamed(panel, magnets)!;
    expect(toggle.querySelector("input")!.checked).toBe(false);
    expect(nextSetting(toggle)).toBe(toggleNamed(panel, "Swallowtail"));
    act(() => root?.unmount());
    const l = [{ x: -84, z: -84 }, { x: 84, z: -84 }, { x: 84, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 84 }, { x: -84, z: 84 }];
    expect(toggleNamed(mount({ ...plate, width: 168, depth: 168, gridfinityOutline: l }), magnets)).toBeUndefined();
  });

  it("switching it on or off is one change with the plate's height, 8.6 or 5 mm, and 7.4 with Swallowtail", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const off = mount(plate, (patch) => updates.push(patch));
    act(() => toggleNamed(off, magnets)!.querySelector("input")!.click());
    act(() => root?.unmount());
    const on = mount({ ...plate, height: 8.6, gridfinityMagnets: true, gridfinitySwallowtail: true }, (patch) => updates.push(patch));
    act(() => toggleNamed(on, magnets)!.querySelector("input")!.click());
    act(() => root?.unmount());
    const alone = mount({ ...plate, height: 8.6, gridfinityMagnets: true }, (patch) => updates.push(patch));
    act(() => toggleNamed(alone, magnets)!.querySelector("input")!.click());
    expect(updates).toHaveLength(3);
    expect(updates[0]).toMatchObject({ gridfinityMagnets: true, width: 252, depth: 42, height: 8.6 });
    expect(updates[1]).toMatchObject({ gridfinityMagnets: false, width: 252, depth: 42, height: 7.4 });
    expect(updates[2]).toMatchObject({ gridfinityMagnets: false, width: 252, depth: 42, height: 5 });
  });

  it("says under the settings what the switch does while it is on, and not on a bin with magnet holes or a plate fitted to an outline", () => {
    expect(mount({ ...plate, height: 8.6, gridfinityMagnets: true }).textContent).toContain(hint);
    act(() => root?.unmount());
    expect(mount(plate).textContent).not.toContain(hint);
    act(() => root?.unmount());
    expect(mount({ gridfinityType: "bin", gridfinityMagnets: true }).textContent).not.toContain(hint);
    act(() => root?.unmount());
    const l = [{ x: -84, z: -84 }, { x: 84, z: -84 }, { x: 84, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 84 }, { x: -84, z: 84 }];
    expect(mount({ ...plate, width: 168, depth: 168, gridfinityOutline: l, gridfinityMagnets: true }).textContent).not.toContain(hint);
  });
});

describe("a Gridfinity baseplate's split to fit the printer (#1388)", () => {
  const splitButton = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>("button.inspector-action-button")].find((button) => button.textContent === "Split to fit the printer");
  const coreOne = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "prusa-core-one", width: 250, depth: 220 };
  /** 10 x 8 units with 20 mm of padding on every side, 460 x 376 mm: four plates on the CORE One. */
  const large = { ...plate, width: 460, depth: 376, gridfinityLargePlate: true, gridfinityPaddingBack: 20, gridfinityPaddingFront: 20, gridfinityPaddingLeft: 20, gridfinityPaddingRight: 20 };
  const actions = { onGridfinitySplit: () => {} };

  it("says how many plates fit the chosen printer, and hands the click on", () => {
    let made = 0;
    const panel = mount(large, undefined, coreOne, { onGridfinitySplit: () => { made += 1; } });
    expect(panel.textContent).toContain("into 4 plates that fit the Prusa CORE One");
    act(() => splitButton(panel)!.click());
    expect(made).toBe(1);
  });

  it("offers staggered seams where four plates would meet, counts the plates it takes, and hands the choice on", () => {
    const made: boolean[] = [];
    const panel = mount(large, undefined, coreOne, { onGridfinitySplit: (staggered: boolean) => { made.push(staggered); } });
    const box = panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-staggered"]')!;
    expect(box.checked).toBe(false);
    expect(box.closest("label")!.textContent).toBe("Staggered seams");
    act(() => splitButton(panel)!.click());
    // Staggered, the right column of 8 cells takes 2 + 4 + 2 rather than 4 + 4: one plate more.
    act(() => box.click());
    expect(panel.textContent).toContain("into 5 plates that fit the Prusa CORE One");
    act(() => splitButton(panel)!.click());
    expect(made).toEqual([false, true]);
    act(() => root?.unmount());
    // 8 x 4 units in two plates side by side: no four meet.
    const side = mount({ ...plate, width: 336, depth: 168, gridfinityLargePlate: true }, undefined, coreOne, actions);
    expect(side.textContent).toContain("into 2 plates");
    expect(side.querySelector('[data-testid="gridfinity-split-staggered"]')).toBeNull();
  });

  it("offers one piece per plate where the editor hands in free plates, greys it out where there are too few, and hands the choice on", () => {
    const made: boolean[][] = [];
    const onGridfinitySplit = (staggered: boolean, strips: boolean, ownPlates: boolean) => { made.push([staggered, strips, ownPlates]); };
    expect(mount(large, undefined, coreOne, { onGridfinitySplit }).querySelector('[data-testid="gridfinity-split-own-plates"]')).toBeNull();
    act(() => root?.unmount());
    const panel = mount(large, undefined, coreOne, { onGridfinitySplit, gridfinityFreePlates: 12 });
    const box = panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-own-plates"]')!;
    expect(box.closest("label")!.textContent).toBe("One piece per build plate");
    expect(box.checked).toBe(false);
    act(() => box.click());
    expect(panel.textContent).toContain("Each piece goes in the middle of a build plate of its own");
    act(() => splitButton(panel)!.click());
    expect(made).toEqual([[false, false, true]]);
    act(() => root?.unmount());
    // Ticked, then only three plates free for the four pieces: greyed out, and the split goes as before.
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...large } as WorkplaneShape;
    const few = mount(large, undefined, coreOne, { onGridfinitySplit, gridfinityFreePlates: 12 });
    act(() => few.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-own-plates"]')!.click());
    act(() => root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: coreOne, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {}, onGridfinitySplit, gridfinityFreePlates: 3 })));
    const greyed = few.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-own-plates"]')!;
    expect(greyed.disabled).toBe(true);
    expect(few.textContent).toContain("The 4 pieces need a build plate each, more than the design has free (3). Empty some build plates to use this switch.");
    act(() => splitButton(few)!.click());
    expect(made[1]).toEqual([false, false, false]);
  });

  it("offers no switch for one piece per build plate where the split has more pieces than a design holds plates", () => {
    // 10 x 8 units on the 120 mm bed of the Voron 0.1: 2 x 2 units a piece, 20 pieces.
    const voron = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "voron-0-1", width: 120, depth: 120 };
    const panel = mount({ ...plate, width: 420, depth: 336, gridfinityLargePlate: true }, undefined, voron, { ...actions, gridfinityFreePlates: 12 });
    expect(panel.textContent).toContain("into 20 plates that fit the Voron 0.1");
    expect(panel.querySelector('[data-testid="gridfinity-split-own-plates"]')).toBeNull();
  });

  it("splits straight once another plate can no longer be staggered, though the box was ticked, and greys the box out on a locked plate", () => {
    const made: boolean[] = [];
    const onGridfinitySplit = (staggered: boolean) => { made.push(staggered); };
    const panel = mount(large, undefined, coreOne, { onGridfinitySplit });
    act(() => panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-staggered"]')!.click());
    // The same panel shows a plate with Swallowtail and Corner pockets only, which has no staggered split.
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const corners = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...large, gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true, height: 7.4 } as WorkplaneShape;
    act(() => root!.render(createElement(ShapeInspector, { shape: corners, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: coreOne, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {}, onGridfinitySplit })));
    expect(panel.querySelector('[data-testid="gridfinity-split-staggered"]')).toBeNull();
    expect(panel.textContent).toContain("into 4 plates");
    act(() => splitButton(panel)!.click());
    expect(made).toEqual([false]);
    act(() => root?.unmount());
    expect(mount({ ...large, locked: true }, undefined, coreOne, actions).querySelector<HTMLInputElement>('[data-testid="gridfinity-split-staggered"]')!.disabled).toBe(true);
  });

  it("offers the padding as separate parts where a side is wide enough, says what it does, and hands the choice on (Discussion #2236)", () => {
    const made: Array<[boolean, boolean]> = [];
    const panel = mount(large, undefined, coreOne, { onGridfinitySplit: (staggered: boolean, strips: boolean) => { made.push([staggered, strips]); } });
    const box = panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-strips"]')!;
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(false);
    expect(box.closest("label")!.textContent).toBe("Padding as separate parts");
    expect(panel.textContent).not.toContain("The padding comes off as strips");
    act(() => box.click());
    // Four plates of 5 x 4 cells without padding, the 20 mm of padding as strips.
    expect(panel.textContent).toContain("into 4 plates that fit the Prusa CORE One");
    expect(panel.textContent).toContain("The padding comes off as strips");
    expect(panel.textContent).toContain("Padding narrower than 14.2 mm stays on the plates.");
    act(() => splitButton(panel)!.click());
    act(() => panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-staggered"]')!.click());
    act(() => splitButton(panel)!.click());
    expect(made).toEqual([[false, true], [true, true]]);
    act(() => root?.unmount());
    // Padding of 4 mm all round, too narrow for a strip: no switch.
    expect(mount({ ...large, width: 428, depth: 344, gridfinityPaddingBack: 4, gridfinityPaddingFront: 4, gridfinityPaddingLeft: 4, gridfinityPaddingRight: 4 }, undefined, coreOne, actions).querySelector('[data-testid="gridfinity-split-strips"]')).toBeNull();
  });

  it("says the grid stays one plate where it fits the bed once the strips come off", () => {
    // 6 x 6 units with 20 mm of padding, 292 mm square, on the 256 mm bed of the A1.
    const a1 = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "bambu-lab-a1", width: 256, depth: 256 };
    const panel = mount({ ...plate, width: 292, depth: 292, gridfinityPaddingBack: 20, gridfinityPaddingFront: 20, gridfinityPaddingLeft: 20, gridfinityPaddingRight: 20 }, undefined, a1, { ...actions, gridfinityFreePlates: 12 });
    expect(panel.textContent).toContain("into 4 plates that fit the Bambu Lab A1");
    act(() => panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-strips"]')!.click());
    // One piece needs no build plate of its own: no switch for it.
    expect(panel.querySelector('[data-testid="gridfinity-split-own-plates"]')).toBeNull();
    expect(panel.textContent).toContain("Keeps the grid in one plate that fits the Bambu Lab A1 and cuts the padding of 14.2 mm or more off as strips");
    expect(panel.textContent).not.toContain("into 1 plates");
    // The hint about plates of the same size has no place where the grid is one plate.
    expect(panel.textContent).not.toContain("The padding comes off as strips");
  });

  it("greys the padding switch out with the puzzle, says why, splits without strips though it was ticked before, and greys it out on a locked plate", () => {
    const made: Array<[boolean, boolean]> = [];
    const onGridfinitySplit = (staggered: boolean, strips: boolean) => { made.push([staggered, strips]); };
    const panel = mount(large, undefined, coreOne, { onGridfinitySplit });
    act(() => panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-strips"]')!.click());
    // The same panel then shows the plate with the puzzle on.
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const puzzled = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...large, gridfinityPuzzle: true } as WorkplaneShape;
    act(() => root!.render(createElement(ShapeInspector, { shape: puzzled, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: coreOne, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {}, onGridfinitySplit })));
    const box = panel.querySelector<HTMLInputElement>('[data-testid="gridfinity-split-strips"]')!;
    expect(box.disabled).toBe(true);
    expect(panel.textContent).toContain("Not with the GridFlock puzzle, with half cells in the padding, or with Corner pockets only and clip notches together.");
    act(() => splitButton(panel)!.click());
    expect(made).toEqual([[false, false]]);
    act(() => root?.unmount());
    expect(mount({ ...large, locked: true }, undefined, coreOne, actions).querySelector<HTMLInputElement>('[data-testid="gridfinity-split-strips"]')!.disabled).toBe(true);
  });

  it("says nothing of magnet holes on a strip, which has none (Discussion #2987)", () => {
    const fields = { gridfinityType: "baseplate" as const, width: 84, depth: 84, height: 8.6, gridfinityMagnets: true };
    expect(mount(fields).textContent).toContain("Magnet holes: the plate stands on");
    act(() => root?.unmount());
    expect(mount({ ...fields, width: 20, gridfinityStrip: { right: [-21, 21] } }).textContent).not.toContain("Magnet holes: the plate stands on");
  });

  it("shows a padding strip without units, padding, drawer or split, and says what it is", () => {
    const strip = { ...plate, width: 20, depth: 230, height: 7.4, gridfinitySwallowtail: true, gridfinityStrip: { back: [0], right: [-94, -52, -10, 32, 74, 105] } };
    const panel = mount(strip, undefined, coreOne, actions);
    expect(panel.textContent).toContain("A strip of a split plate's padding");
    for (const label of ["Units across", "Padding at the back", "Drawer width", "Large plate", "Corner pockets only", "GridFlock puzzle"]) expect(panel.textContent, label).not.toContain(label);
    expect(splitButton(panel)).toBeUndefined();
  });

  it("says a plate with clip notches is joined by clips, with notches on the cut sides too", () => {
    const panel = mount({ ...large, gridfinityClipNotches: true }, undefined, coreOne, actions);
    expect(panel.textContent).toContain("into 4 plates that fit the Prusa CORE One, with clip notches on the cut sides too, and lays out the clips for the seams");
    expect(panel.textContent).not.toContain("each with Swallowtail, and lays out their keys");
    expect(splitButton(panel)).toBeDefined();
  });

  it("is not offered without a printer, for a plate that fits its bed, or without the editor's action", () => {
    expect(splitButton(mount(large, undefined, undefined, actions))).toBeUndefined();
    act(() => root?.unmount());
    // 5 x 5 units, 210 mm a side, fit the CORE One's 250 x 220 mm.
    expect(splitButton(mount({ ...plate, width: 210, depth: 210 }, undefined, coreOne, actions))).toBeUndefined();
    act(() => root?.unmount());
    expect(splitButton(mount(large, undefined, coreOne))).toBeUndefined();
  });

  it("is greyed out on a locked plate or one with its shape locked", () => {
    expect(splitButton(mount({ ...large, locked: true }, undefined, coreOne, actions))!.disabled).toBe(true);
    act(() => root?.unmount());
    expect(splitButton(mount({ ...large, shapeLocked: true }, undefined, coreOne, actions))!.disabled).toBe(true);
  });
});

describe("a Gridfinity baseplate's GridFlock puzzle switch", () => {
  const puzzle = "GridFlock puzzle";
  const coreOne = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "prusa-core-one", width: 250, depth: 220 };
  const large = { ...plate, width: 460, depth: 376, gridfinityLargePlate: true, gridfinityPaddingBack: 20, gridfinityPaddingFront: 20, gridfinityPaddingLeft: 20, gridfinityPaddingRight: 20 };
  const actions = { onGridfinitySplit: () => {} };

  it("shows the switch on a baseplate, off, and none on a bin or a plate fitted to an outline", () => {
    expect(toggleNamed(mount(plate), puzzle)!.querySelector("input")!.checked).toBe(false);
    expect(toggleNamed(mount({ gridfinityType: "bin" }), puzzle)).toBeUndefined();
    const l = [{ x: -84, z: -84 }, { x: 84, z: -84 }, { x: 84, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 84 }, { x: -84, z: 84 }];
    expect(toggleNamed(mount({ ...plate, width: 168, depth: 168, gridfinityOutline: l }), puzzle)).toBeUndefined();
  });

  it("switching it on or off is one change, and shows the fit, 0.7 unless set, only while it is on", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const off = mount(plate, (patch) => updates.push(patch));
    expect(rowNamed(off, "Puzzle fit")).toBeUndefined();
    act(() => toggleNamed(off, puzzle)!.querySelector("input")!.click());
    act(() => root?.unmount());
    const on = mount({ ...plate, gridfinityPuzzle: true }, (patch) => updates.push(patch));
    const row = rowNamed(on, "Puzzle fit")!;
    expect(row.querySelector<HTMLInputElement>("input:not([type=range])")!.value).toContain("0.7");
    const slider = row.querySelector<HTMLInputElement>("input[type=range]")!;
    expect([slider.min, slider.max]).toEqual(["0", "1"]);
    expect(toggleNamed(on, puzzle)!.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    act(() => toggleNamed(on, puzzle)!.querySelector("input")!.click());
    expect(updates).toMatchObject([{ gridfinityPuzzle: true }, { gridfinityPuzzle: false }]);
  });

  it("writes a fit typed in as one change, at most 1", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount({ ...plate, gridfinityPuzzle: true, gridfinityPuzzleFit: 0.8 }, (patch) => updates.push(patch));
    type(rowNamed(panel, "Puzzle fit")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "1.7");
    expect(updates).toMatchObject([{ gridfinityPuzzleFit: 1 }]);
  });

  it("keeps a split piece's cells where they are when the puzzle is switched off or its fit changes", () => {
    // A piece with sockets on its left: the fingers take 0.48 mm of its box at 0.7, its body 0.24 mm right of the middle.
    const piece = { ...plate, width: 84.48, depth: 42, x: 10, z: 5, gridfinityPuzzle: true, gridfinityPuzzleSides: ["left" as const] };
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(piece, (patch) => updates.push(patch));
    act(() => toggleNamed(panel, puzzle)!.querySelector("input")!.click());
    type(rowNamed(panel, "Puzzle fit")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "1");
    expect(updates).toHaveLength(2);
    // Off: the box shrinks to the body, and its middle moves onto the body's.
    expect(updates[0]).toMatchObject({ gridfinityPuzzle: false, width: 84, depth: 42, z: 5 });
    expect(updates[0].x).toBeCloseTo(10.24, 6);
    // Tighter: the fingers reach 0.58 mm, the box grows on the left only.
    expect(updates[1]).toMatchObject({ gridfinityPuzzleFit: 1, width: 84.58, depth: 42, z: 5 });
    expect(updates[1].x).toBeCloseTo(9.95, 6);
  });

  it("says a split plate is joined by the puzzle, with its keys laid out as well when it has Swallowtail", () => {
    const panel = mount({ ...large, gridfinityPuzzle: true }, undefined, coreOne, actions);
    expect(panel.textContent).toContain("plates that fit the Prusa CORE One, joined by GridFlock's puzzle: tabs on the cut sides at the back and right, sockets at the front and left.");
    expect(panel.textContent).not.toContain("Their Swallowtail keys");
    expect(panel.textContent).not.toContain("each with Swallowtail, and lays out their keys");
    act(() => root?.unmount());
    expect(mount({ ...large, height: 7.4, gridfinityPuzzle: true, gridfinitySwallowtail: true }, undefined, coreOne, actions).textContent).toContain("Their Swallowtail keys are laid out in front of them.");
  });
});

describe("a Gridfinity baseplate fitted into an outline", () => {
  const l = [{ x: -84, z: -84 }, { x: 84, z: -84 }, { x: 84, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 84 }, { x: -84, z: 84 }];
  const outlined = { ...plate, width: 168, depth: 168, gridfinityOutline: l };

  it("shows its size in mm and how many cells it holds, and no units, drawer, padding or corner rows", () => {
    const panel = mount(outlined);
    expect(toggleNamed(panel, "Fitted to an outline")!.querySelector("input")!.checked).toBe(true);
    expect(rowNamed(panel, "Width")!.nextElementSibling!.textContent).toContain("Whole cells in the outline: 12");
    for (const gone of ["Units across", "Units deep", "Drawer width", "Drawer depth", "Corner radius", ...sides]) expect(rowNamed(panel, gone)).toBeUndefined();
  });

  it("switching the outline off is one change back to whole units in the same box", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(outlined, (patch) => updates.push(patch));
    act(() => toggleNamed(panel, "Fitted to an outline")!.querySelector("input")!.click());
    expect(updates).toHaveLength(1);
    expect(updates[0]).toHaveProperty("gridfinityOutline", undefined);
    expect(updates[0]).toMatchObject({ width: 168, depth: 168 });
  });

  it("keeps the Large plate switch on while the outline is wider than a plate without it, and says why", () => {
    const wide = mount({ ...plate, width: 500, depth: 100, gridfinityLargePlate: true, gridfinityOutline: [{ x: -250, z: -50 }, { x: 250, z: -50 }, { x: 250, z: 50 }, { x: -250, z: 50 }] });
    expect(toggleNamed(wide, "Large plate (up to 16 units)")!.querySelector("input")!.disabled).toBe(true);
    expect(rowNamed(wide, "Width")!.nextElementSibling!.textContent).toContain("334 mm");
    // With a baseplate saved as the default, its switch is off there: the switch offers no reset to it either.
    const plateDefault = { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { ...DEFAULT_WORKPLANE_WORKSPACE.shapeCustomizations, gridfinity: { gridfinityType: "baseplate" as const } } };
    const changes: Partial<WorkplaneShape>[] = [];
    const saved = mount({ ...plate, width: 500, depth: 100, gridfinityLargePlate: true, gridfinityOutline: [{ x: -250, z: -50 }, { x: 250, z: -50 }, { x: 250, z: 50 }, { x: -250, z: 50 }] }, (patch) => changes.push(patch), plateDefault);
    expect(toggleNamed(saved, "Large plate (up to 16 units)")!.parentElement!.querySelector(".property-reset")).toBeNull();
    expect(changes).toEqual([]);
  });

  it("lets the Large plate switch off when the outline fits a plate without it", () => {
    const narrow = mount({ ...outlined, gridfinityLargePlate: true });
    expect(toggleNamed(narrow, "Large plate (up to 16 units)")!.querySelector("input")!.disabled).toBe(false);
  });

  it("points a plain baseplate to the fit", () => {
    expect(rowNamed(mount(plate), "Drawer depth")!.nextElementSibling!.textContent).toContain("Fit baseplate to outline");
  });
});

describe("a baseplate and another shape selected together (#1061)", () => {
  function mountSelection(shapes: WorkplaneShape[], onFit: (plateId: string, sourceId: string) => void = () => {}) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(SelectionInspector, { shapes, onSetHole: () => {}, onSetColor: () => {}, onToggleLocked: () => {}, onFitGridfinityOutline: onFit, workspace: DEFAULT_WORKPLANE_WORKSPACE, snap: DEFAULT_SNAP_GRID, snapOpen: false, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
    });
    return container;
  }
  const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const basePlate = { ...makeShapeFromAsset(asset("gridfinity"), { x: 0, z: 0 }), ...plate, id: "plate" } as WorkplaneShape;
  const box = { ...makeShapeFromAsset(asset("box"), { x: 0, z: 0 }), id: "box" } as WorkplaneShape;
  const fitButton = (panel: HTMLElement) => [...panel.querySelectorAll("button")].find((button) => button.textContent === "Fit baseplate to outline");

  it("offers the fit and hands it the plate and the other shape", () => {
    const fitted: string[][] = [];
    const panel = mountSelection([box, basePlate], (plateId, sourceId) => fitted.push([plateId, sourceId]));
    act(() => fitButton(panel)!.click());
    expect(fitted).toEqual([["plate", "box"]]);
  });

  it("offers it for exactly one baseplate", () => {
    expect(fitButton(mountSelection([basePlate, { ...basePlate, id: "other" }]))).toBeUndefined();
  });

  it("greys it out with a locked shape", () => {
    expect(fitButton(mountSelection([basePlate, { ...box, locked: true }]))!.disabled).toBe(true);
  });
});

describe("a Gridfinity baseplate's clip notches in its settings", () => {
  const notches = "Clip notches";
  const addClips = "Add clips";

  it("offers the switch on a baseplate, and Add clips with a count once it is on, each handing the count to the editor", () => {
    const updates: Array<Partial<WorkplaneShape>> = [];
    const counts: number[] = [];
    const actions = { onGridfinityClips: (count: number) => { counts.push(count); } };
    const off = mount(plate, (patch) => updates.push(patch), undefined, actions);
    expect(toggleNamed(off, addClips)).toBeUndefined();
    expect(toggleNamed(mount({ gridfinityType: "bin" }), notches)).toBeUndefined();
    act(() => toggleNamed(off, notches)!.querySelector("input")!.click());
    expect(updates).toEqual([{ gridfinityClipNotches: true }]);
    act(() => root?.unmount());
    // Switched on, no clips yet: Add clips lays out one, and only then is there a count to change.
    const on = mount({ ...plate, gridfinityClipNotches: true }, undefined, undefined, actions);
    expect(toggleNamed(on, addClips)!.querySelector("input")!.checked).toBe(false);
    expect(rowNamed(on, "Clips")).toBeUndefined();
    act(() => toggleNamed(on, addClips)!.querySelector("input")!.click());
    expect(counts).toEqual([1]);
    act(() => root?.unmount());
    const five = mount({ ...plate, gridfinityClipNotches: true, gridfinityClipCount: 1 }, undefined, undefined, actions);
    expect(toggleNamed(five, addClips)!.querySelector("input")!.checked).toBe(true);
    type(rowNamed(five, "Clips")!.querySelector<HTMLInputElement>("input:not([type=range])")!, "5");
    expect(counts).toEqual([1, 5]);
    act(() => toggleNamed(five, addClips)!.querySelector("input")!.click());
    expect(counts).toEqual([1, 5, 0]);
  });

  // The plate of issue #2294: 7 x 12 units filling a drawer of 295 x 520 mm, so every side has padding.
  const filled = { ...plate, gridfinityLargePlate: true, width: 294.5, depth: 519.5, gridfinityPaddingLeft: 0.25, gridfinityPaddingRight: 0.25, gridfinityPaddingBack: 7.75, gridfinityPaddingFront: 7.75, gridfinityClipNotches: true };
  const none = "No clip notches yet: every side of this plate has padding";

  it("says under the switch why a plate with padding on every side has no notches, whatever its size, and what to do", () => {
    const panel = mount(filled);
    const hint = toggleNamed(panel, notches)!.nextElementSibling!;
    expect(hint.className).toBe("property-hint");
    expect(hint.textContent).toContain(none);
    expect(hint.textContent).toContain("Split to fit the printer");
    expect(hint.textContent).toContain('for example with "All on the left" further down.');
    act(() => root?.unmount());
    expect(mount({ ...filled, gridfinityClipNotches: false }).textContent).not.toContain(none);
    act(() => root?.unmount());
    // One side without padding has its notches, a plate of 12 units without any padding has them all round.
    expect(mount({ ...filled, gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, depth: 504 }).textContent).not.toContain(none);
    act(() => root?.unmount());
    expect(mount({ ...plate, gridfinityLargePlate: true, width: 504, depth: 504, gridfinityClipNotches: true }).textContent).not.toContain(none);
    act(() => root?.unmount());
    // A row of half cells reaches the side, which then has notches.
    expect(mount({ ...plate, width: 294, depth: 84, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, gridfinityHalfCells: true, gridfinityClipNotches: true }).textContent).not.toContain(none);
  });

  it("has its notches, at the same size, once the buttons the message names put the padding on one side", () => {
    let shape: Partial<WorkplaneShape> = filled;
    const press = (name: string) => {
      const updates: Partial<WorkplaneShape>[] = [];
      const panel = mount(shape, (patch) => updates.push(patch));
      act(() => buttonNamed(panel, name)!.click());
      act(() => root?.unmount());
      expect(updates).toHaveLength(1);
      shape = { ...shape, ...updates[0] };
      const plan = gridfinityPlan({ ...shape, kind: "gridfinity" } as WorkplaneShape);
      return { size: [shape.width, shape.depth], right: plan.clips.filter((clip) => clip.side === "right").length, front: plan.clips.filter((clip) => clip.side === "front").length, all: plan.clips.length };
    };
    expect(press("All on the left")).toEqual({ size: [294.5, 519.5], right: 12, front: 0, all: 12 });
    expect(press("All at the back")).toEqual({ size: [294.5, 519.5], right: 12, front: 7, all: 19 });
    expect(mount(shape).textContent).not.toContain(none);
  });

  it("does not offer clips for a plate without notches, but still takes away the ones it has", () => {
    const counts: number[] = [];
    const actions = { onGridfinityClips: (count: number) => { counts.push(count); } };
    expect(toggleNamed(mount(filled, undefined, undefined, actions), addClips)!.querySelector("input")!.disabled).toBe(true);
    act(() => root?.unmount());
    const had = toggleNamed(mount({ ...filled, gridfinityClipCount: 3 }, undefined, undefined, actions), addClips)!.querySelector("input")!;
    expect([had.checked, had.disabled]).toEqual([true, false]);
    act(() => had.click());
    expect(counts).toEqual([0]);
  });
});

describe("a Gridfinity baseplate's half cells in its settings (Discussion #2078)", () => {
  const halfCells = "Half cells in the padding (21 mm)";

  it("offers the switch on a baseplate of whole units, after the padding rows, and switches it in one change of no size", () => {
    const updates: Array<Partial<WorkplaneShape>> = [];
    const panel = mount({ ...plate, depth: 67, gridfinityPaddingBack: 25 }, (patch) => updates.push(patch));
    const toggle = toggleNamed(panel, halfCells)!;
    expect(toggle.querySelector("input")!.checked).toBe(false);
    // Below the padding rows, before the corner radius.
    const rows = [...panel.querySelectorAll("label")];
    expect(rows.indexOf(toggle)).toBeGreaterThan(rows.indexOf(rowNamed(panel, sides[3])!));
    expect(rows.indexOf(toggle)).toBeLessThan(rows.indexOf(rowNamed(panel, "Corner radius")!));
    act(() => toggle.querySelector("input")!.click());
    expect(updates).toEqual([{ gridfinityHalfCells: true }]);
    expect(toggleNamed(mount({ gridfinityType: "bin" }), halfCells)).toBeUndefined();
    const outline = [{ x: -60, z: -40 }, { x: 60, z: -40 }, { x: 60, z: 40 }, { x: -60, z: 40 }];
    expect(toggleNamed(mount({ ...plate, width: 120, depth: 80, gridfinityOutline: outline }), halfCells)).toBeUndefined();
  });

  it("says how many half cells the padding holds, or that no side has 21 mm", () => {
    const hint = (fields: Partial<WorkplaneShape>) => toggleNamed(mount({ ...plate, gridfinityHalfCells: true, ...fields }), halfCells)!.nextElementSibling!.textContent;
    expect(hint({ depth: 67, gridfinityPaddingBack: 25 })).toContain("Half cells: 12");
    act(() => root?.unmount());
    // No side with 21 mm, with some padding or none: only that sentence, which names what to do.
    for (const fields of [{ depth: 61.5, gridfinityPaddingBack: 19.5 }, {}]) {
      expect(hint(fields)).toBe("No side has 21 mm of padding: set a side to 21 mm or more, or move the padding of one direction to one side.");
      act(() => root?.unmount());
    }
  });
});

describe("a Gridfinity baseplate's Keep the drawer size switch (Discussion #2242)", () => {
  const keep = "Keep the drawer size";
  const field = (panel: HTMLElement, side: string) => rowNamed(panel, side)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
  const keepHint = (panel: HTMLElement) => toggleNamed(panel, keep)!.nextElementSibling!.textContent;
  const flip = (panel: HTMLElement) => act(() => toggleNamed(panel, keep)!.querySelector("input")!.click());
  const puzzleHint = "Padding does not move onto a side with the GridFlock puzzle, nor off a side the puzzle would then take: that would change the plate's size.";
  // A drawer 230 mm deep: 5 units and 9.75 mm at the back and the front.
  const even = { ...plate, depth: 229.5, gridfinityPaddingBack: 9.75, gridfinityPaddingFront: 9.75 };

  it("offers the switch, off, right after the padding rows on a baseplate, and none on a bin or a plate fitted to an outline", () => {
    const panel = mount(even);
    const toggle = toggleNamed(panel, keep)!;
    expect(toggle.querySelector("input")!.checked).toBe(false);
    const rows = [...panel.querySelectorAll("label")];
    expect(rows.indexOf(toggle)).toBe(rows.indexOf(rowNamed(panel, sides[3])!) + 1);
    expect(keepHint(panel)).toBe("A change of one side's padding is taken from or given to the opposite side, so Drawer width and Drawer depth stay as they are. Each side keeps between 0 and 41 mm, so a side changes only as far as the opposite one can give or take.");
    expect(toggleNamed(mount({ gridfinityType: "bin" }), keep)).toBeUndefined();
    const outline = [{ x: -60, z: -40 }, { x: 60, z: -40 }, { x: 60, z: 40 }, { x: -60, z: 40 }];
    expect(toggleNamed(mount({ ...plate, width: 120, depth: 80, gridfinityOutline: outline }), keep)).toBeUndefined();
  });

  it("switched on, writes nothing itself, and a padding typed in takes the difference from the opposite side in one change", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount(even, (patch) => updates.push(patch));
    flip(panel);
    expect(updates).toEqual([]);
    expect(toggleNamed(panel, keep)!.querySelector("input")!.checked).toBe(true);
    type(field(panel, sides[0]), "5");
    expect(updates).toEqual([{ gridfinityPaddingBack: 5, gridfinityPaddingFront: 14.5, width: 252, depth: 229.5, size: 252 }]);
    // It stays on for the next plate the panel shows, as Staggered seams does.
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const next = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...plate, width: 267, gridfinityPaddingLeft: 10, gridfinityPaddingRight: 5 } as WorkplaneShape;
    act(() => root!.render(createElement(ShapeInspector, { shape: next, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: (patch) => updates.push(patch), onSnapChange: () => {}, onSnapOpenChange: () => {} })));
    expect(toggleNamed(panel, keep)!.querySelector("input")!.checked).toBe(true);
    type(field(panel, sides[2]), "12");
    expect(updates[1]).toMatchObject({ gridfinityPaddingLeft: 12, gridfinityPaddingRight: 3, width: 267 });
    // Off again, a padding changes the plate's size as before.
    flip(panel);
    type(field(panel, sides[2]), "5");
    expect(updates[2]).toMatchObject({ gridfinityPaddingLeft: 5, width: 262, size: 262 });
  });

  it("switched on, the fields and sliders reach only as far as the opposite side can give or take (Antigravity, PR #2445)", () => {
    const range = (panel: HTMLElement, side: string) => { const r = rowNamed(panel, side)!.querySelector<HTMLInputElement>("input[type=range]")!; return [Number(r.min), Number(r.max)]; };
    const panel = mount(even);
    expect(range(panel, sides[0])).toEqual([0, 41]);
    flip(panel);
    // 9.75 + 9.75 = 19.5 mm in all: each side goes from 0 to 19.5.
    expect(range(panel, sides[0])).toEqual([0, 19.5]);
    expect(range(panel, sides[1])).toEqual([0, 19.5]);
    // No padding on the axis: nothing to move.
    expect(range(panel, sides[2])).toEqual([0, 0]);
    // 30 + 20 = 50 mm across, at most 41 a side: 9 to 41.
    act(() => root?.unmount());
    const wide = mount({ ...plate, width: 302, gridfinityPaddingLeft: 30, gridfinityPaddingRight: 20 });
    flip(wide);
    expect(range(wide, sides[2])).toEqual([9, 41]);
    expect(range(wide, sides[3])).toEqual([9, 41]);
  });

  it("on a plate with GridFlock's puzzle on its sides, says why padding does not move onto or off them, and writes nothing for it", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    // A split piece with 10 mm on the left and the puzzle's tabs on its cut side at the right.
    const piece = { ...plate, width: 136, gridfinityPaddingLeft: 10, gridfinityPuzzle: true, gridfinityPuzzleSides: ["right" as const] };
    expect(keepHint(mount({ ...piece, width: gridfinityPlan(piece).size.width }))).toContain(puzzleHint);
    act(() => root?.unmount());
    // The right listed for the puzzle but padded: emptying it would bring the tabs in.
    const listed = { ...plate, width: 146, gridfinityPaddingLeft: 10, gridfinityPaddingRight: 10, gridfinityPuzzle: true, gridfinityPuzzleSides: ["right" as const] };
    const panel = mount(listed, (patch) => updates.push(patch));
    expect(keepHint(panel)).toContain(puzzleHint);
    flip(panel);
    type(field(panel, sides[2]), "20");
    expect(updates).toEqual([]);
    // No sentence on a plate without the puzzle, on a whole plate with it (no sides listed), or with sides listed and the puzzle off.
    for (const fields of [even, { ...even, gridfinityPuzzle: true }, { ...even, gridfinityPuzzle: true, gridfinityPuzzleSides: [] }, { ...listed, gridfinityPuzzle: false }]) {
      act(() => root?.unmount());
      expect(keepHint(mount(fields))).not.toContain("GridFlock");
    }
  });
});
