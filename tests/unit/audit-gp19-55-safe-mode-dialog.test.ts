// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SafeModeScreen } from "@/components/SafeModeErrorBoundary";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

describe("Audit gp19-55: SafeModeScreen is a proper modal alertdialog for keyboard and screen readers", () => {
  it("sets aria-modal=true, moves focus into the dialog, and keeps Tab inside it", () => {
    const behind = document.createElement("button");
    behind.textContent = "Behind";
    document.body.appendChild(behind);
    behind.focus();
    cleanups.push(() => behind.remove());

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    act(() => {
      root.render(createElement(SafeModeScreen, {
        error: new Error("Boom"),
        onGoToDashboard: () => {},
        onNewEmptyProject: () => {},
      }));
    });

    const dialog = host.querySelector<HTMLElement>('[role="alertdialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.getAttribute("aria-modal")).toBe("true");
    expect(dialog!.contains(document.activeElement)).toBe(true);

    const buttons = Array.from(dialog!.querySelectorAll<HTMLButtonElement>("button:not([disabled])"));
    expect(buttons.length).toBeGreaterThanOrEqual(2);
    buttons[buttons.length - 1].focus();

    const tabEvent = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    act(() => {
      document.dispatchEvent(tabEvent);
    });
    expect(tabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(buttons[0]);
  });
});
