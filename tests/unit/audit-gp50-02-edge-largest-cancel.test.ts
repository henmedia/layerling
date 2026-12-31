import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = fs.readFileSync(
  path.resolve("apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);
const panelSource = fs.readFileSync(
  path.resolve("apps/web/src/components/workplane/EdgeModifierPanel.tsx"),
  "utf8",
);

describe("audit gp50-02: edge tool largest-size search cancels cleanly on cancel, undo or new selection", () => {
  it("terminates and aborts an in-flight largest-size search inside invalidateCadModifierSession", () => {
    const start = editorSource.indexOf("const invalidateCadModifierSession = useCallback(");
    expect(start).toBeGreaterThan(0);
    const body = editorSource.slice(start, start + 1400);
    expect(body).toContain("edgeModifierRef.current?.searchingLargest === true");
    expect(body).toContain("largestEdgeSearchAbortRef.current");
    expect(body).toContain("largestAbort?.abort()");
  });

  it("passes an AbortController signal to the largest-size worker request and exits quietly when aborted", () => {
    const start = editorSource.indexOf("const findLargestEdgeAmount = useCallback(");
    expect(start).toBeGreaterThan(0);
    const body = editorSource.slice(start, start + 3500);
    expect(body).toContain("new AbortController()");
    expect(body).toContain("LARGEST_EDGE_AMOUNT_TIMEOUT_MS, controller.signal");
    expect(body).toContain("if (controller.signal.aborted) return;");
  });

  it("ignores viewport edge clicks while searchingLargest is active", () => {
    const start = editorSource.indexOf("const toggleModifierEdge = useCallback(");
    expect(start).toBeGreaterThan(0);
    const body = editorSource.slice(start, start + 400);
    expect(body).toContain("if (!current || current.busy || current.searchingLargest) return;");
  });

  it("ignores clicks on a face while searchingLargest is active, with picking faces switched on before", () => {
    const start = editorSource.indexOf("const pickModifierFaceEdges = useCallback(");
    expect(start).toBeGreaterThan(0);
    const body = editorSource.slice(start, start + 400);
    expect(body).toContain("current.busy || current.searchingLargest || !current.facePickMode) return;");
  });

  it("disables edge-selection and shape controls in EdgeModifierPanel while searchingLargest is active", () => {
    const quickStart = panelSource.indexOf('className="edge-modifier-quick-actions"');
    expect(quickStart).toBeGreaterThan(0);
    const quickBlock = panelSource.slice(quickStart, quickStart + 1800);
    expect(quickBlock).not.toContain("disabled={!prepared}");
    expect(quickBlock).toContain("disabled={!prepared || searchingLargest}");
  });
});
