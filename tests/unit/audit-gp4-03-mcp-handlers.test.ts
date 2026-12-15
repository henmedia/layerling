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

describe("audit gp4-03: LayerlingEditor MCP async guards and duplicate face read", () => {
  it("guards create_shape (kind sketch) against project changes during async extrusion", () => {
    const block = actionBlock("create_shape");
    const sketchStart = block.indexOf('if (kind === "sketch")');
    const sketchEnd = block.indexOf("} else if (asset)", sketchStart);
    const sketchBranch = block.slice(sketchStart, sketchEnd);
    const awaitAt = sketchBranch.indexOf("await cadShapeFromSketchProfile(");
    const checkAt = sketchBranch.indexOf("projectInfoRef.current.projectId !== sourceProjectId");
    expect(sketchBranch).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(awaitAt).toBeGreaterThan(-1);
    expect(checkAt).toBeGreaterThan(awaitAt);
  });

  it("guards add_font useOnSelection against project or lock changes during async font loading", () => {
    const block = actionBlock("add_font");
    const awaitAt = block.indexOf("await addCustomFontFile(");
    const projectCheckAt = block.indexOf("projectInfoRef.current.projectId !== sourceProjectId");
    const applyAt = block.indexOf("applyCustomFontToSelection(typeface.id)");
    expect(block).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(awaitAt).toBeGreaterThan(-1);
    expect(projectCheckAt).toBeGreaterThan(awaitAt);
    expect(applyAt).toBeGreaterThan(projectCheckAt);
    const afterAwait = block.slice(awaitAt, applyAt);
    expect(afterAwait).toContain("bodyLocked(shape)");
  });

  it("reads target face triangles once in thread_insert instead of calling faceReadPositionsOffThread twice", () => {
    const block = actionBlock("thread_insert");
    const calls = block.match(/faceReadPositionsOffThread\(/g) ?? [];
    expect(calls).toHaveLength(1);
    expect(block).toContain("const triangles = await faceReadPositionsOffThread(");
    expect(block).toContain("readHolePatternFace(triangles,");
  });
});
