// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InteractiveHelp } from "@/components/InteractiveHelp";
import { SecondaryToolbar } from "@/components/workplane/SecondaryToolbar";
import { ShapeContextMenu } from "@/components/workplane/ShapeContextMenu";
import { LISTED_SHORTCUTS } from "@/components/workplane/ShortcutsModal";
import { WhatsNewWindow } from "@/components/workplane/WhatsNewWindow";
import { customShortcutCommands, forgetCustomShortcutsCache, keyRefusal, runCustomShortcutKey, takenKeys, writeCustomShortcuts } from "@/lib/customShortcuts";
import { heldKeyIsDone } from "@/lib/heldKeys";
import { handleSketchEditorKey, type SketchEditorKeyActions } from "@/lib/sketchEditorKeys";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/* Audit gp37 E1: keys in lists and windows, in the Interactive Help, and keys that are held. */
const roots: Root[] = [];
function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(element));
  return host;
}
beforeEach(() => {
  window.localStorage.clear();
  forgetCustomShortcutsCache();
  document.elementFromPoint ??= () => null;
});
afterEach(() => {
  while (roots.length) act(() => roots.pop()!.unmount());
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("a key of your own in a part that keeps the letters typed in it (E1.1)", () => {
  const pressIn = (className: string, init: KeyboardEventInit = {}) => {
    const part = document.createElement("div");
    part.className = className;
    const inner = part.appendChild(document.createElement("span"));
    document.body.appendChild(part);
    const run = vi.fn();
    const event = new KeyboardEvent("keydown", { key: "g", code: "KeyG", bubbles: true, cancelable: true, ...init });
    Object.defineProperty(event, "target", { value: inner });
    const taken = runCustomShortcutKey(event, () => [{ id: "fillet", label: "Fillet", enabled: true, run }]);
    expect(run).toHaveBeenCalledTimes(taken ? 1 : 0);
    return taken;
  };

  it.each(["font-picker-button", "font-picker-list", "pattern-picker", "vase-drawing-window", "whats-new-window"])("does not run in .%s", (part) => {
    writeCustomShortcuts({ fillet: { combo: "G", label: "Fillet" } });
    expect(pressIn(part)).toBe(false);
  });

  it("runs where the editor's own keys do as well", () => {
    writeCustomShortcuts({ fillet: { combo: "G", label: "Fillet" } });
    // The grips of the object list keep their arrows only, the layer view its arrows and N, which no command can have.
    for (const part of ["outliner-drag-handle", "layer-view", "toolbar-icon"]) expect(pressIn(part), part).toBe(true);
    for (const combo of ["N", "Shift+N"]) expect(keyRefusal(combo, "fillet", takenKeys(LISTED_SHORTCUTS), {}), combo).toMatchObject({ reason: "taken" });
    // The pattern list lets the shortcuts with Ctrl through.
    writeCustomShortcuts({ fillet: { combo: "Ctrl+Alt+G", label: "Fillet" } });
    expect(pressIn("pattern-picker", { ctrlKey: true, altKey: true })).toBe(true);
    expect(pressIn("font-picker-list", { ctrlKey: true, altKey: true })).toBe(false);
  });
});

describe("the commands of the views in the history view (E1.2)", () => {
  const offered = (viewMode: "preview" | null) => {
    const base: Record<string, unknown> = {
      toolbarMode: "geometry", historyViewActive: true, viewMode, onViewModeChange: () => undefined,
      selectionFacts: { count: 0 }, sketchShapeOptions: { sides: 6, points: 5, innerRatio: 0.5, teeth: 12, module: 2 },
      attachmentCount: 0, selectionSetNames: [], objects: [], noteCount: 0, overhangAngle: 45, shapeCount: 0, hiddenShapeCount: 0,
    };
    mount(createElement(SecondaryToolbar, new Proxy(base, {
      get: (target, prop) => (prop in target ? target[prop as string] : typeof prop === "string" && prop.startsWith("on") ? () => undefined : false),
    }) as unknown as Parameters<typeof SecondaryToolbar>[0]));
    return Object.fromEntries(customShortcutCommands<{ id: string; enabled: boolean }>().map((command) => [command.id, command.enabled]));
  };

  it("cannot be switched on there, but the one that is on can be left", () => {
    expect(offered(null)).toMatchObject({ "view-preview": false, "view-presentation": false });
    expect(offered("preview")).toMatchObject({ "view-preview": true, "view-presentation": false });
  });
});

describe("the list of updates while the Interactive Help is on (E1.4)", () => {
  it("is used as it is: its button works and Esc closes it before the mode", () => {
    const onClose = vi.fn();
    const onExit = vi.fn();
    const list = mount(createElement(WhatsNewWindow, { onClose }));
    mount(createElement(InteractiveHelp, { onExit }));
    const close = list.querySelector<HTMLButtonElement>(".workspace-modal-header > button")!;
    act(() => close.click());
    expect(onClose).toHaveBeenCalledTimes(1);

    act(() => { close.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onExit).not.toHaveBeenCalled();
    act(() => { document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("outlines nothing behind the list, a greyed-out button neither", () => {
    const list = mount(createElement(WhatsNewWindow, { onClose: vi.fn() }));
    const behind = document.body.appendChild(document.createElement("button"));
    behind.disabled = true;
    behind.setAttribute("aria-label", "Group");
    behind.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
    mount(createElement(InteractiveHelp, { onExit: vi.fn() }));
    const under = vi.spyOn(document, "elementFromPoint").mockReturnValue(list.querySelector("strong"));
    const move = () => act(() => { window.dispatchEvent(new MouseEvent("pointermove", { clientX: 10, clientY: 10, bubbles: true })); });
    move();
    expect(document.querySelector("[data-help-hover]")).toBeNull();
    under.mockReturnValue(document.body);
    move();
    expect(document.querySelector("[data-help-hover]")).toBe(behind);
  });
});

describe("a held key does its work once (E1.5)", () => {
  const held = (init: Partial<KeyboardEvent> = {}) => ({ repeat: true, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...init });

  it("knows the keys that paste, duplicate and switch, and leaves the ones that go on by being held", () => {
    for (const key of ["v", "d", "b", "g", "l", "h", "e", "i"]) {
      expect(heldKeyIsDone(held({ ctrlKey: true }), key), key).toBe(true);
      expect(heldKeyIsDone(held({ metaKey: true }), key), key).toBe(true);
      expect(heldKeyIsDone(held({ ctrlKey: true, repeat: false }), key), key).toBe(false);
    }
    for (const key of ["v", "g", "l", "h", "o"]) expect(heldKeyIsDone(held({ ctrlKey: true, shiftKey: true }), key), key).toBe(true);
    for (const key of ["t", "m", "l", "n", "e", "b"]) expect(heldKeyIsDone(held(), key), key).toBe(true);
    for (const key of ["z", "y", "arrowup", "c", "a"]) expect(heldKeyIsDone(held({ ctrlKey: true }), key), key).toBe(false);
    for (const key of ["arrowleft", "r", "delete", "+"]) expect(heldKeyIsDone(held(), key), key).toBe(false);
    // Kept for the browser: Ctrl+Shift+D, Ctrl+Shift+I, and Alt is another key.
    for (const key of ["d", "i", "e", "b"]) expect(heldKeyIsDone(held({ ctrlKey: true, shiftKey: true }), key), key).toBe(false);
    expect(heldKeyIsDone(held({ altKey: true }), "l")).toBe(false);
  });

  it("keeps a held key of the sketch from the browser without running it again, undo and turning go on", () => {
    const names: Array<keyof SketchEditorKeyActions> = ["escape", "deleteSelection", "undo", "redo", "copy", "cut", "paste", "duplicate", "selectAll", "toggleLock", "addImage", "rotate45", "toggleNotes", "toggleNoteTool"];
    const spies = Object.fromEntries(names.map((name) => [name, vi.fn()])) as unknown as Record<keyof SketchEditorKeyActions, ReturnType<typeof vi.fn>>;
    const press = (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", { key, code: `Key${key.toUpperCase()}`, cancelable: true, repeat: true, ...init });
      handleSketchEditorKey(event, spies as unknown as SketchEditorKeyActions);
      return event.defaultPrevented;
    };
    for (const key of ["v", "d", "l", "i"]) expect(press(key, { ctrlKey: true }), key).toBe(true);
    expect(press("n")).toBe(true);
    expect(press("n", { shiftKey: true })).toBe(true);
    for (const name of ["paste", "duplicate", "toggleLock", "addImage", "toggleNotes", "toggleNoteTool"] as const) expect(spies[name], name).not.toHaveBeenCalled();
    press("z", { ctrlKey: true });
    press("r");
    expect(spies.undo).toHaveBeenCalledTimes(1);
    expect(spies.rotate45).toHaveBeenCalledTimes(1);
  });
});

describe("the context menu's keys on a Mac (E1.5)", () => {
  it("writes Option with its sign, as it writes Cmd and Shift", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)");
    const item = (key: string, shortcut: string) => ({ key, label: key, shortcut, onSelect: () => undefined });
    mount(createElement(ShapeContextMenu, {
      x: 0, y: 0, label: "menu", onClose: () => undefined,
      items: [item("copyTexture", "Alt+C"), item("pasteHere", "Ctrl+Shift+V")],
    } as Parameters<typeof ShapeContextMenu>[0]));
    expect(Array.from(document.querySelectorAll("kbd"), (key) => key.textContent)).toEqual(["⌥C", "⌘⇧V"]);
  });
});
