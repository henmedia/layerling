// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HistoryViewOverlay } from "@/components/workplane/HistoryViewOverlay";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { describeHistoryStep, historyStepsAround } from "@/lib/historyStepDescription";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * "Go to this state" in the History view bar (Discussion #2555):
 * disabled on the current state, enabled on earlier or undone states, reachable
 * from the step list and translated in German.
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

const entries = [
  editorHistoryEntry([], [], []),
  editorHistoryEntry([box()], [], []),
  editorHistoryEntry([box({ x: 15 })], [], []),
  editorHistoryEntry([box({ x: 30 })], [], []),
];

function Harness({ initialIndex, liveIndex, onGoToState }: { initialIndex: number; liveIndex: number; onGoToState: (index: number) => void }) {
  const [index, setIndex] = useState(initialIndex);
  const around = historyStepsAround(entries, index);
  return createElement(HistoryViewOverlay, {
    index,
    count: entries.length,
    liveIndex,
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
    onGoToState: () => onGoToState(index),
    onExport: () => {},
    onCreateProject: () => {},
    onDeleteHistory: () => {},
    entries,
    onDeleteSteps: () => {},
    onClose: () => {},
  });
}

function render(initialIndex: number, liveIndex: number, onGoToState: (index: number) => void = () => {}) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(createElement(Harness, { initialIndex, liveIndex, onGoToState })));
  return container;
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const click = (element: HTMLElement | null) => act(() => element!.dispatchEvent(new MouseEvent("click", { bubbles: true })));

describe("History view: Go to this state (Discussion #2555)", () => {
  it("is disabled on the current state and enabled on earlier or undone states", () => {
    const onGoTo = vi.fn();
    render(2, 2, onGoTo);

    const button = byTestId("history-view-go-to") as HTMLButtonElement;
    expect(button).not.toBeNull();
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("Go to this state");
    expect(button.getAttribute("aria-label")).toBe("Go to this state");
    expect(button.title).toContain("already at this state");
    click(button);
    expect(onGoTo).not.toHaveBeenCalled();

    // Step earlier: enabled and calls onGoToState with the shown index.
    click(document.querySelector<HTMLElement>('button[aria-label="Earlier state"]'));
    expect(button.disabled).toBe(false);
    expect(button.title).toContain("Undo and Redo");
    click(button);
    expect(onGoTo).toHaveBeenCalledWith(1);

    // Step forward into an undone state (index 3 > liveIndex 2): enabled too.
    click(document.querySelector<HTMLElement>('button[aria-label="Later state"]'));
    expect(button.disabled).toBe(true);
    click(document.querySelector<HTMLElement>('button[aria-label="Later state"]'));
    expect(button.disabled).toBe(false);
    click(button);
    expect(onGoTo).toHaveBeenLastCalledWith(3);
  });

  it("works after choosing a step from the step list", () => {
    const onGoTo = vi.fn();
    render(3, 3, onGoTo);

    click(byTestId("history-view-list-toggle"));
    const listButtons = document.querySelectorAll<HTMLButtonElement>('[data-testid="history-view-list"] li > button.history-view-list-main');
    // Newest is first: index 3, 2, 1, 0. Pick state 1 (third item).
    expect(listButtons.length).toBe(4);
    click(listButtons[2]);

    const goTo = byTestId("history-view-go-to") as HTMLButtonElement;
    expect(goTo.disabled).toBe(false);
    click(goTo);
    expect(onGoTo).toHaveBeenCalledWith(1);
  });

  it("shows German labels and tooltips when the UI language is German", async () => {
    await ensureLanguageLoaded("de");
    setLanguage("de");
    render(2, 2);
    const button = byTestId("history-view-go-to") as HTMLButtonElement;
    expect(button.textContent).toContain("Zu diesem Stand springen");
    expect(button.getAttribute("aria-label")).toBe("Zu diesem Stand springen");
    expect(button.title).toContain("bereits auf diesem Stand");
  });
});
