// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionInspector, type SelectionPartChange } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const box = (id: string, width: number, depth: number, height: number) => canonicalizeShape({
  ...makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0, elevation: 0 }), id, width, depth, height, size: Math.max(width, depth),
} as WorkplaneShape);

function selection(shapes: WorkplaneShape[]) {
  const onResizeParts = vi.fn<(changes: readonly SelectionPartChange[]) => void>();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(SelectionInspector, {
    shapes, onSetHole: vi.fn(), onSetColor: vi.fn(), onResizeParts, onToggleLocked: vi.fn(), workspace: DEFAULT_WORKPLANE_WORKSPACE, snap: 1, snapOpen: false, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  const field = (id: string) => host!.querySelector<HTMLInputElement>(`.selection-sizes label.range-property[data-property="${id}"] input[type="text"]`)!;
  return { onResizeParts, field };
}
const type = (field: HTMLInputElement, text: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
  field.dispatchEvent(new Event("input", { bubbles: true }));
});
const press = (field: HTMLInputElement, key: string) => act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });

describe("audit gp33-10: a size set for several parts at once changes that size only", () => {
  it("leaves the measures alone that differ between the parts", () => {
    const parts = [box("a", 20, 30, 10), box("b", 40, 50, 15)];
    const { onResizeParts, field } = selection(parts);
    act(() => field("height").focus());
    type(field("height"), "25");
    press(field("height"), "Enter");
    act(() => field("height").blur());
    expect(onResizeParts).toHaveBeenCalledTimes(1);
    const changes = onResizeParts.mock.calls[0]![0];
    expect(changes.map((change) => change.id)).toEqual(["a", "b"]);
    const after = parts.map((part, index) => canonicalizeShape({ ...part, ...changes[index]!.patch } as WorkplaneShape));
    expect(after.map(({ width, depth, height }) => [width, depth, height])).toEqual([[20, 30, 25], [40, 50, 25]]);
  });

  it("writes nothing for a field with different values that is only entered, or left with Escape", () => {
    const { onResizeParts, field } = selection([box("a", 20, 30, 10), box("b", 40, 50, 15)]);
    for (const id of ["length", "width", "height"]) {
      if (!field(id)) continue;
      act(() => field(id).focus());
      act(() => field(id).blur());
      act(() => field(id).focus());
      type(field(id), "7");
      press(field(id), "Escape");
      act(() => field(id).blur());
    }
    expect(onResizeParts).not.toHaveBeenCalled();
  });
});
