// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionInspector, type SelectionPartChange } from "@/components/workplane/ShapeInspector";
import { bentTubeNaturalDimensions } from "@/lib/bentTubeGeometry";
import { newUChannelLid, withLidFollowing } from "@/lib/bentTubeLid";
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

function selection(shapes: WorkplaneShape[], extra: Partial<Parameters<typeof SelectionInspector>[0]> = {}) {
  const onResizeParts = vi.fn<(changes: readonly SelectionPartChange[]) => void>();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(SelectionInspector, {
    shapes, onSetHole: vi.fn(), onSetColor: vi.fn(), onResizeParts, onToggleLocked: vi.fn(), workspace: DEFAULT_WORKPLANE_WORKSPACE, snap: 1, snapOpen: false, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(), ...extra,
  })));
  const field = (id: string) => host!.querySelector<HTMLInputElement>(`.selection-sizes label.range-property[data-property="${id}"] input[type="text"]`)!;
  return { onResizeParts, field, card: () => host!.querySelector(".selection-sizes") };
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

  it("offers no size or branch fields for following U-channel lids, while own or unlinked lids keep them", () => {
    const channelFields = { bentTubeProfile: "uChannel" as const, bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeSegments: [{ length: 60, bendAngle: 0, bendRadius: 15, roll: 0 }] };
    const mkChannel = (id: string) => canonicalizeShape({ ...channelFields, ...bentTubeNaturalDimensions(channelFields), id, kind: "bentTube", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0 } as WorkplaneShape);
    const chA = mkChannel("ch-a");
    const chB = mkChannel("ch-b");
    const lidA = { ...newUChannelLid(chA, 0.2), id: "lid-a" };
    const lidB = { ...newUChannelLid(chB, 0.2), id: "lid-b" };
    // Following lids in a scene with their channels: no size/branch card.
    const followed = selection([lidA, lidB], { followingLidIds: new Set(["lid-a", "lid-b"]) } as Partial<Parameters<typeof SelectionInspector>[0]>);
    expect(followed.card()).toBeNull();
    act(() => root?.unmount());
    host?.remove();
    // Without the optional prop, falls back to lidFollows(shape): still no size/branch card for following lids.
    const fallback = selection([lidA, lidB]);
    expect(fallback.card()).toBeNull();
    act(() => root?.unmount());
    host?.remove();
    // Lids whose channels are absent from the scene keep their branch field.
    const orphaned = selection([lidA, lidB], { followingLidIds: new Set() } as Partial<Parameters<typeof SelectionInspector>[0]>);
    expect(orphaned.card()).not.toBeNull();
    expect(host!.querySelector(".selection-sizes select")).not.toBeNull();
    act(() => root?.unmount());
    host?.remove();
    // Own lids keep their branch field even without the optional prop.
    const ownA = withLidFollowing([chA, lidA], lidA.id, false)[1];
    const ownB = withLidFollowing([chB, lidB], lidB.id, false)[1];
    const own = selection([ownA, ownB]);
    expect(own.card()).not.toBeNull();
    expect(host!.querySelector(".selection-sizes select")).not.toBeNull();
  });
});
