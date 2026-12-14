// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MoldPanel } from "@/components/workplane/MoldPanel";
import { MOLD_DEFAULTS, type MoldAnalysis, type MoldFigures, type MoldOptions } from "@/lib/moldTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function renderMold(
  settings: Partial<MoldOptions>,
  workspace: WorkplaneWorkspaceSettings,
  extra: { analysis?: MoldAnalysis | null; figures?: MoldFigures | null },
) {
  if (!container) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(createElement(MoldPanel, {
      targetName: "Master",
      settings: { ...MOLD_DEFAULTS, ...settings },
      workspace,
      busy: false,
      error: null,
      analysis: extra.analysis ?? null,
      figures: extra.figures ?? null,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  return container;
}

const IMPERIAL_INCHES: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Imperial",
  scale: "1:1 (inches)",
};

describe("Audit gp2-08c: MoldPanel outer dimensions use the workspace unit for all three axes", () => {
  it("converts x and y to inches alongside z in two-part analysis", () => {
    const analysis = {
      outer: [25.4, 50.8, 76.2] as [number, number, number],
      volume: 10,
      weightG: 12,
      rating: { axis: "z", undercutMm2: 0, undercutPercent: 0, partingArea: 100 },
      ratings: [{ axis: "z", undercutMm2: 0, undercutPercent: 0, partingArea: 100 }],
      highPoints: [],
      findings: [],
      suggested: [],
    } as unknown as MoldAnalysis;

    const panel = renderMold({ kind: "twoPart" }, IMPERIAL_INCHES, { analysis });
    expect(panel.textContent).toContain("1.00 × 2.00 × 3.000 in");
    expect(panel.textContent).not.toContain("25.4");
    expect(panel.textContent).not.toContain("50.8");
  });

  it("converts x and y to inches alongside z in pour-box figures", () => {
    const figures = {
      outer: [25.4, 50.8, 76.2] as [number, number, number],
      volume: 20,
      warnings: [],
    } as unknown as MoldFigures;

    const panel = renderMold({ kind: "box" }, IMPERIAL_INCHES, { figures });
    expect(panel.textContent).toContain("1.00 × 2.00 × 3.000 in");
    expect(panel.textContent).not.toContain("25.4");
    expect(panel.textContent).not.toContain("50.8");
  });

  it("keeps metric millimetre formatting unchanged", () => {
    const figures = {
      outer: [100, 80, 60] as [number, number, number],
      volume: 20,
      warnings: [],
    } as unknown as MoldFigures;

    const panel = renderMold({ kind: "box" }, DEFAULT_WORKPLANE_WORKSPACE, { figures });
    expect(panel.textContent).toContain("100.0 × 80.0 × 60.00 mm");
  });
});
