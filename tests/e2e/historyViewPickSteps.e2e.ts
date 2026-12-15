// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { HistoryViewOverlay } from "@/components/workplane/HistoryViewOverlay";
import { useHistoryViewPicking } from "@/components/workplane/useHistoryViewPicking";
import { editorHistoryEntry, historyStateAt } from "@/lib/editorHistory";
import { objectStepTouch } from "@/lib/historyObjectSteps";
import { describeHistoryStep, historyStepsAround } from "@/lib/historyStepDescription";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollIntoView ??= () => {};
  window.localStorage.clear();
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  setLanguage("en");
  window.localStorage.clear();
});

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


const entries = [
  editorHistoryEntry([], [], []),
  editorHistoryEntry([box()], [], []),
  editorHistoryEntry([box({ x: 15 })], [], []),
  editorHistoryEntry([box({ x: 30 })], [], []),
  editorHistoryEntry([box({ x: 45 })], [], []),
  editorHistoryEntry([box({ x: 60 })], [], []),
  editorHistoryEntry([box({ x: 75 })], [], []),
];

let deleted: number[][] = [];

function Harness() {
  const [index, setIndex] = useState(6);
  const around = historyStepsAround(entries, index);
  return createElement(HistoryViewOverlay, {
    index,
    count: entries.length,
    liveIndex: 6,
    objectCount: entries[index].shapes.length,
    lastStep: around.last,
    nextStep: around.next,
    describeStep: (state: number) => describeHistoryStep(entries[state - 1], entries[state]),
    creating: false,
    canCreateProject: true,
    pickedCount: 0,
    pickedIds: [],
    objectTouch: () => null,
    onBringBack: () => {},
    openGroups: [],
    canOpenGroup: false,
    onOpenGroup: () => {},
    onBackOut: () => {},
    onIndexChange: setIndex,
    onGoToState: () => {},
    onExport: () => {},
    onCreateProject: () => {},
    onDeleteHistory: () => {},
    entries,
    onDeleteSteps: (indices: number[]) => deleted.push(indices),
    onClose: () => {},
  });
}

function render() {
  deleted = [];
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(createElement(Harness)));
  return container;
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const click = (element: HTMLElement | null, init: MouseEventInit = {}) => act(() => element!.dispatchEvent(new MouseEvent("click", { bubbles: true, ...init })));
const ticks = () => [...document.querySelectorAll<HTMLInputElement>('[data-testid="history-view-step-pick"]')];
// The list runs from the newest step down: row 0 is state 6 (the one the design stands at), row 6 state 0.
const tick = (state: number, init: MouseEventInit = {}) => click(ticks()[6 - state], init);
const ticked = () => ticks().map((box, row) => (box.checked ? 6 - row : -1)).filter((state) => state >= 0).sort((a, b) => a - b);

describe("History view: delete several steps at once (Discussion #2750)", () => {
  it("ticks single steps, a Shift range and takes a tick off again; the step the design stands at has none", () => {
    render();
    click(byTestId("history-view-list-toggle"));
    expect(ticks()[0].disabled).toBe(true);
    expect((byTestId("history-view-delete-selected") as HTMLButtonElement).disabled).toBe(true);
    tick(4);
    expect(ticked()).toEqual([4]);
    tick(2, { shiftKey: true });
    expect(ticked()).toEqual([2, 3, 4]);
    tick(3);
    expect(ticked()).toEqual([2, 4]);
    expect(byTestId("history-view-delete-selected")?.textContent).toContain("(2)");
  });

  it("a Ctrl click on a row ticks it instead of showing it, and a Shift click ticks the range", () => {
    render();
    click(byTestId("history-view-list-toggle"));
    const rows = [...document.querySelectorAll<HTMLElement>('[data-testid="history-view-list"] li > button.history-view-list-main')];
    click(rows[6 - 1], { ctrlKey: true });
    expect(ticked()).toEqual([1]);
    click(rows[6 - 3], { shiftKey: true });
    expect(ticked()).toEqual([1, 2, 3]);
    // Nothing was shown by those clicks: the row of the live state still is the current one.
    expect(rows[0].getAttribute("aria-current")).toBe("step");
  });

  it("Delete selected asks first and then hands exactly the ticked steps on", () => {
    render();
    click(byTestId("history-view-list-toggle"));
    tick(1);
    tick(3);
    click(byTestId("history-view-delete-selected"));
    expect(byTestId("history-view-confirm-steps")?.textContent).toContain("2 steps");
    expect(deleted).toEqual([]);
    click(byTestId("history-view-confirm-steps-delete"));
    expect(deleted).toEqual([[1, 3]]);
  });

  it("changing the ticks withdraws the open question, so it never deletes steps no longer ticked (Antigravity round 1)", () => {
    render();
    click(byTestId("history-view-list-toggle"));
    tick(1);
    tick(3);
    click(byTestId("history-view-delete-selected"));
    expect(byTestId("history-view-confirm-steps")).not.toBeNull();
    tick(3);
    expect(byTestId("history-view-confirm-steps")).toBeNull();
    expect(deleted).toEqual([]);
  });
});
