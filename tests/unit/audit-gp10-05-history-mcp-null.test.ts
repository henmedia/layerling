import { describe, expect, it } from "vitest";
import { historyViewMcpCommand, type HistoryViewMcpContext } from "@/components/workplane/historyViewMcp";
import { editorHistoryEntry } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function makeContext(overrides: Partial<HistoryViewMcpContext> = {}): HistoryViewMcpContext {
  const entries = [
    editorHistoryEntry([], [], []),
    editorHistoryEntry([box()], [], []),
    editorHistoryEntry([box({ x: 15 })], [], []),
  ];
  return {
    entries: () => entries,
    current: () => 2,
    showing: () => null,
    openView: () => {},
    closeView: () => {},
    showState: () => {},
    goToState: () => false,
    busy: () => false,
    clearHistory: () => 0,
    deleteSteps: (indices) => indices.length,
    bringBack: () => [],
    openGroups: () => 0,
    summary: (shape) => shape.id,
    ...overrides,
  };
}

describe("historyViewMcp null parameter handling (audit gp10-05)", () => {
  it("treats index: null as omitted in set_history_view apply: true", () => {
    let appliedIndex: number | null = null;
    const entries = makeContext().entries();
    const answer = historyViewMcpCommand(
      "set_history_view",
      { apply: true, index: null },
      makeContext({
        showing: () => ({ index: 1, entry: entries[1], shapes: [box()] }),
        goToState: (index) => {
          appliedIndex = index;
          return true;
        },
      }),
    ) as { applied: boolean };
    expect(appliedIndex).toBe(1);
    expect(answer.applied).toBe(true);

    expect(() => historyViewMcpCommand("set_history_view", { apply: true, index: null }, makeContext())).toThrow(/Give `index`/);
  });

  it("treats open: null and index: null as omitted status query in set_history_view", () => {
    let opened = false;
    const answer = historyViewMcpCommand(
      "set_history_view",
      { open: null, index: null },
      makeContext({
        openView: () => {
          opened = true;
        },
      }),
    ) as { open: boolean; states: number };
    expect(opened).toBe(false);
    expect(answer.open).toBe(false);
    expect(answer.states).toBe(3);
  });

  it("treats index: null as omitted in restore_from_history", () => {
    expect(() => historyViewMcpCommand("restore_from_history", { index: null, ids: ["box-1"] }, makeContext())).toThrow(/Give the index/);
  });

  it("still applies an explicit valid index unchanged", () => {
    let appliedIndex: number | null = null;
    const answer = historyViewMcpCommand(
      "set_history_view",
      { apply: true, index: 1 },
      makeContext({
        goToState: (index) => {
          appliedIndex = index;
          return true;
        },
      }),
    ) as { applied: boolean };
    expect(appliedIndex).toBe(1);
    expect(answer.applied).toBe(true);
  });
});
