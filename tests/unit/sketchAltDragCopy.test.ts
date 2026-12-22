import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sketchAltDragCopies } from "@/lib/sketchSelection";

describe("Alt and a drag in the sketch (Discussion #2951)", () => {
  it("copies a selection of several parts by one of its lines and leaves bending to the other lines", () => {
    const several = { kind: "multiple" as const, pointIds: ["p1", "p2"], segmentIds: ["s1"] };
    expect(sketchAltDragCopies(several, "s1")).toBe(true);
    expect(sketchAltDragCopies(several, "s2")).toBe(false);
    expect(sketchAltDragCopies({ kind: "segment", id: "s1" }, "s1")).toBe(false);
    expect(sketchAltDragCopies(null, "s1")).toBe(false);
  });

  it("puts the copy where it was let go, not beside the original as Duplicate does", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain('insertSketchCopy(source, t("status.sketchDuplicated"), offset)');
    expect(editor).toContain("onDropCopy={dropSketchCopy}");
  });
});
