// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SweepEndSizeField } from "@/components/SketchWorkspace";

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

describe("Audit gp35-14: SweepEndSizeField normalizes formula evaluating to current size", () => {
  it("replaces formula text with the formatted number on Enter/blur when value equals current size", () => {
    const onChange = vi.fn();
    const host = mount(createElement(SweepEndSizeField, { size: 100, onChange }));
    const input = host.querySelector<HTMLInputElement>("input")!;
    act(() => input.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "50*2");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(input.value).toBe("50*2");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("100");
  });
});
