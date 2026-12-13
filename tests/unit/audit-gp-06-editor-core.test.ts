import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function section(anchor: string, length = 2600) {
  const start = editor.indexOf(anchor);
  expect(start).toBeGreaterThan(-1);
  return editor.slice(start, start + length);
}

describe("audit gp-06: editor core history and guards", () => {
  it("flushes pending interaction history before commits, undo/redo, jump, and history view", () => {
    expect(section("const flushPendingInteractionHistory", 400)).toContain("finalizeInteractionHistory();");
    expect(section("const commitShapes = useCallback(", 700)).toContain("flushPendingInteractionHistory();");
    expect(section("const undo = useCallback(", 700)).toContain("flushPendingInteractionHistory();");
    expect(section("const redo = useCallback(", 700)).toContain("flushPendingInteractionHistory();");
    expect(section("const goToHistoryState = useCallback(", 700)).toContain("flushPendingInteractionHistory();");
    expect(section("const openHistoryView = useCallback(", 800)).toContain("flushPendingInteractionHistory();");
  });

  it("refuses undo and redo while History View is active", () => {
    expect(section("const undo = useCallback(", 350)).toContain("if (historyViewStateRef.current)");
    expect(section("const redo = useCallback(", 350)).toContain("if (historyViewStateRef.current)");
  });

  it("preserves timestamp and plateChange when replaceRebuiltShape replaces the current history entry", () => {
    const body = section("const replaceRebuiltShape = useCallback(", 2200);
    expect(body).toContain("withHistoryPlateChange(");
    expect(body).toContain("existing.at");
    expect(body).toContain("existing.plateChange");
  });

  it("measures freed history bytes on the entries actually removed in deleteHistorySteps", () => {
    const body = section("const deleteHistorySteps = useCallback(", 900);
    expect(body).toContain("historyFreedBytes(before, going.removed)");
    expect(body).not.toContain("historyFreedBytes(before, indices)");
  });
});
