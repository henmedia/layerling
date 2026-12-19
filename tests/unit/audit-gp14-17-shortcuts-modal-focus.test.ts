// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setCustomShortcutCommandSource, writeCustomShortcuts } from "@/lib/customShortcuts";
import { ShortcutsModal } from "@/components/workplane/ShortcutsModal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  setCustomShortcutCommandSource(null);
  writeCustomShortcuts({});
  vi.restoreAllMocks();
});

describe("Audit gp14-17: ShortcutsModal Escape and focus retention", () => {
  it("Escape on a command result button in Add-key picker closes only the picker, not the ShortcutsModal", () => {
    setCustomShortcutCommandSource(() => [
      { id: "cmd-alpha", label: "Alpha Action", group: "Edit", keywords: ["alpha"], enabled: true, run: () => {} },
      { id: "cmd-beta", label: "Beta Action", group: "Edit", keywords: ["beta"], enabled: true, run: () => {} },
    ]);

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onClose = vi.fn();
    act(() => {
      root!.render(createElement(ShortcutsModal, { sketchMode: false, onClose }));
    });

    const addBtn = host.querySelector<HTMLButtonElement>(".shortcuts-custom-add")!;
    expect(addBtn).not.toBeNull();
    act(() => {
      addBtn.click();
    });

    const firstResult = host.querySelector<HTMLButtonElement>(".shortcuts-custom-results button")!;
    expect(firstResult).not.toBeNull();

    // Move focus to a result button and press Escape: should close only the finder, NOT the modal.
    act(() => {
      firstResult.focus();
      firstResult.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(host.querySelector(".shortcuts-custom-find")).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
  });

  it("removing a custom shortcut or resetting all keeps focus inside the modal instead of dropping to body", () => {
    setCustomShortcutCommandSource(() => [
      { id: "cmd-alpha", label: "Alpha Action", group: "Edit", keywords: ["alpha"], enabled: true, run: () => {} },
      { id: "cmd-beta", label: "Beta Action", group: "Edit", keywords: ["beta"], enabled: true, run: () => {} },
    ]);
    writeCustomShortcuts({
      "cmd-alpha": { combo: "Alt+Shift+K", label: "Alpha Action" },
      "cmd-beta": { combo: "Alt+Shift+J", label: "Beta Action" },
    });

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(ShortcutsModal, { sketchMode: false, onClose: vi.fn() }));
    });

    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    const removeButtons = () => Array.from(host!.querySelectorAll<HTMLButtonElement>(".shortcuts-custom-remove"));
    expect(removeButtons().length).toBe(2);

    // Focus and click the first remove button: focus must stay inside the dialog (not fall to document.body).
    act(() => {
      removeButtons()[0].focus();
      removeButtons()[0].click();
    });
    expect(removeButtons().length).toBe(1);
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);

    // Click Reset all twice to confirm: button unmounts, focus must stay inside the dialog.
    const resetBtn = host.querySelector<HTMLButtonElement>(".shortcuts-custom-reset")!;
    expect(resetBtn).not.toBeNull();
    act(() => {
      resetBtn.focus();
      resetBtn.click();
    });
    act(() => {
      resetBtn.click();
    });
    expect(removeButtons().length).toBe(0);
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });
});
