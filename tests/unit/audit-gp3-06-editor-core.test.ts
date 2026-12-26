import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp3-06: editor core guards and autosave", () => {
  it("keeps pendingProjectShapesRef populated during the 180ms post-interaction sync window so pagehide/save-now flushes it", () => {
    const start = editorSource.indexOf("if (projectInteractionActive || !pendingProjectShapesRef.current)");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, start + 650);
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

  it("skips empty openGroupHistoryRef entries and prunes discarded/trimmed history steps", () => {
    const helperStart = editorSource.indexOf("const setOpenGroupHistoryFor = useCallback(");
    expect(helperStart).toBeGreaterThan(-1);
    const helperBlock = editorSource.slice(helperStart, helperStart + 500);
    expect(helperBlock).toContain("if (levels.length > 0) openGroupHistoryRef.current.set(fingerprint, levels);");
    expect(helperBlock).toContain("else openGroupHistoryRef.current.delete(fingerprint);");

    const appendStart = editorSource.indexOf("const appendHistoryEntry = useCallback(");
    expect(appendStart).toBeGreaterThan(-1);
    const appendBlock = editorSource.slice(appendStart, appendStart + 900);
    expect(appendBlock).toContain("setOpenGroupHistoryFor(entry.fingerprint, openGroupsRef.current);");
    expect(appendBlock).toContain("pruneOpenGroupHistory(result.entries);");
  });

  it("aborts follow-up UI/status when commitShapes is refused in removeEdgeTreatment, editEdgeTreatment, and setHullKeepHoles", () => {
    const removeStart = editorSource.indexOf("const removeEdgeTreatment = useCallback(");
    const editStart = editorSource.indexOf("const editEdgeTreatment = useCallback(");
    const hullStart = editorSource.indexOf("const setHullKeepHoles = useCallback(");
    expect(removeStart).toBeGreaterThan(-1);
    expect(editStart).toBeGreaterThan(-1);
    expect(hullStart).toBeGreaterThan(-1);
    const editEnd = editorSource.indexOf("const sketchKeyRunRef = useRef", editStart);
    expect(editEnd).toBeGreaterThan(editStart);
    const removeBlock = editorSource.slice(removeStart, editStart);
    const editBlock = editorSource.slice(editStart, editEnd);
    const hullEnd = editorSource.indexOf("const setBlendNow = useCallback(", hullStart);
    expect(hullEnd).toBeGreaterThan(hullStart);
    const hullBlock = editorSource.slice(hullStart, hullEnd);
    expect(removeBlock).toContain("if (historyViewStateRef.current)");
    expect(removeBlock).toContain("if (!commitShapes(");
    expect(editBlock).toContain("if (historyViewStateRef.current)");
    expect(editBlock).toContain("if (!commitShapes(");
    expect(hullBlock).toContain("if (!commitShapes(");
  });
});
