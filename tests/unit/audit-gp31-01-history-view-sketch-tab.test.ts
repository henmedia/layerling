import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

describe("opening History view from Sketch tab / memory bar (Audit gp31-01)", () => {
  it("switches to the 3D tab so HistoryViewOverlay mounts instead of locking the Sketch tab", () => {
    const start = editor.indexOf("const openHistoryView = useCallback(");
    expect(start).toBeGreaterThan(0);
    const end = editor.indexOf("openHistoryStepListRef.current =", start);
    expect(end).toBeGreaterThan(start);
    const body = editor.slice(start, end);
    expect(body).toContain('setToolbarMode("geometry");');
    expect(body.indexOf('setToolbarMode("geometry");')).toBeLessThan(body.indexOf("setHistoryViewIndex(historyIndexRef.current);"));
  });

  it("only persists the step-list request when openHistoryView succeeds", () => {
    const anchor = editor.indexOf("openHistoryStepListRef.current =");
    expect(anchor).toBeGreaterThan(0);
    const block = editor.slice(anchor, anchor + 160);
    expect(block).toContain("if (openHistoryView()) requestHistoryStepList();");
  });
});
