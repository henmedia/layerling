// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppFooter } from "@/components/AppFooter";
import { FOCUS_FOOTER_SHOW_MS } from "@/lib/focusMode";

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

function renderFooter() {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => {
    root!.render(
      createElement(AppFooter, {
        variant: "editor",
        version: "1.0.0",
        updateInfo: null,
        showHoverHints: false,
        focusFooterPeek: true,
      }),
    );
  });
  return container.querySelector<HTMLElement>("footer.editor-legal")!;
}

describe("GP43-04: focus mode footer never gets stuck or interferes with active tools", () => {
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
    document.body.innerHTML = "";
    document.documentElement.removeAttribute("data-focus-mode");
    document.documentElement.removeAttribute("data-view-mode");
    vi.useRealTimers();
  });

  it("hides immediately and blurs the footer link when clicking outside (e.g. a 3D canvas that does not fire focusout)", () => {
    const footer = renderFooter();
    const link = footer.querySelector<HTMLAnchorElement>("a")!;
    const canvas = document.body.appendChild(document.createElement("canvas"));

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
      link.focus();
      link.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);
    expect(document.activeElement).toBe(link);

    // Clicking the 3D canvas dispatches pointerdown without firing focusout (preventDefault on canvas).
    act(() => {
      canvas.dispatchEvent(pointerEvent("pointerdown", { clientY: 400, buttons: 1 }));
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);
    expect(footer.contains(document.activeElement)).toBe(false);
  });

  it("hides immediately and does not stay open when dragging downward toward the bottom edge", () => {
    const footer = renderFooter();
    const canvas = document.body.appendChild(document.createElement("canvas"));

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);

    act(() => {
      canvas.dispatchEvent(pointerEvent("pointerdown", { clientY: 400, buttons: 2 }));
      canvas.dispatchEvent(pointerEvent("pointermove", { clientY: 890, buttons: 2 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 100);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);
  });

  it("does not reveal when dwelling at the bottom edge over an open window or menu, but does over a panel at the side", () => {
    const footer = renderFooter();
    const panel = document.body.appendChild(document.createElement("div"));
    panel.setAttribute("role", "dialog");
    const button = panel.appendChild(document.createElement("button"));

    act(() => {
      button.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 100);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);

    panel.removeAttribute("role");
    panel.className = "shape-inspector";
    act(() => {
      button.dispatchEvent(pointerEvent("pointermove", { clientY: 899 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 100);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);
  });

  it("does not reveal while actively drawing a sketch stroke (click-move-click with no button pressed)", () => {
    const footer = renderFooter();
    const preview = document.body.appendChild(document.createElement("div"));
    preview.className = "sketch-preview-line";

    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899, buttons: 0 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS + 100);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(false);

    preview.remove();
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", { clientY: 899, buttons: 0 }));
      vi.advanceTimersByTime(FOCUS_FOOTER_SHOW_MS);
    });
    expect(footer.classList.contains("focus-footer-shown")).toBe(true);
  });
});
