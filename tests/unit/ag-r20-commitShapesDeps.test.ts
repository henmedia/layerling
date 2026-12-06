import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Antigravity round 20: commitShapes reads the selection and the notes of the last render from refs instead of taking
 * them as dependencies, so a click that selects something no longer makes it anew - and with it the more than a
 * hundred callbacks and effects of the editor built on it. Read from the source: the editor is too large to mount here.
 */
const source = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)), "utf8");

function commitShapesDependencies() {
  const start = source.indexOf("const commitShapes = useCallback(");
  expect(start).toBeGreaterThan(0);
  const end = source.indexOf("\n  );", start);
  const body = source.slice(start, end);
  const deps = body.slice(body.lastIndexOf("["));
  return deps.replace(/[[\],\s]+/g, " ").trim().split(" ");
}

describe("commitShapes dependencies", () => {
  it("leaves out the selection and the notes", () => {
    const deps = commitShapesDependencies();
    expect(deps).not.toContain("selectedIds");
    expect(deps).not.toContain("notes");
  });

  it("takes the default selection and the notes compared from the last render", () => {
    expect(source).toContain("nextSelection: string | string[] | null = renderedSelectionRef.current");
    expect(source).toContain("if (nextNotes !== renderedNotesRef.current) setNotes(nextNotes);");
    expect(source).toMatch(/renderedSelectionRef\.current = selectedIds;/);
    expect(source).toMatch(/renderedNotesRef\.current = notes;/);
  });
});
