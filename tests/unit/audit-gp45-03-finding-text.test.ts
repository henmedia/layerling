import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { findingValueText } from "@/components/workplane/findingText";
import { MoldPanel } from "@/components/workplane/MoldPanel";
import type { Finding } from "@/lib/findings";
import { MOLD_DEFAULTS, type MoldAnalysis } from "@/lib/moldTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const baseFinding = (partial: Partial<Finding>): Finding => ({
  id: "f1",
  kind: "tooLarge",
  level: "problem",
  areaMm2: 0,
  point: [0, 0, 0],
  box: { min: [0, 0, 0], max: [1, 1, 1] },
  ...partial,
});

describe("Audit gp45-03: findingValueText and MoldPanel never hide overflow or tiny undercuts behind rounding", () => {
  it("tooLarge never rounds a >100% overflow down to 100%", () => {
    const slightlyOver = findingValueText(
      baseFinding({ kind: "tooLarge", value: 100.18, unit: "percent" }),
      DEFAULT_WORKPLANE_WORKSPACE,
    );
    expect(slightlyOver).toContain("101");
    expect(slightlyOver).not.toContain("100");

    const clearlyOver = findingValueText(
      baseFinding({ kind: "tooLarge", value: 112.4, unit: "percent" }),
      DEFAULT_WORKPLANE_WORKSPACE,
    );
    expect(clearlyOver).toContain("112");
  });

  it("undercut finding never rounds a positive share below 0.05% to 0.0%", () => {
    const tiny = findingValueText(
      baseFinding({ kind: "undercut", level: "hint", value: 0.04, unit: "percent", areaMm2: 8 }),
      DEFAULT_WORKPLANE_WORKSPACE,
    );
    expect(tiny).not.toContain("0.0 %");
    expect(tiny).toContain("0.04");
  });

  it("MoldPanel direction and undercut summary never print 0.0% for a real positive undercut", () => {
    const rating = { axis: "z" as const, undercutMm2: 8, undercutPercent: 0.04, partingArea: 1000 };
    const analysis: MoldAnalysis = {
      axis: "z",
      up: [0, 1, 0],
      pourUp: false,
      rating,
      ratings: [rating],
      outer: [40, 40, 30],
      volume: 12,
      weightG: 13.2,
      highPoints: [],
      suggested: [],
      missedOpenings: [],
      findings: [],
      fourParts: null,
    };
    const html = renderToStaticMarkup(createElement(MoldPanel, {
      targetName: "Master",
      settings: MOLD_DEFAULTS,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      analysis,
      figures: null,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
    expect(html).not.toContain("0.0 %");
    expect(html).not.toContain("0.0%");
    expect(html).toContain("0.04");
  });
});
