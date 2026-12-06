// @vitest-environment jsdom
import { createElement, useRef } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/customFonts", async (original) => ({
  ...(await original<typeof import("@/lib/customFonts")>()),
  typefaceFromFontFile: vi.fn(async (_bytes: ArrayBuffer, name: string) => ({ id: `font-${name}`, name, family: name })),
}));
vi.mock("@/lib/customFontStore", () => ({
  storeCustomFont: vi.fn(async () => undefined),
  storedCustomFonts: vi.fn(async () => []),
  deleteStoredCustomFont: vi.fn(async () => undefined),
  onStoredCustomFontsChanged: () => () => undefined,
}));

import { escapeWasHandled } from "@/lib/escapeHandled";
import { moveMenuFocus } from "@/lib/menuKeys";
import { useModalDialog } from "@/lib/useModalDialog";
import { installRangeTouch } from "@/lib/rangeTouch";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { FavoriteContextMenu } from "@/components/workplane/FavoritesBar";
import { CommandPalette } from "@/components/workplane/CommandPalette";
import { FontManagerPanel } from "@/components/workplane/FontManagerPanel";
import { typefaceFromFontFile } from "@/lib/customFonts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

const keydown = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
};

describe("the colour picker's Tab stays in it while the settings are open (round 21, seen in Edge)", () => {
  function Settings() {
    const ref = useRef<HTMLDivElement>(null);
    useModalDialog(ref, { onEscape: () => undefined, ownEscapeInside: true });
    return createElement("div", { ref, "aria-modal": "true", role: "dialog", tabIndex: -1 }, createElement("button", { id: "first" }, "help"), createElement("button", { id: "trigger" }, "colour"));
  }
  it("goes round the popup, not back to the settings' first button", () => {
    act(() => root!.render(createElement(Settings)));
    const popover = document.createElement("div");
    popover.setAttribute("data-modal-popover", "");
    popover.innerHTML = "<div id=area tabindex=0></div><input id=hex><button id=reset>reset</button>";
    document.body.append(popover);
    const reset = popover.querySelector<HTMLElement>("#reset")!;
    reset.focus();
    const forward = keydown(reset, "Tab");
    expect(forward.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("area");
    keydown(document.activeElement!, "Tab", { shiftKey: true });
    expect(document.activeElement?.id).toBe("reset");
    // Between its own stops the browser moves on as usual.
    popover.querySelector<HTMLElement>("#hex")!.focus();
    expect(keydown(document.activeElement!, "Tab").defaultPrevented).toBe(false);
  });
});

describe("the arrow keys of a list that opens from a button", () => {
  it("go down, up, round, to the first and the last, past entries switched off", () => {
    const menu = document.createElement("div");
    menu.innerHTML = "<button role=menuitem id=a></button><button role=menuitemradio id=b disabled></button><button role=menuitemcheckbox id=c></button><button role=menuitem id=d></button>";
    document.body.append(menu);
    const press = (key: string) => moveMenuFocus(menu, { key, preventDefault: () => undefined });
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement?.id).toBe("a");
    press("ArrowDown");
    expect(document.activeElement?.id).toBe("c");
    press("ArrowDown");
    press("ArrowDown");
    expect(document.activeElement?.id).toBe("a");
    press("ArrowUp");
    expect(document.activeElement?.id).toBe("d");
    press("Home");
    expect(document.activeElement?.id).toBe("a");
    press("End");
    expect(document.activeElement?.id).toBe("d");
    expect(press("Enter")).toBe(false);
    expect(moveMenuFocus(menu, { key: "ArrowDown", ctrlKey: true, preventDefault: () => undefined })).toBe(false);
  });
});

describe("Escape on an open language or theme list closes only the list (round 21)", () => {
  for (const [name, component] of [["language", LanguageSwitch], ["theme", ThemeSwitch]] as const) {
    it(`${name}: marks the key for the editor, which keeps the selection, and gives the button the focus back`, () => {
      act(() => root!.render(createElement(component)));
      const button = host.querySelector<HTMLButtonElement>(".theme-switch-button")!;
      act(() => button.click());
      expect(host.querySelector("[role=menu]")).not.toBeNull();
      // The arrow goes into the list.
      keydown(button, "ArrowDown");
      expect(host.querySelector("[role=menu]")!.contains(document.activeElement)).toBe(true);
      let seenByEditor: boolean | null = null;
      const editor = (event: KeyboardEvent) => {
        seenByEditor = escapeWasHandled(event);
      };
      window.addEventListener("keydown", editor);
      keydown(document.activeElement!, "Escape");
      window.removeEventListener("keydown", editor);
      expect(seenByEditor).toBe(true);
      expect(host.querySelector("[role=menu]")).toBeNull();
      expect(document.activeElement).toBe(button);
    });
  }
});

describe("Escape on a favourite's menu gives the focus back to the button it was opened on (round 21)", () => {
  it("marks the key and focuses the button again", () => {
    const tool = document.createElement("button");
    document.body.append(tool);
    tool.focus();
    const onClose = vi.fn();
    act(() =>
      root!.render(
        createElement(FavoriteContextMenu, {
          menu: { id: "box", label: "Box", x: 10, y: 10, inBar: false },
          favorites: { ids: [], floating: false, columns: 1 } as never,
          onClose,
        }),
      ),
    );
    expect(document.querySelector(".favorite-context-menu")!.contains(document.activeElement)).toBe(true);
    let seen: boolean | null = null;
    const editor = (event: KeyboardEvent) => {
      seen = escapeWasHandled(event);
    };
    window.addEventListener("keydown", editor);
    keydown(document.activeElement!, "Escape");
    window.removeEventListener("keydown", editor);
    expect(seen).toBe(true);
    expect(onClose).toHaveBeenCalled();
    expect(document.activeElement).toBe(tool);
  });
});

describe("the command search keeps its keys when the search field lost the focus (round 21)", () => {
  const commands = [
    { id: "a", label: "Alpha", group: "G", enabled: true, run: vi.fn() },
    { id: "b", label: "Beta", group: "G", enabled: true, run: vi.fn() },
  ];
  it("keeps the focus in the field on a press on the footer, closes on Escape from the body and lets Tab move on", () => {
    Element.prototype.scrollIntoView = () => undefined;
    const onClose = vi.fn();
    act(() => root!.render(createElement(CommandPalette, { commands, onClose })));
    const input = document.querySelector<HTMLInputElement>(".command-palette input")!;
    expect(document.activeElement).toBe(input);
    const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    act(() => {
      document.querySelector(".command-palette-footer")!.dispatchEvent(press);
    });
    expect(press.defaultPrevented).toBe(true);
    // In the field Tab is the browser's again (it went nowhere before).
    expect(keydown(input, "Tab").defaultPrevented).toBe(false);
    // From the body, where a click on the dimmed page leaves it, Escape still closes the window.
    input.blur();
    keydown(document.body, "Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("several font files dropped at once are all added (round 21)", () => {
  it("reads each of them, not only the first", async () => {
    const onUse = vi.fn();
    act(() =>
      root!.render(
        createElement(FontManagerPanel, { canApply: true, loadRuntime: async () => ({}) as never, onUse, onNotice: () => undefined, onClose: () => undefined }),
      ),
    );
    const files = ["A.ttf", "B.otf", "C.woff"].map((name) => new File([new Uint8Array([1, 2, 3])], name));
    const drop = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(drop, "dataTransfer", { value: { files, types: ["Files"] } });
    await act(async () => {
      document.querySelector(".font-manager-drop")!.dispatchEvent(drop);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(vi.mocked(typefaceFromFontFile).mock.calls.map((call) => call[1])).toEqual(["A.ttf", "B.otf", "C.woff"]);
    // A selected text gets the last one, once.
    expect(onUse).toHaveBeenCalledTimes(1);
    expect(onUse).toHaveBeenCalledWith("font-C.woff");
  });
});

describe("a finger on a slider's knob keeps it while it strays up or down (round 21, seen in Edge)", () => {
  it("keeps the touch from scrolling until the finger is lifted", () => {
    if (typeof PointerEvent === "undefined") {
      (globalThis as { PointerEvent?: unknown }).PointerEvent = class extends MouseEvent {
        pointerId: number;
        pointerType: string;
        isPrimary: boolean;
        constructor(type: string, init: PointerEventInit = {}) {
          super(type, init);
          this.pointerId = init.pointerId ?? 0;
          this.pointerType = init.pointerType ?? "";
          this.isPrimary = init.isPrimary ?? false;
        }
      };
    }
    // jsdom cannot send a trusted press, and the module leaves untrusted ones alone: its listener is called directly.
    const listen = vi.spyOn(window, "addEventListener");
    installRangeTouch();
    const press = listen.mock.calls.find((call) => call[0] === "pointerdown")![1] as (event: PointerEvent) => void;
    listen.mockRestore();
    const input = document.createElement("input");
    input.type = "range";
    input.style.pointerEvents = "none";
    document.body.append(input);
    input.getBoundingClientRect = () => ({ left: 0, top: 0, right: 217, bottom: 16, width: 217, height: 16, x: 0, y: 0, toJSON: () => ({}) });
    const pointer = (clientX: number) =>
      press({ isTrusted: true, target: input, clientX, clientY: 8, pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, buttons: 1, preventDefault: () => undefined, stopPropagation: () => undefined } as unknown as PointerEvent);
    const touchmove = () => {
      const event = new Event("touchmove", { bubbles: true, cancelable: true });
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(touchmove()).toBe(false);
    pointer(108.5);
    expect(touchmove()).toBe(true);
    window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 7, pointerType: "touch" }));
    expect(touchmove()).toBe(false);
  });
});
