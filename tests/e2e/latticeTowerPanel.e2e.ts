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
 * The lattice tower (Discussion #3211) in the settings panel: the rows each part of the mast has, the line that gives the
 * bays, the warnings, and the box that follows the settings.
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

function mount(fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "latticeTower")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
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

const names = (panel: HTMLElement) => rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);

describe("the lattice tower in the settings panel", () => {
  it("shows a section's rows, its choices and how high its bays come out", () => {
    const panel = mount();
    expect(names(panel)).toEqual(["Own scale 1 :", "Leg spacing", "Leg spacing at the top", "Leg thickness", "Least thickness", "Brace thickness", "Lattice height", "Bay height", "Bare leg ends", "Pin thickness", "Pin length", "Play"]);
    expect([...selectNamed(panel, "Part")!.options].map((option) => option.textContent)).toEqual(["Section", "Top section", "Base plate", "Top plate", "Wall bracket"]);
    expect([...selectNamed(panel, "Ground plan")!.options].map((option) => option.textContent)).toEqual(["Triangle, three legs", "Square, four legs"]);
    expect([...selectNamed(panel, "Bracing")!.options].map((option) => option.textContent)).toEqual(["Rungs and diagonals", "Crossed", "Zigzag"]);
    expect(hint(panel, "Bay height")).toBe("Bays: 4, each 27 mm high.");
  });

  it.each([
    ["top", ["Own scale 1 :", "Leg spacing", "Leg spacing at the top", "Leg thickness", "Least thickness", "Brace thickness", "Lattice height", "Bay height", "Bare leg ends", "Height of the leaning legs", "Pipe diameter", "Sleeve wall", "Sleeve length", "Pin thickness", "Pin length", "Play"]],
    ["basePlate", ["Own scale 1 :", "Leg spacing", "Leg thickness", "Least thickness", "Plate thickness", "Plate edge", "Bolt holes", "Pin thickness", "Pin length", "Play"]],
    ["topPlate", ["Own scale 1 :", "Leg spacing", "Leg thickness", "Least thickness", "Plate thickness", "Plate edge", "Pipe diameter", "Sleeve wall", "Sleeve length", "Pin thickness", "Pin length", "Play"]],
    ["wallBracket", ["Own scale 1 :", "Leg spacing", "Leg thickness", "Least thickness", "Distance from the wall", "Bracket height", "Plate thickness", "Plate edge", "Bolt holes", "Play"]],
  ] as const)("shows the rows of the part %s", (towerPart, wanted) => {
    expect(names(mount({ towerPart }))).toEqual(wanted);
  });

  it("says what has no room or hardly prints, and hides the pins' rows without pins", () => {
    expect(hint(mount({ towerPin: 3.5 }), "Pin thickness")).toBe("There is no room for the pins: they need thicker legs or a higher lattice.");
    act(() => root?.unmount());
    container?.remove();
    expect(hint(mount({ towerBrace: 0.5 }), "Leg thickness")).toBe("A rod under 0.8 mm hardly prints standing up.");
    act(() => root?.unmount());
    container?.remove();
    expect(hint(mount({ towerPart: "basePlate", towerMargin: 2 }), "Bolt holes")).toBe("There is no room for the bolt holes: they need a wider plate edge.");
    act(() => root?.unmount());
    container?.remove();
    expect(hint(mount({ towerPart: "wallBracket", towerBracketHeight: 3 }), "Bolt holes")).toBe("There is no room for the bolt holes: they need a wider plate edge or a higher bracket.");
    act(() => root?.unmount());
    container?.remove();
    // The bracket has no pins, but its rings still have their play.
    expect(names(mount({ towerPart: "wallBracket", towerPin: 0 }))).toContain("Play");
    expect(selectNamed(container!, "Ground plan")).toBeUndefined();
    act(() => root?.unmount());
    container?.remove();
    const bare = names(mount({ towerPin: 0 }));
    expect(bare).toContain("Pin thickness");
    expect(bare).not.toContain("Pin length");
  });

  it("brings the tower to a model scale and back, and takes one of its own (#3259)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const push = (patch: Partial<WorkplaneShape>) => patches.push(patch);
    const again = (fields: Partial<WorkplaneShape>) => {
      act(() => root?.unmount());
      container?.remove();
      return mount(fields, push);
    };
    let panel = mount({}, push);
    const scale = selectNamed(panel, "Scale")!;
    expect([...scale.options].map((option) => option.textContent)).toEqual(["O (1:45)", "H0 (1:87)", "TT (1:120)", "N (1:160)", "Own scale"]);
    expect(scale.value).toBe("own");
    expect(Number(field(panel, "Own scale 1 :").value)).toBe(10);
    choose(scale, "160");
    expect(patches.at(-1)).toMatchObject({ towerScale: 160, towerFace: 1.875, towerHeight: 7.5, towerMinRod: 0.8 });
    panel = again(patches.at(-1)!);
    expect(selectNamed(panel, "Scale")!.value).toBe("160");
    expect(names(panel)).not.toContain("Own scale 1 :");
    expect(hint(panel, "Leg thickness")).toContain("Parts that would be thinner are built 0.8 mm thick");
    choose(selectNamed(panel, "Scale")!, "own");
    expect(patches.at(-1)).toMatchObject({ towerScale: 100, towerFace: 3 });
    panel = again({});
    type(field(panel, "Own scale 1 :"), "87.1");
    expect(patches.at(-1)!.towerScale).toBeCloseTo(87.1);
    expect(patches.at(-1)!.towerFace).toBeCloseTo(300 / 87.1);
  });

  it("narrows the tower towards the top, and follows the foot's spacing again at its end (#3259)", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const again = (fields: Partial<WorkplaneShape>) => {
      act(() => root?.unmount());
      container?.remove();
      return mount(fields, (patch) => patches.push(patch));
    };
    const top = "Leg spacing at the top";
    let panel = again({});
    expect(Number(field(panel, top).value)).toBe(30);
    type(field(panel, top), "24");
    expect(patches.at(-1)).toMatchObject({ towerFaceTop: 24, width: 34, height: 126 });
    panel = again({ towerFaceTop: 24 });
    expect(Number(field(panel, top).value)).toBe(24);
    type(field(panel, top), "30");
    expect(patches.at(-1)).toMatchObject({ towerFaceTop: 0 });
    // A foot made narrower than the top takes the top along.
    expect(Number(field(again({ towerFace: 20, towerFaceTop: 24 }), top).value)).toBe(20);
    expect(hint(again({ towerFaceTop: 5, towerHeight: 20 }), top)).toBe("The legs lean 30° at most, so they stand 10 mm apart at the top.");
    expect(hint(again({ towerFaceTop: 10 }), "Pin thickness")).toBe("The legs lean too much for the pins: they need shorter pins, thicker legs or a wider top.");
  });

  it("sends a setting with the box that fits it", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    type(field(panel, "Lattice height"), "200");
    expect(patches.at(-1)).toMatchObject({ towerHeight: 200, height: 206, width: 34 });
    choose(selectNamed(panel, "Part")!, "basePlate");
    expect(patches.at(-1)).toMatchObject({ towerPart: "basePlate", width: 50, height: 9 });
  });
});
