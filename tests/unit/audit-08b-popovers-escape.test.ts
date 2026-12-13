// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BackupStatusShield } from "@/components/DesignTabs";
import { DesignDescriptionPopover } from "@/components/DesignDescriptionPopover";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("audit 08b: BackupStatusShield and DesignDescriptionPopover Escape/listener lifecycle", () => {
  it("BackupStatusShield detaches its Escape listener and resets open when status leaves active", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(BackupStatusShield, { status: "active", when: "12:00" }));
    });
    const activeButton = host.querySelector<HTMLButtonElement>(".backup-status-button.active")!;
    act(() => activeButton.click());
    expect(host.querySelector(".backup-status-popover")).not.toBeNull();

    // Status changes while popover is open: popover is gone, Escape must not be swallowed.
    act(() => {
      root!.render(createElement(BackupStatusShield, { status: "problem", when: "12:00" }));
    });
    expect(host.querySelector(".backup-status-popover")).toBeNull();

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.dispatchEvent(esc);
    });
    expect(escapeWasHandled(esc)).toBe(false);

    // Returning to active must not re-open the popover unexpectedly.
    act(() => {
      root!.render(createElement(BackupStatusShield, { status: "active", when: "12:05" }));
    });
    expect(host.querySelector(".backup-status-popover")).toBeNull();
  });

  it("DesignDescriptionPopover marks Escape as handled and ignores already-handled Escape", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        createElement("div", { className: "card" }, createElement(DesignDescriptionPopover, { text: "Hello **world**" })),
      );
    });
    const card = host.querySelector<HTMLDivElement>(".card")!;

    act(() => {
      card.dispatchEvent(new MouseEvent("pointerenter", { bubbles: false }));
      vi.advanceTimersByTime(400);
    });
    expect(document.body.querySelector(".design-description-popover")).not.toBeNull();

    // An Escape already handled by a higher layer must not close the popover.
    const handledEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    markEscapeHandled(handledEsc);
    act(() => {
      document.dispatchEvent(handledEsc);
    });
    expect(document.body.querySelector(".design-description-popover")).not.toBeNull();

    // An unhandled Escape closes the popover and marks + prevents default so window listeners skip it.
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.dispatchEvent(esc);
    });
    expect(document.body.querySelector(".design-description-popover")).toBeNull();
    expect(esc.defaultPrevented).toBe(true);
    expect(escapeWasHandled(esc)).toBe(true);
  });
});
