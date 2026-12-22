import { describe, expect, it } from "vitest";
import { newUChannelLid, uChannelLidOf, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeChannel(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "channel-1",
    name: "U Channel",
    kind: "bentTube",
    color: "#336699",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 40,
    height: 10,
    size: 40,
    rotation: 0,
    bentTubeProfile: "uChannel",
    bentTubeSize: 10,
    bentTubeProfileWidth: 20,
    bentTubeWall: 1.5,
    bentTubeQuality: 32,
    bentTubeSegments: [
      { length: 25, bendAngle: 90, bendRadius: 15, roll: 0 },
      { length: 25, bendAngle: 0, bendRadius: 15, roll: 0 },
    ],
    ...extra,
  });
}

function makeBox(): WorkplaneShape {
  return canonicalizeShape({
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#cc4444",
    x: 80,
    z: 0,
    elevation: 0,
    width: 10,
    depth: 10,
    height: 10,
    size: 10,
    rotation: 0,
  });
}

describe("Audit gp32-02: U-channel lid resync on ungroup and fast unchanged path", () => {
  it("resyncs a linked lid that was scaled and mirrored inside a group when ungrouped", () => {
    const channel = makeChannel();
    const lid = newUChannelLid(channel, 0.2);
    const box = makeBox();
    const group = groupedShape([lid, box])!;
    const transformed = canonicalizeShape({
      ...group,
      width: group.width * 1.5,
      size: Math.max(group.width * 1.5, group.depth),
      mirrorX: true,
    });
    const before = [channel, transformed];
    const ungrouped = restoreGroupedChildren(transformed);
    const next = [channel, ...ungrouped];

    const followed = withUChannelLidsFollowing(before, next);
    const syncedLid = followed.find((shape) => shape.bentTubeLid?.of === channel.id)!;
    expect(syncedLid).toBeDefined();
    expect(syncedLid.width).toBeCloseTo(lid.width, 5);
    expect(syncedLid.depth).toBeCloseTo(lid.depth, 5);
    expect(syncedLid.height).toBeCloseTo(lid.height, 5);
    expect(Boolean(syncedLid.mirrorX)).toBe(false);
  });

  it("resyncs a linked lid after its channel changed while the lid was grouped", () => {
    const channel = makeChannel();
    const lid = newUChannelLid(channel, 0.2);
    const box = makeBox();
    const group = groupedShape([lid, box])!;
    const grownChannel = makeChannel({ bentTubeSize: 16, bentTubeProfileWidth: 30, height: 16 });
    const before = [grownChannel, group];
    const next = [grownChannel, ...restoreGroupedChildren(group)];

    const followed = withUChannelLidsFollowing(before, next);
    const syncedLid = followed.find((shape) => shape.bentTubeLid?.of === grownChannel.id)!;
    expect(syncedLid.bentTubeSize).toBe(16);
    expect(syncedLid.bentTubeProfileWidth).toBe(30);
  });

  it("returns the exact same array when a newly added lid already matches or an unrelated shape moves", () => {
    const channel = makeChannel();
    const lid = newUChannelLid(channel, 0.2);
    const box = makeBox();
    const added = [channel, box, lid];
    expect(withUChannelLidsFollowing([channel, box], added)).toBe(added);

    const moved = [channel, { ...box, x: box.x + 5 }, lid];
    expect(withUChannelLidsFollowing(added, moved)).toBe(moved);
  });

  it("links a lid to its channel again once a group round the channel, or round both, is opened, also in a copy", () => {
    const channel = makeChannel();
    const lid = newUChannelLid(channel, 0.2);
    const box = makeBox();
    const open = (before: WorkplaneShape[], group: WorkplaneShape, rest: WorkplaneShape[]) => {
      const shapes = withUChannelLidsFollowing(before, [...rest, ...restoreGroupedChildren(group)]);
      const own = shapes.find((shape) => shape.bentTubeProfile === "uChannel" && !shape.bentTubeLid)!;
      expect(uChannelLidOf(own, shapes)).not.toBeNull();
      const grown = shapes.map((shape) => (shape.id === own.id ? { ...shape, bentTubeSize: 16, height: 16 } : shape));
      expect(uChannelLidOf(own, withUChannelLidsFollowing(shapes, grown))!.bentTubeSize).toBe(16);
    };
    const channelGroup = groupedShape([channel, box])!;
    // While the channel is in the group its lid stays as it is.
    const waiting = [lid, channelGroup];
    expect(withUChannelLidsFollowing([channel, box, lid], waiting)).toBe(waiting);
    open(waiting, channelGroup, [lid]);

    const both = groupedShape([channel, lid])!;
    open([both], both, []);
    const [copy] = cloneWorkplaneShapesWithFreshIds([both], "copy");
    open([both, copy], copy, []);
    // Opened beside the original, each lid finds its own channel.
    const all = withUChannelLidsFollowing([both, copy], [...restoreGroupedChildren(both), ...restoreGroupedChildren(copy)]);
    const channels = all.filter((shape) => !shape.bentTubeLid);
    expect(new Set(channels.map((each) => uChannelLidOf(each, all)?.id)).size).toBe(2);
  });
});
