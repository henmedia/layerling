import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CookieCutterPanel, COOKIE_CUTTER_SETTINGS_DEFAULTS } from "@/components/workplane/CookieCutterPanel";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const inchWorkspace = {
  units: "Imperial",
  width: 200,
  depth: 200,
  grid: 10,
  snap: 1,
  accuracy: 2,
  scale: "1:1 (inches)",
} as unknown as WorkplaneWorkspaceSettings;

describe("Audit gp57-15: cookie cutter stamp clearance and peg fit sliders in inches", () => {
  it("displays fine inch decimals for stampClearance (0.4 mm) and stampPocketFit (0.15 mm and 0.10 mm)", () => {
    const html = renderToStaticMarkup(createElement(CookieCutterPanel, {
      targetName: "Star",
      settings: { ...COOKIE_CUTTER_SETTINGS_DEFAULTS, support: "stamp", stampClearance: 0.4, stampPocketFit: 0.15, stampHandle: true },
      workspace: inchWorkspace,
      busy: false,
      error: null,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
    // 0.4 mm = 0.015748 in -> 0.0157; 0.15 mm = 0.0059055 in -> 0.0059 (without narrow, both rounded to 0.02 and 0.01).
    expect(html).toContain('value="0.0157"');
    expect(html).toContain('value="0.0059"');

    const htmlTight = renderToStaticMarkup(createElement(CookieCutterPanel, {
      targetName: "Star",
      settings: { ...COOKIE_CUTTER_SETTINGS_DEFAULTS, support: "stamp", stampClearance: 0.4, stampPocketFit: 0.1, stampHandle: true },
      workspace: inchWorkspace,
      busy: false,
      error: null,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
    // 0.10 mm = 0.003937 in -> 0.0039 (without narrow, rounded to "0").
    expect(htmlTight).toContain('value="0.0039"');
  });
});
