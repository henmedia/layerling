// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { WheelStepField } from "@/components/workplane/WorkspaceSettingsModal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("GP45-06: WheelStepField normalizes extreme values and cancels on Escape", () => {
  const mount = (props: Partial<Parameters<typeof WheelStepField>[0]> = {}) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onChange = vi.fn();
    act(() => {
      root.render(
        createElement(WheelStepField, {
          id: "test-wheel-step",
          label: "Step",
          description: "Test step",
          value: 0.5,
          unitLabel: "cm",
          perUnit: 10,
          allowAuto: true,
          onChange,
          ...props,
        }),
      );
    });
    const input = host.querySelector<HTMLInputElement>("#test-wheel-step")!;
    const typeAndBlur = (value: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      act(() => {
        input.focus();
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => {
        input.blur();
      });
    };
    return {
      input,
      onChange,
      typeAndBlur,
      unmount: () => {
        act(() => root.unmount());
        host.remove();
      },
    };
  };

  it("clamps 1e-9 and 1e303 to normalizeWheelStep bounds and refuses Infinity from 1e308 * perUnit", () => {
    const ctx = mount();
    try {
      ctx.typeAndBlur("1e308");
      for (const [val] of ctx.onChange.mock.calls) {
        expect(Number.isFinite(val)).toBe(true);
        expect(val).toBeLessThanOrEqual(1000);
      }

      ctx.onChange.mockClear();
      ctx.typeAndBlur("1e-9");
      expect(ctx.onChange).toHaveBeenCalledWith(0.0001);

      ctx.onChange.mockClear();
      ctx.typeAndBlur("1e303");
      expect(ctx.onChange).toHaveBeenCalledWith(1000);
    } finally {
      ctx.unmount();
    }
  });

  it("cancels an edit on Escape without committing", () => {
    const ctx = mount({ value: 0.5, unitLabel: "mm", perUnit: 1 });
    try {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      act(() => {
        ctx.input.focus();
        setter.call(ctx.input, "2.5");
        ctx.input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => {
        ctx.input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(ctx.onChange).not.toHaveBeenCalled();
      expect(ctx.input.value).toBe("0.5");
    } finally {
      ctx.unmount();
    }
  });
});
