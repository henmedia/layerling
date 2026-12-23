// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { editorKeysHeld, modalHoldsKeys } from "@/lib/editorKeyTargets";
import { useModalDialog } from "@/lib/useModalDialog";

/* The settings left open in the editor kept Escape and Tab on the start page in front of it (gp33-05, open). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

function Dialog({ name, onEscape }: { name: string; onEscape: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useModalDialog(ref, { onEscape });
  return createElement("div", { ref, "aria-modal": "true", tabIndex: -1, className: name }, createElement("button", null, name));
}

/** The page: the start page's own dialog (or none), then the editor's stage with its settings open. */
function mount(active: boolean, startDialog: (() => void) | null, settings: () => void) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement("div", null,
    createElement("button", { className: "card" }, "card"),
    startDialog ? createElement(Dialog, { name: "start", onEscape: startDialog }) : null,
    createElement("div", { className: active ? "editor-stage active" : "editor-stage" }, createElement(Dialog, { name: "settings", onEscape: settings })))));
  cleanups.push(() => { act(() => root.unmount()); host.remove(); });
  return host;
}
function key(name: string, target: Element = document.body) {
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
  act(() => void target.dispatchEvent(event));
  return event;
}

describe("Keys on the start page while the editor's settings were left open", () => {
  it("are not held or taken by the settings nobody sees", () => {
    const settings = vi.fn();
    const host = mount(false, null, settings);
    expect(modalHoldsKeys()).toBe(false);
    // The editor's own keys stay held: the start page is in front of it.
    expect(editorKeysHeld()).toBe(true);
    expect(key("Escape").defaultPrevented).toBe(false);
    expect(settings).not.toHaveBeenCalled();
    const card = host.querySelector<HTMLElement>(".card")!;
    card.focus();
    expect(key("Tab", card).defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(card);
  });

  it("go to a dialog of the start page, although the settings come later in the page", () => {
    const start = vi.fn();
    const settings = vi.fn();
    mount(false, start, settings);
    expect(modalHoldsKeys()).toBe(true);
    key("Escape");
    expect(start).toHaveBeenCalledTimes(1);
    expect(settings).not.toHaveBeenCalled();
  });

  it("go to the settings while the editor is in front", () => {
    const settings = vi.fn();
    mount(true, null, settings);
    expect(modalHoldsKeys()).toBe(true);
    expect(key("Escape").defaultPrevented).toBe(true);
    expect(settings).toHaveBeenCalledTimes(1);
  });
});
