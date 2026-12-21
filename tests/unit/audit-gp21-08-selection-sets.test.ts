import { describe, expect, it } from "vitest";
import { selectionSetCounts, selectionSetIds } from "@/lib/selectionSets";

describe("Audit gp21-08: selectionSets bore id matching", () => {
  it("does not match the parent body when a selection set contains only a bore hole", () => {
    const shapes = [
      { id: "box-1" },
      { id: "box-1-bore-abc" },
      { id: "box-1-ungroup-xyz" },
    ];
    const set = { name: "Bore only", ids: ["box-1-bore-abc"] };

    expect(selectionSetIds(set, shapes)).toEqual(["box-1-bore-abc"]);
    expect(selectionSetCounts([set], shapes)).toEqual([1]);
  });

  it("returns empty when a saved bore hole is gone even if the parent body remains", () => {
    const shapes = [{ id: "box-1" }, { id: "box-1-ungroup-xyz" }];
    const set = { name: "Removed bore", ids: ["box-1-bore-abc"] };

    expect(selectionSetIds(set, shapes)).toEqual([]);
    expect(selectionSetCounts([set], shapes)).toEqual([0]);
  });

  it("still matches ungrouped bodies by base id while excluding bore holes", () => {
    const shapes = [
      { id: "box-1-ungroup-xyz" },
      { id: "box-1-bore-abc" },
      { id: "cyl-2" },
    ];
    const set = { name: "Body", ids: ["box-1", "cyl-2"] };

    expect(selectionSetIds(set, shapes)).toEqual(["box-1-ungroup-xyz", "cyl-2"]);
    expect(selectionSetCounts([set], shapes)).toEqual([2]);
  });
});
