import { describe, expect, it } from "vitest";
import { lidFollows, newUChannelLid, selectionHoldsFollowingLid, uChannelLidOf, withLidFollowing, withoutShapesAndTheirLids, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { bentTubeEndPatch, bentTubeEnds } from "@/lib/bentTubeEnds";
import { bentTubeNaturalDimensions, bentTubeParameterPatch, uChannelLidMaxPlay } from "@/lib/bentTubeGeometry";
import { mcpSceneSummary, mcpShapeSummary } from "@/lib/editorMcpSummary";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const fields = { bentTubeProfile: "uChannel" as const, bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeSegments: [{ length: 60, bendAngle: 0, bendRadius: 15, roll: 0 }] };
const channel = { ...fields, ...bentTubeNaturalDimensions(fields), id: "channel", kind: "bentTube", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0 } as unknown as WorkplaneShape;
const together = () => [channel, newUChannelLid(channel, 0.2)];
const edit = (shapes: WorkplaneShape[], id: string, patch: (shape: WorkplaneShape) => Partial<WorkplaneShape>) =>
  withUChannelLidsFollowing(shapes, shapes.map((shape) => (shape.id === id ? { ...shape, ...patch(shape) } as WorkplaneShape : shape)));
const lengthOf = (shape: WorkplaneShape) => shape.bentTubeSegments!.map((segment) => segment.length);
const longer = (length: number) => (shape: WorkplaneShape) => bentTubeParameterPatch(shape, { bentTubeSegments: [{ ...shape.bentTubeSegments![0], length }] });

describe("a U channel's lid that does not follow its channel (Discussion #2929)", () => {
  it("has a length of its own and leaves the channel's changes alone", () => {
    const [, lid] = together();
    const own = withLidFollowing(together().map((shape, index) => (index ? lid : shape)), lid.id, false);
    expect(lidFollows(own[1])).toBe(false);
    const stretched = edit(own, lid.id, longer(140));
    expect(lengthOf(stretched[1])).toEqual([140]);
    expect(stretched[1].width).toBeCloseTo(140, 6);
    // Still the lid's own section: no wider and no higher than before.
    expect([stretched[1].depth, stretched[1].height]).toEqual([lid.depth, lid.height]);
    const moved = edit(stretched, "channel", longer(90));
    expect(lengthOf(moved[1])).toEqual([140]);
    // The channel still knows it as its lid, so no second one is laid down.
    expect(uChannelLidOf(moved[0], moved)?.id).toBe(lid.id);
  });

  it("takes the channel's settings again when it follows again", () => {
    const shapes = together();
    const own = edit(withLidFollowing(shapes, shapes[1].id, false), shapes[1].id, longer(140));
    const back = withLidFollowing(own, shapes[1].id, true);
    expect(back[1].bentTubeLid).toEqual({ of: "channel", play: 0.2 });
    expect(lengthOf(back[1])).toEqual([60]);
    expect(back[1].width).toBeCloseTo(60, 6);
    // Asked for what it already is, nothing changes.
    expect(withLidFollowing(back, shapes[1].id, true)).toBe(back);
  });

  it("stays when the channel is deleted, where one that follows goes", () => {
    const shapes = together();
    expect(withoutShapesAndTheirLids(shapes, new Set(["channel"]))).toEqual([]);
    const own = withLidFollowing(shapes, shapes[1].id, false);
    expect(withoutShapesAndTheirLids(own, new Set(["channel"])).map((shape) => shape.id)).toEqual([shapes[1].id]);
    // And when the channel becomes another profile.
    expect(edit(own, "channel", (shape) => bentTubeParameterPatch(shape, { bentTubeProfile: "round" }))).toHaveLength(2);
    expect(edit(shapes, "channel", (shape) => bentTubeParameterPatch(shape, { bentTubeProfile: "round" }))).toHaveLength(1);
  });

  it("has size handles and ends to pull", () => {
    const shapes = together();
    const byId = (list: WorkplaneShape[]) => new Map(list.map((shape) => [shape.id, shape]));
    expect(selectionHoldsFollowingLid(byId(shapes), [shapes[1].id])).toBe(true);
    const own = withLidFollowing(shapes, shapes[1].id, false);
    expect(selectionHoldsFollowingLid(byId(own), [shapes[1].id])).toBe(false);
    expect(bentTubeEnds(own[1]).map((end) => end.key)).toEqual(["tube-start", "tube-end"]);
    const pulled = { ...own[1], ...bentTubeEndPatch(own[1], "tube-start", 80)!.patch } as WorkplaneShape;
    expect([pulled.width, pulled.depth, pulled.height].map((value) => Math.round(value * 1e6) / 1e6)).toEqual([80, lid(own).depth, lid(own).height].map((value) => Math.round(value * 1e6) / 1e6));
  });

  it("is as wide as its gap asks", () => {
    const shapes = together();
    const own = withLidFollowing(shapes, shapes[1].id, false)[1];
    const loose = { ...own, ...bentTubeParameterPatch(own, { bentTubeLid: { ...own.bentTubeLid!, play: 0.4 } }) } as WorkplaneShape;
    expect(loose.bentTubeLid).toEqual({ of: "channel", play: 0.4, own: true });
    expect(loose.depth - own.depth).toBeCloseTo(0.4, 6);
  });

  it("stays so in a copy of both, and as a lid of nobody in a copy of the lid alone", () => {
    const shapes = together();
    const own = withLidFollowing(shapes, shapes[1].id, false);
    const both = cloneWorkplaneShapesWithFreshIds(own);
    expect(both[1].bentTubeLid).toEqual({ of: both[0].id, play: 0.2, own: true });
    expect(cloneWorkplaneShapesWithFreshIds([own[1]])[0].bentTubeLid).toEqual({ play: 0.2 });
    expect(canonicalizeShape(own[1]).bentTubeLid).toEqual(own[1].bentTubeLid);
  });

  it("has settings of its own while no channel sets it, and keeps what was changed then", () => {
    const [ch, follower] = together();
    const worked = { ...ch, edgeTreatments: [{}] } as unknown as WorkplaneShape;
    for (const around of [[follower], [worked, follower]]) {
      expect(lidFollows(follower, around)).toBe(false);
      expect(bentTubeEnds(follower, around)).toHaveLength(2);
      const changed = edit(around, follower.id, longer(140));
      expect(changed.at(-1)!.bentTubeLid).toEqual({ of: "channel", play: 0.2, own: true });
      // The channel back, out of a group or with its edges as before: the lid keeps its length.
      const back = withUChannelLidsFollowing(changed, [ch, changed.at(-1)!]);
      expect(lengthOf(back[1])).toEqual([140]);
    }
    expect(lidFollows(follower, [ch, follower])).toBe(true);
    expect(bentTubeEnds(follower, [ch, follower])).toHaveLength(0);
    // Moved, or scaled along with the group its channel is in, it stays linked.
    for (const patch of [{ x: 9 }, { width: follower.width * 1.5, depth: follower.depth * 1.5, height: follower.height * 1.5 }]) {
      expect(edit([follower], follower.id, () => patch)[0].bentTubeLid).toEqual({ of: "channel", play: 0.2 });
    }
    // And it does not go with a channel that sets it no more.
    expect(withoutShapesAndTheirLids([worked, follower], new Set(["channel"]))).toEqual([follower]);
  });

  it("is linked to its channel back from a group, but not to a copy that was there before", () => {
    const lidOwn = [channel, newUChannelLid(channel, 0.2)].map((shape, index) => (index ? { ...shape, bentTubeLid: { of: "c-ungroup-1", play: 0.2, own: true as const } } : { ...shape, id: "c-ungroup-1" }) as WorkplaneShape);
    const copy = { ...channel, id: "c-ungroup-2" } as WorkplaneShape;
    const deleted = withUChannelLidsFollowing([...lidOwn, copy], [lidOwn[1], copy]);
    expect(deleted[0].bentTubeLid!.of).toBe("c-ungroup-1");
    const back = withUChannelLidsFollowing([lidOwn[1]], [lidOwn[1], copy]);
    expect(back[0].bentTubeLid).toMatchObject({ of: "c-ungroup-2", own: true });
  });

  it("offers no more gap than the hooks can have", () => {
    const depth = (size: number, play: number) => bentTubeNaturalDimensions({ ...fields, bentTubeSize: size, bentTubeLid: { play } }).depth;
    for (const size of [1, 3, 4, 10, 40]) {
      const most = uChannelLidMaxPlay(size, 1.5);
      expect(depth(size, 0.5) - depth(size, most)).toBeLessThan(0.021);
      if (most >= 0.01) expect(depth(size, most) - depth(size, most - 0.01)).toBeCloseTo(0.02, 3);
    }
    expect(uChannelLidMaxPlay(10, 1.5)).toBe(0.4);
  });

  it("keeps a worked or locked lid as it is", () => {
    const shapes = together();
    const locked = [shapes[0], { ...shapes[1], locked: true } as WorkplaneShape];
    expect(withLidFollowing(locked, shapes[1].id, false)).toBe(locked);
  });

  it("does not turn own on a no-op segment or play change while its channel is absent", () => {
    const [, follower] = together();
    const sameLength = edit([follower], follower.id, (shape) => bentTubeEndPatch(shape, "tube-end", 60)!.patch);
    expect(sameLength[0].bentTubeLid).toEqual({ of: "channel", play: 0.2 });
    const samePlay = edit([follower], follower.id, (shape) => bentTubeParameterPatch(shape, { bentTubeLid: { ...shape.bentTubeLid!, play: 0.2 } }));
    expect(samePlay[0].bentTubeLid).toEqual({ of: "channel", play: 0.2 });
  });

  it("reports follows: false in MCP summaries for a lid with edge treatments", () => {
    const [ch, follower] = together();
    const worked = { ...follower, kind: "mesh", edgeTreatments: [{ kind: "fillet" }] } as unknown as WorkplaneShape;
    expect(mcpShapeSummary(worked).uChannelLid?.follows).toBe(false);
    expect(mcpSceneSummary(worked, [ch, worked]).uChannelLid?.follows).toBe(false);
    expect(mcpSceneSummary(follower, [ch, follower]).uChannelLid?.follows).toBe(true);
    expect(mcpSceneSummary(follower, [follower]).uChannelLid?.follows).toBe(false);
  });

  it("keeps the lid's start fixed when following again with a different stretch, and keeps a tilted lid on its floor", () => {
    const corner = [{ length: 60, bendAngle: 90, bendRadius: 15, roll: 0 }, { length: 60, bendAngle: 0, bendRadius: 15, roll: 0 }];
    const bentFields = { ...fields, bentTubeSegments: corner };
    const bentChannel = { ...bentFields, ...bentTubeNaturalDimensions(bentFields), id: "channel", kind: "bentTube", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0 } as unknown as WorkplaneShape;
    const startOf = (shape: WorkplaneShape) => bentTubeEnds({ ...shape, bentTubeLid: { play: 0.2 } }).find((e) => e.key === "tube-start")!.point;

    // 1) Unstretched own lid re-follows a 2x-stretched bent channel.
    const lid1 = newUChannelLid(bentChannel, 0.2);
    const own1 = withLidFollowing([bentChannel, lid1], lid1.id, false)[1];
    const stretchedCh = { ...bentChannel, width: bentChannel.width * 2, depth: bentChannel.depth * 2, height: bentChannel.height * 2, size: Math.max(bentChannel.width, bentChannel.depth) * 2 };
    const before1 = startOf(own1);
    const back1 = withLidFollowing([stretchedCh, own1], own1.id, true)[1];
    const after1 = startOf(back1);
    expect(Math.hypot(after1.x - before1.x, after1.z - before1.z)).toBeLessThan(1e-6);

    // 2) 2x-stretched straight own lid re-follows an unstretched 90° bent channel.
    const straightLid = newUChannelLid(channel, 0.2);
    const own2 = withLidFollowing([channel, straightLid], straightLid.id, false)[1];
    const stretchedLid = { ...own2, width: own2.width * 2, depth: own2.depth * 2, height: own2.height * 2, size: Math.max(own2.width, own2.depth) * 2 };
    const before2 = startOf(stretchedLid);
    const back2 = withLidFollowing([bentChannel, stretchedLid], stretchedLid.id, true)[1];
    const after2 = startOf(back2);
    expect(Math.hypot(after2.x - before2.x, after2.z - before2.z)).toBeLessThan(1e-6);

    // 3) Tilted own lid stays on its floor when re-following a 2x-stretched channel.
    const tiltedLid = { ...own1, rotationX: 90, elevation: own1.depth / 2 - own1.height / 2 };
    const backTilted = withLidFollowing([stretchedCh, tiltedLid], tiltedLid.id, true)[1];
    const lowest = backTilted.elevation! + backTilted.height / 2 - backTilted.depth / 2;
    expect(lowest).toBeCloseTo(0, 6);
  });
});

function lid(shapes: WorkplaneShape[]) { return shapes[1]; }
