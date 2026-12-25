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

describe("Edit of a stored fillet (gp35-27)", () => {
  it("leaves no size and no edges for the next body when it is called off before the edges are there", () => {
    const start = between("const startEdgeModifier = useCallback(", "invalidateCadModifierSession();");
    expect(start).toContain("edgeModifierPresetRef.current = null;");
    const effect = between("// The body is back after an \"Edit\" (#227)", "}, [edgeEditRound, selectedShape, startEdgeModifier]);");
    const started = effect.indexOf("startEdgeModifier(request.preset.kind");
    expect(started).toBeGreaterThan(-1);
    expect(effect.indexOf("edgeModifierPresetRef.current = request.preset;")).toBeGreaterThan(started);
  });
});
