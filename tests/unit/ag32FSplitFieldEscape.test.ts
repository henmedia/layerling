// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { NO_SPLIT_ROTATION } from "@/lib/modelSplit";
import { splitConnectorDefaults } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Antigravity round 32, point 4: Escape in a number field of the split panel puts the value back and leaves the
// field. It kept the focus before, so the arrow keys never moved the plane, and the click beside it took the rounded
// text as a new value.
describe("Escape in the split panel's number fields", () => {
  let container: HTMLDivElement | null = null;
  afterEach(() => {
    container?.remove();
    container = null;
  });

  const mount = (props: { position: number; facePosition?: number | null; onPositionChange: (value: number) => void; onRotationChange?: () => void }) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(createElement(SplitPanel, {
        axis: "y",
        rotation: NO_SPLIT_ROTATION,
        position: props.position,
        facePosition: props.facePosition,
        min: 0,
        max: 200,
        targetCount: 1,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        busy: false,
        error: null,
        picking: false,
        connectors: splitConnectorDefaults(null),
        connectorPreview: { state: "idle" },
        onPickToggle: () => undefined,
        onAxisChange: () => undefined,
        onAlignToWorkplane: () => undefined,
        onRotationChange: props.onRotationChange ?? (() => undefined),
        onPositionChange: props.onPositionChange,
        onConnectorsChange: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      }));
    });
    return container;
  };

  const typeWithoutLeaving = (input: HTMLInputElement, text: string) => {
    act(() => input.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };

  const escape = (input: HTMLInputElement) => {
    let handled: boolean | null = null;
    const editor = (event: KeyboardEvent) => {
      handled = escapeWasHandled(event);
    };
    window.addEventListener("keydown", editor);
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    window.removeEventListener("keydown", editor);
    return handled;
  };

  it("the position field leaves the typed value and the field, and a precise position stays as it was", () => {
    const onPositionChange = vi.fn();
    // 1/16 in: shown rounded, and taking the shown text back would move the plane.
    const panel = mount({ position: 1.5875, onPositionChange });
    const field = panel.querySelector<HTMLInputElement>(".split-position-control:not(.split-rotation-control) input[type=text]")!;
    typeWithoutLeaving(field, "77");
    escape(field);
    expect(document.activeElement).not.toBe(field);
    act(() => field.blur());
    expect(onPositionChange).not.toHaveBeenCalled();
    expect(field.value).not.toBe("77");
  });

  it("the field for the distance from the picked face does the same", () => {
    const onPositionChange = vi.fn();
    const panel = mount({ position: 135.82, facePosition: 135.82, onPositionChange });
    const field = panel.querySelector<HTMLInputElement>(".split-position-face input")!;
    typeWithoutLeaving(field, "-25");
    escape(field);
    expect(document.activeElement).not.toBe(field);
    expect(onPositionChange).not.toHaveBeenCalled();
    expect(field.value).toBe("0.00");
  });

  it("Enter still takes the typed value", () => {
    const onPositionChange = vi.fn();
    const panel = mount({ position: 135.82, facePosition: 135.82, onPositionChange });
    const field = panel.querySelector<HTMLInputElement>(".split-position-face input")!;
    typeWithoutLeaving(field, "-25");
    act(() => {
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onPositionChange).toHaveBeenCalledTimes(1);
  });
});
