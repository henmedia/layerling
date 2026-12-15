// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuideModal } from "@/components/workplane/GuideModal";
import { ShortcutsModal } from "@/components/workplane/ShortcutsModal";
import { HistoryViewOverlay } from "@/components/workplane/HistoryViewOverlay";
import { FavoriteContextMenu } from "@/components/workplane/FavoritesBar";
import { ShapeContextMenu } from "@/components/workplane/ShapeContextMenu";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

describe("Audit gp3-08c: modal/menu Escape guards and HistoryViewOverlay key isolation", () => {
  it("GuideModal marks Escape handled, stops it from reaching window, and ignores IME Escape", () => {
    const onClose = vi.fn();
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    const host = mount(createElement(GuideModal, { open: true, onClose }));
    const card = host.querySelector<HTMLElement>(".workspace-modal-card")!;

    const imeEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true });
    act(() => { card.dispatchEvent(imeEsc); });
    expect(onClose).not.toHaveBeenCalled();

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { card.dispatchEvent(esc); });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(escapeWasHandled(esc)).toBe(true);
    expect(windowKey).not.toHaveBeenCalled();
  });

  it("ShortcutsModal marks Escape handled, stops it from reaching window, and ignores IME Escape", () => {
    const onClose = vi.fn();
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    const host = mount(createElement(ShortcutsModal, { open: true, mode: "3d", onClose }));
    const card = host.querySelector<HTMLElement>(".workspace-modal-card")!;

    const imeEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true });
    act(() => { card.dispatchEvent(imeEsc); });
    expect(onClose).not.toHaveBeenCalled();

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { card.dispatchEvent(esc); });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(escapeWasHandled(esc)).toBe(true);
    expect(windowKey).not.toHaveBeenCalled();
  });

  it("HistoryViewOverlay keeps PageDown/End and E from reaching window and leaves select keys alone", () => {
    const onIndexChange = vi.fn();
    const onOpenGroup = vi.fn();
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    const host = mount(createElement(HistoryViewOverlay, {
      index: 0,
      count: 3,
      liveIndex: 2,
      objectCount: 1,
      lastStep: null,
      nextStep: null,
      describeStep: () => null,
      creating: false,
      canCreateProject: false,
      pickedCount: 1,
      pickedIds: [],
      objectTouch: () => null,
      onBringBack: () => {},
      openGroups: [],
      canOpenGroup: true,
      onOpenGroup,
      onBackOut: () => {},
      onIndexChange,
      onGoToState: () => {},
      onExport: () => {},
      onCreateProject: () => {},
      onDeleteHistory: () => {},
      entries: [],
      onDeleteSteps: () => {},
      onClose: () => {},
    }));

    const btn = host.querySelector<HTMLButtonElement>("button")!;
    act(() => {
      btn.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }));
    });
    expect(onIndexChange).toHaveBeenCalledWith(2);
    expect(windowKey).not.toHaveBeenCalled();

    act(() => {
      btn.dispatchEvent(new KeyboardEvent("keydown", { key: "e", bubbles: true, cancelable: true }));
    });
    expect(onOpenGroup).toHaveBeenCalledTimes(1);
    expect(windowKey).not.toHaveBeenCalled();

    onIndexChange.mockClear();
    const speedSelect = host.querySelector<HTMLSelectElement>('[data-testid="history-view-speed"]')!;
    act(() => {
      speedSelect.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }));
    });
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("Context and snap menus ignore Escape when a modal is open, Escape is already handled, or composing", () => {
    const onCloseFav = vi.fn();
    const onCloseShape = vi.fn();
    const onCloseSnap = vi.fn();

    const modal = document.createElement("div");
    modal.setAttribute("aria-modal", "true");
    document.body.appendChild(modal);
    cleanups.push(() => modal.remove());

    mount(createElement(FavoriteContextMenu, {
      menu: { id: "box", label: "Box", x: 10, y: 10 },
      favorites: { ids: ["box"], floating: false, collapsed: false, columns: 1 },
      onFavoritesChange: () => {},
      onClose: onCloseFav,
    }));
    mount(createElement(ShapeContextMenu, {
      x: 20,
      y: 20,
      label: "Shape menu",
      items: [{ key: "copy", label: "Copy", onSelect: () => {} }],
      onClose: onCloseShape,
    }));
    mount(createElement(SnapGridPointerMenu, {
      x: 30,
      y: 30,
      units: "Metric (Default)",
      snap: "1 mm",
      onSnapChange: () => {},
      onClose: onCloseSnap,
    }));

    // Modal open -> none of the menus should close
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onCloseFav).not.toHaveBeenCalled();
    expect(onCloseShape).not.toHaveBeenCalled();
    expect(onCloseSnap).not.toHaveBeenCalled();

    modal.remove();

    // IME composing -> none should close
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true }));
    });
    expect(onCloseFav).not.toHaveBeenCalled();
    expect(onCloseShape).not.toHaveBeenCalled();
    expect(onCloseSnap).not.toHaveBeenCalled();

    // Already handled -> none should close
    const handled = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    markEscapeHandled(handled);
    act(() => {
      window.dispatchEvent(handled);
    });
    expect(onCloseFav).not.toHaveBeenCalled();
    expect(onCloseShape).not.toHaveBeenCalled();
    expect(onCloseSnap).not.toHaveBeenCalled();

    // Normal Escape -> only the first listener closes and marks Escape handled
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onCloseFav.mock.calls.length + onCloseShape.mock.calls.length + onCloseSnap.mock.calls.length).toBe(1);
  });
});
