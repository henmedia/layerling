import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(
  path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

describe("Audit gp47-02: cancelling tool work on unmount, close, and signal disposal", () => {
  it("aborts toolWorkAbortRef in the unmount cleanup alongside moldApplyAbortRef", () => {
    const marker = "moldApplyAbortRef.current?.abort();";
    const unmountIdx = editorSource.indexOf("sketchFillUpdateTimerRef.current.clear();");
    expect(unmountIdx).toBeGreaterThan(0);
    const cleanupBlock = editorSource.slice(unmountIdx, unmountIdx + 350);
    expect(cleanupBlock).toContain(marker);
    expect(cleanupBlock).toContain("toolWorkAbortRef.current?.abort()");
  });

  it("disposes every combineAbortSignals call in LayerlingEditor.tsx instead of leaking listeners on geometryAbortRef", () => {
    const bareSignalCalls = editorSource.match(/combineAbortSignals\([^)]*\)\.signal/g) ?? [];
    expect(bareSignalCalls).toEqual([]);
  });

  it("aborts shellCancelAbortRef when shellTool closes outside History view", () => {
    const idx = editorSource.indexOf("const shellToolKind = shellTool ? (shellTool.mode ?? \"hollow\") : null;");
    expect(idx).toBeGreaterThan(0);
    const block = editorSource.slice(idx, idx + 350);
    expect(block).toContain("shellCancelAbortRef.current?.abort()");
  });

  it("aborts deleteFaceCancelAbortRef when deleteFaceTool closes outside History view", () => {
    const idx = editorSource.indexOf("const cancelDeleteFaceTool = useCallback(");
    expect(idx).toBeGreaterThan(0);
    const block = editorSource.slice(idx, idx + 1500);
    expect(block).toContain("deleteFaceToolOpen");
    expect(block).toContain("deleteFaceCancelAbortRef.current?.abort()");
  });
});
