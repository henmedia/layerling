import { describe, expect, it } from "vitest";
import {
  bentTubeCadSweepPieces,
  bentTubeNaturalDimensions,
  bentTubeParameterPatch,
  bentTubeSectionPatch,
  bentTubeSelfIntersects,
  bentTubeSettings,
  buildBentTubeMesh,
  normalizedBentTubeFields,
  uChannelFloor,
  type BentTubeShapeFields,
} from "@/lib/bentTubeGeometry";
import { newUChannelLid, uChannelLidFields, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { meshIsClosed } from "@/lib/meshSeams";
import { channelTeeAsset, makeShapeFromAsset, parseDroppedShapeAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { assertMcpChannelBranchResult, channelBranchPlan, channelDovetailPlan, validateChannelBranchMcpParams } from "@/lib/uChannelDovetail";
import { specialFieldsForShape } from "@/components/workplane/WorkspaceSettingsModal";
import type { WorkplaneShape } from "@/types/layerling";

const straight = (length: number) => [{ length, bendAngle: 0, bendRadius: 15, roll: 0 }];
const channel = (fields: BentTubeShapeFields): BentTubeShapeFields => ({
  bentTubeProfile: "uChannel", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeQuality: 32,
  bentTubeSegments: straight(60), channelBranchLength: 30, ...fields,
});
const planOf = (fields: BentTubeShapeFields) => channelBranchPlan(bentTubeSettings(channel(fields)));

function volume(fields: BentTubeShapeFields) {
  const { positions, indices } = buildBentTubeMesh(bentTubeSettings(fields));
  const at = (index: number) => [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [at(indices[i]), at(indices[i + 1]), at(indices[i + 2])];
    sum += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return sum / 6;
}

describe("U channel with a side branch, a T piece", () => {
  it("is closed for every end, size, quality and turn, as a channel and as its lid", () => {
    const open: string[] = [];
    for (const lid of [undefined, { of: "channel", play: 0.2 }]) for (const channelDovetail of ["none", "start", "end", "both"] as const) for (const channelBranch of ["plain", "socket", "tail"] as const) {
      for (const size of [{}, { bentTubeSize: 4, bentTubeProfileWidth: 14.4 }, { bentTubeSize: 30, bentTubeProfileWidth: 60, bentTubeWall: 6, bentTubeSegments: straight(130) }, { bentTubeQuality: 12, bentTubeSegments: [...straight(33.3), { length: 41, bendAngle: 0, bendRadius: 15, roll: 77 }] }]) {
        const fields = channel({ channelDovetail, channelBranch, ...size, ...(lid ? { bentTubeLid: lid } : {}) });
        expect(planOf(fields).end, JSON.stringify(fields)).not.toBeNull();
        if (!meshIsClosed(buildBentTubeMesh(bentTubeSettings(fields)).indices) || !(volume(fields) > 0)) open.push(JSON.stringify(fields));
      }
    }
    expect(open).toEqual([]);
  });

  it("is the printed piece: its volume, and its reach with the tails out", () => {
    const fields = channel({ channelDovetail: "both", channelBranch: "tail", bentTubeQuality: 96 });
    expect(volume(fields)).toBeCloseTo(6749.1, 0);
    // 60 long and a tail; the closed side's ridge, half the width, and the branch with its tail.
    expect(bentTubeNaturalDimensions(fields)).toMatchObject({ width: 70, height: 10 });
    expect(bentTubeNaturalDimensions(fields).depth).toBeCloseTo(50.8, 6);
    expect(volume({ ...fields, channelDovetail: undefined, channelBranch: "plain", bentTubeLid: { of: "c", play: 0.2 } })).toBeCloseTo(3442.9, 0);
  });

  it("needs a straight channel with room for its corners, and leaves the others as they were", () => {
    expect(planOf({ channelBranch: "tail" })).toMatchObject({ end: "tail", minLength: 40, minBranchLength: 20 });
    expect(planOf({ channelBranch: "tail", bentTubeSegments: straight(39.9) })).toMatchObject({ end: null, longEnough: false });
    expect(planOf({ channelBranch: "tail", bentTubeSegments: [{ length: 60, bendAngle: 5, bendRadius: 40, roll: 0 }] })).toMatchObject({ end: null, straight: false });
    expect(planOf({ channelBranch: "tail", bentTubeProfile: "rectangle" }).end).toBeNull();
    // Too narrow for a joint: a plain end.
    expect(planOf({ channelBranch: "tail", bentTubeProfileWidth: 12 }).end).toBe("plain");
    expect(planOf({ channelBranch: "plain", channelBranchLength: 3 }).branchLength).toBe(20);
    expect(planOf({}).end).toBeNull();
    expect(bentTubeCadSweepPieces(bentTubeSettings(channel({}))).every((piece) => piece.kind === "straight")).toBe(true);
    expect(normalizedBentTubeFields(channel({})).channelBranchLength).toBeUndefined();
    expect(bentTubeSelfIntersects(channel({ channelBranch: "tail", channelDovetail: "both" }))).toBe(false);
  });

  it("has the joint's floor all over once anything is joined, and takes both ends on a short run", () => {
    const floor = (fields: BentTubeShapeFields) => uChannelFloor(bentTubeSettings(channel(fields)));
    expect(floor({ channelBranch: "plain" })).toBe(1.5);
    expect(floor({ channelBranch: "tail" })).toBe(3);
    expect(floor({ channelDovetail: "both" })).toBe(1.5);
    expect(channelDovetailPlan(bentTubeSettings(channel({ channelBranch: "plain", channelDovetail: "both", bentTubeSegments: straight(40) }))).mode).toBe("both");
  });

  it("keeps the start where it is when the branch comes, grows or goes", () => {
    const before = channel({});
    const shape = { ...before, ...bentTubeNaturalDimensions(before), x: 5, z: 7, elevation: 0 } as unknown as WorkplaneShape;
    const on = bentTubeParameterPatch(shape, { channelBranch: "tail", channelBranchLength: 30 });
    expect(on.x).toBeCloseTo(5, 6);
    expect(on.elevation).toBeCloseTo(0, 6);
    const off = bentTubeParameterPatch({ ...shape, ...on } as WorkplaneShape, { channelBranch: undefined, channelBranchLength: undefined });
    expect(off).toMatchObject({ channelBranch: undefined, channelBranchLength: undefined });
    expect([off.x, off.z, off.depth]).toEqual([expect.closeTo(5, 6), expect.closeTo(7, 6), expect.closeTo(21.6, 6)]);
  });

  it("gives its lid the same branch with plain ends", () => {
    const shape = { id: "c", kind: "bentTube", ...channel({ channelDovetail: "both", channelBranch: "socket", channelBranchLength: 44 }) } as unknown as WorkplaneShape;
    expect(uChannelLidFields(shape, 0.2)).toMatchObject({ channelBranch: "plain", channelBranchLength: 44, channelDovetail: undefined, channelDovetailGap: undefined });
  });

  it("lets go of a lid whose edges were worked on when the branch changes", () => {
    const plain = makeShapeFromAsset(channelTeeAsset);
    const worked = (of: WorkplaneShape) => ({ ...newUChannelLid(of, 0.2), kind: "mesh", edgeTreatments: [{}] }) as unknown as WorkplaneShape;
    const without = { ...plain, channelBranch: undefined, channelBranchLength: undefined } as WorkplaneShape;
    const linked = (from: WorkplaneShape, to: Partial<WorkplaneShape>) => {
      const before = [from, worked(from)];
      return withUChannelLidsFollowing(before, [{ ...from, ...to }, before[1]])[1].bentTubeLid?.of;
    };
    expect(linked(plain, { channelBranch: undefined, channelBranchLength: undefined })).toBeUndefined();
    expect(linked(plain, { channelBranchLength: 45 })).toBeUndefined();
    expect(linked(without, { channelBranch: "tail", channelBranchLength: 30 })).toBeUndefined();
    // Another end of the branch leaves the lid as it is.
    expect(linked(plain, { channelBranch: "plain" })).toBe(plain.id);
  });

  it("stays a T piece when made wider, higher or thicker in the panel", () => {
    const shape = { ...makeShapeFromAsset(channelTeeAsset), x: 0, z: 0 } as WorkplaneShape;
    const end = (patch: Partial<WorkplaneShape>) => channelBranchPlan(bentTubeSettings({ ...shape, ...patch }));
    expect(bentTubeSectionPatch(shape, { bentTubeProfileWidth: 40 }).bentTubeSegments![0].length).toBe(60);
    const wide = bentTubeSectionPatch(shape, { bentTubeProfileWidth: 45 });
    expect(wide.bentTubeSegments![0].length).toBe(65);
    expect(end(wide).end).toBe("tail");
    expect(end(bentTubeSectionPatch({ ...shape, ...wide } as WorkplaneShape, { bentTubeSize: 40, bentTubeWall: 9 })).end).toBe("tail");
    // It stays on the plate: a low, thick one grows with its height too, as the ridge does.
    let tall = { ...shape, elevation: 0 } as WorkplaneShape;
    for (const change of [{ bentTubeProfileWidth: 45 }, { bentTubeWall: 6 }, { bentTubeSize: 30 }]) tall = { ...tall, ...bentTubeSectionPatch(tall, change) } as WorkplaneShape;
    expect(tall.bentTubeSegments![0].length).toBeGreaterThan(68);
    expect(tall).toMatchObject({ height: 30, elevation: 0 });
    // Without a branch the length is the user's own.
    const plain = { ...shape, channelBranch: undefined, channelBranchLength: undefined } as WorkplaneShape;
    expect(bentTubeSectionPatch(plain, { bentTubeProfileWidth: 80 }).bentTubeSegments![0].length).toBe(60);
  });

  it("starts as a T piece with a thick wall too", () => {
    for (const [bentTubeSize, bentTubeProfileWidth, bentTubeWall] of [[20, 60, 9], [20, 60, 10], [30, 60, 12], [40, 100, 15]]) {
      const own = makeShapeFromAsset(channelTeeAsset, undefined, { bentTubeProfile: "uChannel", bentTubeSize, bentTubeProfileWidth, bentTubeWall });
      expect(own.bentTubeWall).toBe(bentTubeWall);
      expect(channelBranchPlan(bentTubeSettings(own)).end).toBe("tail");
    }
  });

  it("has an entry of its own that starts joined, in the size saved for one's channels", () => {
    expect(makeShapeFromAsset(channelTeeAsset)).toMatchObject({ kind: "bentTube", name: "Channel T piece", bentTubeProfile: "uChannel", channelDovetail: "both", channelBranch: "tail", channelBranchLength: 30, width: 70, height: 10 });
    expect(parseDroppedShapeAsset(JSON.stringify(channelTeeAsset))).toMatchObject({ id: "channelTee", kind: "bentTube" });
    const own = makeShapeFromAsset(channelTeeAsset, undefined, { bentTubeProfile: "uChannel", bentTubeSize: 11, bentTubeProfileWidth: 50, bentTubeWall: 2, channelDovetailGap: 0.2 });
    expect(own).toMatchObject({ bentTubeSize: 11, bentTubeProfileWidth: 50, bentTubeWall: 2, channelDovetailGap: 0.2, channelBranch: "tail", height: 11 });
    expect(channelBranchPlan(bentTubeSettings(own)).end).toBe("tail");
    // A round tube saved as default says nothing about channels, and the bent tube's own entry stays without a branch.
    expect(makeShapeFromAsset(channelTeeAsset, undefined, { bentTubeProfile: "round", bentTubeSize: 40 })).toMatchObject({ bentTubeSize: 10, channelBranch: "tail" });
    const plain = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "bentTube")!, undefined, { bentTubeProfile: "uChannel", channelBranch: "tail" });
    expect(plain.channelBranch).toBeUndefined();
  });

  it("shows a saved branch among the shape defaults", () => {
    const keys = (saved: BentTubeShapeFields) => specialFieldsForShape("bentTube", { width: 70, depth: 50, height: 10 }, saved).map((field) => field.key);
    expect(keys({ bentTubeProfile: "uChannel", channelBranch: "socket" })).toEqual(expect.arrayContaining(["channelBranch", "channelBranchLength", "channelDovetailGap"]));
    // The entry is always a T, so no "none", and no length shorter than what is built.
    const saved = specialFieldsForShape("bentTube", { width: 70, depth: 50, height: 10 }, { bentTubeProfile: "uChannel", bentTubeProfileWidth: 20, channelBranch: "socket" });
    expect(saved.find((field) => field.key === "channelBranch")).toMatchObject({ options: [{ value: "plain" }, { value: "socket" }, { value: "tail" }] });
    expect(saved.find((field) => field.key === "channelBranchLength")).toMatchObject({ min: 20 });
    // A plain channel's dovetail and its gap too; a round tube has none of them.
    expect(keys({ bentTubeProfile: "uChannel", channelDovetail: "both" })).toEqual(expect.arrayContaining(["channelDovetail", "channelDovetailGap"]));
    expect(keys({ bentTubeProfile: "uChannel" })).toContain("channelDovetail");
    expect(keys({ bentTubeProfile: "uChannel" })).not.toContain("channelDovetailGap");
    expect(keys({})).not.toContain("channelDovetail");
    expect(keys({ bentTubeProfile: "uChannel" })).not.toContain("channelBranch");
  });

  it("is told and checked over MCP as built", () => {
    const shape = makeShapeFromAsset(channelTeeAsset);
    expect(JSON.stringify(mcpShapeSummary(shape))).toContain('"channelBranch":"tail","channelBranchLength":30');
    expect(JSON.stringify(mcpShapeSummary({ ...shape, bentTubeSegments: straight(20) } as WorkplaneShape))).not.toContain("channelBranch");
    expect(() => validateChannelBranchMcpParams({ channelBranch: "left" })).toThrow(/none, plain, socket, tail/);
    expect(() => validateChannelBranchMcpParams({ channelBranchLength: 0 })).toThrow(/above 0/);
    const check = (fields: BentTubeShapeFields, params: Record<string, unknown>, before?: BentTubeShapeFields) =>
      () => assertMcpChannelBranchResult(before ? planOf(before) : null, bentTubeSettings(channel(fields)), params);
    expect(check({ channelBranch: "tail" }, { channelBranch: "tail", channelBranchLength: 30 })).not.toThrow();
    expect(check({ channelBranch: "tail", bentTubeProfile: "round" }, { channelBranch: "tail" })).toThrow(/uChannel/);
    expect(check({ channelBranch: "tail", bentTubeSegments: straight(30) }, { channelBranch: "tail" })).toThrow(/40 mm long/);
    expect(check({ channelBranch: "tail", bentTubeSegments: straight(30) }, { bentTubeSegments: [] }, { channelBranch: "tail" })).toThrow(/straight channel/);
    expect(check({ channelBranch: "tail", bentTubeProfileWidth: 12 }, { channelBranch: "tail" })).toThrow(/14.4/);
    // A joint the branch had is refused too, not turned into a plain end in silence; asked for plain it goes through.
    expect(check({ channelBranch: "tail", bentTubeProfileWidth: 12 }, { bentTubeProfileWidth: 12 }, { channelBranch: "tail" })).toThrow(/"tail" needs a channel at least 14.4/);
    expect(check({ channelBranch: "plain", bentTubeProfileWidth: 12 }, { bentTubeProfileWidth: 12, channelBranch: "plain" }, { channelBranch: "tail" })).not.toThrow();
    expect(check({ channelBranch: "tail", bentTubeLid: { of: "c", play: 0.2 } }, { channelBranch: "tail" })).toThrow(/its lid has plain ends/);
    expect(check({ channelBranch: "plain", channelBranchLength: 12 }, { channelBranch: "plain", channelBranchLength: 12 })).toThrow(/at least 20 mm/);
    expect(check({}, { channelBranchLength: 30 })).toThrow(/needs a channelBranch/);
  });

  it("does not tell an AI that the gap of the branch's socket had no effect", () => {
    const note = (fields: BentTubeShapeFields) => {
      const shape = { ...makeShapeFromAsset(channelTeeAsset), channelDovetail: undefined, channelDovetailGap: 0.25, ...fields } as WorkplaneShape;
      return idleSettingNote("update_object", { channelDovetailGap: 0.25 }, { object: { id: shape.id, kind: shape.kind } }, [shape]);
    };
    expect(note({ channelBranch: "socket" })).toBeNull();
    expect(note({ channelBranch: "socket", channelDovetail: "end" })).toBeNull();
    expect(note({ channelBranch: "tail" })).toMatch(/channelDovetailGap had no effect/);
    expect(note({ channelBranch: "tail", channelDovetail: "end" })).toMatch(/or channelBranch socket/);
  });
});
