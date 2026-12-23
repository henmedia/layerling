import { describe, expect, it } from "vitest";
import { newUChannelLid, selectionHoldsFollowingLid, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { bentTubeNaturalDimensions, normalizedBentTubeFields } from "@/lib/bentTubeGeometry";
import { sizeAlignmentState, sizedShapesForSelection } from "@/lib/alignSize";
import { scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { groupedShape } from "@/lib/editorBooleans";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The size handles stay away from a U channel's lid exactly where a pull would not stick (PR #2964): each case is held
 * against what the editor's commit really does with a lid pulled to another size.
 */

const fields = normalizedBentTubeFields({ bentTubeProfile: "uChannel", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5 });
const natural = bentTubeNaturalDimensions(fields);
const channel = canonicalizeShape({
  id: "channel", name: "Channel", kind: "bentTube", color: "#336699", x: 0, z: 0, elevation: 0, rotation: 0, ...fields, ...natural,
} as WorkplaneShape);
const lid = canonicalizeShape(newUChannelLid(channel, 0.2));
const box = canonicalizeShape({ id: "box", name: "Box", kind: "box", color: "#cc4444", x: 80, z: 0, elevation: 0, width: 10, depth: 10, height: 10, size: 10, rotation: 0 } as WorkplaneShape);

const hidden = (shapes: WorkplaneShape[], ids: string[]) => selectionHoldsFollowingLid(new Map(shapes.map((shape) => [shape.id, shape])), ids);
const pullSticks = (shapes: WorkplaneShape[], id: string) => {
  const wide = shapes.find((shape) => shape.id === id)!.width * 1.5;
  const after = withUChannelLidsFollowing(shapes, shapes.map((shape) => (shape.id === id ? { ...shape, width: wide } : shape)));
  return Math.abs(after.find((shape) => shape.id === id)!.width - wide) < 1e-6;
};

describe("size handles of a U channel's lid", () => {
  it.each<[string, Partial<WorkplaneShape>, Partial<WorkplaneShape>]>([
    ["plain", {}, {}],
    ["tilted", {}, { rotationX: 30, rotationZ: 15 }],
    ["mirrored", { mirrorX: true }, { mirrorX: true }],
    ["with a locked channel", { locked: true }, {}],
    ["with a hidden channel", { hidden: true }, {}],
    ["with a stretched channel", { width: natural.width * 1.4 }, {}],
  ])("are hidden: %s", (_name, channelChange, lidChange) => {
    const shapes = [{ ...channel, ...channelChange }, { ...lid, ...lidChange }];
    expect(pullSticks(shapes, lid.id)).toBe(false);
    expect(hidden(shapes, [lid.id])).toBe(true);
    expect(hidden(shapes, [channel.id])).toBe(false);
  });

  it("are hidden on the lid of a copied pair", () => {
    const copies = cloneWorkplaneShapesWithFreshIds([channel, lid]);
    const copiedLid = copies.find((shape) => shape.bentTubeLid)!;
    const shapes = [channel, lid, ...copies];
    expect(pullSticks(shapes, copiedLid.id)).toBe(false);
    expect(hidden(shapes, [copiedLid.id])).toBe(true);
  });

  it("are hidden with another body selected, and stay when the channel is selected too", () => {
    const shapes = [channel, lid, box];
    expect(hidden(shapes, [box.id, lid.id])).toBe(true);
    expect(hidden(shapes, [channel.id, lid.id])).toBe(false);
    expect(hidden(shapes, [box.id])).toBe(false);
    expect(hidden(shapes, [])).toBe(false);
  });

  it.each<[string, WorkplaneShape[]]>([
    ["whose channel is gone", [lid]],
    ["whose edges were worked on", [channel, { ...lid, edgeTreatments: [{ id: "e" }] } as unknown as WorkplaneShape]],
    ["whose channel's edges were worked on", [{ ...channel, edgeTreatments: [{ id: "e" }] } as unknown as WorkplaneShape, lid]],
    ["whose channel is in a group", [groupedShape([channel, box])!, lid]],
    ["of its own", [channel, { ...lid, bentTubeLid: { play: 0.2 } }]],
  ])("stay on a lid %s, where a pull sticks", (_name, shapes) => {
    expect(pullSticks(shapes, lid.id)).toBe(true);
    expect(hidden(shapes, [lid.id])).toBe(false);
  });
});

describe("other ways to a lid's size (Antigravity, review of PR #2977)", () => {
  const big = { ...box, width: 120, size: 120 };

  it("are locked for a group holding the lid without its channel, and for a hidden channel selected with it", () => {
    const group = groupedShape([lid, box])!;
    expect(hidden([channel, group], [group.id])).toBe(true);
    expect(hidden([groupedShape([channel, lid])!], [groupedShape([channel, lid])!.id])).toBe(false);
    expect(hidden([{ ...channel, hidden: true }, lid], [channel.id, lid.id])).toBe(true);
  });

  it("leaves a lid alone when sizes are aligned", () => {
    const shapes = [channel, lid, big];
    const sized = sizedShapesForSelection(shapes, [big.id, lid.id], [big, lid], big.id, "x", "max");
    expect(sized.resized).toBe(0);
    expect(sized.nextShapes[1]).toBe(lid);
    expect(sizeAlignmentState([big, lid], big.id, "x", "max", null, shapes).wouldChange).toBe(false);
  });

  it("does not scale a lid on its own by percent", () => {
    const result = scaleShapesByPercentKeepingZones([lid], 200, "each", () => 1000, [channel, lid]);
    expect(result.ok && result.patches).toEqual([]);
  });

  it("leaves a hidden lid alone too, and scales a group holding the lid with its channel", () => {
    const hiddenLid = { ...lid, hidden: true };
    expect(sizedShapesForSelection([channel, hiddenLid, big], [big.id, lid.id], [big, hiddenLid], big.id, "x", "max").resized).toBe(0);
    const alone = scaleShapesByPercentKeepingZones([hiddenLid], 200, "each", () => 1000, [channel, hiddenLid]);
    expect(alone.ok && alone.patches).toEqual([]);
    const group = groupedShape([lid, box])!;
    const both = scaleShapesByPercentKeepingZones([channel, group], 200, "together", () => 1000, [channel, group]);
    expect(both.ok && both.patches.find((entry) => entry.id === group.id)?.patch.width).toBeCloseTo(group.width * 2, 3);
  });
});
