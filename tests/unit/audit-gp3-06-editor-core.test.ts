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

  it("checks holdsShapeLock in updateShape and updateShapeBatch to match updateShapesTogether", () => {
    const updateStart = editorSource.indexOf("const updateShape = useCallback(");
    const batchStart = editorSource.indexOf("const updateShapeBatch = useCallback(");
    expect(updateStart).toBeGreaterThan(-1);
    expect(batchStart).toBeGreaterThan(-1);
    const updateBlock = editorSource.slice(updateStart, updateStart + 900);
    const batchBlock = editorSource.slice(batchStart, batchStart + 1200);
    expect(updateBlock).toContain("holdsShapeLock(patchTarget) && !patchFitsShapeLock(patch)");
    expect(updateBlock).toContain("bodyLockRefusalMessage([patchTarget])");
    expect(batchBlock).toContain("holdsShapeLock(patchTarget) && !patchFitsShapeLock(patch)");
    expect(batchBlock).toContain("bodyLockRefusalMessage([patchTarget])");
  });
});
