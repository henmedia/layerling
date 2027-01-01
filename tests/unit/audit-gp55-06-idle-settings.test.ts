import { describe, expect, it } from "vitest";
import { DEFAULT_DRILL_JIG, type JigPlan } from "@/lib/drillJig";
import { mcpDrillJigReport } from "@/lib/drillJigMcp";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import type { WorkplaneShape } from "@/types/layerling";

const shape = (kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "a", name: "a", kind, color: "#cc8844", x: 0, z: 0, elevation: 0, width: 84, depth: 84, height: 42, size: 84, rotation: 0, ...more,
} as WorkplaneShape);
const noteFor = (made: WorkplaneShape, params: Record<string, unknown>, action = "update_object") => idleSettingNote(action, params, { object: { id: "a", kind: made.kind } }, [made]);

describe("audit gp55-06: the bridge names settings of 2.0.0 that change nothing", () => {
  it("names a taper, twist or slope on a shape that takes none", () => {
    expect(noteFor(shape("gear"), { taperAngleWidth: 10 })).toBe("taperAngleWidth had no effect: a gear cannot be tapered, twisted or leaned.");
    expect(noteFor(shape("tyre"), { taperTopWidth: 10, extrudeTwist: 20 }, "create_shape")).toBe("taperTopWidth, extrudeTwist had no effect: a tyre cannot be tapered, twisted or leaned.");
    expect(noteFor(shape("gear"), { taperAngleWidth: 0, extrudeTwist: 0 })).toBeNull();
    expect(noteFor(shape("box"), { taperAngleWidth: 10, taperAngleDepth: -5, extrudeTwist: 20 })).toBeNull();
    expect(noteFor(shape("cylinder"), { taperTopWidth: 10 })).toBeNull();
  });

  it("names the label catch where no label has a slot, and its heights where it is off", () => {
    const bin = shape("gridfinity", { gridfinityType: "bin" } as Partial<WorkplaneShape>);
    expect(noteFor({ ...bin, gridfinityLabelCatch: true }, { gridfinityLabelCatch: true })).toContain("gridfinityLabelCatch had no effect");
    expect(noteFor(bin, { gridfinityLabelCatchShelf: 0.3 })).toContain("gridfinityLabelCatchShelf had no effect: it needs gridfinityLabelCatch: true");
    const wall = { ...bin, gridfinityLabelCatch: true, gridfinityLabelOutsideBack: "wall" } as WorkplaneShape;
    expect(noteFor(wall, { gridfinityLabelCatch: true, gridfinityLabelCatchWall: 0.2, gridfinityLabelOutsideBack: "wall" })).toBeNull();
    expect(noteFor(wall, { gridfinityLabelCatchShelf: 0.3 })).toContain("gridfinityLabelCatchShelf had no effect");
    const swap = { ...bin, gridfinityLabelCatch: true, gridfinityLabelSwap: true, gridfinityLabelBack: true } as WorkplaneShape;
    expect(noteFor(swap, { gridfinityLabelCatch: true, gridfinityLabelCatchShelf: 0.3 })).toBeNull();
  });

  it("names the fit of the tubes' holes on a brick without such a hole", () => {
    const brick = shape("brick", { brickLength: 4, brickWidth: 2, brickPlates: 3, brickPlayBore: 0.1 } as Partial<WorkplaneShape>);
    expect(noteFor(brick, { brickPlayBore: 0.1 })).toBeNull();
    expect(noteFor({ ...brick, brickWidth: 1 } as WorkplaneShape, { brickPlayBore: 0.1 })).toContain("brickPlayBore had no effect");
  });

  it("names the fit of the pins on a brick without pins", () => {
    const brick = shape("brick", { brickLength: 4, brickWidth: 1, brickPlates: 3, brickPlayPins: 0.1 } as Partial<WorkplaneShape>);
    expect(noteFor(brick, { brickPlayPins: 0.1 })).toBeNull();
    expect(noteFor({ ...brick, brickWidth: 2 } as WorkplaneShape, { brickPlayPins: 0.1 })).toContain("brickPlayPins had no effect");
  });

  it("names a lattice tower's settings that belong to another part", () => {
    expect(noteFor(shape("latticeTower", { towerPart: "basePlate" } as Partial<WorkplaneShape>), { towerFaceTop: 12 })).toContain("towerFaceTop had no effect");
    expect(noteFor(shape("latticeTower", { towerPart: "section" } as Partial<WorkplaneShape>), { towerReach: 30, towerBracketHeight: 5 })).toContain("towerReach, towerBracketHeight had no effect");
    expect(noteFor(shape("latticeTower", { towerPart: "section" } as Partial<WorkplaneShape>), { towerFaceTop: 12 })).toBeNull();
    expect(noteFor(shape("latticeTower", { towerPart: "wallBracket" } as Partial<WorkplaneShape>), { towerReach: 30 })).toBeNull();
  });

  it("names screw holes per piece on a board that is not split", () => {
    expect(noteFor(shape("skadis", { skadisPart: "board" } as Partial<WorkplaneShape>), { skadisPieceScrews: true })).toContain("skadisPieceScrews had no effect");
    expect(noteFor(shape("skadis", { skadisPart: "board", skadisSplitBed: 256, skadisPieceScrews: true } as Partial<WorkplaneShape>), { skadisPieceScrews: true })).toBeNull();
  });

  it("names dovetail ends a bent tube does not get", () => {
    expect(noteFor(shape("bentTube"), { channelDovetail: "both", channelDovetailGap: 0.2 })).toContain("channelDovetail, channelDovetailGap had no effect");
    expect(noteFor(shape("bentTube"), { channelDovetail: "none" })).toBeNull();
  });

  it("names stackNoFoot on a lid without a stacking top", () => {
    expect(idleSettingNote("make_lid", { stackNoFoot: true }, { object: { id: "l" } }, [])).toContain("stackNoFoot had no effect");
    expect(idleSettingNote("make_lid", { stackNoFoot: true, stackTop: true }, { object: { id: "l" } }, [])).toBeNull();
    expect(idleSettingNote("make_lid", { stackNoFoot: true, stackTop: true, type: "flat" }, { object: { id: "l" } }, [])).toContain("stackNoFoot had no effect");
    expect(idleSettingNote("make_lid", { stackNoFoot: true, stackTop: true, type: "slide" }, { object: { id: "l" } }, [])).toContain("stackNoFoot had no effect");
  });
});

describe("audit gp55-06: the drilling jig says when mirror does nothing", () => {
  const plan = (form: string) => ({ form, size: { x: 1, y: 1, z: 1 }, stop: "none", sides: [], stopDepth: 0, offered: { stops: ["none"], sides: [] }, turnOver: false, noLabel: false, noScrews: false }) as unknown as JigPlan;
  const report = (form: string, mirror: boolean) => mcpDrillJigReport(plan(form), { ...DEFAULT_DRILL_JIG, mirror }, [], []) as Record<string, unknown>;
  it("on a round wall only", () => {
    expect(report("saddle", true).mirrorNote).toContain("mirror had no effect");
    expect(report("sleeve", true).mirrorNote).toContain("mirror had no effect");
    expect(report("saddle", false).mirrorNote).toBeUndefined();
    expect(report("plate", true)).toMatchObject({ mirrored: true });
    expect(report("plate", true).mirrorNote).toBeUndefined();
  });
});
