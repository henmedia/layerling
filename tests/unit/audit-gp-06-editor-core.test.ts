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
    expect(section("const commitShapes = useCallback(", 700)).toContain("dropPendingInteractionHistory();");
    expect(section("const dropPendingInteractionHistory", 400)).not.toContain("finalizeInteractionHistory");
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

  it("reads live refs in updateShape/updateShapesTogether and commits updateShapeBatch in one step", () => {
    const single = section("const updateShape = useCallback(", 2800);
    expect(single).toContain("applyPatch(shapesRef.current)");
    expect(single).toContain("commitShapes(next, selectedIdsRef.current)");

    const batch = section("const updateShapeBatch = useCallback(", 2400);
    expect(batch).toContain("if (!projectInteractionActiveRef.current) {");
    expect(batch).toContain("shapesWithPatchesInTurn(\n          shapesRef.current,");
    expect(batch).toContain("if (changed) commitShapes([...patchesById.keys()].reduce(withUChannelLidFollowing, next), selectedIdsRef.current);");

    const together = section("const updateShapesTogether = useCallback(", 2200);
    expect(together).toContain("applyPatches(shapesRef.current)");
    expect(together).toContain("commitShapes(next, selectedIdsRef.current, message)");
  });

  it("flushes autosave unconditionally on pagehide (not gated on visibilityState)", () => {
    const body = section("const saveOnHidden = () => {", 700);
    expect(body).toContain('document.addEventListener("visibilitychange", saveOnHidden);');
    expect(body).toContain('window.addEventListener("pagehide", saveNow);');
    expect(body).toContain('window.removeEventListener("pagehide", saveNow);');
  });

  it("uses historyKeyTarget in History View keyboard handling so End jumps to liveIndex", () => {
    const body = section("if (historyViewIndex !== null) {", 1200);
    expect(body).toContain("historyKeyTarget(event.key, historyViewIndex, Math.max(0, historyRef.current.length - 1), historyIndexRef.current)");
    expect(body).toContain("setHistoryViewIndex(target);");
  });
});
