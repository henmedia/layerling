// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UnsavedDesignBanner, type UnsavedDesign } from "@/components/UnsavedDesignBanner";
import { HistoryViewOverlay } from "@/components/workplane/HistoryViewOverlay";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = "";
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

describe("Audit gp35-17: inline alertdialogs consume Escape and restore focus", () => {
  it("UnsavedDesignBanner delete-history alertdialog closes on Escape (marked handled) and returns focus to Delete history button", () => {
    const tooLarge: UnsavedDesign = { message: "Too big to save.", kind: "tooLarge", detail: "64 MB" };
    const container = mount(createElement(UnsavedDesignBanner, {
      unsaved: tooLarge,
      historyLength: 5,
      onDeleteHistory: vi.fn(),
      onSaveCopy: vi.fn(),
    }));

    const deleteBtn = container.querySelector<HTMLButtonElement>('[data-testid="unsaved-design-delete-history"]')!;
    deleteBtn.focus();
    act(() => deleteBtn.click());

    const alertDialog = container.querySelector<HTMLElement>('[role="alertdialog"]');
    expect(alertDialog).not.toBeNull();
    const cancelBtn = alertDialog!.querySelector<HTMLButtonElement>("button")!;
    expect(document.activeElement).toBe(cancelBtn);

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { cancelBtn.dispatchEvent(esc); });

    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    expect(esc.defaultPrevented).toBe(true);
    expect(escapeWasHandled(esc)).toBe(true);
    expect(document.activeElement).toBe(container.querySelector('[data-testid="unsaved-design-delete-history"]'));
  });

  it("HistoryViewOverlay cancels open delete confirmation on Escape even when focus moved outside the bar", () => {
    const onClose = vi.fn();
    const container = mount(createElement(HistoryViewOverlay, {
      index: 1,
      count: 3,
      liveIndex: 2,
      objectCount: 2,
      lastStep: null,
      nextStep: null,
      describeStep: () => ({ kind: "start" as const }),
      creating: false,
      canCreateProject: true,
      pickedCount: 0,
      pickedIds: [],
      objectTouch: () => null,
      onBringBack: vi.fn(),
      openGroups: [],
      canOpenGroup: false,
      onOpenGroup: vi.fn(),
      onBackOut: vi.fn(),
      onIndexChange: vi.fn(),
      onGoToState: vi.fn(),
      onExport: vi.fn(),
      onCreateProject: vi.fn(),
      onDeleteHistory: vi.fn(),
      entries: [],
      onDeleteSteps: vi.fn(),
      onClose,
    }));

    const deleteBtn = container.querySelector<HTMLButtonElement>(".delete-history")!;
    act(() => deleteBtn.click());
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull();

    // Simulate user clicking the 3D viewport outside the history bar so focus drops to body.
    (document.activeElement as HTMLElement | null)?.blur();
    expect(container.contains(document.activeElement)).toBe(false);

    // Escape from document.body must cancel ONLY the confirmation dialog (and mark handled so editor does not close HistoryView).
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { document.body.dispatchEvent(esc); });

    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(esc.defaultPrevented).toBe(true);
    expect(escapeWasHandled(esc)).toBe(true);
  });
});
