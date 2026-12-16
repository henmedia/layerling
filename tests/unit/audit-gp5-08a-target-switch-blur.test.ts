// @vitest-environment jsdom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

function makeShape(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    color: "#ff0000",
    ...overrides,
  };
}

let root: Root | null = null;
let host: HTMLElement | null = null;

function mount() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  return host;
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function makeInspectorElement(shape: WorkplaneShape, onUpdate: (patch: Partial<WorkplaneShape>) => void) {
  return createElement(ShapeInspector, {
    shape,
    onUpdate,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snap: "1 mm",
    snapOpen: false,
    onSnapChange: () => undefined,
    onSnapOpenChange: () => undefined,
  });
}

describe("Audit gp5-08a: ShapeInspector header rename binds draft to its originating shape", () => {
  it("does not rename shape B when selection changes from shape A before blur", () => {
    const container = mount();
    const shapeA = makeShape("shape-a", { name: "Part A" });
    const shapeB = makeShape("shape-b", { kind: "cylinder", name: "Part B" });
    const onUpdateA = vi.fn();
    const onUpdateB = vi.fn();

    act(() => {
      root!.render(makeInspectorElement(shapeA, onUpdateA));
    });

    const renameBtn = container.querySelector<HTMLButtonElement>("button.inspector-rename-button")!;
    act(() => renameBtn.click());
    const input = container.querySelector<HTMLInputElement>("input.inspector-name-input")!;
    expect(input).not.toBeNull();
    act(() => input.focus());
    expect(document.activeElement).toBe(input);
    setInputValue(input, "Renamed A");

    // Simulate selection switching to shape B synchronously before blur fires (e.g. pointerdown on another body).
    flushSync(() => {
      root!.render(makeInspectorElement(shapeB, onUpdateB));
    });
    act(() => input.blur());

    expect(onUpdateB).not.toHaveBeenCalled();
    expect(container.querySelector("input.inspector-name-input")).toBeNull();
    expect(container.querySelector(".inspector-name strong")?.textContent).toBe("Part B");
  });

  it("still commits a rename on blur and cancels on Escape for the same shape", () => {
    const container = mount();
    const shapeA = makeShape("shape-a", { name: "Part A" });
    const onUpdateA = vi.fn();

    act(() => {
      root!.render(makeInspectorElement(shapeA, onUpdateA));
    });

    // Cancel on Escape
    act(() => container.querySelector<HTMLButtonElement>("button.inspector-rename-button")!.click());
    let input = container.querySelector<HTMLInputElement>("input.inspector-name-input")!;
    act(() => input.focus());
    setInputValue(input, "Cancelled");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onUpdateA).not.toHaveBeenCalled();
    expect(container.querySelector("input.inspector-name-input")).toBeNull();

    // Commit on blur
    act(() => container.querySelector<HTMLButtonElement>("button.inspector-rename-button")!.click());
    input = container.querySelector<HTMLInputElement>("input.inspector-name-input")!;
    act(() => input.focus());
    setInputValue(input, "Renamed A");
    act(() => input.blur());
    expect(onUpdateA).toHaveBeenCalledTimes(1);
    expect(onUpdateA.mock.calls[0][0]).toEqual({ name: "Renamed A" });
  });
});
