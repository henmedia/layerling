import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp35-80: edge feature history revert and edit work in the 3D tab under an open sketch", () => {
  it("removeEdgeTreatment and editEdgeTreatment check sketchOnScreenRef instead of sketchActiveRef", () => {
    const src = editorSource();
    const remove = sliceBetween(src, "const removeEdgeTreatment = useCallback(", "const editEdgeTreatment = useCallback(");
    const edit = sliceBetween(src, "const editEdgeTreatment = useCallback(", "const sketchKeyRunRef = useRef");

    expect(remove).not.toContain("sketchActiveRef.current");
    expect(remove).toContain("if (sketchOnScreenRef.current) return;");

    expect(edit).not.toContain("sketchActiveRef.current");
    expect(edit).toContain("if (sketchOnScreenRef.current) return;");
    // If the user switched back to the Sketch tab while edges were being matched, the persistent preparing notice is cleared too.
    const sought = edit.indexOf("await resolveEditedEdgeIdsRef.current(");
    expect(sought).toBeGreaterThan(-1);
    const afterMatch = edit.slice(sought, edit.indexOf("notesRef.current = notesOnRebuiltBody(", sought));
    expect(afterMatch).toContain("if (sketchOnScreenRef.current) {");
    expect(afterMatch).toContain('setNotice("");');
  });
});
