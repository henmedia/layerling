import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("MateFacesPanel closes on Undo/Redo/History jump (Audit gp21-07)", () => {
  it("clears mateTool inside applyHistoryIndex so stale face picks and point-to-point pivots do not survive undo", () => {
    const start = editorSource.indexOf("const applyHistoryIndex = useCallback(");
    const end = editorSource.indexOf("const undo = useCallback(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = editorSource.slice(start, end);
    expect(body).toContain("setMateTool(null)");
  });

  it("closes mateTool when a picked target body is removed or hidden", () => {
    const start = editorSource.indexOf("// The tool belongs to the body it was started for.");
    const end = editorSource.indexOf("// The thread insert tool", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = editorSource.slice(start, end);
    expect(body).toContain("mateTool.target");
    expect(body).toContain("liveTarget");
  });
});
