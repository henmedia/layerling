// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScalePercentPanel, type ScalePercentSettings } from "@/components/workplane/ScalePercentPanel";
import { NoteOverlay } from "@/components/workplane/ViewportOverlays";
import { formatLengthMm, setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
beforeEach(() => {
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, root };
}

function setInputAndBlur(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

function ws(
  units: WorkplaneWorkspaceSettings["units"],
  scale: WorkplaneWorkspaceSettings["scale"],
  inchFormat: WorkplaneWorkspaceSettings["inchFormat"] = "decimal",
): WorkplaneWorkspaceSettings {
  return { ...DEFAULT_WORKPLANE_WORKSPACE, units, scale, inchFormat, accuracy: 2 };
}

function scaleProps(overrides: Partial<Parameters<typeof ScalePercentPanel>[0]> = {}): Parameters<typeof ScalePercentPanel>[0] {
  const settings: ScalePercentSettings = {
    percent: 100,
    mode: "together",
    by: "scale",
    ratio: 1,
    useRealSize: false,
    realSize: 16000,
    axis: "height",
  };
  return {
    targetName: "Box",
    count: 1,
    selectionSize: { width: 25.4, depth: 25.4, height: 25.4 },
    settings,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    error: null,
    onChange: () => {},
    onApply: () => {},
    onCancel: () => {},
    ...overrides,
  };
}

describe("Audit gp19-03: workspace-aware formatLengthMm and Model Scale real-size unit parsing", () => {
  it.each([
    [ws("Imperial", "1:1 (inches)", "decimal"), { width: 25.4, depth: 25.4, height: 25.4 }, "1.00", "in"],
    [ws("Imperial", "1:1 (inches)", "fraction"), { width: 25.4, depth: 25.4, height: 25.4 }, "1", "in"],
    [ws("Bricks", "1:1 (studs)"), { width: 16, depth: 16, height: 16 }, "2.00", "stud"],
    [ws("Metric (Default)", "1:10 (centimeters)"), { width: 20, depth: 20, height: 20 }, "2.00", "cm"],
    [ws("Metric (Default)", "1:1000 (meters)"), { width: 1000, depth: 1000, height: 1000 }, "1.00", "m"],
    [ws("Imperial", "1:1 (feet)"), { width: 304.8, depth: 304.8, height: 304.8 }, "1.00", "ft"],
  ])("ScalePercentPanel formats preview in workspace unit %s even while module-global unit is mm", (workspace, selectionSize, expectedSide, expectedUnit) => {
    const { host } = mount(createElement(ScalePercentPanel, scaleProps({ workspace, selectionSize })));
    const result = host.querySelector(".model-scale-result")?.textContent ?? "";
    expect(result).toContain(`${expectedSide} × ${expectedSide} × ${expectedSide} ${expectedUnit}`);
  });

  it("NoteOverlay guide-line card formats length in workspace unit while module-global unit is mm", () => {
    const inches = ws("Imperial", "1:1 (inches)", "decimal");
    const { host } = mount(createElement(NoteOverlay, {
      overlay: {
        notes: [{
          id: "g1",
          index: 1,
          text: "",
          attached: false,
          collapsed: false,
          behind: false,
          flipped: false,
          screenX: 100,
          screenY: 100,
          x: 25.4,
          y: 0,
          z: 0,
          x2: 25.4,
          y2: 0,
          z2: 50.8,
          line: true,
        }],
      } as never,
      editingId: null,
      workspace: inches,
      pointCardOffset: { x: 0, y: 0 },
      pointCardOffsets: {},
      onPointCardOffsetChange: () => {},
      onPointChange: () => {},
      onPinPointerDown: () => {},
      onPinPointerMove: () => {},
      onPinPointerUp: () => {},
      onToggle: () => {},
      onTextChange: () => {},
      onTextCommit: () => {},
      onRemove: () => {},
      onEditingIdChange: () => {},
    }));
    const text = host.querySelector(".guide-line-card")?.textContent ?? "";
    expect(text).toContain("1.00");
    expect(text).not.toContain("25.40");
  });

  it.each([
    ["16 m", 16000],
    ["200 cm", 2000],
    ["1000 mm", 1000],
    ["10 ft", 3048],
    ["10 stud", 80],
    ["12", 12000],
  ])("ScalePercentPanel real size (Metric) parses %j -> %d mm", (raw, expectedMm) => {
    const onChange = vi.fn();
    const { host } = mount(createElement(ScalePercentPanel, scaleProps({
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      settings: {
        percent: 100,
        mode: "together",
        by: "scale",
        ratio: 87,
        useRealSize: true,
        realSize: 10000,
        axis: "height",
      },
      onChange,
    })));
    const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="text"]'));
    const realSizeInput = inputs.at(-1)!;
    setInputAndBlur(realSizeInput, raw);
    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.calls.at(-1)?.[0].realSize).toBeCloseTo(expectedMm, 4);
  });

  it.each([
    ["50 ft", 15240],
    ["24 in", 609.6],
    ["2 m", 2000],
    ["10 stud", 80],
    ["40", 12192],
  ])("ScalePercentPanel real size (Imperial) parses %j -> %d mm", (raw, expectedMm) => {
    const onChange = vi.fn();
    const { host } = mount(createElement(ScalePercentPanel, scaleProps({
      workspace: ws("Imperial", "1:1 (inches)", "decimal"),
      settings: {
        percent: 100,
        mode: "together",
        by: "scale",
        ratio: 87,
        useRealSize: true,
        realSize: 3048,
        axis: "height",
      },
      onChange,
    })));
    const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="text"]'));
    const realSizeInput = inputs.at(-1)!;
    setInputAndBlur(realSizeInput, raw);
    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.calls.at(-1)?.[0].realSize).toBeCloseTo(expectedMm, 4);
  });

  it("ScalePercentPanel real size Enter with unit suffix applies exact percent", () => {
    const onApply = vi.fn();
    const { host } = mount(createElement(ScalePercentPanel, scaleProps({
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      selectionSize: { width: 10, depth: 10, height: 10 },
      settings: {
        percent: 100,
        mode: "together",
        by: "scale",
        ratio: 100,
        useRealSize: true,
        realSize: 10000,
        axis: "height",
      },
      onApply,
    })));
    const realSizeInput = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="text"]')).at(-1)!;
    act(() => realSizeInput.focus());
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(realSizeInput, "200 cm");
      realSizeInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      realSizeInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    // 2000 mm / 100 / 10 mm * 100 = 200%
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0]).toBeCloseTo(200, 6);
  });

  it("keeps formatLengthMm(value, accuracy) backwards compatible using global lengthUnit", () => {
    setLengthUnit(ws("Imperial", "1:1 (inches)", "decimal"));
    expect(formatLengthMm(25.4, 2)).toBe("1.00");
    setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
    expect(formatLengthMm(25.4, 2)).toBe("25.40");
  });
});
