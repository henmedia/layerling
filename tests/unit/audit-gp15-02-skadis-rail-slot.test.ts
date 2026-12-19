import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { skadisRailSlotSetting } from "@/lib/skadisGeometry";

describe("Audit gp15-02: MCP update_object clears skadisRailSlot when changing skadisPart away from rail", () => {
  it("clears target.skadisRailSlot in update_object when skadisPart changes away from rail without passing skadisRailSlot", () => {
    const editorPath = path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx");
    const source = readFileSync(editorPath, "utf8");
    const anchor = 'if (target.kind === "skadis" && params.skadisRailSlot !== undefined) patch.skadisRailSlot = skadisRailSlotSetting(params.skadisRailSlot, patch.skadisPart ?? target.skadisPart);';
    const index = source.indexOf(anchor);
    expect(index).toBeGreaterThan(-1);
    const window = source.slice(index, index + 450);
    // When skadisPart changes away from "rail" without params.skadisRailSlot, patch.skadisRailSlot must be cleared to undefined.
    expect(window).toMatch(/target\.skadisRailSlot\s*!==\s*undefined[\s\S]*?!==\s*"rail"[\s\S]*?patch\.skadisRailSlot\s*=\s*undefined/);
    // Sanity check: skadisRailSlotSetting still keeps "octagon" on rail and clears it on other parts.
    expect(skadisRailSlotSetting("octagon", "rail")).toBe("octagon");
    expect(skadisRailSlotSetting("octagon", "bin")).toBeUndefined();
  });
});
