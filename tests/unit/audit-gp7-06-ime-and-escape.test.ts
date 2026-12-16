// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { PrinterPlaySetting } from "@/components/workplane/PrinterPlaySetting";
import { SweepEndSizeField } from "@/components/SketchWorkspace";
import { CompactMeasureField } from "@/components/workplane/ShapeInspector";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

function dispatchComposingKey(target: HTMLElement, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, isComposing: true });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

describe("Audit gp7-06: IME composition guards and Escape marking in number fields", () => {
  it("EdgeModifierSlider ignores Enter and Escape during IME composition", () => {
    const onEnter = vi.fn();
    const host = mount(
      createElement(EdgeModifierSlider, {
        label: "Radius",
        value: 2,
        min: 0,
        max: 10,
        step: 0.5,
        length: true,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange: () => {},
        onEnter,
      }),
    );
    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    expect(document.activeElement).toBe(input);

    dispatchComposingKey(input, "Enter");
    expect(document.activeElement).toBe(input);
    expect(onEnter).not.toHaveBeenCalled();

    dispatchComposingKey(input, "Escape");
    expect(document.activeElement).toBe(input);
  });

  it("CompactMeasureField ignores Enter/Escape during IME composition and marks Escape as handled", () => {
    const host = mount(
      createElement(CompactMeasureField, {
        label: "Thickness",
        value: 2,
        min: 0.4,
        max: 20,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange: () => {},
      }),
    );
    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    expect(document.activeElement).toBe(input);

    dispatchComposingKey(input, "Enter");
    expect(document.activeElement).toBe(input);

    dispatchComposingKey(input, "Escape");
    expect(document.activeElement).toBe(input);

    // Non-composing Escape blurs and marks the event handled so outer listeners do not also fire.
    let seenHandled = false;
    const listener = (e: KeyboardEvent) => {
      seenHandled = escapeWasHandled(e);
    };
    window.addEventListener("keydown", listener);
    try {
      const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => {
        input.dispatchEvent(esc);
      });
      expect(document.activeElement).not.toBe(input);
      expect(escapeWasHandled(esc) || seenHandled).toBe(true);
    } finally {
      window.removeEventListener("keydown", listener);
    }
  });

  it("PrinterPlaySetting ignores Enter and Escape during IME composition", () => {
    const host = mount(createElement(PrinterPlaySetting, {}));
    const input = host.querySelector<HTMLInputElement>("#workspace-printer-play-input")!;
    act(() => input.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "0.2");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(document.activeElement).toBe(input);

    dispatchComposingKey(input, "Enter");
    expect(document.activeElement).toBe(input);

    dispatchComposingKey(input, "Escape");
    expect(input.value).toBe("0.2");
  });

  it("the sweep's end size is not taken on Escape, and is on Enter", () => {
    const onChange = vi.fn();
    const host = mount(createElement(SweepEndSizeField, { size: 100, onChange }));
    const input = host.querySelector<HTMLInputElement>("input")!;
    const type = (text: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const press = (key: string) => act(() => void input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
    act(() => input.focus());
    type("50");
    press("Escape");
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("100");
    act(() => input.focus());
    type("50");
    press("Enter");
    expect(onChange).toHaveBeenCalledExactlyOnceWith(50);
  });
});
