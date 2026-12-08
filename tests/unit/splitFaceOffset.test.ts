// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SplitPanel, splitDisplayNumber } from "@/components/workplane/SplitPanel";
import { NO_SPLIT_ROTATION } from "@/lib/modelSplit";
import { splitConnectorDefaults } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Discussion #2282: after Pick face, a distance from that face, so "25 below the top" needs no sums; and a plane
// through a centred part reads 0.00, not -0.00002.
describe("the split panel's distance from the picked face", () => {
  let container: HTMLDivElement | null = null;
  afterEach(() => {
    container?.remove();
    container = null;
  });

  const mount = (props: { position: number; facePosition?: number | null; onPositionChange?: (value: number) => void }) => {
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
        onRotationChange: () => undefined,
        onPositionChange: props.onPositionChange ?? (() => undefined),
        onConnectorsChange: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      }));
    });
    return container;
  };

  const type = (input: HTMLInputElement, text: string) => {
    act(() => input.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => input.blur());
  };

  it("shows no such field before a face was picked", () => {
    const panel = mount({ position: 135.82 });
    expect(panel.querySelector(".split-position-face")).toBeNull();
  });

  it("starts at 0 on the picked face and moves the plane from there", () => {
    const onPositionChange = vi.fn();
    const panel = mount({ position: 135.82, facePosition: 135.82, onPositionChange });
    const field = panel.querySelector<HTMLInputElement>(".split-position-face input")!;
    expect(field.value).toBe("0.00");
    type(field, "-25");
    expect(onPositionChange).toHaveBeenCalledTimes(1);
    expect(onPositionChange.mock.calls[0][0]).toBeCloseTo(110.82, 6);
  });

  it("says how far a plane moved afterwards stands from the face", () => {
    const panel = mount({ position: 120.82, facePosition: 135.82 });
    expect(panel.querySelector<HTMLInputElement>(".split-position-face input")!.value).toBe("-15.00");
  });

  it("drops the sums' last digits around 0", () => {
    expect(splitDisplayNumber(-0.00002)).toBe(0);
    expect(splitDisplayNumber(0.000001)).toBe(0);
    expect(splitDisplayNumber(0.25)).toBe(0.25);
    const panel = mount({ position: -0.00002 });
    expect(panel.querySelector<HTMLInputElement>(".split-position-value input")!.value).toBe("0.00");
  });
});
