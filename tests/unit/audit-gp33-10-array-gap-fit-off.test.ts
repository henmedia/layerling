// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArrayPanel } from "@/components/workplane/ArrayPanel";
import { arrayWithFit, arrayWithGap, type ArraySettings } from "@/lib/shapeArray";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const GAP_ROW: ArraySettings = {
  mode: "row", count: 4, gap: true, spacingX: 5, spacingY: 0, spacingZ: 0, angle: 360, centerX: 0, centerY: 0, rotateCopies: true, rise: 0, radiusChange: 0,
  fit: { axis: "x", bodyId: "plate" },
};
const PIECE = { minX: 10, maxX: 30, minZ: -10, maxZ: 10 };
const SIZE = { x: 20, y: 20, z: 20 };
const PLATE = { minX: 0, maxX: 200, minZ: -40, maxZ: 40 };

/** What the editor hands the panel, and what stands on the workplane: the fit worked out, then the gap. */
const resolved = (settings: ArraySettings, plate: typeof PLATE | null) => arrayWithFit(settings, PIECE, settings.fit ? plate : null);
const steps = (settings: ArraySettings, plate: typeof PLATE | null) => {
  const { spacingX, spacingY, spacingZ } = arrayWithGap(resolved(settings, plate), SIZE);
  return { spacingX, spacingY, spacingZ };
};

describe("audit gp33-10: Spread over a body, Off, with the gap option on (#2974)", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
  });

  function afterOff(state: ArraySettings, plate: typeof PLATE | null) {
    const onChange = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(ArrayPanel, {
      targetName: "Box", settings: resolved(state, plate), workspace: DEFAULT_WORKPLANE_WORKSPACE, plateCenter: { x: 0, y: 0 }, pivotSet: false,
      fitBody: plate ? { id: "plate", name: "Plate" } : null, fitGap: plate ? 10 : null, fitGapMax: 100,
      onFitGap: vi.fn(), onChange, onApply: vi.fn(), onCancel: vi.fn(),
    })));
    const off = [...container.querySelectorAll('[role="radiogroup"]')][1]!.querySelector<HTMLButtonElement>("button")!;
    act(() => off.click());
    expect(onChange).toHaveBeenCalledTimes(1);
    return { ...state, ...(onChange.mock.calls[0]![0] as Partial<ArraySettings>) };
  }

  it("keeps the pieces where they stand when the body is gone (Undo took it away) and the gaps count", () => {
    expect(steps(GAP_ROW, null)).toEqual({ spacingX: 25, spacingY: 0, spacingZ: 0 });
    const after = afterOff(GAP_ROW, null);
    expect(after.fit).toBeNull();
    expect(steps(after, null)).toEqual({ spacingX: 25, spacingY: 0, spacingZ: 0 });
  });

  it("keeps the pieces where they were spread while the body is there", () => {
    const before = steps(GAP_ROW, PLATE);
    const after = afterOff(GAP_ROW, PLATE);
    expect(after.gap).toBe(false);
    expect(steps(after, PLATE)).toEqual(before);
  });
});
