// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { InteractiveHelp } from "@/components/InteractiveHelp";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let menuRoot: Root | null = null;
let helpRoot: Root | null = null;
let menuHost: HTMLElement | null = null;
let helpHost: HTMLElement | null = null;

function mountInto(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  return { host, root };
}

function escapeOn(target: EventTarget, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

afterEach(() => {
  act(() => {
    helpRoot?.unmount();
    menuRoot?.unmount();
  });
  helpHost?.remove();
  menuHost?.remove();
  helpRoot = null;
  menuRoot = null;
  helpHost = null;
  menuHost = null;
});

describe("Audit gp5-08b: InteractiveHelp respects already-handled Escape and IME composition", () => {
  const menus = [
    { name: "LanguageSwitch", component: LanguageSwitch, selector: ".language-dropdown-menu" },
    { name: "ThemeSwitch", component: ThemeSwitch, selector: ".theme-dropdown-menu" },
  ] as const;

  for (const { name, component, selector } of menus) {
    it(`does not exit when ${name} opened earlier already handled Escape; second Escape exits`, () => {
      const mountedMenu = mountInto(createElement(component));
      menuHost = mountedMenu.host;
      menuRoot = mountedMenu.root;
      act(() => menuHost!.querySelector<HTMLButtonElement>(".theme-switch-button")!.click());
      expect(menuHost.querySelector(selector)).not.toBeNull();

      const onExit = vi.fn();
      const mountedHelp = mountInto(createElement(InteractiveHelp, { onExit }));
      helpHost = mountedHelp.host;
      helpRoot = mountedHelp.root;

      const first = escapeOn(document.body);
      expect(menuHost.querySelector(selector)).toBeNull();
      expect(escapeWasHandled(first)).toBe(true);
      expect(onExit).not.toHaveBeenCalled();

      const second = escapeOn(document.body);
      expect(escapeWasHandled(second)).toBe(true);
      expect(second.defaultPrevented).toBe(true);
      expect(onExit).toHaveBeenCalledTimes(1);
    });
  }

  it("ignores Escape while IME is composing", () => {
    const onExit = vi.fn();
    const mountedHelp = mountInto(createElement(InteractiveHelp, { onExit }));
    helpHost = mountedHelp.host;
    helpRoot = mountedHelp.root;

    const event = escapeOn(document.body, { isComposing: true });
    expect(onExit).not.toHaveBeenCalled();
    expect(escapeWasHandled(event)).toBe(false);
  });

  it("marks Escape handled when exiting on its own", () => {
    const onExit = vi.fn();
    const mountedHelp = mountInto(createElement(InteractiveHelp, { onExit }));
    helpHost = mountedHelp.host;
    helpRoot = mountedHelp.root;

    const event = escapeOn(document.body);
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(escapeWasHandled(event)).toBe(true);
    expect(event.defaultPrevented).toBe(true);
  });
});
