// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RangeProperty } from "@/components/workplane/ShapeInspector";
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

describe("Audit gp2-08a: RangeProperty rapid stepping uses synchronous draftRef", () => {
  it("accumulates consecutive wheel notches fired within the same render tick", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onChange = vi.fn();
    act(() => {
      root!.render(createElement(RangeProperty, {
        id: "width",
        label: "Width",
        value: 20,
        min: 1,
        max: 200,
        step: 1,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange,
      }));
    });

    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => {
      input.focus();
    });

    // Two wheel events dispatched in a single batch before React commits state updates.
    act(() => {
      input.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
      input.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    });

    expect(onChange.mock.calls.map(([v]) => v)).toEqual([21, 22]);
    expect(input.value).toBe("22");

    // Leaving the field after stepping must not re-commit.
    act(() => {
      input.blur();
    });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("accumulates consecutive ArrowUp keydowns fired within the same render tick", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onChange = vi.fn();
    act(() => {
      root!.render(createElement(RangeProperty, {
        id: "width",
        label: "Width",
        value: 20,
        min: 1,
        max: 200,
        step: 1,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange,
      }));
    });

    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => {
      input.focus();
    });

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });

    expect(onChange.mock.calls.map(([v]) => v)).toEqual([21, 22]);
  });
});
