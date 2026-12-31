import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { normalizeBoreRotation, shaftBoreCustomization } from "@/lib/shaftBore";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

describe("Audit gp22-01: boreRotation boundary and round-bore cleanup", () => {
  it("keeps normalizeBoreRotation strictly inside (-180, 180] even when rounding near -180", () => {
    expect(normalizeBoreRotation(-180)).toBe(180);
    expect(normalizeBoreRotation(-179.99999)).toBe(180);
    expect(normalizeBoreRotation(180.00001)).toBe(180);
    expect(normalizeBoreRotation(-179.9999)).toBe(-179.9999);
    expect(normalizeBoreRotation(7.5)).toBe(7.5);
    expect(normalizeBoreRotation(0)).toBe(0);
    expect(normalizeBoreRotation(-360)).toBe(0);
  });

  it("drops boreRotation in normalizeShapeCustomizations when the bore is round", () => {
    const fallback = { gear: { boreForm: "d" as const, boreFlat: 4.5, boreRotation: 15 } };
    const switchedToRound = normalizeShapeCustomizations({ gear: { boreForm: "round" } }, fallback);
    expect(switchedToRound.gear?.boreForm).toBeUndefined();
    expect(switchedToRound.gear?.boreRotation).toBeUndefined();

    const roundWithRotation = normalizeShapeCustomizations({ gear: { boreForm: "round", boreRotation: 30 } }, {});
    expect(roundWithRotation.gear?.boreForm).toBeUndefined();
    expect(roundWithRotation.gear?.boreRotation).toBeUndefined();

    // Still keeps boreRotation when a non-round bore is kept or chosen (valid case unchanged)
    const keptD = normalizeShapeCustomizations({ gear: { boreClearance: 0.1 } }, fallback);
    expect(keptD.gear?.boreForm).toBe("d");
    expect(keptD.gear?.boreRotation).toBe(15);

    const switchedToDoubleD = normalizeShapeCustomizations({ gear: { boreForm: "doubleD" } }, fallback);
    expect(switchedToDoubleD.gear?.boreForm).toBe("doubleD");
    expect(switchedToDoubleD.gear?.boreRotation).toBe(15);
    expect(shaftBoreCustomization("gear", { boreForm: "round", boreRotation: 30 })).toEqual({ boreForm: undefined, boreFlat: undefined, boreClearance: undefined });
  });

  it("clears boreRotation when MCP update_shape switches boreForm to round and ignores boreRotation on round bores", () => {
    const editor = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)), "utf8");
    const start = editor.indexOf('params.boreForm === "round" || params.boreForm === "d"');
    expect(start).toBeGreaterThan(-1);
    const block = editor.slice(start, start + 1100);
    expect(block).toContain("if (patch.boreForm === undefined) patch.boreRotation = undefined;");
    expect(block).toContain('const nextForm = "boreForm" in patch ? patch.boreForm : target.boreForm;');
  });
});
