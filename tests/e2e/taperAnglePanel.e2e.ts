// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { withTaperAngles } from "@/lib/taperAngle";
import { shapeTaperDimensions } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The Taper card's two angles (Discussion #3292): degrees in every unit, each for its own two sides, both with Keep proportions. */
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

function mount(fields: Partial<WorkplaneShape>, patches: Partial<WorkplaneShape>[], workspace = DEFAULT_WORKPLANE_WORKSPACE) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), width: 30, depth: 20, height: 20, ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace, onUpdate: (patch: Partial<WorkplaneShape>) => patches.push(patch), onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  const header = [...container.querySelectorAll<HTMLButtonElement>("button.property-card-header")].find((button) => button.textContent === "Taper")!;
  if (header.getAttribute("aria-expanded") !== "true") act(() => header.click());
  return { shape, panel: container.querySelector<HTMLElement>(`#taper-${shape.id}`)! };
}

const row = (panel: HTMLElement, name: string) =>
  [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((label) => label.querySelector(".range-property-name")?.textContent === name)!;
const field = (panel: HTMLElement, name: string) => row(panel, name).querySelector<HTMLInputElement>("input:not([type=range])")!;

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("angles in the Taper card", () => {
  it("leans the two sides asked for, in degrees also in an inch design", () => {
    for (const workspace of [DEFAULT_WORKPLANE_WORKSPACE, { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial" }]) {
      const patches: Partial<WorkplaneShape>[] = [];
      const { panel } = mount({}, patches, workspace);
      expect(row(panel, "Angle left/right").querySelector(".range-value-unit")?.textContent).toBe("°");
      expect(field(panel, "Angle left/right").value).toBe("0");
      type(field(panel, "Angle left/right"), "12.25");
      expect(patches).toEqual([{ taperAngleWidth: 12.25 }]);
      act(() => root?.unmount());
      container?.remove();
    }
  });

  it("shows the angle that sizes typed by hand give", () => {
    const { panel } = mount({ taperTopDepth: 20 - 40 * Math.tan(Math.PI / 18), taperBottomDepth: 20 }, []);
    expect(field(panel, "Angle front/back").value).toBe("-10");
    expect(field(panel, "Angle left/right").value).toBe("0");
  });

  it("with the proportions kept, a square top stays square", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { shape, panel } = mount({ taperKeepProportions: true }, patches);
    type(field(panel, "Angle left/right"), "-10");
    const ends = shapeTaperDimensions({ ...shape, ...withTaperAngles(shape, patches[0]) });
    expect(ends.topWidth).toBeCloseTo(30 - 40 * Math.tan(Math.PI / 18), 6);
    expect(ends.topWidth / ends.topDepth).toBeCloseTo(30 / 20, 6);
  });
});
