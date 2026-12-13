import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { noteAnchorWorld, notesAfterShapeChange } from "@/lib/noteAnchoring";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, z: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#d41721", x, z, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides };
}

describe("finishOpenGroup with one part left preserves held group notes", () => {
  it("re-anchors a held group note onto the remaining part when computed before commitOpenGroupTransition", () => {
    const a = box("a", 0, 0);
    const b = box("b", 30, 0, { hidden: true });
    const group = groupedShape([a, b])!;
    // Pin note on top of hidden part b so opening the group holds it on group.id.
    const note: WorkplaneNote = {
      id: "note-held",
      text: "Held on group",
      ...noteAnchorWorld(group, [0.4, 0.5, 0]),
      anchor: { shapeId: group.id, normalized: [0.4, 0.5, 0] },
    };
    const parts = restoreGroupedChildren(group);
    const [held] = notesAfterShapeChange([note], [group], parts, new Set([group.id]), true);
    expect(held.anchor?.shapeId).toBe(group.id);

    // User deletes part a and reveals part b, leaving only part b.
    const remaining: WorkplaneShape = { ...parts[1], hidden: false };
    const linked: WorkplaneShape = { ...remaining, moldPart: "core" };

    // 1. Pre-compute notesLeft against nextShapes with remaining omitted from previous.
    const notesLeft = notesAfterShapeChange([held], [], [linked], new Set());
    expect(notesLeft[0].anchor?.shapeId).toBe(linked.id);

    // 2. Subsequent commitShapes pass with regrouping=true keeps the re-anchored note intact.
    const afterCommit = notesAfterShapeChange(notesLeft, [remaining], [linked], new Set(), true);
    expect(afterCommit[0].anchor?.shapeId).toBe(linked.id);
    expect(afterCommit).toBe(notesLeft);
  });

  it("computes notesLeft before commitOpenGroupTransition and avoids a second commitNotes step in LayerlingEditor", () => {
    const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("const finishOpenGroup = useCallback");
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf("const groupPartsStepRefused", start);
    expect(end).toBeGreaterThan(start);
    const block = source.slice(start, end);
    const onePartBlock = block.slice(block.indexOf("if (parts.length < 2)"), block.indexOf("const sourceFingerprint"));

    const notesLeftPos = onePartBlock.indexOf("const notesLeft = notesAfterShapeChange(");
    const transitionPos = onePartBlock.indexOf("commitOpenGroupTransition(outer, nextShapes");
    const assignBeforeTransition = onePartBlock.indexOf("notesRef.current = notesLeft;");
    const elsePos = onePartBlock.indexOf("} else {");
    const commitNotesPos = onePartBlock.indexOf("commitNotes(notesLeft)");

    expect(notesLeftPos).toBeGreaterThan(-1);
    expect(transitionPos).toBeGreaterThan(notesLeftPos);
    expect(assignBeforeTransition).toBeGreaterThan(notesLeftPos);
    expect(assignBeforeTransition).toBeLessThan(transitionPos);
    // commitNotes only runs in the else branch (when commitOpenGroupTransition did not run).
    expect(commitNotesPos).toBeGreaterThan(elsePos);
  });
});
