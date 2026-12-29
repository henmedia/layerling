// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackupDiffersDialog } from "@/components/BackupDiffersDialog";
import { BackupLostDialog } from "@/components/BackupLostDialog";
import { NewDesignFromSelectionDialog } from "@/components/workplane/NewDesignFromSelectionDialog";
import { t, tPlural } from "@/lib/i18n";
import { NEW_DESIGN_NAME_LIMIT } from "@/lib/newDesignFromSelection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.restoreAllMocks();
});

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

describe("Audit gp24-08: data-guarding dialogs (BackupDiffersDialog, BackupLostDialog, NewDesignFromSelectionDialog)", () => {
  it("BackupDiffersDialog answers skip on header X and Escape, renders duplicate names safely, traps focus, and restores opener focus", () => {
    const opener = document.body.appendChild(document.createElement("button"));
    opener.focus();
    expect(document.activeElement).toBe(opener);

    const onAnswer = vi.fn();
    const view = mount(createElement(BackupDiffersDialog, {
      names: ["Adapter", "Adapter", "Cover"],
      onAnswer,
    }));

    const dialog = view.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-labelledby")).toBe("backup-differs-title");
    expect(view.querySelector("#backup-differs-title")?.textContent).toBe(t("backupDiffers.title"));
    expect(view.textContent).toContain(t("backupDiffers.body", { count: 3 }));
    expect(Array.from(view.querySelectorAll(".backup-differs-names li")).map((li) => li.textContent)).toEqual([
      "Adapter",
      "Adapter",
      "Cover",
    ]);
    expect(dialog.contains(document.activeElement)).toBe(true);

    const closeBtn = view.querySelector<HTMLButtonElement>(`button[aria-label="${t("backupDiffers.skip")}"]`)!;
    const actionButtons = Array.from(view.querySelectorAll<HTMLButtonElement>(".dashboard-confirm-actions button"));
    expect(actionButtons.map((btn) => btn.textContent)).toEqual([
      t("backupDiffers.skip"),
      t("backupDiffers.copy"),
      t("backupDiffers.replace"),
    ]);

    act(() => {
      closeBtn.click();
      actionButtons[0].click();
      actionButtons[1].click();
      actionButtons[2].click();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onAnswer.mock.calls.map(([choice]) => choice)).toEqual(["skip", "skip", "copy", "replace", "skip"]);

    // Closing the dialog restores focus to the opener button.
    act(() => root!.unmount());
    root = null;
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("BackupLostDialog answers false on header X, Cancel and Escape, answers true on Back up anyway, and restores focus", () => {
    const opener = document.body.appendChild(document.createElement("button"));
    opener.focus();

    const onAnswer = vi.fn();
    const view = mount(createElement(BackupLostDialog, {
      names: ["Housing", "Gear"],
      onAnswer,
    }));

    const dialog = view.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-labelledby")).toBe("backup-lost-title");
    expect(view.querySelector("#backup-lost-title")?.textContent).toBe(t("backupLost.title"));
    expect(view.textContent).toContain(t("backupLost.body", { count: 2 }));
    expect(Array.from(view.querySelectorAll(".backup-differs-names li")).map((li) => li.textContent)).toEqual([
      "Housing",
      "Gear",
    ]);
    expect(dialog.contains(document.activeElement)).toBe(true);

    const closeBtn = view.querySelector<HTMLButtonElement>(`button[aria-label="${t("common.cancel")}"]`)!;
    const actionButtons = Array.from(view.querySelectorAll<HTMLButtonElement>(".dashboard-confirm-actions button"));
    expect(actionButtons.map((btn) => btn.textContent)).toEqual([
      t("common.cancel"),
      t("backupLost.anyway"),
    ]);

    act(() => {
      closeBtn.click();
      actionButtons[0].click();
      actionButtons[1].click();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onAnswer.mock.calls.map(([choice]) => choice)).toEqual([false, false, true, false]);

    act(() => root!.unmount());
    root = null;
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("NewDesignFromSelectionDialog trims, caps initial name, guards blank/busy submit, and blocks Escape/backdrop while busy", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const overlong = "X".repeat(NEW_DESIGN_NAME_LIMIT + 20);

    mount(createElement(NewDesignFromSelectionDialog, {
      initialName: overlong,
      count: 1,
      busy: false,
      onConfirm,
      onCancel,
    }));

    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    const input = document.body.querySelector<HTMLInputElement>('[data-testid="new-from-selection-input"]')!;
    const confirmBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="new-from-selection-confirm"]')!;

    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.textContent).toContain(tPlural(1, "newFromSelection.bodyOne", "newFromSelection.body"));
    expect(input.value).toHaveLength(NEW_DESIGN_NAME_LIMIT);
    expect(document.activeElement).toBe(input);

    // Blank/whitespace input disables submit and does not call onConfirm.
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(input, "   ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(confirmBtn.disabled).toBe(true);
    act(() => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onConfirm).not.toHaveBeenCalled();

    // Valid name trims whitespace on submit.
    act(() => {
      setter.call(input, "  Lid clip  ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(confirmBtn.disabled).toBe(false);
    act(() => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onConfirm).toHaveBeenCalledWith("Lid clip", { open: false, remove: false });

    // While busy: controls are disabled and Escape / backdrop click do not cancel.
    mount(createElement(NewDesignFromSelectionDialog, {
      initialName: overlong,
      count: 3,
      busy: true,
      onConfirm,
      onCancel,
    }));
    expect(dialog.textContent).toContain(tPlural(3, "newFromSelection.bodyOne", "newFromSelection.body"));
    expect(input.disabled).toBe(true);
    expect(confirmBtn.disabled).toBe(true);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      const PointerCtor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
      dialog.dispatchEvent(new PointerCtor("pointerdown", { bubbles: true, cancelable: true }));
    });
    expect(onCancel).not.toHaveBeenCalled();

    // When idle again: Escape cancels.
    mount(createElement(NewDesignFromSelectionDialog, {
      initialName: overlong,
      count: 3,
      busy: false,
      onConfirm,
      onCancel,
    }));
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
