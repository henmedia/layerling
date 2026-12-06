import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { computePinnedSizeOverlay } from "@/components/workplane/viewportTransformOverlays";
import { partsResourceKey } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import {
  groupHasPinnedParts,
  groupedShapesWithPartPin,
  livePinnedSelections,
  pinnedSelectionsOf,
  selectionPinKey,
  selectionPinnedAxes,
  toggleSelectionPinChanges,
} from "@/lib/pinnedSizes";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2464, after the pinned sizes of #2458: "Add the new pin feature to the ID of any hole and any dimension.
 * (I tried clicking on three objects to pin the overall length and it is not available." A hole cut into a part sits
 * in a closed group; its pinned diameter stays on screen there too. Several bodies selected together pin the overall
 * size of the box round them.
 */

const box = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) => ({
  id, name: id, kind: "box", color: "#3b82f6", x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...extra,
}) as WorkplaneShape;

const apply = (shapes: WorkplaneShape[], changes: Array<{ id: string; patch: Partial<WorkplaneShape> }>) =>
  shapes.map((shape) => ({ ...shape, ...changes.find((change) => change.id === shape.id)?.patch }));

function viewState() {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
  camera.position.set(60, 140, 160);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  return { renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 800 }) } }, camera } as unknown as ThreeState;
}

describe("the overall size of several bodies pinned together (Discussion #2464)", () => {
  const shapes = [box("a", -30), box("b", 0), box("c", 30)];

  it("pins and lets go a size of the selection on every body, under one key, in a fixed order", () => {
    const pinned = apply(shapes, toggleSelectionPinChanges(shapes, ["c", "a", "b"], "width"));
    expect(pinned.every((shape) => pinnedSelectionsOf(shape)[0]?.key === selectionPinKey(["a", "b", "c"]))).toBe(true);
    expect(selectionPinnedAxes(pinned, ["b", "c", "a"])).toEqual(["width"]);
    const both = apply(pinned, toggleSelectionPinChanges(pinned, ["a", "b", "c"], "height"));
    expect(selectionPinnedAxes(both, ["a", "b", "c"])).toEqual(["width", "height"]);
    // Another selection of some of the same bodies has a pin of its own.
    expect(selectionPinnedAxes(both, ["a", "b"])).toEqual([]);
    const heightOnly = apply(both, toggleSelectionPinChanges(both, ["a", "b", "c"], "width"));
    const none = apply(heightOnly, toggleSelectionPinChanges(heightOnly, ["a", "b", "c"], "height"));
    expect(none.every((shape) => shape.pinnedSelections === undefined)).toBe(true);
    // A single body has its own pins, not a selection's.
    expect(toggleSelectionPinChanges(shapes, ["a"], "width")).toEqual([]);
  });

  it("is drawn while two or more of its bodies stand, as the box round those", () => {
    const pinned = apply(shapes, toggleSelectionPinChanges(shapes, ["a", "b", "c"], "width"));
    expect(livePinnedSelections(pinned)).toEqual([{ key: "a|b|c", ids: ["a", "b", "c"], axes: ["width"] }]);
    const overlay = computePinnedSizeOverlay(viewState(), pinned, 2, horizontalPlacementWorkplane());
    const width = overlay?.marks.find((mark) => mark.selectionKey === "a|b|c");
    expect(width?.label).toBe("80.00");
    expect(width?.selectionIds).toEqual(["a", "b", "c"]);
    // One deleted: the two left; then one more: no box.
    const two = pinned.filter((shape) => shape.id !== "c");
    expect(computePinnedSizeOverlay(viewState(), two, 2, horizontalPlacementWorkplane())?.marks[0]?.label).toBe("50.00");
    expect(computePinnedSizeOverlay(viewState(), two.filter((shape) => shape.id !== "b"), 2, horizontalPlacementWorkplane())).toBeNull();
    // A copy keeps the entry, but is no member of it.
    const copy = { ...pinned[0], id: "a-copy", x: 200 };
    expect(livePinnedSelections([...pinned, copy])).toEqual([{ key: "a|b|c", ids: ["a", "b", "c"], axes: ["width"] }]);
  });

  it("finds the pin of the bodies still standing when one of them is deleted or hidden, and does not make it twice", () => {
    const pinned = apply(shapes, toggleSelectionPinChanges(shapes, ["a", "b", "c"], "width"));
    for (const left of [pinned.filter((shape) => shape.id !== "c"), pinned.map((shape) => (shape.id === "c" ? { ...shape, hidden: true } : shape))]) {
      expect(selectionPinnedAxes(left, ["a", "b"])).toEqual(["width"]);
      const both = apply(left, toggleSelectionPinChanges(left, ["b", "a"], "height"));
      expect(livePinnedSelections(both)).toEqual([{ key: "a|b|c", ids: ["a", "b"], axes: ["width", "height"] }]);
      const none = apply(both, toggleSelectionPinChanges(apply(both, toggleSelectionPinChanges(both, ["a", "b"], "width")), ["a", "b"], "height"));
      expect(livePinnedSelections(none)).toEqual([]);
    }
  });
});

describe("two pins of the same standing bodies (Discussion #2464)", () => {
  const shapes = [box("a", -30), box("b", 0), box("c", 30)];

  it("lets go of the one whose pin was clicked, and of all from the selection's own pin", () => {
    let state = apply(shapes, toggleSelectionPinChanges(shapes, ["a", "b"], "width"));
    state = apply(state, toggleSelectionPinChanges(state, ["a", "b", "c"], "depth"));
    state = state.map((shape) => (shape.id === "c" ? { ...shape, hidden: true } : shape));
    expect(selectionPinnedAxes(state, ["a", "b"])).toEqual(["width", "depth"]);
    const clicked = apply(state, toggleSelectionPinChanges(state, ["a", "b"], "depth", "a|b|c"));
    expect(livePinnedSelections(clicked)).toEqual([{ key: "a|b", ids: ["a", "b"], axes: ["width"] }]);
    const fromOverlay = apply(state, toggleSelectionPinChanges(state, ["a", "b"], "width"));
    expect(livePinnedSelections(fromOverlay)).toEqual([{ key: "a|b|c", ids: ["a", "b"], axes: ["depth"] }]);
    // A size pinned anew goes to the entry it has, not to a new one.
    const again = apply(fromOverlay, toggleSelectionPinChanges(fromOverlay, ["a", "b"], "height"));
    expect(selectionPinnedAxes(again, ["a", "b"])).toEqual(["depth", "height"]);
    expect(livePinnedSelections(again)).toHaveLength(1);
  });
});

describe("the parts of a group alike but for their pins (Discussion #2464)", () => {
  it("count as the same parts for the group's coloured mesh", () => {
    const parts = [box("a", 0, { color: "#ff0000" }), box("b", 20)];
    const pinned = parts.map((part, index) => (index === 0 ? { ...part, pinnedSizes: ["width"] } : part)) as WorkplaneShape[];
    expect(partsResourceKey(pinned)).toBe(partsResourceKey(parts));
    expect(partsResourceKey([...parts.slice(0, 1), { ...parts[1], color: "#00ff00" }])).not.toBe(partsResourceKey(parts));
  });
});

describe("a size pinned on a part inside a closed group (Discussion #2464)", () => {
  const hole = { ...box("hole", 10, { kind: "cylinder", size: 6, width: 6, depth: 6, hole: true }), pinnedSizes: ["width"] } as WorkplaneShape;
  const plate = box("plate", 0, { size: 40, width: 40, depth: 40 });
  const group = { ...box("group", 0, { size: 40, width: 40, depth: 40 }), groupOperation: "group", groupedShapes: [plate, hole] } as WorkplaneShape;

  it("stays on screen with the group closed, and goes with its pin", () => {
    expect(groupHasPinnedParts(group)).toBe(true);
    const overlay = computePinnedSizeOverlay(viewState(), [group], 2, horizontalPlacementWorkplane());
    const mark = overlay?.marks.find((entry) => entry.partPath?.join("/") === "hole");
    expect(mark?.label).toBe("6.00");
    expect(mark?.shapeId).toBe("group");
    const unpinned = { ...group, groupedShapes: groupedShapesWithPartPin(group, ["hole"], "width")! };
    expect(groupHasPinnedParts(unpinned)).toBe(false);
    expect(unpinned.groupedShapes?.[0]).toBe(plate);
    expect(computePinnedSizeOverlay(viewState(), [unpinned], 2, horizontalPlacementWorkplane())).toBeNull();
  });

  it("finds a part in a group inside a group, and not a part hidden in it", () => {
    const outer = { ...box("outer", 0, { size: 40, width: 40, depth: 40 }), groupOperation: "group", groupedShapes: [group] } as WorkplaneShape;
    const overlay = computePinnedSizeOverlay(viewState(), [outer], 2, horizontalPlacementWorkplane());
    expect(overlay?.marks.find((entry) => entry.partPath?.join("/") === "group/hole")?.label).toBe("6.00");
    expect(groupedShapesWithPartPin(outer, ["group", "nothing"], "width")).toBeNull();
    const hidden = { ...group, groupedShapes: [plate, { ...hole, hidden: true }] } as WorkplaneShape;
    expect(computePinnedSizeOverlay(viewState(), [hidden], 2, horizontalPlacementWorkplane())).toBeNull();
  });
});
