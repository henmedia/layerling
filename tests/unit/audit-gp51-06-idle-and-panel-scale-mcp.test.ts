import { describe, expect, it } from "vitest";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { validatePanelScaleMcpParams } from "@/lib/panelScale";
import type { WorkplaneShape } from "@/types/layerling";

const shape = (id: string, kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind, color: "#cc8844", x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 20, size: 40, rotation: 0, ...more,
} as WorkplaneShape);

describe("Audit gp51-06: linear panelScaleRotation and idle MCP settings", () => {
  it("refuses non-zero panelScaleRotation on linear panel scales", () => {
    expect(() => validatePanelScaleMcpParams({ panelScaleType: "linear", panelScaleRotation: 45 })).toThrow(/panelScaleRotation/);
    expect(() => validatePanelScaleMcpParams({ panelScaleRotation: -30 }, "linear")).toThrow(/panelScaleRotation/);
    expect(() => validatePanelScaleMcpParams({ panelScaleRotation: 0 }, "linear")).not.toThrow();
    expect(() => validatePanelScaleMcpParams({ panelScaleType: "dial", panelScaleRotation: 45 })).not.toThrow();
  });

  it("reports trayLines without tray on jigsaw_puzzle", () => {
    expect(idleSettingNote("jigsaw_puzzle", { trayLines: false }, { object: { id: "p1" } }, [])).toMatch(/^trayLines had no effect/);
    expect(idleSettingNote("jigsaw_puzzle", { tray: true, trayLines: false }, { object: { id: "p1" } }, [])).toBeNull();
  });

  it("reports shelfConnectorCountersinkInside without screw holes", () => {
    const noScrews = shape("sc1", "shelfConnector", { shelfConnectorBaseScrews: false, shelfConnectorSideScrews: false, shelfConnectorCountersinkInside: true });
    const withScrews = shape("sc2", "shelfConnector", { shelfConnectorBaseScrews: true, shelfConnectorCountersinkInside: true });
    expect(idleSettingNote("create_shape", { shelfConnectorCountersinkInside: true }, { object: { id: "sc1" } }, [noScrews])).toMatch(/^shelfConnectorCountersinkInside had no effect/);
    expect(idleSettingNote("create_shape", { shelfConnectorCountersinkInside: true }, { object: { id: "sc2" } }, [withScrews])).toBeNull();
  });

  it("reports boreKeyWidth, boreTeeth and boreFlat without matching boreForm", () => {
    const roundGear = shape("g1", "gear", { boreForm: undefined });
    const keywayGear = shape("g2", "gear", { boreForm: "keyway" });
    const splineGear = shape("g3", "gear", { boreForm: "spline" });
    expect(idleSettingNote("update_object", { boreKeyWidth: 4 }, { object: { id: "g1" } }, [roundGear])).toMatch(/^boreKeyWidth had no effect/);
    expect(idleSettingNote("update_object", { boreKeyWidth: 4 }, { object: { id: "g2" } }, [keywayGear])).toBeNull();
    expect(idleSettingNote("update_object", { boreTeeth: 20 }, { object: { id: "g1" } }, [roundGear])).toMatch(/^boreTeeth had no effect/);
    expect(idleSettingNote("update_object", { boreTeeth: 20 }, { object: { id: "g3" } }, [splineGear])).toBeNull();
    expect(idleSettingNote("update_object", { boreFlat: 3 }, { object: { id: "g1" } }, [roundGear])).toMatch(/^boreFlat had no effect/);
    expect(idleSettingNote("update_object", { boreFlat: 3 }, { object: { id: "g2" } }, [keywayGear])).toBeNull();
  });
});
