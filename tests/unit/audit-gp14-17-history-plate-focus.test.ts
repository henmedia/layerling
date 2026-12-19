// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HistoryViewOverlay } from "@/components/workplane/HistoryViewOverlay";
import { PlateBar, type PlateBarPlate } from "@/components/workplane/PlateBar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function baseHistoryProps(onClose: () => void) {
  return {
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
  };
}

describe("Audit gp14-17: HistoryViewOverlay and PlateBar focus retention", () => {
  it("HistoryViewOverlay keeps focus inside when cancelling delete confirm and restores opener focus on unmount", () => {
    host = document.createElement("div");
    const opener = document.createElement("button");
    opener.textContent = "History";
    document.body.appendChild(opener);
    document.body.appendChild(host);
    root = createRoot(host);

    const onClose = vi.fn();
    try {
      opener.focus();
      expect(document.activeElement).toBe(opener);

      act(() => {
        root!.render(createElement(HistoryViewOverlay, baseHistoryProps(onClose)));
      });

      const overlay = host.querySelector<HTMLElement>('[data-testid="history-view"]')!;
      const slider = overlay.querySelector<HTMLInputElement>('input[type="range"]')!;
      expect(document.activeElement).toBe(slider);

      // Open the inline delete-history alertdialog.
      const deleteBtn = overlay.querySelector<HTMLButtonElement>(".delete-history")!;
      act(() => {
        deleteBtn.click();
      });
      const confirmDialog = overlay.querySelector<HTMLElement>('[role="alertdialog"]')!;
      expect(confirmDialog).not.toBeNull();

      // Dismiss the confirm dialog with Escape: focus must return inside the overlay (not document.body), and overlay stays open.
      act(() => {
        confirmDialog.querySelector<HTMLButtonElement>("button")!.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        );
      });
      expect(onClose).not.toHaveBeenCalled();
      expect(overlay.querySelector('[role="alertdialog"]')).toBeNull();
      expect(overlay.contains(document.activeElement)).toBe(true);
      expect(document.activeElement).not.toBe(document.body);

      // Unmounting HistoryViewOverlay returns focus to the opener button.
      act(() => {
        root!.render(null);
      });
      expect(document.activeElement).toBe(opener);
    } finally {
      opener.remove();
    }
  });

  it("PlateBar returns focus to the renamed plate tab after Enter or Escape finishes inline rename", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const plates: PlateBarPlate[] = [
      { label: "Plate 1", name: "", bodies: 2, overhangs: 0 },
      { label: "Plate 2", name: "Lid", bodies: 1, overhangs: 0 },
    ];
    const onRename = vi.fn();

    act(() => {
      root!.render(createElement(PlateBar, {
        plates,
        active: 1,
        selectionCount: 0,
        perRow: 0,
        onPerRow: vi.fn(),
        onSelect: vi.fn(),
        onAdd: vi.fn(),
        onShowAll: vi.fn(),
        onSelectBodies: vi.fn(),
        onRename,
        onMove: vi.fn(),
        onRemove: vi.fn(),
        onArrange: vi.fn(),
        onExport: vi.fn(),
        onClose: vi.fn(),
      }));
    });

    const renameBtn = host.querySelector<HTMLButtonElement>('.plate-bar-tools button')!;
    act(() => {
      renameBtn.click();
    });

    const input = host.querySelector<HTMLInputElement>(".plate-bar-rename")!;
    expect(input).not.toBeNull();
    expect(document.activeElement).toBe(input);

    // Cancel rename with Escape: focus must return to Plate 2's tab button instead of dropping to document.body.
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    const tabs = host.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs.length).toBe(2);
    expect(document.activeElement).toBe(tabs[1]);

    // Confirm rename with Enter: focus must also return to Plate 2's tab button.
    act(() => {
      renameBtn.click();
    });
    const input2 = host.querySelector<HTMLInputElement>(".plate-bar-rename")!;
    act(() => {
      input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onRename).toHaveBeenCalledTimes(1);
    const tabsAfter = host.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(document.activeElement).toBe(tabsAfter[1]);
  });
});
