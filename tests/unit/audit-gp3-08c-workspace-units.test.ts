// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { formatClearanceLength } from "@/components/workplane/checkResultPlaces";
import { MoldPanel } from "@/components/workplane/MoldPanel";
import { MOLD_DEFAULTS } from "@/lib/moldTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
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
  return host;
}

const METERS: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Metric (Default)",
  scale: "1:1000 (meters)",
};

const FEET: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Imperial",
  scale: "1:1 (feet)",
};

const INCHES: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Imperial",
  scale: "1:1 (inches)",
};

describe("Audit gp3-08c: workspace unit formatting in EdgeModifierSlider, clearance, and MoldPanel openings", () => {
  it("EdgeModifierSlider preserves small lengths in meters and feet instead of rounding to 0", () => {
    const hostM = mount(createElement(EdgeModifierSlider, {
      label: "Gap",
      value: 0.2,
      min: 0.05,
      max: 2,
      step: 0.05,
      decimals: 2,
      length: true,
      workspace: METERS,
      onChange: () => {},
    }));
    const inputM = hostM.querySelector<HTMLInputElement>('input[type="text"]')!;
    expect(inputM.value).toBe("0.0002");

    const hostFt = mount(createElement(EdgeModifierSlider, {
      label: "Gap",
      value: 0.2,
      min: 0.05,
      max: 2,
      step: 0.05,
      decimals: 2,
      length: true,
      workspace: FEET,
      onChange: () => {},
    }));
    const inputFt = hostFt.querySelector<HTMLInputElement>('input[type="text"]')!;
    expect(Number(inputFt.value)).toBeGreaterThan(0);
    expect(inputFt.value).toBe("0.00066");
  });

  it("formatClearanceLength preserves sub-millimetre gaps in meters and feet", () => {
    expect(formatClearanceLength(0.2, METERS)).toMatch(/^0[.,]00020 m$/);
    expect(formatClearanceLength(0.05, FEET)).toMatch(/^0[.,]00016 ft$/);
  });

  it("MoldPanel formats custom opening coordinates in workspace units instead of hardcoded mm", () => {
    const host = mount(createElement(MoldPanel, {
      targetName: "Master",
      settings: {
        ...MOLD_DEFAULTS,
        kind: "twoPart",
        ownOpenings: true,
        openings: [{ kind: "sprue", x: 25.4, y: 50.8 }],
      },
      workspace: INCHES,
      busy: false,
      error: null,
      analysis: null,
      figures: null,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
    const text = host.querySelector(".mold-openings li")?.textContent ?? "";
    expect(text).toContain("1.00 / 2.00 in");
    expect(text).not.toContain("25.4");
    expect(text).not.toContain("mm");
  });
});
