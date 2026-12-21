import { describe, expect, it } from "vitest";
import { historyFreedBytes } from "@/lib/historyStepSizes";
import type { EditorHistoryEntry } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";

function entryWithBrep(id: string, brep: string, x = 0): EditorHistoryEntry {
  return {
    shapes: [
      {
        id,
        kind: "box",
        name: id,
        x,
        z: 0,
        elevation: 0,
        width: 20,
        depth: 20,
        height: 20,
        size: 20,
        color: "#4dabf7",
        cadBrep: brep,
      } as unknown as WorkplaneShape,
    ],
    recordedAt: 1700000000000,
  };
}

describe("Audit gp5-17: historyFreedBytes exactness with shared and unique resources", () => {
  it("counts shared resources only when every step referencing them is chosen", () => {
    const shared = "SHARED_BREP_" + "a".repeat(2000);
    const unique = "UNIQUE_BREP_" + "b".repeat(3000);
    const entries = [
      entryWithBrep("s0", shared, 0),
      entryWithBrep("s1", shared, 5),
      entryWithBrep("s2", unique, 10),
    ];

    const only0 = historyFreedBytes(entries, [0]);
    const only1 = historyFreedBytes(entries, [1]);
    const both01 = historyFreedBytes(entries, [0, 1]);
    const only2 = historyFreedBytes(entries, [2]);

    // Deleting step 0 or step 1 alone does not free `shared`; deleting both frees `shared`.
    expect(both01).toBeGreaterThan(only0 + only1);
    expect(both01 - (only0 + only1)).toBeGreaterThanOrEqual(shared.length * 2);
    // Deleting step 2 alone frees `unique`.
    expect(only2).toBeGreaterThanOrEqual(unique.length * 2);
    // Duplicate and out-of-range indices are ignored.
    expect(historyFreedBytes(entries, [2, 2, -1, 99])).toBe(only2);
    expect(historyFreedBytes(entries, [])).toBe(0);
  });
});
