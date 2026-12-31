// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppFooter } from "@/components/AppFooter";
import { FOCUS_FOOTER_HIDE_MS, FOCUS_FOOTER_SHOW_MS } from "@/lib/focusMode";
import { setSimpleMode } from "@/lib/simpleMode";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function pointerEvent(type: string, init: { clientY?: number; pointerType?: string; buttons?: number } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientY: init.clientY ?? 0,
    buttons: init.buttons ?? 0,
  });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  return event;
}

function renderFooter(props: { focusFooterPeek?: boolean } = {}) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => {
    root!.render(
      createElement(AppFooter, {
        variant: "editor",
        version: "1.0.0",
        updateInfo: null,
        showHoverHints: false,
        focusFooterPeek: props.focusFooterPeek ?? true,
      }),
    );
  });
  return container.querySelector<HTMLElement>("footer.editor-legal");
}

describe("focus mode footer reveal at bottom edge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });
    document.documentElement.setAttribute("data-focus-mode", "on");
    document.documentElement.removeAttribute("data-view-mode");
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    act(() => setSimpleMode(false));
    document.documentElement.removeAttribute("data-focus-mode");
    document.documentElement.removeAttribute("data-view-mode");
    vi.useRealTimers();
  });

  it("reveals the footer after dwelling at the bottom edge with a mouse and cancels if leaving early", () => {
    const footer = renderFooter()!;
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);

    // Move into bottom edge, then leave before 300 ms: must not appear.
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 898, pointerType: "mouse" }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS - 50);
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 500, pointerType: "mouse" }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);

    // Dwell at the bottom edge for 300 ms: footer appears.
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899, pointerType: "mouse" }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);
  });

  it("allows hovering pen but ignores touch", () => {
    const footer = renderFooter()!;

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899, pointerType: "touch" }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 50);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899, pointerType: "pen", buttons: 0 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);
  });

  it("does not reveal while dragging with a pressed mouse button", () => {
    const footer = renderFooter()!;

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899, pointerType: "mouse", buttons: 1 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 100);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);

    // Pressing the mouse button during dwell cancels the pending reveal.
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899, pointerType: "mouse", buttons: 0 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS - 50);
      window.dispatchEvent(pointerEvent("pointerdown", { clientY: 899, pointerType: "mouse", buttons: 1 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);
  });

  it("hides shortly after the pointer leaves upward or downward without flickering on quick return", () => {
    const footer = renderFooter()!;

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);

    // Leave downward (out of window), then return before hide delay: stays visible without flickering.
    act(() => {
      document.documentElement.dispatchEvent(new MouseEvent("pointerleave"));
      vi.advanceTimersByTime(FOCUS_FOOTER_HIDE_MS - 50);
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 895 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_HIDE_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);

    // Leave upward and stay away: hides after 300 ms.
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 400 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_HIDE_MS - 10);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);
  });

  it("stays visible while keyboard focus is inside the footer and hides once focus leaves", () => {
    const footer = renderFooter()!;
    const link = footer.querySelector<HTMLAnchorElement>("a")!;

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
      link.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 200 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_HIDE_MS + 200);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);

    act(() => {
      link.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: document.body }));
      vi.advanceTimersByTime(FOCUS_FOOTER_HIDE_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);
  });

  it("stays hidden in preview/presentation mode and resets when leaving focus mode", () => {
    const footer = renderFooter()!;
    document.documentElement.setAttribute("data-view-mode", "preview");

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 100);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);

    document.documentElement.removeAttribute("data-view-mode");
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);

    // Leaving focus mode clears the revealed state immediately.
    renderFooter({ focusFooterPeek: false });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);
  });

  it("renders nothing in simple mode without a memory meter", () => {
    act(() => setSimpleMode(true));
    const footer = renderFooter();
    expect(footer).toBeNull();
  });

  it("triggers in the outer 5-12 px band on empty space, ignores controls there, and still triggers in the lower 5 px everywhere", () => {
    const footer = renderFooter()!;
    const canvas = document.body.appendChild(document.createElement("canvas"));
    const button = document.body.appendChild(document.createElement("button"));
    const span = button.appendChild(document.createElement("span"));
    const select = document.body.appendChild(document.createElement("select"));
    const input = document.body.appendChild(document.createElement("input"));
    const link = document.body.appendChild(document.createElement("a"));
    link.href = "#top";
    const scrollbar = document.body.appendChild(document.createElement("div"));
    scrollbar.className = "view-scrollbar view-scrollbar-x";
    const track = scrollbar.appendChild(document.createElement("div"));
    track.setAttribute("role", "scrollbar");

    try {
      // Between 5 and 12 px (y = 890 on innerHeight 900): controls do not trigger the footer.
      for (const control of [button, span, select, input, link, scrollbar, track]) {
        act(() => {
          control.dispatchEvent(pointerEvent("pointermove", { clientY: 890, pointerType: "mouse" }));
          vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 50);
        });
        expect(footer.classList.contains("focus-footer-shown")).toBe(false);
      }

      // Moving from empty space onto a control within 5-12 px cancels a pending dwell.
      act(() => {
        canvas.dispatchEvent(pointerEvent("pointermove", { clientY: 890, pointerType: "mouse" }));
        vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS - 50);
        button.dispatchEvent(pointerEvent("pointermove", { clientY: 890, pointerType: "mouse" }));
        vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 50);
      });
      expect(footer.classList.contains("focus-footer-shown")).toBe(false);

      // Dwelling on empty canvas at 10 px from bottom (y = 890) reveals the footer.
      act(() => {
        canvas.dispatchEvent(pointerEvent("pointermove", { clientY: 890, pointerType: "mouse" }));
        vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
      });
      expect(footer.classList.contains("focus-footer-shown")).toBe(true);

      // Hide again before testing the lower 5 px over a control.
      act(() => {
        canvas.dispatchEvent(pointerEvent("pointermove", { clientY: 400, pointerType: "mouse" }));
        vi.advanceTimersByTime(FOCUS_FOOTER_HIDE_MS + 50);
      });
      expect(footer.classList.contains("focus-footer-shown")).toBe(false);

      // Lower 5 px (y = 897) triggers even over a button.
      act(() => {
        button.dispatchEvent(pointerEvent("pointermove", { clientY: 897, pointerType: "mouse" }));
        vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
      });
      expect(footer.classList.contains("focus-footer-shown")).toBe(true);
    } finally {
      canvas.remove();
      button.remove();
      select.remove();
      input.remove();
      link.remove();
      scrollbar.remove();
    }
  });
});
