// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompactMeasureField, RangeProperty, ShapeTargetContext } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function typeText(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("audit 08a: RangeProperty and CompactMeasureField target switch & cleanup", () => {
  it("drops a stale RangeProperty draft when the selected shape changes without prior blur", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onChangeA = vi.fn();
    const onChangeB = vi.fn();
    const onHold = vi.fn();

    act(() => {
      root!.render(
        createElement(
          ShapeTargetContext.Provider,
          { value: "shape-a" },
          createElement(RangeProperty, {
            id: "width",
            label: "Width",
            value: 20,
            min: 1,
            max: 200,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange: onChangeA,
            onInteractionActiveChange: onHold,
          }),
        ),
      );
    });

    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    typeText(input, "55");

    // Selection changes to shape-b while input is still focused and dirty.
    act(() => {
      root!.render(
        createElement(
          ShapeTargetContext.Provider,
          { value: "shape-b" },
          createElement(RangeProperty, {
            id: "width",
            label: "Width",
            value: 80,
            min: 1,
            max: 200,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange: onChangeB,
            onInteractionActiveChange: onHold,
          }),
        ),
      );
    });

    // Blur afterwards must not commit shape-a's draft to shape-b.
    act(() => input.blur());
    expect(onChangeA).not.toHaveBeenCalled();
    expect(onChangeB).not.toHaveBeenCalled();
    expect(input.value).toBe("80.00");
    expect(onHold).toHaveBeenLastCalledWith(false);
  });

  it("drops a stale CompactMeasureField draft when the selected shape changes without prior blur", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onChangeA = vi.fn();
    const onChangeB = vi.fn();
    const onHold = vi.fn();

    act(() => {
      root!.render(
        createElement(
          ShapeTargetContext.Provider,
          { value: "shape-a" },
          createElement(CompactMeasureField, {
            label: "Height",
            value: 10,
            min: 1,
            max: 100,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange: onChangeA,
            onInteractionActiveChange: onHold,
          }),
        ),
      );
    });

    const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => input.focus());
    typeText(input, "42");

    act(() => {
      root!.render(
        createElement(
          ShapeTargetContext.Provider,
          { value: "shape-b" },
          createElement(CompactMeasureField, {
            label: "Height",
            value: 25,
            min: 1,
            max: 100,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange: onChangeB,
            onInteractionActiveChange: onHold,
          }),
        ),
      );
    });

    act(() => input.blur());
    expect(onChangeA).not.toHaveBeenCalled();
    expect(onChangeB).not.toHaveBeenCalled();
    expect(input.value).toBe("25.00");
    expect(onHold).toHaveBeenLastCalledWith(false);
  });

  it("cleans up window pointer listeners when RangeProperty unmounts during a slider drag and labels the range input", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");
    try {
      act(() => {
        root!.render(
          createElement(RangeProperty, {
            id: "width",
            label: "Width",
            value: 20,
            min: 1,
            max: 200,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange: vi.fn(),
          }),
        );
      });

      const slider = host.querySelector<HTMLInputElement>('input[type="range"]')!;
      expect(slider.getAttribute("aria-label")).toBe("Width");

      act(() => {
        slider.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      });
      const addedPointerUp = addSpy.mock.calls.filter(([type]) => type === "pointerup").length;
      expect(addedPointerUp).toBe(1);

      act(() => root!.unmount());
      root = null;

      const removedPointerUp = removeSpy.mock.calls.filter(([type]) => type === "pointerup").length;
      expect(removedPointerUp).toBe(1);
    } finally {
      addSpy.mockRestore();
      removeSpy.mockRestore();
    }
  });
});
