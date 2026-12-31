// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { installRangeTouch } from "@/lib/rangeTouch";

describe("Audit gp46-11: mouse-to-touch transition on range slider bar", () => {
  it("prevents native range jump when touch hits input[type=range] directly away from the thumb", () => {
    const spy = vi.spyOn(window, "addEventListener");
    installRangeTouch();
    const down = spy.mock.calls.find(([type]) => type === "pointerdown")?.[1] as ((event: unknown) => void) | undefined;
    const touchStart = spy.mock.calls.find(([type]) => type === "touchstart")?.[1] as ((event: unknown) => void) | undefined;
    spy.mockRestore();
    expect(down).toBeTypeOf("function");
    expect(touchStart).toBeTypeOf("function");

    const input = document.createElement("input");
    input.type = "range";
    input.min = "0";
    input.max = "200";
    input.value = "40";
    input.style.pointerEvents = "none";
    document.body.appendChild(input);
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 16,
      right: 200,
      bottom: 16,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);

    try {
      // Simulate the browser having hit-tested `input` while data-pointer was still "mouse",
      // then pointerReach switching data-pointer="touch" before rangeTouch's listener runs.
      const preventDefault = vi.fn();
      const stopPropagation = vi.fn();
      down!({
        isTrusted: true,
        type: "pointerdown",
        target: input,
        clientX: 180,
        clientY: 8,
        pointerId: 7,
        pointerType: "touch",
        isPrimary: true,
        button: 0,
        buttons: 1,
        preventDefault,
        stopPropagation,
      });
      const touchPrevent = vi.fn();
      const touchStop = vi.fn();
      touchStart!({
        isTrusted: true,
        cancelable: true,
        type: "touchstart",
        target: input,
        changedTouches: [{ clientX: 180, clientY: 8 }],
        touches: [{ clientX: 180, clientY: 8 }],
        preventDefault: touchPrevent,
        stopPropagation: touchStop,
      });

      expect(preventDefault).toHaveBeenCalledTimes(1);
      expect(stopPropagation).toHaveBeenCalledTimes(1);
      expect(touchPrevent).toHaveBeenCalledTimes(1);
      expect(touchStop).toHaveBeenCalledTimes(1);
    } finally {
      input.remove();
    }
  });
});
