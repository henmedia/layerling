import { describe, expect, it } from "vitest";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function shapeOf(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    id: "s1",
    name: "Part",
    kind: "box",
    color: "#4f8df5",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  });
}

describe("audit gp57-08: post-v2.0.0 resolved settings and limit notes", () => {
  it("reports clamped Gridfinity magnet measures in summary and notes when clamped", () => {
    const bin = shapeOf({
      kind: "gridfinity",
      gridfinityType: "bin",
      gridfinityMagnets: true,
      gridfinityMagnetDiameter: 0.1,
      gridfinityMagnetHeight: 0.1,
      gridfinityMagnetGap: 2,
      gridfinityMagnetShape: "hex",
      width: 41.5,
      depth: 41.5,
      height: 25.4,
    });
    const summary = mcpShapeSummary(bin);
    expect(summary.settings).toMatchObject({
      gridfinityMagnetDiameter: 1,
      gridfinityMagnetHeight: 0.5,
      gridfinityMagnetGap: 0.5,
      gridfinityMagnetShape: "hex",
    });

    const note = idleSettingNote(
      "create_shape",
      { kind: "gridfinity", gridfinityMagnets: true, gridfinityMagnetDiameter: 0.1, gridfinityMagnetHeight: 0.1, gridfinityMagnetGap: 2 },
      { object: summary },
      [bin],
    );
    expect(note).toContain("Not every number could be used as given: gridfinityMagnetDiameter 0.1 became 1, gridfinityMagnetHeight 0.1 became 0.5, gridfinityMagnetGap 2 became 0.5.");
  });

  it("reports resolved counterbore screwHoleBridge in summary and notes when clamped", () => {
    const hole = shapeOf({
      kind: "counterbore",
      hole: true,
      width: 10,
      depth: 10,
      height: 10,
      screwHoleShaft: 5,
      screwHoleHeadDepth: 4,
      screwHoleBridge: 5,
    });
    const summary = mcpShapeSummary(hole);
    expect(summary.settings?.screwHoleBridge).toBe(2);

    const note = idleSettingNote(
      "create_shape",
      { kind: "counterbore", screwHoleBridge: 5 },
      { object: summary },
      [hole],
    );
    expect(note).toBe("Not every number could be used as given: screwHoleBridge 5 became 2.");

    const disabled = shapeOf({
      kind: "counterbore",
      hole: true,
      width: 10,
      depth: 10,
      height: 10,
      screwHoleShaft: 5,
      screwHoleHeadDepth: 4,
      screwHoleBridge: 0,
    });
    expect(mcpShapeSummary(disabled).settings?.screwHoleBridge).toBeUndefined();
    expect(idleSettingNote("create_shape", { kind: "counterbore", screwHoleBridge: 0 }, { object: mcpShapeSummary(disabled) }, [disabled])).toBeNull();
  });
});
