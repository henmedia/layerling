// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { CompactMeasureField, RangeProperty } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setInput(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("GP45-06: numeric fields stay in sync with body values and bounds", () => {
  it("guards RangeProperty against min > max", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onChange = vi.fn();
    try {
      act(() => {
        root.render(
          createElement(RangeProperty, {
            id: "gridfinityDividerHeight",
            label: "Height",
            value: 10,
            min: 10,
            max: 5,
            step: 0.1,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange,
          }),
        );
      });
      const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
      act(() => input.focus());
      setInput(input, "12");
      act(() => input.blur());
      expect(onChange).toHaveBeenCalledWith(10);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("clamps freePosition arrow display to POSITION_TYPED_LIMIT so the field matches the body", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onChange = vi.fn();
    try {
      act(() => {
        root.render(
          createElement(RangeProperty, {
            id: "positionX",
            label: "X",
            value: 100_000,
            min: -200,
            max: 200,
            step: 1,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange,
          }),
        );
      });
      const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
      act(() => input.focus());
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      });
      expect(onChange).toHaveBeenLastCalledWith(100_000);
      expect(input.value).toBe("100000");
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("updates focused RangeProperty when undo changes value externally, while keeping half-typed text", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onChange = vi.fn();
    const renderValue = (value: number) => {
      act(() => {
        root.render(
          createElement(RangeProperty, {
            id: "width",
            label: "Width",
            value,
            min: 0.1,
            max: 200,
            step: 1,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange,
          }),
        );
      });
    };
    try {
      renderValue(20);
      const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
      act(() => input.focus());
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      });
      renderValue(21);
      expect(input.value).toBe("21");

      // Undo reverts body back to 20 while the field stays focused.
      renderValue(20);
      expect(input.value).toBe("20");

      // Half-typed uncommitted text is preserved even if value changes externally.
      setInput(input, "35");
      renderValue(18);
      expect(input.value).toBe("35");
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("updates focused CompactMeasureField when undo changes value externally", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onChange = vi.fn();
    const renderValue = (value: number) => {
      act(() => {
        root.render(
          createElement(CompactMeasureField, {
            label: "Thickness",
            value,
            min: 0.2,
            max: 20,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange,
          }),
        );
      });
    };
    try {
      renderValue(2);
      const input = host.querySelector<HTMLInputElement>("input")!;
      act(() => input.focus());
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      });
      renderValue(2.1);
      expect(input.value).toBe("2.10");

      // Undo reverts body back to 2 while focused.
      renderValue(2);
      expect(input.value).toBe("2.00");
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("uses text inputMode for negative-capable EdgeModifierSlider and syncs external value changes", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onChange = vi.fn();
    const renderValue = (value: number) => {
      act(() => {
        root.render(
          createElement(EdgeModifierSlider, {
            label: "Radius",
            value,
            min: -10,
            max: 10,
            step: 0.1,
            length: true,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            onChange,
          }),
        );
      });
    };
    try {
      renderValue(2);
      const input = host.querySelector<HTMLInputElement>('input[type="text"]')!;
      expect(input.inputMode).toBe("text");
      act(() => input.focus());
      expect(input.value).toBe("2.00");
      renderValue(-1.5);
      expect(input.value).toBe("-1.50");
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
