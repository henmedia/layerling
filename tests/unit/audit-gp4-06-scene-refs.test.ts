import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp4-06: scene-retaining refs", () => {
  it("clears keyRunRef on non-key-run commits, note commits, and deleteHistorySteps so deleted scenes can be freed", () => {
    const commitStart = editorSource.indexOf("const commitShapes = useCallback(");
    expect(commitStart).toBeGreaterThan(-1);
    const commitBlock = editorSource.slice(commitStart, editorSource.indexOf("const refusePlateChangeInOpenGroup", commitStart));
    expect(commitBlock).toContain("else if (changed) {\n        // Any other step breaks the key run; keeping the old entry would pin its whole scene in memory.\n        keyRunRef.current = null;\n      }");

    const notesStart = editorSource.indexOf("const commitNotes = useCallback(");
    expect(notesStart).toBeGreaterThan(-1);
    const notesBlock = editorSource.slice(notesStart, editorSource.indexOf("const revealNotes = useCallback(", notesStart));
    expect(notesBlock).toContain("if (changed) keyRunRef.current = null;");

    const delStart = editorSource.indexOf("const deleteHistorySteps = useCallback(");
    expect(delStart).toBeGreaterThan(-1);
    const delBlock = editorSource.slice(delStart, editorSource.indexOf("const openMcpProjectFile = useCallback(", delStart));
    expect(delBlock).toContain("keyRunRef.current = null;");
  });

  it("drops sectionMeshCacheRef when shapes or historyViewState change so stale scenes and exported meshes can be freed", () => {
    const start = editorSource.indexOf("const sectionMeshCacheRef = useRef<");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("const sectionMeshes = useCallback(", start));
    expect(block).toContain("sectionMeshCacheRef.current.shapes !== shapesNow");
    expect(block).toContain("sectionMeshCacheRef.current = null;");
  });

  it("holds snapshotSourceRef weakly so replaced scenes can be freed between automatic backups", () => {
    const start = editorSource.indexOf("const snapshotSourceRef = useRef<");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("const pickProjectFile = useCallback(", start));
    expect(block).toContain("new WeakRef(value)");
    expect(block).toContain("derefOrValue(previous.shapes) === source.shapes");
    expect(block).toContain("snapshotSourceRef.current = weakSource;");
    expect(block).toContain("snapshotSourceRef.current = null;");
  });

  it("holds freshEmptyNoteRef history entry weakly in useEditorNotes so dropped history scenes can be freed", () => {
    const notesSource = readFileSync(path.resolve("apps/web/src/lib/useEditorNotes.ts"), "utf8");
    expect(notesSource).toContain("new WeakRef(entry)");
    expect(notesSource).toContain("stored instanceof WeakRef ? stored.deref() === live : stored === live");
    expect(notesSource).toContain("freshEmptyNoteRef.current = { id: created.id, entry: weakEntry(");
  });
});
