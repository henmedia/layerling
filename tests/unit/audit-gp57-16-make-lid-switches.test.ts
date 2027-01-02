import { describe, expect, it } from "vitest";
import { LID_TYPES, normalizeLidOptions } from "@/lib/lidTool";
import { mcpCheckLidWords } from "@/lib/mcpLidWords";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: make_lid boolean switches and null/blank handling", () => {
  const shape = { id: "box-1", kind: "box", name: "Box" };

  function makeScope(onChangeLid?: (opts: Record<string, unknown>) => void, onFitNeck?: () => void) {
    return {
      LID_TYPES,
      mcpCheckLidWords,
      normalizeLidOptions,
      mcpObjectIds: (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []),
      currentShapes: () => [shape],
      projectInfoRef: { current: { projectId: "p1" } },
      projectShapesFingerprint: () => "fp",
      historyRef: { current: [] },
      historyIndexRef: { current: 0 },
      lidTopOffThread: async () => null,
      fitBodyToNeck: async () => {
        onFitNeck?.();
        return { ok: true, diameter: 28 };
      },
      changeLid: async (opts: Record<string, unknown>) => {
        onChangeLid?.(opts);
        return { ok: true, id: "lid-1", type: opts.type ?? "plug", handle: "none" };
      },
      mcpShapeSummary: (s: unknown) => s,
    };
  }

  it("refuses invalid boolean switch values and parses 'true'/'false' text including fitNeck", async () => {
    const scope = makeScope();
    await expect(runMcpAction("make_lid", { ids: ["box-1"], magnets: "yes" }, scope)).rejects.toThrow("magnets must be true or false");
    await expect(runMcpAction("make_lid", { ids: ["box-1"], hinge: 1 }, scope)).rejects.toThrow("hinge must be true or false");
    await expect(runMcpAction("make_lid", { ids: ["box-1"], fitNeck: "maybe" }, scope)).rejects.toThrow("fitNeck must be true or false");
    await expect(runMcpAction("make_lid", { ids: ["box-1"], centreOnPlate: "no" }, scope)).rejects.toThrow("centreOnPlate must be true or false");

    let fitted = false;
    let passed: Record<string, unknown> = {};
    const okScope = makeScope((opts) => { passed = opts; }, () => { fitted = true; });
    await runMcpAction("make_lid", { ids: ["box-1"], type: "screw", threadStandard: "pco1881", fitNeck: "true", centreOnPlate: "false", magnets: "", hinge: null }, okScope);
    expect(fitted).toBe(true);
    expect(passed.centreOnPlate).toBe(false);
    expect(passed.magnets).toBeUndefined();
    expect(passed.hinge).toBeUndefined();
  });

  it("strips null and blank strings for make_lid switches and reports string-true idle settings", () => {
    expect(mcpShapeParams("make_lid", { ids: ["box-1"], magnets: null, hinge: "", fitNeck: "" })).toEqual({ ids: ["box-1"] });
    expect(idleSettingNote("make_lid", { type: "slide", slideStops: "true" }, { type: "slide", slide: { side: "front" } }, [])).toMatch(/^slideStops had no effect/);
    expect(idleSettingNote("make_lid", { stackNoFoot: "true", stackTop: "false" }, { object: { id: "l" } }, [])).toMatch(/^stackNoFoot had no effect/);
  });
});
