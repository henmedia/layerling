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

/**
 * The list of the History view shows only the steps of the picked objects, and says what each did to them:
 * moved, changed, made or deleted (Discussion #2349).
 */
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

const lid = (overrides: Partial<WorkplaneShape> = {}) => box({ id: "lid", name: "Lid", ...overrides });

// 0 start, 1 box made, 2 box moved, 3 lid made, 4 lid recoloured, 5 box recoloured, 6 lid moved.
const entries = [
  editorHistoryEntry([], [], []),
  editorHistoryEntry([box()], [], []),
  editorHistoryEntry([box({ x: 15 })], [], []),
  editorHistoryEntry([box({ x: 15 }), lid()], [], []),
  editorHistoryEntry([box({ x: 15 }), lid({ color: "#00aa00" })], [], []),
  editorHistoryEntry([box({ x: 15, color: "#0000cc" }), lid({ color: "#00aa00" })], [], []),
  editorHistoryEntry([box({ x: 15, color: "#0000cc" }), lid({ color: "#00aa00", x: 40 })], [], []),
];

function Harness({ picked }: { picked: string[] }) {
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
    pickedCount: picked.length,
    pickedIds: picked,
    objectTouch: (state: number) => objectStepTouch(entries[state - 1], entries[state], picked),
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
    onDeleteSteps: () => {},
    onClose: () => {},
  });
}

function render(picked: string[]) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(createElement(Harness, { picked })));
  return container;
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const click = (element: HTMLElement | null) => act(() => element!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const numbers = () => [...document.querySelectorAll('[data-testid="history-view-list"] .history-view-list-number')].map((node) => Number(node.textContent) - 1);
function choose(filter: string) {
  const select = byTestId("history-view-list-filter-select") as HTMLSelectElement;
  act(() => {
    select.value = filter;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("History view: the steps of the picked objects (Discussion #2349)", () => {
  it("shows every step and a hint while nothing is picked", () => {
    render([]);
    click(byTestId("history-view-list-toggle"));
    expect(numbers()).toEqual([6, 5, 4, 3, 2, 1, 0]);
    expect(byTestId("history-view-list-filter")).toBeNull();
    expect(byTestId("history-view-list-filter-hint")?.textContent).toContain("Pick an object");
  });

  it("lists only the steps of the picked object, and its moves or its other changes apart", () => {
    render(["box-1"]);
    click(byTestId("history-view-list-toggle"));
    // All steps at first, each tagged where it touched the box.
    expect(numbers()).toEqual([6, 5, 4, 3, 2, 1, 0]);
    const tags = [...document.querySelectorAll('[data-testid="history-view-list"] li')].map((item) => item.querySelector('[data-testid="history-view-list-touch"]')?.textContent ?? "");
    expect(tags).toEqual(["", "changed", "", "", "moved", "made", ""]);

    // The step the design stands at (6) stays, whatever the filter says.
    choose("object");
    expect(numbers()).toEqual([6, 5, 2, 1]);
    choose("moves");
    expect(numbers()).toEqual([6, 2]);
    choose("settings");
    expect(numbers()).toEqual([6, 5, 1]);
  });

  it("follows the picked object and says so when nothing touched it", () => {
    render(["lid"]);
    click(byTestId("history-view-list-toggle"));
    choose("moves");
    expect(numbers()).toEqual([6]);
    choose("object");
    expect(numbers()).toEqual([6, 4, 3]);
    // The state shown stays, so stepping to a state without a match still has a row to stand on.
    click(document.querySelector<HTMLElement>('button[aria-label="Earlier state"]'));
    expect(numbers()).toEqual([6, 5, 4, 3]);
  });

  it("says so when no step touched the picked objects", () => {
    render(["ghost"]);
    click(byTestId("history-view-list-toggle"));
    expect(byTestId("history-view-list-none")).toBeNull();
    choose("object");
    expect(byTestId("history-view-list-none")?.textContent).toContain("No step touched the picked objects.");
    // The state the design stands at stays on the list, so there is still a row to stand on.
    expect(numbers()).toEqual([6]);
    choose("all");
    expect(byTestId("history-view-list-none")).toBeNull();
  });

  it("keeps following the picked object into states that do not hold it", () => {
    let latest: ReturnType<typeof useHistoryViewPicking> | null = null;
    function Probe({ index }: { index: number }) {
      latest = useHistoryViewPicking(historyStateAt(entries, index) ?? null, { entries: () => entries, closeView: () => {}, commit: () => {}, language: "en" });
      return null;
    }
    container ??= document.body.appendChild(document.createElement("div"));
    root ??= createRoot(container);
    act(() => root!.render(createElement(Probe, { index: 1 })));
    act(() => latest!.pickOnly!.onPick("box-1", false));
    expect(latest!.picked).toEqual(["box-1"]);
    // State 0 has no box: nothing can be brought back from there, but the list still follows it.
    act(() => root!.render(createElement(Probe, { index: 0 })));
    expect(latest!.picked).toEqual([]);
    expect(latest!.watched).toEqual(["box-1"]);
    // Back at a state that holds it, a Shift-click adds it to both lists alike (it used to invert one of them).
    act(() => root!.render(createElement(Probe, { index: 1 })));
    act(() => latest!.pickOnly!.onPick("box-1", true));
    expect(latest!.picked).toEqual(["box-1"]);
    expect(latest!.watched).toEqual(["box-1"]);
    // A click on empty space ends it, as does picking something else.
    act(() => latest!.pickOnly!.onPick(null, false));
    expect(latest!.watched).toEqual([]);
    act(() => latest!.pickOnly!.onPick("box-1", false));
    act(() => latest!.pickOnly!.onPick("box-1", true));
    expect(latest!.watched).toEqual([]);
  });

  it("is translated", async () => {
    await ensureLanguageLoaded("de");
    setLanguage("de");
    render(["box-1"]);
    click(byTestId("history-view-list-toggle"));
    const select = byTestId("history-view-list-filter-select") as HTMLSelectElement;
    expect([...select.options].map((option) => option.textContent)).toEqual([
      "Alle Schritte",
      "Schritte der gewählten Objekte",
      "Nur Verschieben und Drehen der gewählten",
      "Nur andere Änderungen der gewählten",
    ]);
  });
});
