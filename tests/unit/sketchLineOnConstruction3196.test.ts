import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { graphiteColors, graphiteThemeCss } from "../../scripts/generate-graphite-theme.mjs";

const root = path.resolve(__dirname, "../..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8").replace(/\r\n/g, "\n");

function contrastRatio(fgHex: string, bgHex: string): number {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(fgHex), lum(bgHex)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

describe("Discussion #3196: editor wiring and dark-theme sketch line contrast", () => {
  it("delegates connectSketchPoint in LayerlingEditor to connectSketchSegment and guards locked commits", () => {
    const src = read("apps/web/src/components/LayerlingEditor.tsx");
    const start = src.indexOf("const connectSketchPoint = useCallback(");
    const end = src.indexOf("const addSketchPlanePoint = useCallback(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = src.slice(start, end);
    expect(body).toContain("connectSketchSegment(profile, sketchActivePointId, pointId");
    expect(body).toContain('if (changed && !commitSketchProfile(smoothed, closed ? t("status.sketchProfileClosed") : t("status.sketchSegmentAdded"))) return profile;');
  });

  it("gives normal sketch lines >= 4.5:1 contrast in dark and Graphite themes without beating interactive states", () => {
    const css = read("apps/web/src/app/globals.css");
    const lightRule = /\.sketch-segments path\s*\{[^}]*stroke:\s*(#[0-9a-fA-F]{6});/.exec(css);
    expect(lightRule?.[1].toLowerCase()).toBe("#603c17");

    const sheetMatch = /html\[data-theme="dark"\]\s+\.sketch-plate-background\s*\{[^}]*fill:\s*(#[0-9a-fA-F]{6});/.exec(css);
    expect(sheetMatch).not.toBeNull();
    const darkSheet = sheetMatch![1];

    const darkSegmentSelector =
      'html[data-theme="dark"] .sketch-segments path:not(:hover):not(.selected):not(.construction):not(.bendable):not(.bending)';
    const escaped = darkSegmentSelector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const darkRule = new RegExp(`${escaped}\\s*\\{[^}]*stroke:\\s*(#[0-9a-fA-F]{6});`).exec(css);
    expect(darkRule).not.toBeNull();
    const darkStroke = darkRule![1];

    // No plain html[data-theme="dark"] .sketch-segments path rule may override :hover/.selected/.construction/.bendable/.bending.
    expect(css).not.toMatch(/html\[data-theme="dark"\]\s+\.sketch-segments path\s*\{/);

    expect(contrastRatio(darkStroke, darkSheet)).toBeGreaterThanOrEqual(4.5);

    const graphiteSheet = graphiteColors(darkSheet);
    const graphiteStroke = graphiteColors(darkStroke);
    expect(contrastRatio(graphiteStroke, graphiteSheet)).toBeGreaterThanOrEqual(4.5);

    const graphiteCss = graphiteThemeCss(css);
    expect(graphiteCss).toContain(
      'html[data-theme="dark"]:where([data-palette="graphite"]) .sketch-segments path:not(:hover):not(.selected):not(.construction):not(.bendable):not(.bending)',
    );

    const previewCurveRule = /html\[data-theme="dark"\]\s+\.sketch-preview-curve\s*\{[^}]*stroke:\s*(#[0-9a-fA-F]{6});/.exec(css);
    expect(previewCurveRule).not.toBeNull();
    expect(contrastRatio(previewCurveRule![1], darkSheet)).toBeGreaterThanOrEqual(4.5);

    const previewLineRule = /html\[data-theme="dark"\]\s+\.sketch-preview-line,\s*html\[data-theme="dark"\]\s+\.sketch-freehand-preview\s*\{[^}]*stroke:\s*(#[0-9a-fA-F]{6});/.exec(css);
    expect(previewLineRule).not.toBeNull();
    expect(contrastRatio(previewLineRule![1], darkSheet)).toBeGreaterThanOrEqual(4.5);
  });
});
