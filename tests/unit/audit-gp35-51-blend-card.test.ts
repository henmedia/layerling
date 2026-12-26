// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { BlendCard } from "@/components/workplane/ShapeInspector";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const part = (id: string, x: number): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color: "#e64b3c", x, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20,
} as WorkplaneShape);

const blend = (over: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...part("blend", 0), kind: "group", groupOperation: "blend", blendRadius: 4, width: 40, size: 40,
  groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [part("a", -10), part("b", 10)], ...over,
} as WorkplaneShape);

function show(shape: WorkplaneShape, onChange: (options: { radius?: number }) => void = () => {}) {
  if (!root) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => root!.render(createElement(BlendCard, { shape, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false, onChange })));
  return container!.querySelector<HTMLInputElement>("input[type=range]")!;
}

function setRangeValue(slider: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, value);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("audit gp35-51: BlendCard keeps drag thumb steady and sends revert while a prior build is in flight", () => {
  it("does not snap the slider thumb back mid-drag when a prior build finishes", () => {
    const sent: unknown[] = [];
    const slider = show(blend({ blendRadius: 4 }), (options) => sent.push(options));
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    setRangeValue(slider, "7");
    expect(slider.value).toBe("7");
    // Prior build finishes mid-drag with radius 6: thumb must stay at 7.
    show(blend({ blendRadius: 6 }), (options) => sent.push(options));
    expect(slider.value).toBe("7");
    act(() => slider.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([{ radius: 7 }]);
  });

  it("sends a revert back to the pre-build value while an earlier change is still running", () => {
    const sent: unknown[] = [];
    const initial = blend({ blendRadius: 4 });
    const slider = show(initial, (options) => sent.push(options));
    // First drag: 4 -> 6, released while build 6 is still in flight (shape prop still has 4).
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    setRangeValue(slider, "6");
    act(() => slider.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([{ radius: 6 }]);
    // User immediately drags back to 4 before build 6 finishes: must send { radius: 4 }.
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    setRangeValue(slider, "4");
    act(() => slider.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([{ radius: 6 }, { radius: 4 }]);
  });

  it("resets drag state when switching to another shape and skips unchanged drags with nothing in flight", () => {
    const sent: unknown[] = [];
    const slider = show(blend({ id: "b1", blendRadius: 4 }), (options) => sent.push(options));
    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    setRangeValue(slider, "7");
    setRangeValue(slider, "4");
    act(() => slider.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([]);

    act(() => slider.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    setRangeValue(slider, "7");
    const other = show(blend({ id: "b2", blendRadius: 5 }), (options) => sent.push(options));
    expect(other.value).toBe("5");
    act(() => other.dispatchEvent(new Event("pointerup", { bubbles: true })));
    expect(sent).toEqual([]);
  });
});
