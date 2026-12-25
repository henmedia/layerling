import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
/** The source from `first` to the next `last` after it. */
const between = (first: string, last: string) => {
  const start = editor.indexOf(first);
  expect(start, first).toBeGreaterThan(-1);
  const end = editor.indexOf(last, start + first.length);
  expect(end, last).toBeGreaterThan(start);
  return editor.slice(start, end);
};

describe("a sketch or the History view opened while Edit looks for a fillet's edges (gp35-27)", () => {
  it("keeps the body and its notes as they are", () => {
    const edit = between("const editEdgeTreatment = useCallback(", "const sketchKeyRunRef = useRef");
    const sought = edit.indexOf("await resolveEditedEdgeIdsRef.current(");
    expect(sought).toBeGreaterThan(-1);
    const notes = edit.indexOf("notesRef.current = notesOnRebuiltBody(", sought);
    for (const guard of ["if (historyViewStateRef.current) {", "if (sketchActiveRef.current) return;"]) {
      expect(edit.indexOf(guard, sought), guard).toBeGreaterThan(sought);
      expect(edit.indexOf(guard, sought), guard).toBeLessThan(notes);
    }
  });
});
