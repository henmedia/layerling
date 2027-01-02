import { describe, expect, it } from "vitest";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-60: build_plates parses others switch and rejects it on non-hide actions", () => {
  const makeScope = (calls: string[]) => ({
    MAX_BUILD_PLATES: 12,
    PLATE_GAP: 20,
    workspaceSettingsRef: { current: { width: 256, depth: 256, plateCount: 2 } },
    openGroupsRef: { current: [] },
    commitRefusalRef: { current: null },
    shapesRef: { current: [] },
    viewedWorkspace: () => ({ width: 256, depth: 256, plateCount: 2 }),
    viewedShapes: () => [],
    buildPlateCount: () => 2,
    printerPresetById: () => null,
    plateOverhangs: () => [],
    hiddenPlates: () => [false, false],
    plateName: (_ws: unknown, i: number) => `Plate ${i + 1}`,
    plateDisplayLabel: (_ws: unknown, i: number) => `Plate ${i + 1}`,
    plateCenterX: (_ws: unknown, i: number) => i * 276,
    plateCenterZ: () => 0,
    plateOfShape: () => 0,
    isPlateHidden: () => false,
    buildPlates: {
      toggleOtherPlatesHidden: (index: number, forceHide: boolean) => {
        calls.push(`hideOthers:${index}:${forceHide}`);
        return { noOthers: false, changed: 1 };
      },
      setPlateHidden: (index: number, hidden: boolean) => {
        calls.push(`setHidden:${index}:${hidden}`);
        return { empty: false, changed: 1 };
      },
      select: (index: number) => {
        calls.push(`select:${index}`);
      },
    },
  });

  it("accepts 'true'/'false'/blank for others on hide and refuses invalid values", async () => {
    const calls: string[] = [];
    const res = await runMcpAction("build_plates", { action: "hide", plate: 1, others: "true" }, makeScope(calls));
    expect(res.hiddenOthersOf).toBe(1);
    expect(calls).toContain("hideOthers:0:true");

    const blankCalls: string[] = [];
    const resBlank = await runMcpAction("build_plates", { action: "hide", plate: 1, others: "  " }, makeScope(blankCalls));
    expect(resBlank.hidden).toBe(1);
    expect(blankCalls).toContain("setHidden:0:true");

    await expect(runMcpAction("build_plates", { action: "hide", plate: 1, others: "yes" }, makeScope([]))).rejects.toThrow("others must be true or false");
  });

  it("refuses others: true on non-hide actions instead of silently ignoring it", async () => {
    await expect(runMcpAction("build_plates", { action: "show", plate: 1, others: true }, makeScope([]))).rejects.toThrow('others only applies to action "hide"');
    await expect(runMcpAction("build_plates", { action: "list", others: "true" }, makeScope([]))).rejects.toThrow('others only applies to action "hide"');
  });
});
