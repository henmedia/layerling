// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { BrickFit } from "@/lib/brickFit";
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

function mount(assetId = "brick", fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, onBrickFitForAll?: (fit: BrickFit) => void, onMakeBrickFitTest?: (scale: string) => void) {
  const asset = libraryShapeAssets.find((entry) => entry.id === assetId)!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onBrickFitForAll, onMakeBrickFitTest, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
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
  it("offers its fit for all bricks, and not on a locked brick (Discussion #2995)", () => {
    const fits: BrickFit[] = [];
    const button = (panel: HTMLElement) => panel.querySelector<HTMLButtonElement>("[data-testid=brick-fit-for-all]");
    const { panel } = mount("brick", { brickPlay: 0.15 }, () => {}, (fit) => fits.push(fit));
    expect(button(panel)!.textContent).toBe("Use this fit for all bricks");
    act(() => button(panel)!.click());
    expect(fits).toEqual([{ play: 0.15, under: null, bore: null, wall: null }]);
    act(() => root?.unmount());
    expect(button(mount("brick", { locked: true }, () => {}, () => {}).panel)!.disabled).toBe(true);
    act(() => root?.unmount());
    expect(button(mount().panel)).toBeNull();
  });

  it("gives the underside a fit of its own when asked, and lets it follow again (Discussion #1865)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const own = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label")].find((label) => label.textContent === "Own fit underneath")?.querySelector<HTMLInputElement>("input");
    const { panel } = mount("brick", { brickPlay: 0.1 }, (patch) => patches.push(patch));
    expect(rowNamed(panel, "Fit of the tubes (mm)")).toBeUndefined();
    expect(rowNamed(panel, "Fit of the pins (mm)")).toBeUndefined();
    act(() => own(panel)!.click());
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0.1, brickPlayUnder: 0.1 });
    expect(patches.at(-1)?.brickPlayPins).toBeUndefined();
    act(() => root?.unmount());
    const set = mount("brick", { brickPlay: 0, brickPlayUnder: 0.1 }, (patch) => patches.push(patch)).panel;
    expect(Number(field(set, "Fit (mm)").value)).toBe(0);
    // A tubes-only brick does not write a hidden pin fit; a window (both tubes and pins) keeps its pins unchanged.
    type(field(set, "Fit of the tubes (mm)"), "0.15");
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0, brickPlayUnder: 0.15 });
    expect(patches.at(-1)?.brickPlayPins).toBeUndefined();
    act(() => root?.unmount());
    const win = mount("brick", { brickType: "window", brickPlates: 6, brickPlay: 0, brickPlayUnder: 0.1 }, (patch) => patches.push(patch)).panel;
    type(field(win, "Fit of the tubes (mm)"), "0.15");
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0, brickPlayUnder: 0.15, brickPlayPins: 0.1 });
    act(() => root?.unmount());
    const narrow = mount("brick", { brickWidth: 1, brickPlay: 0, brickPlayUnder: 0.1 }, (patch) => patches.push(patch)).panel;
    expect(Number(field(narrow, "Fit of the pins (mm)").value)).toBe(0.1);
    type(field(narrow, "Fit of the pins (mm)"), "-0.05");
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0, brickPlayUnder: 0.1, brickPlayPins: -0.05 });
    act(() => own(narrow)!.click());
    expect(patches.at(-1)).toHaveProperty("brickPlayUnder", undefined);
    expect(patches.at(-1)).toHaveProperty("brickPlayPins", undefined);
    act(() => root?.unmount());
    for (const [id, fields] of [["brick-gear", {}], ["brick-looseStuds", {}], ["brick-baseplate", {}]] as const) {
      expect(own(mount(id, fields).panel), id).toBeUndefined();
      act(() => root?.unmount());
    }
    // The holes for studs have one fit, the underside's.
    const holes = mount("brick-studHoles", { brickPlay: 0.1 }, (patch) => patches.push(patch)).panel;
    expect(own(holes)).toBeUndefined();
    expect(Number(field(holes, "Fit (mm)").value)).toBe(0.1);
    type(field(holes, "Fit (mm)"), "0.2");
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0.1, brickPlayUnder: 0.2 });
    act(() => root?.unmount());
    // A figure has no studs either: its one fit is that of the holes in its sole (Discussion #3085).
    const figure = mount("brick-figure", { brickPlay: 0, brickPlayUnder: 0.1 }, (patch) => patches.push(patch)).panel;
    expect(own(figure)).toBeUndefined();
    expect(Number(field(figure, "Fit (mm)").value)).toBe(0.1);
    type(field(figure, "Fit (mm)"), "0.15");
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0, brickPlayUnder: 0.15 });
  });

  it("shows a fit underneath only for what stands under the brick (Discussion #1865)", () => {
    const fits = (fields: Partial<WorkplaneShape>, id = "brick") => {
      const { panel } = mount(id, { brickPlayUnder: 0.1, ...fields });
      const shown = ["Fit of the tubes (mm)", "Fit of the pins (mm)", "Fit inside the tubes (mm)"].map((name) => Boolean(rowNamed(panel, name)));
      act(() => root?.unmount());
      return shown;
    };
    expect(fits({ brickLength: 1, brickWidth: 1 })).toEqual([false, false, false]);
    expect(fits({ brickLength: 2, brickWidth: 1 })).toEqual([false, true, false]);
    expect(fits({ brickLength: 1, brickWidth: 4 })).toEqual([false, true, false]);
    expect(fits({ brickLength: 2, brickWidth: 2 })).toEqual([true, false, true]);
    // A corner has pins in thin arms and tubes in wide ones.
    expect(fits({ brickType: "corner", brickLength: 4, brickWidth: 4, brickArm: 1 })).toEqual([false, true, false]);
    expect(fits({ brickType: "corner", brickLength: 4, brickWidth: 4, brickArm: 2 })).toEqual([true, false, true]);
    // An arch is hollow in its two posts only, each one stud wide; a window in its posts and in the sill between them.
    expect(fits({ brickType: "arch", brickLength: 4, brickWidth: 2 })).toEqual([false, true, false]);
    expect(fits({ brickType: "window", brickLength: 4, brickWidth: 2, brickPlates: 6 })).toEqual([true, true, true]);
    expect(fits({ brickLength: 4, brickWidth: 1 }, "brick-undersideHole")).toEqual([false, true, false]);
  });

  it("keeps a slider under every switch for an own fit underneath, also on a movable figure", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const figure = mount("brick-movingFigure", { brickPlayUnder: 0.1 }, (patch) => patches.push(patch)).panel;
    expect(figure.textContent).toContain("Own fit underneath");
    expect(rowNamed(figure, "Fit of the tubes (mm)")).toBeUndefined();
    expect(rowNamed(figure, "Fit of the pins (mm)")).toBeUndefined();
    type(field(figure, "Fit underneath (mm)"), "0.2");
    expect(patches.at(-1)).toMatchObject({ brickPlayUnder: 0.2 });
  });

  it("names only what a hole for the underside has: tubes, or neither under a single stud", () => {
    const wide = mount("brick-undersideHole", { brickLength: 4, brickWidth: 2 }).panel;
    expect(rowNamed(wide, "Fit of the tubes (mm)")).toBeDefined();
    expect(rowNamed(wide, "Fit of the pins (mm)")).toBeUndefined();
    act(() => root?.unmount());
    const patches: Partial<WorkplaneShape>[] = [];
    const single = mount("brick-undersideHole", { brickLength: 1, brickWidth: 1 }, (patch) => patches.push(patch)).panel;
    expect(rowNamed(single, "Fit (mm)")).toBeDefined();
    expect(rowNamed(single, "Fit of the pins (mm)")).toBeUndefined();
    // And keeps nothing for pins it does not have, which would show once it is made wider.
    type(field(single, "Fit (mm)"), "0.15");
    expect(patches.at(-1)).toMatchObject({ brickPlayUnder: 0.15 });
    expect(patches.at(-1)?.brickPlayPins).toBeUndefined();
  });

  it("sets the wall thickness as it is printed, at every scale (Discussion #1865)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const wall = (id: string, fields: Partial<WorkplaneShape>) => mount(id, fields, (patch) => patches.push(patch)).panel;
    const label = "Wall thickness (mm)";
    const plain = wall("brick", {});
    expect(Number(field(plain, label).value)).toBe(1.2);
    type(field(plain, label), "1.5");
    expect(patches.at(-1)).toMatchObject({ brickWall: 1.5, width: 31.8, depth: 15.8 });
    act(() => root?.unmount());
    // The setting is kept at the normal scale: 2.45 mm on a large brick are 1.225 there, and come back as typed.
    const large = wall("brick", { brickScale: "large", brickWall: 1.5 });
    expect(Number(field(large, label).value)).toBe(3);
    type(field(large, label), "2.45");
    expect(patches.at(-1)).toMatchObject({ brickWall: 1.225 });
    act(() => root?.unmount());
    expect(Number(field(wall("brick", { brickScale: "large", brickWall: 1.225 }), label).value)).toBe(2.45);
    act(() => root?.unmount());
    // The usual thickness is no setting of its own.
    type(field(wall("brick", { brickWall: 1.5 }), label), "1.2");
    expect(patches.at(-1)).toHaveProperty("brickWall", undefined);
    act(() => root?.unmount());
    for (const id of ["brick-gear", "brick-looseStuds", "brick-studHoles", "brick-figure", "brick-baseplate"]) {
      expect(rowNamed(wall(id, {}), label), id).toBeUndefined();
      act(() => root?.unmount());
    }
  });

  it("puts the wall thickness with the fits of the underside, on every part that has walls (Discussion #1865)", () => {
    const own = "Own fit underneath";
    // The fits, the switch and the wall thickness in the order they stand in; the sizes and the scale all come before them.
    const order = (id: string, fields: Partial<WorkplaneShape> = {}) => {
      const names = [...mount(id, fields).panel.querySelectorAll<HTMLElement>("label")].map((label) => label.querySelector(".range-property-name, span")?.textContent ?? "");
      act(() => root?.unmount());
      const wanted = ["Fit (mm)", own, "Fit of the tubes (mm)", "Fit of the pins (mm)", "Fit inside the tubes (mm)", "Wall thickness (mm)"];
      const fits = names.filter((name) => wanted.includes(name));
      expect(names.slice(names.indexOf(fits[0])), id).toEqual(fits);
      return fits;
    };
    expect(order("brick")).toEqual(["Fit (mm)", own, "Wall thickness (mm)"]);
    expect(order("brick", { brickScale: "free", brickPitch: 20 })).toEqual(["Fit (mm)", own, "Wall thickness (mm)"]);
    expect(order("brick", { brickPlayUnder: 0, brickPlayPins: -0.1, brickWall: 1.45 })).toEqual(["Fit (mm)", own, "Fit of the tubes (mm)", "Fit inside the tubes (mm)", "Wall thickness (mm)"]);
    expect(order("brick-undersideHole")).toEqual(["Fit of the tubes (mm)", "Fit inside the tubes (mm)", "Wall thickness (mm)"]);
    expect(order("brick", { brickWidth: 1, brickPlayUnder: 0 })).toEqual(["Fit (mm)", own, "Fit of the pins (mm)", "Wall thickness (mm)"]);
    // These have walls but nothing in the hollow that grips, so there is no switch the thickness could wait for.
    for (const [id, fields] of [["brick", { brickLength: 1, brickWidth: 1 }], ["brick-arch", {}], ["brick-door", {}], ["brick-undersideHole", { brickLength: 1, brickWidth: 1 }]] as const) {
      expect(order(id, fields), id).toEqual(["Fit (mm)", "Wall thickness (mm)"]);
    }
    expect(order("brick-figure")).toEqual(["Fit (mm)"]);
    // A thickness that is set can be seen and taken back without the switch, and the fit stays the underside's too.
    const patches: Partial<WorkplaneShape>[] = [];
    const set = mount("brick", { brickPlay: 0.15, brickWall: 1.45 }, (patch) => patches.push(patch)).panel;
    expect(Number(field(set, "Wall thickness (mm)").value)).toBe(1.45);
    type(field(set, "Wall thickness (mm)"), "1.2");
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0.15 });
    for (const key of ["brickWall", "brickPlayUnder", "brickPlayPins"]) expect(patches.at(-1)).toHaveProperty(key, undefined);
  });

  it("sets the fit inside the tubes, on every part a stud can sit in from below (Discussion #1865)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const label = "Fit inside the tubes (mm)";
    const own = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label")].find((row) => row.textContent === "Own fit underneath")?.querySelector<HTMLInputElement>("input");
    const open = (id: string, fields: Partial<WorkplaneShape> = {}) => mount(id, fields, (patch) => patches.push(patch)).panel;
    const close = () => act(() => root?.unmount());
    // It waits for the switch, starts at 0 whatever the other fits are, and moves nothing else.
    expect(rowNamed(open("brick", { brickPlay: 0.1 }), label)).toBeUndefined();
    close();
    const set = open("brick", { brickPlay: 0.1, brickPlayUnder: 0.15, brickPlayPins: 0.15 });
    expect(Number(field(set, label).value)).toBe(0);
    type(field(set, label), "0.2");
    expect(patches.at(-1)).toMatchObject({ brickPlay: 0.1, brickPlayUnder: 0.15, brickPlayPins: 0.15, brickPlayBore: 0.2 });
    close();
    // One that is set shows without another, and goes with the switch and at 0.
    const alone = open("brick", { brickPlayBore: 0.2 });
    expect(own(alone)!.checked).toBe(true);
    type(field(alone, label), "0");
    expect(patches.at(-1)).toHaveProperty("brickPlayBore", undefined);
    act(() => own(alone)!.click());
    expect(patches.at(-1)).toHaveProperty("brickPlayBore", undefined);
    close();
    // A round part of a single stud has only its socket: no switch, but the field.
    const round = open("brick", { brickType: "round", brickLength: 1, brickWidth: 1 });
    expect(own(round)).toBeUndefined();
    type(field(round, label), "-0.1");
    expect(patches.at(-1)).toMatchObject({ brickPlayBore: -0.1 });
    close();
    // Pins only, and a fit kept from a wider brick: nothing to set and no switch turned on by it.
    const narrow = open("brick", { brickWidth: 1, brickPlayBore: 0.2 });
    expect(rowNamed(narrow, label)).toBeUndefined();
    expect(own(narrow)!.checked).toBe(false);
    close();
    expect(rowNamed(open("brick", { brickType: "axleHole", brickPlayUnder: 0.1 }), label)).toBeUndefined();
  });

  it("makes the brick fit test in the brick's own scale, from a locked brick too (Discussion #2995)", () => {
    const scales: string[] = [];
    const button = (panel: HTMLElement) => panel.querySelector<HTMLButtonElement>("[data-testid=brick-fit-test]");
    const { panel } = mount("brick", { brickScale: "large", locked: true }, () => {}, undefined, (scale) => scales.push(scale));
    expect(button(panel)!.textContent).toBe("Make fit test");
    act(() => button(panel)!.click());
    expect(scales).toEqual(["large"]);
    act(() => root?.unmount());
    expect(button(mount().panel)).toBeNull();
  });

  it("counts in studs and plates and gives the real size", () => {
    const { panel } = mount();
    const names = rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(names).toEqual(["Length (studs)", "Width (studs)", "Height (plates)", "Fit (mm)", "Wall thickness (mm)"]);
    expect(Number(field(panel, "Length (studs)").value)).toBe(4);
    expect(Number(field(panel, "Width (studs)").value)).toBe(2);
    expect(Number(field(panel, "Height (plates)").value)).toBe(3);
    expect(hint(panel, "Height (plates)")).toBe("31.8 × 15.8 mm, 11.4 mm high with the studs. One plate is a third of a brick. Fits the studs of toy bricks you already have.");
    expect(selectNamed(panel, "Common size")!.value).toBe("4x2");
    expect([...selectNamed(panel, "Studs on top")!.options].map((option) => option.textContent)).toEqual(["All", "None (smooth tile)", "One in the middle"]);
    expect(selectNamed(panel, "Type")!.options).toHaveLength(23);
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

  it("says how an adapter is used and shows only what it takes (Discussion #1865)", () => {
    const holes = mount("brick-studHoles").panel;
    expect(hint(holes, "Length (studs)")).toContain("Stand the holes level with the flat underside of your shape");
    for (const name of ["Height (plates)"]) expect(rowNamed(holes, name)).toBeUndefined();
    expect(selectNamed(holes, "Studs on top")).toBeUndefined();
    expect(holes.textContent).not.toContain("Hollow underneath with tubes");
    act(() => root?.unmount());
    const hollow = mount("brick-undersideHole").panel;
    expect(hint(hollow, "Height (plates)")).toContain("the shape needs at least 31.8 × 15.8 mm there");
    act(() => root?.unmount());
    expect(hint(mount("brick-looseStuds").panel, "Length (studs)")).toContain("bricks then click onto it");
  });

  it("makes a brick a hole when it becomes an adapter that is cut out, and solid again", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    choose(selectNamed(mount("brick", {}, (patch) => patches.push(patch)).panel, "Type")!, "studHoles");
    expect(patches.at(-1)).toMatchObject({ brickType: "studHoles", hole: true });
    act(() => root?.unmount());
    choose(selectNamed(mount("brick-studHoles", {}, (patch) => patches.push(patch)).panel, "Type")!, "undersideHole");
    expect(patches.at(-1)).not.toHaveProperty("hole");
    choose(selectNamed(container!, "Type")!, "looseStuds");
    expect(patches.at(-1)).toMatchObject({ brickType: "looseStuds", hole: false });
  });

  it("warns about an arch too short for its opening", () => {
    const { panel } = mount("brick-arch", { brickLength: 2 });
    expect(hint(panel, "Height (plates)")).toContain("An arch needs at least 3 studs along");
  });

  it("shows only what a gear and a fence take, and names a gear's teeth", () => {
    const gear = mount("brick-gear").panel;
    expect(rowNamed(gear, "Size (8 teeth per stud)")).toBeTruthy();
    expect(rowNamed(gear, "Width (studs)")).toBeUndefined();
    expect(selectNamed(gear, "Studs on top")).toBeUndefined();
    expect(hint(gear, "Height (plates)")).toContain("Gear with 16 teeth.");
    act(() => root?.unmount());
    const fence = mount("brick-fence").panel;
    expect(selectNamed(fence, "Studs on top")).toBeUndefined();
    expect(rowNamed(fence, "Width (studs)")).toBeTruthy();
  });

  it("turns a gear's cross hole, by hand and by half a tooth, and offers it on no other brick (Discussion #2891)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount("brick-gearMedium", {}, (patch) => patches.push(patch));
    expect(Number(field(panel, "Rotate axle hole").value)).toBe(0);
    type(field(panel, "Rotate axle hole"), "10");
    expect(patches.at(-1)).toMatchObject({ boreRotation: 10, brickType: "gear", brickLength: 3 });
    const half = [...panel.querySelectorAll("button")].find((button) => button.textContent === "Half tooth (7.5°)")!;
    act(() => half.click());
    expect(patches.at(-1)).toMatchObject({ boreRotation: 7.5 });
    act(() => root?.unmount());
    // The half tooth follows the gear's size, and 0 turns the hole back.
    const turned = mount("brick-gearLarge", { boreRotation: 7.5 }, (patch) => patches.push(patch)).panel;
    expect([...turned.querySelectorAll("button")].some((button) => button.textContent === "Half tooth (4.5°)")).toBe(true);
    type(field(turned, "Rotate axle hole"), "0");
    expect(patches.at(-1)).toHaveProperty("boreRotation", undefined);
    act(() => root?.unmount());
    for (const id of ["brick", "brick-wheel", "brick-axleHole"]) {
      expect(rowNamed(mount(id).panel, "Rotate axle hole"), id).toBeUndefined();
      act(() => root?.unmount());
    }
  });

  it("offers no cross axle, pin, beam or crank, gives gutter and steps no studs, and warns a plate too narrow for axle holes", () => {
    const type = selectNamed(mount("brick").panel, "Type");
    const offered = [...(type?.options ?? [])].map((option) => option.value);
    expect(offered).toContain("gear");
    for (const old of ["axle", "pin", "beam", "crank"]) expect(offered, old).not.toContain(old);
    act(() => root?.unmount());
    for (const id of ["brick-gutter", "brick-steps"]) {
      const panel = mount(id).panel;
      expect(selectNamed(panel, "Studs on top"), id).toBeUndefined();
      expect(rowNamed(panel, "Width (studs)"), id).toBeTruthy();
      act(() => root?.unmount());
    }
    expect(hint(mount("brick-axleHole").panel, "Height (plates)")).not.toContain("Axle holes go where");
    act(() => root?.unmount());
    expect(hint(mount("brick-axleHole", { brickWidth: 1 }).panel, "Height (plates)")).toContain("Axle holes go where four studs meet");
  });

  it("sets only the height of a figure, within what a figure can be, and its fit (Discussion #3085)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount("brick-figure", {}, (patch) => patches.push(patch));
    for (const label of ["Length (studs)", "Width (studs)"]) expect(rowNamed(panel, label), label).toBeUndefined();
    for (const label of ["Common size", "Studs on top"]) expect(selectNamed(panel, label), label).toBeUndefined();
    expect(panel.textContent).not.toContain("Hollow underneath");
    expect(hint(panel, "Height (plates)")).toContain("Stands on two studs");
    type(field(panel, "Height (plates)"), "13");
    expect(patches.at(-1)).toMatchObject({ brickType: "figure", brickPlates: 13, width: 15.8, depth: 7.8 });
    type(field(panel, "Height (plates)"), "30");
    expect(patches.at(-1)).toMatchObject({ brickPlates: 15 });
    choose(selectNamed(panel, "Type")!, "block");
    expect(patches.at(-1)).toMatchObject({ brickType: "block", brickLength: 2, brickWidth: 1 });
  });

  it("offers the same settings for a figure in parts, and says how it is put together (Discussion #3085)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount("brick-movingFigure", {}, (patch) => patches.push(patch));
    for (const label of ["Length (studs)", "Width (studs)"]) expect(rowNamed(panel, label), label).toBeUndefined();
    for (const label of ["Common size", "Studs on top"]) expect(selectNamed(panel, label), label).toBeUndefined();
    expect(panel.textContent).not.toContain("Hollow underneath");
    expect(hint(panel, "Height (plates)")).toContain("push the head and both arms on until they click");
    type(field(panel, "Height (plates)"), "30");
    expect(patches.at(-1)).toMatchObject({ brickType: "movingFigure", brickPlates: 15 });
    choose(selectNamed(panel, "Type")!, "figure");
    expect(patches.at(-1)).toMatchObject({ brickType: "figure", brickPlates: 10, width: 15.8, depth: 7.8 });
  });

  it("warns about a window or door too small for its opening", () => {
    expect(hint(mount("brick-window", { brickLength: 2 }).panel, "Height (plates)")).toContain("Too small for the opening");
    act(() => root?.unmount());
    expect(hint(mount("brick-door").panel, "Height (plates)")).not.toContain("Too small for the opening");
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
