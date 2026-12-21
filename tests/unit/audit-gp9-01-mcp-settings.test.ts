import { describe, it, expect } from "vitest";
import {
  mcpFinishingWasherPatch,
  mcpScrewBossPatch,
  mcpGearHirthPatch,
  mcpPortClearancePatch,
  mcpRibStylePatch,
} from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

function makeShape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "shape-1",
    name: "Test",
    kind,
    role: "solid",
    color: "#cccccc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    ...extra,
  } as WorkplaneShape;
}

describe("Audit gp9-01: MCP shape settings edge cases (gp8-04 follow-ups)", () => {
  it("mcpFinishingWasherPatch leaves screwHoleHeadDepth untouched when same shaft/angle are sent again", () => {
    const washer = makeShape("finishingWasher", {
      width: 14,
      depth: 14,
      size: 14,
      height: 5,
      screwHoleShaft: 4,
      screwHoleAngle: 90,
      screwHoleHeadDepth: 2.5, // custom head depth
    });
    const res = mcpFinishingWasherPatch(
      washer,
      { screwHoleShaft: 4, screwHoleAngle: 90 },
      { screwHoleShaft: 4, screwHoleAngle: 90 },
    );
    expect(res).toEqual({});
  });

  it("mcpScrewBossPatch resizes footprint when switching to custom fastener with screwBossDiameter", () => {
    const boss = makeShape("screwBoss", {
      width: 8,
      depth: 8,
      size: 8,
      height: 10,
      screwBossFastener: "insert",
      screwBossSize: "M3",
      screwBossDiameter: 8,
    });
    const res = mcpScrewBossPatch(
      boss,
      { screwBossFastener: "custom", screwBossDiameter: 14 },
      { screwBossFastener: "custom", screwBossDiameter: 14 },
    );
    expect(res.width).toBe(14);
    expect(res.depth).toBe(14);
    expect(res.size).toBe(14);
  });

  it("mcpGearHirthPatch does not materialize centerHoleSize when target.centerHoleSize is undefined", () => {
    const gear = makeShape("gear", {
      width: 44,
      depth: 44,
      size: 44,
      height: 8,
      gearType: "spur",
      gearProfile: "involute",
      teeth: 20,
      centerHoleSize: undefined,
    });
    const res = mcpGearHirthPatch(gear, { teeth: 24 }, { teeth: 24 });
    expect("centerHoleSize" in res).toBe(false);
  });

  it("mcpPortClearancePatch uses updated patch.depth in out.size when depth is given alongside portClearance", () => {
    const port = makeShape("port", {
      width: 12,
      depth: 10,
      size: 12,
      height: 6,
      portClearance: 0,
    });
    const res = mcpPortClearancePatch(
      port,
      { portClearance: 0.5, depth: 30 },
      { portClearance: 0.5, depth: 30 },
    );
    expect(res.width).toBeCloseTo(13, 6);
    expect(res.size).toBeCloseTo(30, 6);
  });

  it("mcpRibStylePatch computes ribBoxWidth against updated foot settings in the same call", () => {
    const rib = makeShape("rib", {
      width: 40,
      depth: 4,
      size: 40,
      height: 8,
      ribStyle: "straight",
      ribFoot: false,
      ribFootShape: "rectangular",
    });
    const res = mcpRibStylePatch(
      rib,
      { ribStyle: "gusset", ribFoot: true, ribFootShape: "oval", depth: 12 },
      { ribStyle: "gusset", ribFoot: true, ribFootShape: "oval", depth: 12 },
    );
    // Oval foot adds half-circles at ends, so box width is strictly larger than 10
    expect(res.width).toBeGreaterThan(10);
  });
});
