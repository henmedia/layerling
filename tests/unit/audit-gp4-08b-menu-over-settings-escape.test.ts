// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * In the editor the settings window (aria-modal) covers the work area only: the title row with the theme and the
 * language lists stays clickable while it is open, and the settings stay open on such a click. A list opened over the
 * open settings is the topmost thing, so Escape closes the list, not the settings behind it. gp3-08b made every open
 * aria-modal window take Escape from the list, so the first Escape closed the settings and left the list standing.
 */

let root: Root | null = null;
let host: HTMLElement | null = null;
const modals: HTMLElement[] = [];

function openDummyModal() {
  const modal = document.createElement("div");
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  document.body.appendChild(modal);
  modals.push(modal);
  return modal;
}

function mount(component: () => ReturnType<typeof createElement> | null) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(component)));
  return host;
}

function escapeOn(target: EventTarget) {
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  modals.splice(0).forEach((modal) => modal.remove());
  root = null;
  host = null;
});

const cases = [
  { name: "LanguageSwitch", component: LanguageSwitch, menu: ".language-dropdown-menu" },
  { name: "ThemeSwitch", component: ThemeSwitch, menu: ".theme-dropdown-menu" },
] as const;

describe("Audit gp4-08b: a list opened over the open settings takes Escape first", () => {
  for (const { name, component, menu } of cases) {
    it(`${name}: opened while a dialog is open, Escape closes the list and is used up`, () => {
      openDummyModal();
      const node = mount(component);
      act(() => node.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());
      expect(node.querySelector(menu)).not.toBeNull();

      const item = node.querySelector<HTMLButtonElement>(`${menu} button`)!;
      item.focus();
      const event = escapeOn(item);
      expect(node.querySelector(menu)).toBeNull();
      expect(escapeWasHandled(event)).toBe(true);
      expect(event.defaultPrevented).toBe(true);
    });

    it(`${name}: a dialog opened after the list still takes Escape (gp3-08b kept)`, () => {
      const node = mount(component);
      act(() => node.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());
      expect(node.querySelector(menu)).not.toBeNull();

      const dialog = openDummyModal();
      const event = escapeOn(dialog);
      expect(escapeWasHandled(event)).toBe(false);
      expect(event.defaultPrevented).toBe(false);
      expect(node.querySelector(menu)).not.toBeNull();
    });

    it(`${name}: opened over a dialog that opened another one on top, Escape goes to the newer dialog`, () => {
      openDummyModal();
      const node = mount(component);
      act(() => node.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());
      const newer = openDummyModal();
      const event = escapeOn(newer);
      expect(escapeWasHandled(event)).toBe(false);
      expect(node.querySelector(menu)).not.toBeNull();
    });

    it(`${name}: the dialog under the list closed meanwhile, Escape closes the list`, () => {
      const under = openDummyModal();
      const node = mount(component);
      act(() => node.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());
      under.remove();
      const event = escapeOn(document.body);
      expect(escapeWasHandled(event)).toBe(true);
      expect(node.querySelector(menu)).toBeNull();
    });

    it(`${name}: a newer dialog inserted earlier in the DOM than a portaled dialog still takes Escape`, () => {
      const portaled = openDummyModal();
      const node = mount(component);
      act(() => node.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());

      const earlier = document.createElement("div");
      earlier.setAttribute("role", "dialog");
      earlier.setAttribute("aria-modal", "true");
      document.body.insertBefore(earlier, portaled);
      modals.push(earlier);

      const event = escapeOn(earlier);
      expect(escapeWasHandled(event)).toBe(false);
      expect(event.defaultPrevented).toBe(false);
      expect(node.querySelector(menu)).not.toBeNull();
    });

    it(`${name}: when two dialogs were already open and the top one closes, Escape still closes the list`, () => {
      openDummyModal();
      const upper = openDummyModal();
      const node = mount(component);
      act(() => node.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());

      upper.remove();
      const event = escapeOn(document.body);
      expect(escapeWasHandled(event)).toBe(true);
      expect(node.querySelector(menu)).toBeNull();
    });

    it(`${name}: stops Escape propagation so an underlying dialog's own keydown listener does not also close it`, () => {
      const under = openDummyModal();
      let dialogClosed = false;
      under.addEventListener("keydown", (event) => {
        if (event.key === "Escape") dialogClosed = true;
      });
      const node = mount(component);
      act(() => node.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());

      const event = escapeOn(under);
      expect(node.querySelector(menu)).toBeNull();
      expect(escapeWasHandled(event)).toBe(true);
      expect(dialogClosed).toBe(false);
    });
  }
});
