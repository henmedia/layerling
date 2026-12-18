import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lidTopEdgeFits } from "@/lib/lidTool";
import { MOLD_DEFAULTS, MOLD_KINDS, moldPanelChange } from "@/lib/moldTool";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const lid = readFileSync(join(process.cwd(), "apps/web/src/lib/lidTool.ts"), "utf8");

describe("Antigravity round 38, M20 and H7 panel", () => {
  it("offers no rounded top edge on a tethered cap and builds it square", () => {
    expect(lidTopEdgeFits({ type: "screw", tether: true })).toBe(false);
    expect(lidTopEdgeFits({ type: "bayonet", tether: true })).toBe(false);
    expect(lidTopEdgeFits({ type: "screw" })).toBe(true);
    expect(lidTopEdgeFits({ type: "screw", stackTop: true })).toBe(false);
    expect(lid).toContain('if (options.tether) options.topEdge = "square";');
  });

  it("sets the mold output back to print for every kind but a two-part mold", () => {
    // The panel's change (moldPanelChange, which the editor's mold panel calls).
    expect(editor).toContain("moldPanelChange(current, patch)");
    for (const kind of MOLD_KINDS) {
      expect(moldPanelChange({ ...MOLD_DEFAULTS, output: "assembled" }, { kind }).output).toBe(kind === "twoPart" ? "assembled" : "print");
    }
    expect(editor).toMatch(/remembered\.kind !== "twoPart" \? \{ output: "print" as const \}/);
  });
});
