// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuideLinePanel, type GuideLineSettings } from "@/components/workplane/GuideLinePanel";
import { setLengthUnit } from "@/lib/measurementUnits";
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

function setNativeValue(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function ws(units: WorkplaneWorkspaceSettings["units"], scale: WorkplaneWorkspaceSettings["scale"], accuracy: 1 | 2 | 3 = 2): WorkplaneWorkspaceSettings {
  return { ...DEFAULT_WORKPLANE_WORKSPACE, units, scale, accuracy };
}

function panelProps(overrides: Partial<Parameters<typeof GuideLinePanel>[0]> = {}): Parameters<typeof GuideLinePanel>[0] {
  const settings: GuideLineSettings = { edges: ["left"], offset: 0 };
  return {
    targetName: "Box",
    settings,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onChange: () => {},
    onApply: () => {},
    onCancel: () => {},
    ...overrides,
  };
}

describe("Audit gp19-03: GuideLinePanel unit label, parsing, sync, and unchanged Apply", () => {
  it.each([
    [ws("Imperial", "1:1 (inches)"), "in"],
    [ws("Imperial", "1:1 (feet)"), "ft"],
    [ws("Metric (Default)", "1:10 (centimeters)"), "cm"],
    [ws("Metric (Default)", "1:1000 (meters)"), "m"],
    [ws("Bricks", "1:1 (studs)"), "stud"],
  ])("shows workspace unit label %s even when module-global unit is still mm", (workspace, expectedLabel) => {
    const { host } = mount(createElement(GuideLinePanel, panelProps({ workspace })));
    const labelSpan = host.querySelector(".guide-line-offset-input span");
    expect(labelSpan?.textContent).toBe(expectedLabel);
  });

  it.each([
    [ws("Imperial", "1:1 (inches)"), "1 in", 25.4],
    [ws("Imperial", "1:1 (inches)"), "10 mm", 10],
    [ws("Imperial", "1:1 (inches)"), "2", 50.8],
    [ws("Bricks", "1:1 (studs)"), "1 stud", 8],
    [ws("Bricks", "1:1 (studs)"), "16 mm", 16],
    [ws("Bricks", "1:1 (studs)"), "3", 24],
    [ws("Metric (Default)", "1:1000 (meters)"), "10 mm", 10],
    [ws("Metric (Default)", "1:1000 (meters)"), "2 cm", 20],
    [ws("Imperial", "1:1 (feet)"), "1 ft", 304.8],
    [ws("Imperial", "1:1 (feet)"), "6 in", 152.4],
  ])("parses %s input %j without double unit conversion", (workspace, raw, expectedMm) => {
    const onChange = vi.fn();
    const onApply = vi.fn();
    const { host } = mount(createElement(GuideLinePanel, panelProps({ workspace, onChange, onApply })));
    const input = host.querySelector<HTMLInputElement>('[data-testid="guide-line-offset"]')!;
    setNativeValue(input, raw);
    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.calls.at(-1)?.[0].offset).toBeCloseTo(expectedMm, 6);

    const apply = host.querySelector<HTMLButtonElement>('[data-testid="guide-line-apply"]')!;
    act(() => apply.click());
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0]).toBeCloseTo(expectedMm, 6);
  });

  it("re-formats draft and updates unit label when workspace changes while mounted", () => {
    const settings: GuideLineSettings = { edges: ["left"], offset: 25.4 };
    const { host, root } = mount(createElement(GuideLinePanel, panelProps({ settings, workspace: DEFAULT_WORKPLANE_WORKSPACE })));
    const input = host.querySelector<HTMLInputElement>('[data-testid="guide-line-offset"]')!;
    expect(input.value).toBe("25.40");
    expect(host.querySelector(".guide-line-offset-input span")?.textContent).toBe("mm");

    const inches = ws("Imperial", "1:1 (inches)");
    act(() => root.render(createElement(GuideLinePanel, panelProps({ settings, workspace: inches }))));
    expect(input.value).toBe("1.00");
    expect(host.querySelector(".guide-line-offset-input span")?.textContent).toBe("in");
  });

  it("keeps exact settings.offset on untouched Apply/Enter, and commits typed value when re-typing the rounded shown text", () => {
    const inches = ws("Imperial", "1:1 (inches)");
    const onApply = vi.fn();
    const onChange = vi.fn();
    const { host } = mount(createElement(GuideLinePanel, panelProps({
      settings: { edges: ["left"], offset: 10 },
      workspace: inches,
      onApply,
      onChange,
    })));
    const input = host.querySelector<HTMLInputElement>('[data-testid="guide-line-offset"]')!;
    expect(input.value).toBe("0.39");

    const apply = host.querySelector<HTMLButtonElement>('[data-testid="guide-line-apply"]')!;
    act(() => apply.click());
    expect(onApply).toHaveBeenLastCalledWith(10);

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onApply).toHaveBeenLastCalledWith(10);

    setNativeValue(input, "1");
    expect(onChange).toHaveBeenLastCalledWith({ offset: 25.4 });
    setNativeValue(input, "0.39");
    expect(onChange.mock.calls.at(-1)?.[0].offset).toBeCloseTo(9.906, 6);
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onApply.mock.calls.at(-1)?.[0]).toBeCloseTo(9.906, 6);
    act(() => apply.click());
    expect(onApply.mock.calls.at(-1)?.[0]).toBeCloseTo(9.906, 6);

    const onApply2 = vi.fn();
    const onChange2 = vi.fn();
    const { host: host2 } = mount(createElement(GuideLinePanel, panelProps({
      settings: { edges: ["left"], offset: 10 },
      workspace: inches,
      onApply: onApply2,
      onChange: onChange2,
    })));
    const input2 = host2.querySelector<HTMLInputElement>('[data-testid="guide-line-offset"]')!;
    expect(input2.value).toBe("0.39");
    setNativeValue(input2, "0.39");
    expect(onChange2).toHaveBeenCalledTimes(1);
    expect(onChange2.mock.calls[0][0].offset).toBeCloseTo(9.906, 6);
    act(() => {
      input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onApply2.mock.calls.at(-1)?.[0]).toBeCloseTo(9.906, 6);
  });
});
