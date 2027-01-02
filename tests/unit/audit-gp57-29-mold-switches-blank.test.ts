import { describe, expect, it } from "vitest";
import * as mold from "@/lib/moldTool";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-29: make_mold validates non-slip switches and strips blank optional fields", () => {
  const body = { id: "a", kind: "box" };
  const makeScope = (onGiven?: (given: Record<string, unknown>) => void) => ({
    currentShapes: () => [body, { id: "made" }],
    mcpObjectIds: (ids: unknown) => [ids].flat(),
    mcpShapeSummary: (shape: unknown) => shape,
    ...mold,
    makeMold: async (given: Record<string, unknown>) => {
      onGiven?.(given);
      return { ok: true, ids: ["made"], kind: given.kind ?? "twoPart", notes: [], analysis: null, figures: null };
    },
  });

  it("refuses invalid non-slip boolean switch values instead of silently falling back to defaults", async () => {
    const scope = makeScope();
    for (const [key, value] of [
      ["keys", "no"],
      ["sprue", "yes"],
      ["vents", 1],
      ["ears", "maybe"],
      ["screws", "on"],
      ["autoParting", "off"],
      ["ownOpenings", 0],
      ["prySlots", "nope"],
      ["pins", "yup"],
      ["bands", 2],
      ["wick", "yes"],
      ["seal", "no"],
      ["shellSplit", "yes"],
      ["drain", "no"],
    ] as const) {
      expect(() => mold.validateMoldMcpParams({ [key]: value }), key).toThrow(`${key} must be true or false`);
      await expect(runMcpAction("make_mold", { ids: ["a"], [key]: value }, scope), key).rejects.toThrow(`${key} must be true or false`);
    }
  });

  it("parses case-insensitive trimmed 'true'/'false' strings for non-slip switches", async () => {
    let passed: Record<string, unknown> = {};
    const scope = makeScope((given) => { passed = given; });
    await runMcpAction("make_mold", { ids: ["a"], keys: " FALSE ", ears: " TRUE ", autoParting: "false", parting: 40 }, scope);
    const normalized = mold.normalizeMoldOptions(passed);
    expect(normalized.keys).toBe(false);
    expect(normalized.ears).toBe(true);
    expect(normalized.autoParting).toBe(false);
    expect(normalized.parting).toBe(40);
  });

  it("drops blank optional fields in make_mold before applying parting and castMaterial defaults", async () => {
    expect(mcpShapeParams("make_mold", { ids: ["a"], kind: "", parting: "", autoParting: "  ", shrinkage: "", density: "", mixA: "", mixB: "" })).toEqual({ ids: ["a"] });

    let passed: Record<string, unknown> = {};
    const scope = makeScope((given) => { passed = given; });

    // Blank parting must not turn autoParting off.
    await runMcpAction("make_mold", { ids: ["a"], parting: "" }, scope);
    expect(mold.normalizeMoldOptions(passed).autoParting).toBe(true);

    // Explicit parting with blank autoParting must turn autoParting off and keep the parting height.
    await runMcpAction("make_mold", { ids: ["a"], parting: 65, autoParting: "" }, scope);
    expect(mold.normalizeMoldOptions(passed)).toMatchObject({ autoParting: false, parting: 65 });

    // Blank shrinkage/density/mixA/mixB with castMaterial clay must apply clay's defaults, not resin's.
    await runMcpAction("make_mold", { ids: ["a"], castMaterial: "clay", shrinkage: "", density: "", mixA: "", mixB: "" }, scope);
    const clay = mold.MOLD_CAST_MATERIAL_DATA.clay;
    expect(mold.normalizeMoldOptions(passed)).toMatchObject({
      castMaterial: "clay",
      shrinkage: clay.shrinkage,
      density: clay.density,
      mixA: clay.mix[0],
      mixB: clay.mix[1],
    });
  });
});
