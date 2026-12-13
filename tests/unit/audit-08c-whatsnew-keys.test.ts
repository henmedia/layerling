// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WhatsNewWindow } from "@/components/workplane/WhatsNewWindow";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mountWindow(onClose: () => void) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(WhatsNewWindow, { onClose })));
  const unmount = () => {
    act(() => root.unmount());
    host.remove();
  };
  cleanups.push(unmount);
  return { host, unmount };
}

describe("WhatsNewWindow keyboard isolation and focus restoration", () => {
  it("stops Delete and letter shortcuts from reaching window listeners while focused", () => {
    const onClose = vi.fn();
    mountWindow(onClose);
    const seenByEditor: string[] = [];
    const onWindowKey = (event: KeyboardEvent) => seenByEditor.push(event.key);
    window.addEventListener("keydown", onWindowKey);
    try {
      const target = document.activeElement as HTMLElement;
      act(() => {
        target.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
        target.dispatchEvent(new KeyboardEvent("keydown", { key: "h", bubbles: true, cancelable: true }));
        // Ctrl+S still passes through to the editor.
        target.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true }));
      });
    } finally {
      window.removeEventListener("keydown", onWindowKey);
    }
    expect(seenByEditor).toEqual(["s"]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on Escape, stops it from reaching window, and marks it handled", () => {
    const onClose = vi.fn();
    mountWindow(onClose);
    let reachedWindow = false;
    const onWindowKey = () => { reachedWindow = true; };
    window.addEventListener("keydown", onWindowKey);
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    try {
      act(() => {
        (document.activeElement as HTMLElement).dispatchEvent(event);
      });
    } finally {
      window.removeEventListener("keydown", onWindowKey);
    }
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(reachedWindow).toBe(false);
    expect(escapeWasHandled(event)).toBe(true);
  });

  it("restores focus to the previous element on close", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    cleanups.push(() => trigger.remove());
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    const { unmount } = mountWindow(() => {});
    expect(document.activeElement).not.toBe(trigger);

    unmount();
    expect(document.activeElement).toBe(trigger);
  });
});
