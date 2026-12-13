import { describe, expect, it } from "vitest";
import { toggleSelectionHidden } from "@/lib/objectListSelection";

describe("Audit gp-20: hiding selected objects deselects them", () => {
  it("hides visible selected objects and clears them from selection", () => {
    const shapes = [
      { id: "a", hidden: false },
      { id: "b", hidden: false },
      { id: "c", hidden: false },
    ];
    const result = toggleSelectionHidden(shapes, ["a", "b"]);
    expect(result.hidden).toBe(true);
    expect(result.shapes.map((s) => [s.id, s.hidden])).toEqual([
      ["a", true],
      ["b", true],
      ["c", false],
    ]);
    expect(result.selectedIds).toEqual([]);
  });

  it("hides and deselects mixed visible+hidden selection", () => {
    const shapes = [
      { id: "a", hidden: false },
      { id: "b", hidden: true },
    ];
    const result = toggleSelectionHidden(shapes, ["a", "b"]);
    expect(result.hidden).toBe(true);
    expect(result.shapes.every((s) => s.hidden)).toBe(true);
    expect(result.selectedIds).toEqual([]);
  });

  it("shows already-hidden objects selected via object list and keeps selection", () => {
    const shapes = [
      { id: "a", hidden: true },
      { id: "b", hidden: true },
    ];
    const result = toggleSelectionHidden(shapes, ["a"]);
    expect(result.hidden).toBe(false);
    expect(result.shapes.map((s) => [s.id, s.hidden])).toEqual([
      ["a", false],
      ["b", true],
    ]);
    expect(result.selectedIds).toEqual(["a"]);
  });
});
