import { describe, expect, it } from "vitest";
import { boltSplitFits, normalizeBoltSplitOptions, type BoltSplitOptions } from "@/lib/boltSplit";
import { runMcpAction } from "./helpers/mcpActionHarness";

const screw = { id: "bolt-1", name: "M10", kind: "thread", threadRole: "screw", hole: false };

function splitBolt(params: Record<string, unknown>, onCall?: (options: Partial<BoltSplitOptions>) => void) {
  return runMcpAction("split_bolt", { id: "bolt-1", ...params }, {
    boltSplitFits,
    normalizeBoltSplitOptions,
    mcpTargetShape: () => screw,
    mcpShapeSummary: (shape: unknown) => shape,
    splitBoltForPrint: async (_id: string, options: Partial<BoltSplitOptions>) => {
      onCall?.(options);
      return {
        ok: true,
        parts: [{ id: "half-1" }, { id: "half-2" }],
        pins: options.pins === false ? 0 : 2,
        pinDiameter: 2.5,
        pinLength: 6,
        headPinLength: 0,
        placed: options.pins === false ? 0 : 2,
        filament: options.filament === true,
      };
    },
  });
}

describe("audit gp57-08: split_bolt validation and limit reporting", () => {
  it("refuses invalid pinPlay, pins and filament values instead of silently ignoring them", async () => {
    await expect(splitBolt({ pinPlay: "loose" })).rejects.toThrow("pinPlay must be a finite number");
    await expect(splitBolt({ pinPlay: Number.NaN })).rejects.toThrow("pinPlay must be a finite number");
    await expect(splitBolt({ pinPlay: Number.POSITIVE_INFINITY })).rejects.toThrow("pinPlay must be a finite number");
    await expect(splitBolt({ pins: "maybe" })).rejects.toThrow("pins must be true or false");
    await expect(splitBolt({ pins: 1 })).rejects.toThrow("pins must be true or false");
    await expect(splitBolt({ filament: "yes" })).rejects.toThrow("filament must be true or false");
  });

  it("reads numeric strings and boolean strings, treats null/blank as omitted, and notes clamped pinPlay", async () => {
    let seen: Partial<BoltSplitOptions> = {};
    const clamped = await splitBolt({ pinPlay: 2, pins: "true" }, (options) => { seen = options; });
    expect(seen).toEqual({ pins: true, pinPlay: 2 });
    expect(clamped.note).toBe("Not every number could be used as given: pinPlay 2 became 0.5.");

    const ok = await splitBolt({ pinPlay: "0.2", filament: "true" }, (options) => { seen = options; });
    expect(seen).toEqual({ pinPlay: 0.2, filament: true });
    expect(ok.note).toBeUndefined();

    const omitted = await splitBolt({ pins: null, pinPlay: "", filament: null }, (options) => { seen = options; });
    expect(seen).toEqual({});
    expect(omitted.note).toBeUndefined();
  });
});
