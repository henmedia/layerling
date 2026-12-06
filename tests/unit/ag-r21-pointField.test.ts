// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PointCoordinateField } from "@/components/workplane/ViewportOverlays";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* Antigravity, round 21: a reference point's coordinate field set the value Escape was meant to cancel. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mount(onCommit: (value: number) => void) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(PointCoordinateField, { label: "X", value: 10, workspace: DEFAULT_WORKPLANE_WORKSPACE, onCommit })));
  return host.querySelector<HTMLInputElement>("input")!;
}

function type(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("a reference point's coordinate field", () => {
  it("sets nothing on Escape", () => {
    const onCommit = vi.fn();
    const input = mount(onCommit);
    act(() => input.focus());
    type(input, "-25");
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(onCommit).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(input);
  });

  it("still sets a typed value on Enter, below zero too, and offers a keyboard with a minus sign", () => {
    const onCommit = vi.fn();
    const input = mount(onCommit);
    expect(input.inputMode).toBe("text");
    act(() => input.focus());
    type(input, "-25");
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(onCommit).toHaveBeenCalledWith(-25);
  });
});
