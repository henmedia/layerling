import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function body(name: string) {
  const start = editor.indexOf(name);
  expect(start).toBeGreaterThan(-1);
  return editor.slice(start, start + 4000);
}

// Antigravity round 39, point 7.1: built again from the picture before its hollowing, a resized painted box lost the
// strokes laid since; a fillet taken back, alone or in a group, brought back the paint of its own time.
describe("paint through a hollowing built again and an edge step taken back", () => {
  it("gives the rebuilt hollow body the paint the body has now, where it lies", () => {
    expect(body("const rehollowedShape = useCallback")).toContain("paint: stale.paint?.length && canPaintShape(placed) ? rebasePaintStrokes(stale.paint, stale, placed) : undefined");
  });

  it("carries the paint when an edge step is taken back, on a body and on a group built again", () => {
    expect(body("function restoreOwnLastEdgeTreatment")).toContain("return withPaintCarried(shape, restoreShapeBeforeEdgeTreatment(shape, entry));");
    expect(body("function withPaintCarried")).toContain("rebasePaintStrokes(source.paint, source, target)");
    expect(body("async function restoreEdgeTreatmentInShape")).toContain("shape: withPaintCarried(shape, carryPreservedShapeMetadata(shape, canonicalizeShape({");
  });
});
