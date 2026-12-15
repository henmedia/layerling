// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { BackupStatusShield } from "@/components/DesignTabs";
import { DesignDescriptionPopover } from "@/components/DesignDescriptionPopover";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;
let modal: HTMLElement | null = null;

function openDummyModal() {
  modal = document.createElement("div");
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  document.body.appendChild(modal);
  return modal;
}

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
  modal?.remove();
  root = null;
  host = null;
  modal = null;
});

import { vi } from "vitest";

describe("Audit gp3-08b: menus and popovers do not steal Escape from open modals", () => {
  it("LanguageSwitch leaves Escape for an open aria-modal dialog", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => root!.render(createElement(LanguageSwitch)));
    act(() => host!.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());
    expect(host.querySelector(".language-dropdown-menu")).not.toBeNull();

    const dlg = openDummyModal();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      dlg.dispatchEvent(esc);
    });
    expect(escapeWasHandled(esc)).toBe(false);
    expect(esc.defaultPrevented).toBe(false);
    expect(host.querySelector(".language-dropdown-menu")).not.toBeNull();

    dlg.remove();
    modal = null;
    const esc2 = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(esc2);
    });
    expect(escapeWasHandled(esc2)).toBe(true);
    expect(host.querySelector(".language-dropdown-menu")).toBeNull();
  });

  it("ThemeSwitch leaves Escape for an open aria-modal dialog", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => root!.render(createElement(ThemeSwitch)));
    act(() => host!.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());
    expect(host.querySelector(".theme-dropdown-menu")).not.toBeNull();

    const dlg = openDummyModal();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      dlg.dispatchEvent(esc);
    });
    expect(escapeWasHandled(esc)).toBe(false);
    expect(esc.defaultPrevented).toBe(false);
    expect(host.querySelector(".theme-dropdown-menu")).not.toBeNull();

    dlg.remove();
    modal = null;
    const esc2 = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(esc2);
    });
    expect(escapeWasHandled(esc2)).toBe(true);
    expect(host.querySelector(".theme-dropdown-menu")).toBeNull();
  });

  it("BackupStatusShield leaves Escape for an open aria-modal dialog and ignores composing Escape", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => root!.render(createElement(BackupStatusShield, { status: "active", when: "today" })));
    act(() => host!.querySelector<HTMLButtonElement>(".backup-status-button")!.click());
    expect(host.querySelector(".backup-status-popover")).not.toBeNull();

    const dlg = openDummyModal();
    const escModal = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      dlg.dispatchEvent(escModal);
    });
    expect(escapeWasHandled(escModal)).toBe(false);
    expect(host.querySelector(".backup-status-popover")).not.toBeNull();

    dlg.remove();
    modal = null;
    const escComposing = new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(escComposing);
    });
    expect(escapeWasHandled(escComposing)).toBe(false);
    expect(host.querySelector(".backup-status-popover")).not.toBeNull();

    const escNormal = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(escNormal);
    });
    expect(escapeWasHandled(escNormal)).toBe(true);
    expect(escNormal.defaultPrevented).toBe(true);
    expect(host.querySelector(".backup-status-popover")).toBeNull();
  });

  it("DesignDescriptionPopover leaves Escape for an open aria-modal dialog", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        createElement(
          "article",
          { className: "project-card" },
          createElement(DesignDescriptionPopover, { text: "A **bold** description" }),
        ),
      );
    });

    const card = host.querySelector<HTMLElement>(".project-card")!;
    act(() => {
      card.dispatchEvent(new MouseEvent("pointerenter", { bubbles: false }));
      vi.advanceTimersByTime(400);
    });
    expect(document.body.querySelector(".design-description-popover")).not.toBeNull();

    const dlg = openDummyModal();
    const escModal = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      dlg.dispatchEvent(escModal);
    });
    expect(escapeWasHandled(escModal)).toBe(false);
    expect(document.body.querySelector(".design-description-popover")).not.toBeNull();

    dlg.remove();
    modal = null;
    const escNormal = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(escNormal);
    });
    expect(escapeWasHandled(escNormal)).toBe(true);
    expect(document.body.querySelector(".design-description-popover")).toBeNull();
  });
});
