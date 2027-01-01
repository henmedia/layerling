import { describe, expect, it } from "vitest";
import { historyViewMcpCommand, type HistoryViewMcpContext } from "@/components/workplane/historyViewMcp";
import { editorHistoryEntry } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, locked: false, hidden: false, ...extra });

describe("restore_from_history", () => {
  const restore = (params: Record<string, unknown>) => {
    const entries = [editorHistoryEntry([], [], []), editorHistoryEntry([box("a"), box("g", { groupedShapes: [box("in")] })], [], [])];
    return historyViewMcpCommand("restore_from_history", params, { entries: () => entries, current: () => 1, busy: () => false, bringBack: (_index: number, ids: string[]) => ids.filter((id) => ["a", "in"].includes(id)).map((id) => box(id)), summary: (shape: WorkplaneShape) => shape.id } as unknown as HistoryViewMcpContext) as Record<string, unknown>;
  };

  it("brings back what the state holds and names the rest", () => {
    expect(restore({ index: 1.4, ids: ["a", 123, "missing", "in"] })).toMatchObject({
      broughtBack: ["a", "in"], notFound: [123, "missing"], note: "Not every number could be used as given: index 1.4 became 1. State 1 holds no object with these ids: 123, missing.",
    });
    expect(restore({ index: 1, ids: ["a", "in"] })).toEqual({ broughtBack: ["a", "in"], states: 2, current: 1 });
  });
});
