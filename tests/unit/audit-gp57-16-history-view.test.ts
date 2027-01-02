import { describe, expect, it } from "vitest";
import { historyViewMcpCommand, type HistoryViewMcpContext } from "@/components/workplane/historyViewMcp";
import { editorHistoryEntry } from "@/lib/editorHistory";

function makeContext(onOpen: () => void, onShow: (index: number) => void): HistoryViewMcpContext {
  const entries = [editorHistoryEntry([], [], []), editorHistoryEntry([], [], [])];
  return {
    entries: () => entries,
    current: () => 1,
    showing: () => null,
    openView: onOpen,
    closeView: () => {},
    showState: onShow,
    goToState: () => false,
    busy: () => false,
    clearHistory: () => 0,
    deleteSteps: () => 0,
    bringBack: () => [],
    openGroups: () => 0,
    summary: (shape) => shape.id,
  };
}

describe("audit gp57-16: set_history_view out-of-range index", () => {
  it("refuses out-of-range index before opening the History view", () => {
    let opened = false;
    let shown: number | null = null;
    const ctx = makeContext(() => { opened = true; }, (index) => { shown = index; });

    expect(() => historyViewMcpCommand("set_history_view", { open: true, index: -1 }, ctx)).toThrow("There is no state -1; the history has states 0 to 1");
    expect(() => historyViewMcpCommand("set_history_view", { index: 5 }, ctx)).toThrow("There is no state 5; the history has states 0 to 1");
    expect(opened).toBe(false);
    expect(shown).toBeNull();

    const answer = historyViewMcpCommand("set_history_view", { open: true, index: 0 }, ctx) as { open: boolean; index: number };
    expect(opened).toBe(true);
    expect(shown).toBe(0);
    expect(answer).toMatchObject({ open: true, index: 0 });
  });
});
