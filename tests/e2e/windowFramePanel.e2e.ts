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
 * The window frame (Discussion #2490) in the settings panel: the window's size, the openings across and down, the
 * border and the dividers, and a line that gives each opening's clear size or says that the openings have no room.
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
  const asset = libraryShapeAssets.find((entry) => entry.kind === "windowFrame")!;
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
const hint = (panel: HTMLElement) => rowNamed(panel, "Divider")!.nextElementSibling?.textContent ?? "";

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("the window frame in the settings panel", () => {
  it("shows the window's size, the openings, border and divider, and the clear size of each opening", () => {
    const panel = mount();
    const names = rows(panel).map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(names).toEqual(expect.arrayContaining(["Width", "Window height", "Frame depth", "Openings across", "Openings down", "Border", "Divider"]));
    expect(Number(field(panel, "Width").value)).toBe(18);
    expect(Number(field(panel, "Window height").value)).toBe(8);
    expect(hint(panel)).toBe("Each opening: 4.8 × 6 mm clear.");
  });

  it("says when the openings have no room and how many fit, and warns about a bar thinner than a nozzle line", () => {
    expect(hint(mount({ windowFrameColumns: 12, windowFrameDivider: 1.5 }))).toBe("No room for the openings: with this border and divider at most 10 across and 4 down fit. The frame stays closed until they fit.");
    act(() => root?.unmount());
    expect(hint(mount({ windowFrameDivider: 0.3 }))).toContain("A border or divider under 0.4 mm is thinner than one line of a common nozzle");
  });

  it("sends the openings, border and divider typed in, whole openings and within their limits", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({}, (patch) => patches.push(patch));
    type(field(panel, "Openings across"), "4");
    expect(patches.at(-1)).toEqual({ windowFrameColumns: 4 });
    type(field(panel, "Openings down"), "2");
    expect(patches.at(-1)).toEqual({ windowFrameRows: 2 });
    type(field(panel, "Border"), "1.5");
    expect(patches.at(-1)).toEqual({ windowFrameBorder: 1.5 });
    type(field(panel, "Divider"), "0.6");
    expect(patches.at(-1)).toEqual({ windowFrameDivider: 0.6 });
  });
});
