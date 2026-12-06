// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompactMeasureField, RangeProperty } from "@/components/workplane/ShapeInspector";
import { SketchImageRange } from "@/components/SketchWorkspace";
import { DEFAULT_WORKPLANE_WORKSPACE, POSITION_TYPED_LIMIT } from "@/lib/workplaneSettings";

/* Antigravity, round 21: Escape in the inspector's number fields, typed text that is no number, and sizes typed far beyond the slider. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host.querySelector<HTMLInputElement>('input[type="text"]')!;
}

function type(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const key = (input: HTMLInputElement, name: string) => act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })); });
const focus = (input: HTMLInputElement) => act(() => input.focus());
const blur = (input: HTMLInputElement) => act(() => input.blur());

describe("the inspector's value field (RangeProperty)", () => {
  const field = (extra: Record<string, unknown> = {}) => {
    const onChange = vi.fn();
    const onFormula = vi.fn();
    const onInteractionActiveChange = vi.fn();
    const input = mount(createElement(RangeProperty, { id: "width", label: "Width", value: 20, min: 1, max: 200, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange, onFormula, onInteractionActiveChange, ...extra }));
    return { input, onChange, onFormula, onInteractionActiveChange };
  };

  it("hands nothing on after Escape, and leaves the field", () => {
    const { input, onChange, onInteractionActiveChange } = field();
    focus(input);
    type(input, "55");
    key(input, "Escape");
    blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(input);
    expect(input.value).toBe("20.00");
    expect(onInteractionActiveChange).toHaveBeenLastCalledWith(false);
    // Entered again, it works as before.
    focus(input);
    type(input, "30");
    blur(input);
    expect(onChange).toHaveBeenCalledWith(30);
  });

  it("keeps the value and its formula when what is typed is no number", () => {
    const { input, onChange, onFormula } = field({ formula: "10*2" });
    focus(input);
    type(input, "abc");
    blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect(onFormula).not.toHaveBeenCalled();
    expect(input.value).toBe("20.00");
  });

  it("stops a size typed beyond the slider at 100 m", () => {
    const { input, onChange } = field();
    focus(input);
    type(input, "1000000000");
    blur(input);
    expect(onChange).toHaveBeenCalledWith(POSITION_TYPED_LIMIT);
    focus(input);
    type(input, "500");
    blur(input);
    expect(onChange).toHaveBeenLastCalledWith(500);
  });
});

describe("the name tag's measure field (CompactMeasureField)", () => {
  it("hands nothing on after Escape", () => {
    const onChange = vi.fn();
    const input = mount(createElement(CompactMeasureField, { label: "Size", value: 20, min: 1, max: 200, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange }));
    focus(input);
    type(input, "12");
    key(input, "Escape");
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("20.00");
    focus(input);
    type(input, "12");
    key(input, "Enter");
    expect(onChange).toHaveBeenCalledWith(12);
  });
});

describe("the sketch picture's value field (SketchImageRange)", () => {
  it("shows the value again when what was typed is no number", () => {
    const onChange = vi.fn();
    const input = mount(createElement(SketchImageRange, { label: "Size", value: 20, min: 1, max: 200, accuracy: 1, onChange }));
    const before = input.value;
    focus(input);
    type(input, "abc");
    blur(input);
    expect(input.value).toBe(before);
  });
});
