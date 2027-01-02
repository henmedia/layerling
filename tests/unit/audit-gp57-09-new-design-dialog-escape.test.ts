// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NewDesignFromSelectionDialog } from "@/components/workplane/NewDesignFromSelectionDialog";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Audit gp57-09: NewDesignFromSelectionDialog Escape handling inside portal", () => {
  let stage: HTMLDivElement;
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
    stage = document.createElement("div");
    stage.className = "editor-stage active";
    document.body.appendChild(stage);
    host = document.createElement("div");
    stage.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    stage.remove();
  });

  it("closes on Escape when focus is inside the dialog input (even when portaled into .editor-stage)", () => {
    const onCancel = vi.fn();
    act(() => {
      root.render(createElement(NewDesignFromSelectionDialog, {
        initialName: "Box copy",
        count: 1,
        busy: false,
        onConfirm: vi.fn(),
        onCancel,
      }));
    });

    const input = stage.querySelector<HTMLInputElement>('[data-testid="new-from-selection-input"]')!;
    expect(document.activeElement).toBe(input);

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      input.dispatchEvent(esc);
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(esc.defaultPrevented).toBe(true);
    expect(escapeWasHandled(esc)).toBe(true);
  });

  it("ignores Escape during IME composition and while busy, and still closes from outside", () => {
    const onCancel = vi.fn();
    act(() => {
      root.render(createElement(NewDesignFromSelectionDialog, {
        initialName: "Box copy",
        count: 1,
        busy: false,
        onConfirm: vi.fn(),
        onCancel,
      }));
    });

    const input = stage.querySelector<HTMLInputElement>('[data-testid="new-from-selection-input"]')!;
    const composing = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, isComposing: true });
    act(() => {
      input.dispatchEvent(composing);
    });
    expect(onCancel).not.toHaveBeenCalled();

    // While busy, Escape inside does not cancel.
    act(() => {
      root.render(createElement(NewDesignFromSelectionDialog, {
        initialName: "Box copy",
        count: 1,
        busy: true,
        onConfirm: vi.fn(),
        onCancel,
      }));
    });
    const busyEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      input.dispatchEvent(busyEsc);
    });
    expect(onCancel).not.toHaveBeenCalled();

    // When not busy and focus left the dialog, document Escape still cancels via useModalDialog.
    act(() => {
      root.render(createElement(NewDesignFromSelectionDialog, {
        initialName: "Box copy",
        count: 1,
        busy: false,
        onConfirm: vi.fn(),
        onCancel,
      }));
    });
    input.blur();
    const outsideEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(outsideEsc);
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
