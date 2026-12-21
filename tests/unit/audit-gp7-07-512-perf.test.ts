import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalShapeList } from "@/lib/editorHistory";
import { selectionPinnedAxes, toggleSelectionPinChanges } from "@/lib/pinnedSizes";
import {
  createShapeObject,
  syncShapeObjectDimensions,
  tapeShapeTopologyKey,
  updateShapeObjectTransform,
} from "@/components/workplane/viewportShapeObjects";

function makeBox(index: number): WorkplaneShape {
  return {
    id: `box-${index}`,
    name: `Box ${index}`,
    kind: "box",
    x: (index % 16) * 12,
    z: Math.floor(index / 16) * 12,
    elevation: 0,
    size: 8,
    width: 8,
    depth: 8,
    height: 8,
    color: "#d41721",
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
  };
}

describe("Audit gp7-07: 512-body edit speed & identity", () => {
  it("preserves references of untouched shapes across canonicalShapeList", () => {
    const initial = canonicalShapeList(Array.from({ length: 512 }, (_, i) => makeBox(i)));
    const moved = initial.map((shape, i) => (i === 0 ? { ...shape, x: shape.x + 1 } : shape));
    const after = canonicalShapeList(moved);

    expect(after[0]).not.toBe(initial[0]);
    expect(after[0].x).toBe(initial[0].x + 1);
    for (let i = 1; i < initial.length; i++) {
      expect(after[i]).toBe(initial[i]);
    }
    expect(canonicalizeShape(after[0])).toBe(after[0]);
  });

  it("exposes exact tapeTopologyKey lazily on viewport objects and updates on shape change", () => {
    const box = canonicalizeShape(makeBox(0));
    const obj = createShapeObject(box, false);
    expect(obj.userData.tapeTopologyKey).toBe(tapeShapeTopologyKey(box));

    const moved = canonicalizeShape({ ...box, x: box.x + 5 });
    updateShapeObjectTransform(obj, moved);
    syncShapeObjectDimensions(obj, moved);
    expect(obj.userData.tapeTopologyKey).toBe(tapeShapeTopologyKey(moved));

    const beveled = canonicalizeShape({ ...moved, radius: 2 });
    syncShapeObjectDimensions(obj, beveled);
    expect(obj.userData.tapeTopologyKey).toBe(tapeShapeTopologyKey(beveled));
    expect(obj.userData.tapeTopologyKey).not.toBe(tapeShapeTopologyKey(box));
  });

  it("computes selectionPinnedAxes identically with linear lookup on 512 shapes", () => {
    const shapes = Array.from({ length: 512 }, (_, i) => makeBox(i));
    const ids = shapes.map((s) => s.id);
    expect(selectionPinnedAxes(shapes, ids)).toEqual([]);

    const changes = toggleSelectionPinChanges(shapes, [ids[0], ids[1]], "width");
    const byId = new Map(changes.map((c) => [c.id, c.patch]));
    const pinned = shapes.map((s) => (byId.has(s.id) ? { ...s, ...byId.get(s.id) } : s));
    expect(selectionPinnedAxes(pinned, [ids[0], ids[1]])).toEqual(["width"]);
    expect(selectionPinnedAxes(pinned, ids)).toEqual([]);
  });

  // A body that went through is not looked at again: that is only right when a second time changes nothing.
  it("a second time through changes nothing, for every shape of the library, resized and turned", () => {
    for (const asset of toolbarShapeAssets) {
      const made = makeShapeFromAsset(asset);
      const odd = { ...made, width: made.width * 1.37, depth: made.depth * 0.61, height: made.height * 0.83, rotation: 33.3333333, rotationX: 725 };
      for (const shape of [made, odd]) {
        const once = canonicalizeShape({ ...shape });
        expect(canonicalizeShape(once)).toBe(once);
        expect(canonicalizeShape({ ...once }), asset.id).toEqual(once);
      }
    }
  });
});
