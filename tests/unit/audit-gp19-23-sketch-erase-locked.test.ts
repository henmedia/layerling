import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startMarker: string, endMarker: string) {
  const start = editorSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = editorSource.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return editorSource.slice(start, end);
}

describe("Audit gp19-23: eraseSketchMany keeps selection when locked outline refuses erase", () => {
  it("checks the return value of commitSketchProfile before clearing selection", () => {
    const block = sliceBetween("const eraseSketchMany = useCallback(", "const chooseSketchTool = useCallback(");
    expect(block).toMatch(/if \(!commitSketchProfile\([\s\S]*?\)\) return;/);
    const guardIndex = block.indexOf("if (!commitSketchProfile(");
    expect(block.indexOf("setSketchActivePointId(null);")).toBeGreaterThan(guardIndex);
    expect(block.indexOf("setSketchSelection(null);")).toBeGreaterThan(guardIndex);
  });
});
