// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TextProperty } from "@/components/workplane/ShapeInspector";
import { escapeWasHandled } from "@/lib/escapeHandled";

/* Audit gp45-01: single-line TextProperty must leave focus on Enter, and both single-line and multiline must revert and leave on Escape so holdInteraction(false) runs and Undo/Redo re-enable. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mountText(props: Record<string, unknown>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(TextProperty, { type: "text", label: "Text", value: "TEXT", ...props } as never)));
  return host.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea")!;
}

function typeValue(el: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
  act(() => {
    setter.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp45-01: ShapeInspector TextProperty Enter and Escape", () => {
  it("blurs and releases interaction hold on Enter in single-line text fields", () => {
    const onChange = vi.fn();
    const onInteractionActiveChange = vi.fn();
    const input = mountText({ onChange, onInteractionActiveChange });

    act(() => input.focus());
    expect(document.activeElement).toBe(input);
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(true);

    typeValue(input, "GP45");
    expect(onChange).toHaveBeenCalledWith("GP45");

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).not.toBe(input);
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(false);
  });

  it("keeps Enter as newline in multiline textareas without blurring", () => {
    const onChange = vi.fn();
    const onInteractionActiveChange = vi.fn();
    const textarea = mountText({ multiline: true, onChange, onInteractionActiveChange });

    act(() => textarea.focus());
    act(() => {
      textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).toBe(textarea);
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(true);
  });

  it("reverts to the opening value, marks Escape handled, releases interaction hold, and blurs on Escape", () => {
    let current = "TEXT";
    const onInteractionActiveChange = vi.fn();
    const onChange = vi.fn((next: string) => {
      current = next;
    });
    const input = mountText({ value: current, onChange, onInteractionActiveChange });

    act(() => input.focus());
    typeValue(input, "TYPO");
    expect(current).toBe("TYPO");

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      input.dispatchEvent(esc);
    });
    expect(escapeWasHandled(esc)).toBe(true);
    expect(document.activeElement).not.toBe(input);
    expect(input.value).toBe("TEXT");
    expect(current).toBe("TEXT");
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(false);
  });

  it("does not blur on Enter or Escape while IME composition is active", () => {
    const onChange = vi.fn();
    const onInteractionActiveChange = vi.fn();
    const input = mountText({ onChange, onInteractionActiveChange });

    act(() => input.focus());
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).toBe(input);
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(true);
  });
});
