import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

function actionBlock(action: string): string {
  const marker = `if (command.action === "${action}")`;
  const start = editorSource.indexOf(marker);
  if (start < 0) throw new Error(`Missing handler for ${action}`);
  const next = editorSource.indexOf('\n      if (command.action === "', start + marker.length);
  return editorSource.slice(start, next > 0 ? next : start + 4000);
}

describe("audit gp5-14: MCP handler validation before side effects", () => {
  it("validates pinBase before mutating persisted printer play in printer_play", () => {
    const block = actionBlock("printer_play");
    const pinBaseCheck = block.indexOf('if (params.pinBase !== undefined && params.makeFitTest !== true) throw new Error("pinBase goes with makeFitTest");');
    const firstSetPlay = block.indexOf("setPrinterPlay(");
    expect(pinBaseCheck).toBeGreaterThan(-1);
    expect(firstSetPlay).toBeGreaterThan(-1);
    expect(pinBaseCheck).toBeLessThan(firstSetPlay);
  });

  it("validates requested object ids before mutating overhangAngle or overhangsVisible in show_overhangs", () => {
    const block = actionBlock("show_overhangs");
    const idsValidation = block.indexOf('const requestedIds = mcpObjectIds(params.ids ?? params.id, "ids", viewedShapes());');
    const workspaceUpdate = block.indexOf("updateProjectWorkspaceSettings(");
    const visibilityUpdate = block.indexOf("setOverhangsVisible(");
    expect(idsValidation).toBeGreaterThan(-1);
    expect(workspaceUpdate).toBeGreaterThan(-1);
    expect(visibilityUpdate).toBeGreaterThan(-1);
    expect(idsValidation).toBeLessThan(workspaceUpdate);
    expect(idsValidation).toBeLessThan(visibilityUpdate);
  });
});
