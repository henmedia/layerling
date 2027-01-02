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

describe("audit gp57-34: set_history_view with an index beyond the states", () => {
  it.each([[-1, 0], [0, 0], [1, 1], [5, 1]])("index %i shows state %i, as its description says", (index, state) => {
    let opened = false;
    let shown: number | null = null;
    const ctx = makeContext(() => { opened = true; }, (at) => { shown = at; });
    expect(historyViewMcpCommand("set_history_view", { index }, ctx)).toMatchObject({ open: true, index: state });
    expect(opened).toBe(true);
    expect(shown).toBe(state);
  });
});
