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
 * Keep proportions for a star (Discussion #2267, BigToyBox): its size is called Outer dimension, not Width, so the
 * switch was missing from its properties. With it on, a typed outer dimension takes the points along, as dragging
 * the frame does; with it off, the inner dimension stays as it is.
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

function mount(proportionLock: boolean, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "star")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), width: 40, depth: 40, size: 40, starInnerSize: 20 } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate,
      onSnapChange: () => {}, onSnapOpenChange: () => {}, proportionLock, onProportionLockChange: () => {},
    }));
  });
  return container;
}

const field = (panel: HTMLElement, name: string) =>
  [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((label) => label.querySelector(".range-property-name")?.textContent === name)!.querySelector<HTMLInputElement>("input:not([type=range])")!;
const keepProportions = (panel: HTMLElement) =>
  [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((label) => label.textContent === "Keep proportions")?.querySelector<HTMLInputElement>("input") ?? null;

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("keep proportions for a star", () => {
  it("shows the switch", () => {
    expect(keepProportions(mount(false))).not.toBeNull();
    act(() => root?.unmount());
    container?.remove();
    expect(keepProportions(mount(true))?.checked).toBe(true);
  });

  it("takes the inner dimension along with the outer one when it is on", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount(true, (patch) => patches.push(patch));
    type(field(panel, "Outer dimension"), "60");
    expect(patches.at(-1)).toMatchObject({ width: 60, depth: 60, size: 60 });
    expect(patches.at(-1)?.starInnerSize).toBeCloseTo(30, 6);
  });

  it("leaves the inner dimension as it is when it is off", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount(false, (patch) => patches.push(patch));
    type(field(panel, "Outer dimension"), "60");
    expect(patches.at(-1)).toMatchObject({ width: 60, depth: 60, size: 60 });
    expect(patches.at(-1)).not.toHaveProperty("starInnerSize");
  });
});
