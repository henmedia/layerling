import { describe, expect, it } from "vitest";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { MOLD_DEFAULTS, MOLD_KINDS, normalizeMoldOptions } from "@/lib/moldTool";
import { SLIP_CLIPS, SLIP_MAKES, slipReportForMcp, type SlipReport } from "@/lib/slipMold";

/*
 * The MCP tool layerling_make_mold offers the slip cast mold as the panel does: the kind, its settings within the
 * ranges the editor keeps them to, and the slip report in its answer, its figures rounded.
 */
type Tool = { name: string; description: string; inputSchema: { properties: Record<string, { type?: string; enum?: string[]; minimum?: number; maximum?: number; description?: string }> } };
const makeMold = (tools as Tool[]).find((tool) => tool.name === "layerling_make_mold")!;
const props = makeMold.inputSchema.properties;

describe("layerling_make_mold and the slip cast mold", () => {
  it("offers every kind the editor makes", () => {
    expect(props.kind.enum).toEqual([...MOLD_KINDS]);
    expect(makeMold.description).toContain("`slip` a plaster mold in pieces for slip casting");
  });

  it("takes every slip setting, described, with the choices and ranges the editor keeps", () => {
    const slipKeys = ["slipSides", "slipBase", "slipBaseSeam", "slipTurn", "plasterExpansion", "spare", "slipMake", "slipClips", "slipFitTest", "slipPlay", "slipStraps", "slipSpout", "slipThickBase", "slipAuto"] as const;
    for (const key of slipKeys) {
      expect(props[key], key).toBeDefined();
      expect(props[key].description, key).toMatch(/^slip/);
      expect(key in MOLD_DEFAULTS, key).toBe(true);
    }
    expect(normalizeMoldOptions({ kind: "slip" }).slipThickBase).toBe(true);
    expect(normalizeMoldOptions({ kind: "slip" }, { ...MOLD_DEFAULTS, slipThickBase: false }).slipThickBase).toBe(false);
    expect(normalizeMoldOptions({ kind: "slip", slipThickBase: true }, { ...MOLD_DEFAULTS, slipThickBase: false }).slipThickBase).toBe(true);
    expect(props.slipMake.enum).toEqual([...SLIP_MAKES]);
    expect(props.slipClips.enum).toEqual([...SLIP_CLIPS]);
    // The ranges given are the ones normalizeMoldOptions keeps a value to.
    for (const key of ["slipSides", "slipBaseSeam", "slipTurn", "plasterExpansion", "spare", "slipPlay"] as const) {
      const { minimum, maximum } = props[key];
      expect(normalizeMoldOptions({ [key]: (minimum ?? 0) - 100 })[key], key).toBe(minimum);
      expect(normalizeMoldOptions({ [key]: (maximum ?? 0) + 100 })[key], key).toBe(maximum);
    }
    expect(props.slipTurn.maximum).toBe(359.9);
    expect(normalizeMoldOptions({ slipTurn: 359.6 }).slipTurn).toBe(359.6);
  });

  it("answers with the slip report, its figures rounded", () => {
    const report: SlipReport = {
      scale: 1.1137112, ok: false, optimalOnRidges: true, straps: 2, foot: 3.333333, keys: 8,
      pieces: [{ name: "side", number: 1, stuckMm2: 12.3456, from: 20.111, to: 40.999, dryKg: 1.23456, dragMm2: 101.2345, dragFrom: 1.111, dragTo: 2.222, drags: true }],
      flags: [{ kind: "locks", piece: "side", number: 1, mm2: 12.3456, from: 20.111, to: 40.999 }],
      optimal: { sides: 3, base: true, baseSeam: 8.004, turn: 60 },
      cases: { panels: 9, clips: 30, perCase: 10, clipKind: "printed", pair: 9.876, sizes: [{ name: "frame", number: 1, x: 200.456, y: 100.1, z: 150 }] },
    };
    const answered = slipReportForMcp(report);
    expect(answered.scale).toBe(1.1137);
    expect(answered.pieces[0]).toEqual({ name: "side", number: 1, stuckMm2: 12.35, from: 20.11, to: 41, dryKg: 1.23, dragMm2: 101.23, dragFrom: 1.11, dragTo: 2.22, drags: true });
    expect(answered.optimal).toEqual({ sides: 3, base: true, baseSeam: 8, turn: 60 });
    expect(answered.cases?.sizes[0]).toEqual({ name: "frame", number: 1, x: 200.46, y: 100.1, z: 150 });
    expect(answered).toMatchObject({ ok: false, optimalOnRidges: true, straps: 2, foot: 3.33, keys: 8 });
  });
});
