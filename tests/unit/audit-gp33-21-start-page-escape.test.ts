// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useRef, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FontPicker } from "@/components/workplane/FontPicker";
import { ShapeContextMenu } from "@/components/workplane/ShapeContextMenu";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { editorKeysHeld, modalHoldsKeys } from "@/lib/editorKeyTargets";
import { escapeWasHandled } from "@/lib/escapeHandled";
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

/* The same for its menus and panels, which listen on the page without being dialogs (cross-read of round 1, no. 1). */
describe("Escape on the start page while a menu or panel was left open in the editor", () => {
  const menus: Array<[string, (close: () => void) => ReactElement]> = [
    ["the menu of a shape", (onClose) => createElement(ShapeContextMenu, { x: 1, y: 1, label: "Box", items: [{ key: "a", label: "A", onSelect: () => {} }], onClose } as never)],
    ["the menu of the grid", (onClose) => createElement(SnapGridPointerMenu, { x: 1, y: 1, units: "Millimeters", customGrids: [], snap: "1", onSnapChange: () => {}, onClose } as never)],
  ];
  it.each(menus)("%s leaves it alone there, and closes with it in the editor", (_name, menu) => {
    const close = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const draw = (active: boolean) => act(() => root.render(createElement("div", { className: active ? "editor-stage active" : "editor-stage" }, menu(close))));
    draw(false);
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const event = key("Escape");
    expect(close).not.toHaveBeenCalled();
    expect(event.defaultPrevented || escapeWasHandled(event)).toBe(false);
    draw(true);
    expect(escapeWasHandled(key("Escape"))).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("the list of fonts as well", () => {
    Element.prototype.scrollIntoView ??= () => {};
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const draw = (active: boolean) => act(() => root.render(createElement("div", { className: active ? "editor-stage active" : "editor-stage" },
      createElement(FontPicker, { label: "Font", value: "a", sample: "abc", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }], onChange: () => {} } as never))));
    draw(true);
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const button = host.querySelector("button")!;
    act(() => button.click());
    expect(button.getAttribute("aria-expanded")).toBe("true");
    draw(false);
    expect(escapeWasHandled(key("Escape"))).toBe(false);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    draw(true);
    expect(escapeWasHandled(key("Escape"))).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("is asked for in every panel of the editor that listens for Escape on the page", () => {
    // Listeners on the page itself, by the function they hand over. Exempt: the colour preview, which only ends itself.
    const folder = resolve("apps/web/src/components/workplane");
    const without: string[] = [];
    let seen = 0;
    for (const file of readdirSync(folder).filter((name) => /\.tsx?$/.test(name))) {
      const source = readFileSync(resolve(folder, file), "utf8");
      for (const name of new Set([...source.matchAll(/(?:window|document)\.addEventListener\("keydown", (\w+)/g)].map((found) => found[1]))) {
        for (const { index } of source.matchAll(new RegExp(`const ${name} = \\((?:event|e): KeyboardEvent\\) => \\{`, "g"))) {
          const body = source.slice(index, source.indexOf("\n    };", index));
          if (!body.includes('"Escape"') || body.includes('if (event.key === "Escape") clear();')) continue;
          seen += 1;
          if (!/editorKeysHeld\(\)|editorStageActive\(\)/.test(body)) without.push(`${file}: ${name}`);
        }
      }
    }
    expect(seen).toBeGreaterThanOrEqual(10);
    expect(without).toEqual([]);
  });
});
