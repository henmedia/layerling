// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { sizesFirst } from "@/lib/shapePropertyOrder";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The settings of the plain shapes start with length, width and height, or with diameter and height (Discussion #2753). */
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

function names(kind: WorkplaneShape["kind"]) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const shape = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return [...container.querySelectorAll("label.range-property, label.select-property, label.check-property")].map((row) => (row.querySelector(".range-property-name") ?? row.querySelector("span"))?.textContent).filter((name) => !name?.startsWith("Transparent"));
}

describe("the sizes come first in the settings of the plain shapes", () => {
  it.each(["box", "roundedBox", "ellipse", "polygon", "slot", "cone", "curvedCone", "pyramid", "trapezohedron", "wedge", "sphere", "halfSphere", "paraboloid", "torus", "roundRoof", "heart", "crescent", "head"] as const)("%s: length, width, height", (kind) => {
    expect(names(kind).slice(0, 3)).toEqual(["Length", "Width", "Height"]);
  });

  it.each(["cylinder", "sector"] as const)("%s: diameter, height", (kind) => {
    expect(names(kind).slice(0, 2)).toEqual(["Diameter", "Height"]);
  });

  it("an egg starts with the closed egg's width and height", () => {
    expect(names("egg").slice(0, 3)).toEqual(["Width", "Height", "Parts"]);
  });

  it("a round tube and a star start with their outer size and the height", () => {
    expect(names("tube").slice(0, 2)).toEqual(["Outer diameter", "Height"]);
    act(() => root?.unmount());
    expect(names("star")[1]).toBe("Height");
  });

  it("keeps the other rows in their order, and other kinds as they are", () => {
    const rows = ["sides", "cornerFillet", "height", "length"].map((id) => ({ id }));
    expect(sizesFirst("polygon", rows).map((row) => row.id)).toEqual(["length", "height", "sides", "cornerFillet"]);
    expect(sizesFirst("thread", rows)).toBe(rows);
  });
});
