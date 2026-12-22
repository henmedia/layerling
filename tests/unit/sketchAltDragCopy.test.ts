import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appendSketchClipboard, copySketchSelection, pasteSketchClipboard } from "@/lib/sketchClipboard";
import { sketchAltDragCopies } from "@/lib/sketchSelection";
import type { SketchProfile } from "@/types/layerling";

describe("Alt and a drag in the sketch (Discussion #2951)", () => {
  it("copies a selection of several parts by one of its lines and leaves bending to the other lines", () => {
    const several = { kind: "multiple" as const, pointIds: ["p1", "p2"], segmentIds: ["s1"] };
    expect(sketchAltDragCopies(several, "s1")).toBe(true);
    expect(sketchAltDragCopies(several, "s2")).toBe(false);
    expect(sketchAltDragCopies({ kind: "segment", id: "s1" }, "s1")).toBe(false);
    expect(sketchAltDragCopies(null, "s1")).toBe(false);
  });

  it("previews the copy without splitting the lines it crosses, and splits them when it is dropped", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: -10, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 30, z: -10 }, { id: "d", x: 30, z: 10 }],
      segments: [{ id: "s1", startId: "a", endId: "b" }, { id: "s2", startId: "c", endId: "d" }],
    };
    const copy = copySketchSelection(profile, { kind: "multiple", pointIds: ["a", "b"], segmentIds: ["s1"] })!;
    let count = 0;
    const id = (prefix: string) => `${prefix}-${count++}`;
    // Moved by 30 mm the copy crosses the upright line.
    expect(appendSketchClipboard(profile, copy, { x: 30, z: 0 }, id).profile.segments).toHaveLength(3);
    expect(pasteSketchClipboard(profile, copy, { x: 30, z: 0 }, id).profile.segments).toHaveLength(5);
  });

  it("puts the copy where it was let go, not beside the original as Duplicate does", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain('insertSketchCopy(source, t("status.sketchDuplicated"), offset)');
    expect(editor).toContain("onDropCopy={dropSketchCopy}");
  });
});
