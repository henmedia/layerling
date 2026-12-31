import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const readEditor = () => readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

describe("mode switch tool cleanup (Audit gp12-05)", () => {
  it("closes full-mode-only tools when simpleMode turns on and hides the outliner panel", () => {
    const src = readEditor();
    const effectStart = src.indexOf("// Switching into simple mode closes tools that simple mode hides");
    expect(effectStart).toBeGreaterThan(-1);
    const effectBlock = src.slice(effectStart, effectStart + 1800);
    for (const call of [
      "if (!simpleMode) return;",
      "closeSplit()",
      "setPaintTool(null)",
      "setMoldTool(null)",
      "setCableTool(null)",
      "setStencilBridgeTool(null)",
      "setDeleteFaceTool(null)",
      "setSimplifyToolId(null)",
      "setSurfaceTextureOpen(false)",
      "closeClearanceCheck()",
      "closeLayerCheck()",
    ]) {
      expect(effectBlock, call).toContain(call);
    }
    expect(src).toContain("{outlinerOpen && !simpleMode ? (");
  });

  it("closes active 3D tool sessions when switching the ribbon tab from 3D to Sketch", () => {
    const src = readEditor();
    const start = src.indexOf("onToolbarModeChange: (mode: ToolbarMode) => {");
    expect(start).toBeGreaterThan(-1);
    const block = src.slice(start, src.indexOf("onToggleOutliner:", start));
    for (const call of [
      "closeSplit()",
      "setPaintTool(null)",
      "invalidateCadModifierSession()",
      "setSurfaceTextureOpen(false)",
      "closeClearanceCheck()",
      "closeLayerCheck()",
    ]) {
      expect(block, call).toContain(call);
    }
  });
});
