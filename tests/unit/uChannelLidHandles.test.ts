import { describe, expect, it } from "vitest";
import { newUChannelLid, selectionHoldsFollowingLid, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { bentTubeNaturalDimensions, normalizedBentTubeFields } from "@/lib/bentTubeGeometry";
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
