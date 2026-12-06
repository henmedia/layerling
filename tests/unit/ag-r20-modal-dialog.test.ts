// @vitest-environment jsdom
import { createElement, useRef } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isSaveShortcut } from "@/lib/keyPressed";
import { keepTabInDialog, useModalDialog } from "@/lib/useModalDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

const tab = (shiftKey = false) => ({ key: "Tab", shiftKey, preventDefault: vi.fn() });

function dialogWithButtons() {
  const outside = document.createElement("button");
  outside.textContent = "behind";
  document.body.append(outside);
  const dialog = document.createElement("div");
  dialog.setAttribute("aria-modal", "true");
  dialog.tabIndex = -1;
  dialog.innerHTML = "<button id=a>a</button><input id=b><button id=c disabled>c</button><button id=d>d</button>";
  document.body.append(dialog);
  return { outside, dialog, first: dialog.querySelector<HTMLElement>("#a")!, last: dialog.querySelector<HTMLElement>("#d")! };
}

describe("Ctrl+S is told apart on every keyboard", () => {
  it("is Ctrl+S or Cmd+S, not with Shift or Alt", () => {
    expect(isSaveShortcut({ key: "s", code: "KeyS", ctrlKey: true })).toBe(true);
    expect(isSaveShortcut({ key: "S", code: "KeyS", metaKey: true })).toBe(true);
    expect(isSaveShortcut({ key: "s", code: "KeyS", ctrlKey: true, shiftKey: true })).toBe(false);
    expect(isSaveShortcut({ key: "s", code: "KeyS", ctrlKey: true, altKey: true })).toBe(false);
    expect(isSaveShortcut({ key: "s", code: "KeyS" })).toBe(false);
  });

  it("is found on a Cyrillic keyboard by the key's place", () => {
    expect(isSaveShortcut({ key: "ы", code: "KeyS", ctrlKey: true })).toBe(true);
  });
});

describe("Tab goes round inside a dialog", () => {
  it("goes from the last stop to the first and, with Shift, from the first to the last", () => {
    const { dialog, first, last } = dialogWithButtons();
    last.focus();
    const forward = tab();
    expect(keepTabInDialog(dialog, forward)).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(forward.preventDefault).toHaveBeenCalled();
    const back = tab(true);
    expect(keepTabInDialog(dialog, back)).toBe(true);
    expect(document.activeElement).toBe(last);
  });

  it("leaves a Tab in the middle to the browser", () => {
    const { dialog, first } = dialogWithButtons();
    first.focus();
    const press = tab();
    expect(keepTabInDialog(dialog, press)).toBe(false);
    expect(press.preventDefault).not.toHaveBeenCalled();
  });

  it("from the dialog's own card, Shift+Tab goes to the last stop and not to the page", () => {
    const { dialog, last } = dialogWithButtons();
    dialog.focus();
    expect(keepTabInDialog(dialog, tab(true))).toBe(true);
    expect(document.activeElement).toBe(last);
  });

  it("brings the focus back in when it is on the page behind", () => {
    const { outside, dialog, first } = dialogWithButtons();
    outside.focus();
    expect(keepTabInDialog(dialog, tab())).toBe(true);
    expect(document.activeElement).toBe(first);
  });
});

describe("useModalDialog", () => {
  function Dialog({ onEscape }: { onEscape?: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    const card = useRef<HTMLDivElement>(null);
    useModalDialog(ref, { onEscape, focusOnOpen: card });
    return createElement("div", { ref, "aria-modal": "true" },
      createElement("div", { ref: card, tabIndex: -1, id: "card" }, createElement("button", { id: "ok" }, "ok")));
  }

  it("takes the focus, answers Escape, and gives the focus back when it closes", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const onEscape = vi.fn();
    act(() => root.render(createElement(Dialog, { onEscape })));
    expect(document.activeElement?.id).toBe("card");
    const press = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.getElementById("card")!.dispatchEvent(press);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(press.defaultPrevented).toBe(true);
    act(() => root.unmount());
    expect(document.activeElement).toBe(opener);
  });

  it("answers Escape and holds Tab also when the focus fell to the page's body (review round 1)", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const onEscape = vi.fn();
    act(() => root.render(createElement(Dialog, { onEscape })));
    (document.activeElement as HTMLElement).blur();
    expect(document.activeElement).toBe(document.body);
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    document.body.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(onEscape).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
  });

  it("a dialog's own Escape inside it comes first, the hook answers only from the body (review round 2)", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const onEscape = vi.fn();
    function OwnEscape() {
      const ref = useRef<HTMLDivElement>(null);
      useModalDialog(ref, { onEscape, ownEscapeInside: true });
      // Stops the key without preventDefault, as a colour picker inside does; React may listen on the document itself.
      return createElement("div", { ref, "aria-modal": "true" },
        createElement("button", { id: "inside" }, "ok"));
    }
    act(() => root.render(createElement(OwnEscape)));
    document.getElementById("inside")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(onEscape).toHaveBeenCalledTimes(0);
    const onWindow = vi.fn();
    window.addEventListener("keydown", onWindow);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    window.removeEventListener("keydown", onWindow);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(onWindow).toHaveBeenCalledTimes(0);
    act(() => root.unmount());
  });

  it("leaves Escape alone for a dialog that handles it itself", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(createElement(Dialog, {})));
    const press = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.getElementById("card")!.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(false);
    act(() => root.unmount());
  });
});
