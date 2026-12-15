// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompactMeasureField } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function mountField(value: number, onChange: (value: number) => void) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(CompactMeasureField, {
      label: "Height",
      value,
      min: 0,
      max: 40,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange,
    }));
  });
  return host.querySelector<HTMLInputElement>("input")!;
}

describe("Audit gp3-08a: CompactMeasureField synchronous draftRef and arrow stepping", () => {
  it("accumulates consecutive ArrowUp keydowns in the same render tick and does not double-commit on blur", () => {
    const onChange = vi.fn();
    const input = mountField(2, onChange);

    act(() => {
      input.focus();
    });

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });

    expect(onChange.mock.calls.map(([v]) => v)).toEqual([2.1, 2.2]);

    act(() => {
      input.blur();
    });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("steps from a typed draft value on ArrowUp rather than resetting to the old prop value", () => {
    const onChange = vi.fn();
    const input = mountField(2, onChange);

    act(() => {
      input.focus();
    });
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "5");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });

    expect(onChange.mock.calls.map(([v]) => v)).toEqual([5.1]);

    act(() => {
      input.blur();
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
