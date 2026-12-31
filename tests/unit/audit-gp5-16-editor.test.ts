import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const toolInsertSource = readFileSync(path.resolve("apps/web/src/lib/editorToolInsert.ts"), "utf8");

describe("audit gp5-16: editor tool handlers", () => {
  it("re-checks sketchActiveRef and projectId after await in sketchFromSection, sketchFromFace, and sketchFromOutline", () => {
    const sectionStart = editorSource.indexOf("const sketchFromSection = useCallback(");
    const faceStart = editorSource.indexOf("const sketchFromFace = useCallback(");
    const outlineStart = editorSource.indexOf("const sketchFromOutline = useCallback(");
    expect(sectionStart).toBeGreaterThan(-1);
    expect(faceStart).toBeGreaterThan(sectionStart);
    expect(outlineStart).toBeGreaterThan(faceStart);

    const sectionBlock = editorSource.slice(sectionStart, editorSource.indexOf("const faceSketchAt = useCallback(", sectionStart));
    const faceBlock = editorSource.slice(faceStart, editorSource.indexOf("const outlineSketchAt = useCallback(", faceStart));
    const outlineBlock = editorSource.slice(outlineStart, editorSource.indexOf("const importFilesRef = useRef", outlineStart));

    for (const [name, block, awaitToken] of [
      ["sketchFromSection", sectionBlock, "await sectionSketchAt("],
      ["sketchFromFace", faceBlock, "await faceSketchAt("],
      ["sketchFromOutline", outlineBlock, "await outlineSketchAt("],
    ] as const) {
      const afterAwait = block.slice(block.indexOf(awaitToken));
      expect(afterAwait, `${name} should check projectId after await`).toContain("projectInfoRef.current.projectId !== sourceProjectId");
      expect(afterAwait, `${name} should check sketchActiveRef after await`).toContain("sketchActiveRef.current");
    }
  });

  it("checks tab identity/lock and historyView after await in fixKeyringTab and clears sticky notice when !free", () => {
    const start = editorSource.indexOf("const fixKeyringTab = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("const exitIntersectPreview = useCallback(", start));
    expect(block).toContain("const tabNow = shapesRef.current.find((shape) => shape.id === tab.id);");
    expect(block).toContain("tabNow !== tab");
    expect(block).toContain("historyViewStateRef.current");
    const freeBranch = block.slice(block.indexOf("const free = iconFreeKeyring("));
    expect(freeBranch).toContain("if (!free) {");
    expect(freeBranch).toContain('setNotice("")');
  });

  it("re-checks locked gold fill (surfaceFillOf) after await in makeSurfaceTexture", () => {
    const start = editorSource.indexOf("const makeSurfaceTexture = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("const textureSelectedSurface = useCallback(", start));
    const afterAwait = block.slice(block.indexOf("if (projectInfoRef.current.projectId !== sourceProjectId || historyJumpRef.current !== sourceHistoryJump) return dropped();"));
    expect(afterAwait).toContain("shape.surfaceFillOf === current.id && bodyLocked(shape)");
  });

  it("passes an AbortSignal to toolInsertShape and aborts it when toolInsertPanelOpen closes", () => {
    const start = editorSource.indexOf("const toolInsertCreateRunRef = useRef(0);");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("const regenerateSelectedQrCode = useCallback(", start));
    expect(block).toContain("toolInsertAbortRef");
    expect(block).toContain("toolInsertAbortRef.current?.abort()");
    expect(block).toContain("controller.signal");
    expect(toolInsertSource).toContain("if (signal?.aborted)");
  });

  it("stores and aborts pickThreadInsertFace's AbortController instead of a throwaway controller", () => {
    const closeStart = editorSource.indexOf("const closeThreadInsert = useCallback(");
    const pickStart = editorSource.indexOf("const pickThreadInsertFace = useCallback(");
    expect(closeStart).toBeGreaterThan(-1);
    expect(pickStart).toBeGreaterThan(closeStart);
    const closeBlock = editorSource.slice(closeStart, editorSource.indexOf("const nextThreadInsertSpot = useCallback(", closeStart));
    const pickBlock = editorSource.slice(pickStart, editorSource.indexOf("const magnetPartnerKey =", pickStart));
    expect(closeBlock).toContain("threadInsertPickAbortRef.current?.abort()");
    expect(pickBlock).not.toContain("new AbortController().signal");
    expect(pickBlock).toContain("threadInsertPickAbortRef.current?.abort()");
    expect(pickBlock).toContain("threadInsertPickAbortRef.current = pickAbort;");
  });

  it("no longer counts a thread-insert read once the tool is closed in whatever way", () => {
    const start = editorSource.indexOf("const threadInsertOpen = threadInsertTool !== null;");
    const block = editorSource.slice(start, editorSource.indexOf("}, [threadInsertOpen]);", start));
    expect(block).toContain("threadInsertRunRef.current += 1;");
  });
});
