import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MoldPanel } from "@/components/workplane/MoldPanel";
import { MOLD_DEFAULTS, moldMixNotes, moldNotes, type MoldAnalysis, type MoldFigures, type MoldMix } from "@/lib/moldTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

describe("Audit gp45-03: moldNotes, moldMixNotes and MoldPanel keep tiny positive volumes, weights and costs non-zero", () => {
  it("moldNotes and moldMixNotes never print 0 ml, 0 fl oz, 0 g or 0.00 cost for small positive casts", () => {
    const mix: MoldMix = {
      material: "silicone",
      volume: 0.0352,
      totalG: 0.03872,
      aG: 0.01936,
      bG: 0.01936,
      cost: 0.0012,
      allowance: 10,
      poured: 0.032,
    };
    const mixNotes = moldMixNotes(mix).join(" ");
    expect(mixNotes).not.toContain(" 0 g");
    expect(mixNotes).toContain("0.04 g");
    expect(mixNotes).not.toContain("0.00.");
    expect(mixNotes).toContain("0.001");

    const notes = moldNotes({
      parts: [],
      volume: 0.032,
      warnings: [],
      keys: 0,
      vents: 0,
      sprues: 0,
      mix,
      analysis: {
        axis: "z",
        up: [0, 1, 0],
        pourUp: false,
        rating: { axis: "z", undercutMm2: 0, undercutPercent: 0, partingArea: 16 },
        ratings: [],
        outer: [12, 12, 10],
        volume: 0.032,
        weightG: 0.0352,
        highPoints: [],
        suggested: [],
        missedOpenings: [],
        findings: [],
        fourParts: null,
      },
    }, "twoPart", DEFAULT_WORKPLANE_WORKSPACE).join(" ");
    expect(notes).not.toContain("0 ml");
    expect(notes).not.toContain("0 fl oz");
    expect(notes).not.toContain(" 0 g");
    expect(notes).toContain("0.03 ml");
    expect(notes).toContain("0.001 fl oz");
    expect(notes).toContain("0.04 g");
  });

  it("MoldPanel never prints 0.0 ml, 0.00 fl oz, 0 g or 0.00 cost for small positive casts", () => {
    const rating = { axis: "z" as const, undercutMm2: 0, undercutPercent: 0, partingArea: 16 };
    const analysis: MoldAnalysis = {
      axis: "z",
      up: [0, 1, 0],
      pourUp: false,
      rating,
      ratings: [rating],
      outer: [12, 12, 10],
      volume: 0.032,
      weightG: 0.0352,
      highPoints: [],
      suggested: [],
      missedOpenings: [],
      findings: [],
      fourParts: null,
    };
    const figures: MoldFigures = {
      volume: 0.032,
      mix: {
        material: "silicone",
        volume: 0.0352,
        totalG: 0.03872,
        aG: 0.01936,
        bG: 0.01936,
        cost: 0.0012,
        allowance: 10,
        poured: 0.032,
      },
      warnings: [],
    };
    const html = renderToStaticMarkup(createElement(MoldPanel, {
      targetName: "Tiny Master",
      settings: MOLD_DEFAULTS,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      analysis,
      figures,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
    expect(html).not.toContain("0.0 ml");
    expect(html).not.toContain("0.00 fl oz");
    expect(html).not.toContain("about 0 g");
    expect(html).not.toContain("0 g (+10");
    expect(html).toContain("0.03 ml");
    expect(html).toContain("0.001 fl oz");
    expect(html).toContain("0.04 g");
    expect(html).toContain("0.001");
  });
});
