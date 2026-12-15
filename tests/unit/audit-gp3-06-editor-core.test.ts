import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp3-06: editor core guards and autosave", () => {
  it("keeps pendingProjectShapesRef populated during the 180ms post-interaction sync window so pagehide/save-now flushes it", () => {
    const start = editorSource.indexOf("if (projectInteractionActive || !pendingProjectShapesRef.current)");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, start + 500);
    expect(block).toContain("syncProjectShapes(shapesRef.current)");
    expect(block).not.toContain("pendingProjectShapesRef.current = null;");

    const syncStart = editorSource.indexOf("const syncProjectShapes = useCallback(");
    expect(syncStart).toBeGreaterThan(-1);
    const syncBlock = editorSource.slice(syncStart, syncStart + 1200);
    expect(syncBlock).toContain("pendingProjectShapesRef.current = null;");
  });
});
