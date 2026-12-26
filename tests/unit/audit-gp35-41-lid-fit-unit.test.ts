import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { setLanguage } from "@/lib/i18n";
import { LID_DEFAULTS } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2 };
const INCH_DEC_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal", accuracy: 2 };
const INCH_FRAC_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction", accuracy: 2 };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };

function renderFitPanel(workspace: WorkplaneWorkspaceSettings) {
  const noop = () => {};
  return renderToStaticMarkup(createElement(LidPanel, {
    targetName: "Box",
    settings: { ...LID_DEFAULTS, type: "lip" },
    workspace,
    busy: false,
    error: null,
    onChange: noop,
    onApply: noop,
    onCancel: noop,
  }));
}

afterEach(() => setLanguage("en"));

describe("Audit gp35-41 (S8-3): LidPanel Fit buttons show mm unit when workspace is not in mm", () => {
  it("shows mm on Tight/Normal/Loose buttons in decimal inches, fractional inches, and cm", () => {
    setLanguage("en");
    for (const ws of [INCH_DEC_WS, INCH_FRAC_WS, CM_WS]) {
      const html = renderFitPanel(ws);
      expect(html).toContain("Tight 0.1 mm");
      expect(html).toContain("Normal 0.2 mm");
      expect(html).toContain("Loose 0.3 mm");
    }
  });

  it("keeps plain numbers without repeating mm in a millimetre workspace", () => {
    setLanguage("en");
    const html = renderFitPanel(MM_WS);
    expect(html).toContain(">Tight 0.1<");
    expect(html).toContain(">Normal 0.2<");
    expect(html).toContain(">Loose 0.3<");
    expect(html).not.toContain("Tight 0.1 mm");
  });
});
