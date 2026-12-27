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
 * A tapered box with a hole pattern is a group, and its Taper card is about the whole: top and bottom read the same, as
 * if the box's own taper were gone. The card then says so and names the button that shows the part's own values.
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

const box = (fields: Partial<WorkplaneShape> = {}) =>
  ({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }), width: 2, depth: 110, height: 70, ...fields }) as WorkplaneShape;
const group = (parts: WorkplaneShape[], fields: Partial<WorkplaneShape> = {}) =>
  box({ id: "group", kind: "mesh", depth: 124, groupOperation: "group", groupedShapes: parts, ...fields });
const tapered = () => box({ id: "tapered", taperTopWidth: 2, taperTopDepth: 124, taperBottomWidth: 2, taperBottomDepth: 110 });

/** The hints of the Taper and the Twist card, both opened; null where a card has none. */
function hints(shape: WorkplaneShape, openable = true) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {}, onOpenGroup: openable ? () => {} : undefined }));
  });
  for (const card of ["taper", "twist"]) {
    const header = container.querySelector<HTMLButtonElement>(`button[aria-controls="${card}-${shape.id}"]`)!;
    if (header.getAttribute("aria-expanded") !== "true") act(() => header.click());
  }
  const text = (card: string) => container!.querySelector(`[data-testid="parts-own-${card}"]`)?.textContent ?? null;
  return { taper: text("taper"), twist: text("twist") };
}

describe("a group whose part has a taper or twist of its own", () => {
  it("says so in the Taper card, with the button that shows it", () => {
    const said = hints(group([tapered(), box({ id: "hole", hole: true })]));
    expect(said.taper).toContain('"Edit group"');
    expect(said.twist).toBeNull();
  });

  it("says so in the Twist card for a twisted part, however deep it lies, and names a bundle's button", () => {
    const said = hints(group([group([box({ id: "twisted", extrudeTwist: 30 })], { id: "inner" })], { groupOperation: "bundle" }));
    expect(said.twist).toContain('"Edit bundle"');
    expect(said.taper).toBeNull();
  });

  it("keeps quiet for straight parts, for the tapered body itself and for a group that cannot be opened", () => {
    expect(hints(group([box({ id: "a" }), box({ id: "b" })]))).toEqual({ taper: null, twist: null });
    act(() => root?.unmount());
    expect(hints(tapered())).toEqual({ taper: null, twist: null });
    act(() => root?.unmount());
    expect(hints(group([tapered()]), false)).toEqual({ taper: null, twist: null });
  });
});
