// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrintCheckPanel } from "@/components/workplane/PrintCheckPanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp-20: PrintCheckPanel nozzle field Escape revert", () => {
  it("reverts typed nozzle value on Escape without calling onChange and marks Escape handled", () => {
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => {
      root.render(
        createElement(PrintCheckPanel, {
          scope: "All visible objects",
          settings: { nozzle: 0.4 },
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          result: null,
          running: false,
          stale: false,
          error: null,
          active: null,
          overhangsShown: false,
          onChange,
          onCheck: () => {},
          onShow: () => {},
          onExport: () => {},
          onClose: () => {},
        }),
      );
    });
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    const input = host.querySelector<HTMLInputElement>(".print-check-nozzle-field input")!;
    expect(input).toBeTruthy();
    const initialValue = input.value;

    act(() => input.focus());
    setInput(input, "0.85");
    expect(input.value).toBe("0.85");

    const escEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      input.dispatchEvent(escEvent);
    });

    expect(input.value).toBe(initialValue);
    expect(onChange).not.toHaveBeenCalled();
    expect(escapeWasHandled(escEvent)).toBe(true);
    expect(document.activeElement).not.toBe(input);
  });
});
