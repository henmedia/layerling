import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { setLanguage, t } from "@/lib/i18n";
import { magnetPocketMeasures, magnetPocketSummary, normalizeMagnetPocketSpec } from "@/lib/magnetPocket";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 };
const INCH_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "fraction" };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };

describe("Audit gp19-54: workspace length units in remaining status and hint texts", () => {
  it("magnetPocketSummary formats pocket and glue-well dimensions in workspace units", () => {
    setLanguage("en");
    const spec = normalizeMagnetPocketSpec({ diameter: 6, height: 2, gap: 0.175, well: true });
    const measures = magnetPocketMeasures(spec);
    const mmText = magnetPocketSummary(measures, MM_WS);
    expect(mmText).toContain("Ø 6.35 mm");
    expect(mmText).toContain("2.2 mm deep");
    expect(mmText).not.toContain("mm mm");

    const inText = magnetPocketSummary(measures, INCH_WS);
    expect(inText).toContain("Ø ¼ in");
    expect(inText).not.toContain(" mm");

    const cmText = magnetPocketSummary(measures, CM_WS);
    expect(cmText).toContain("cm");
    expect(cmText).not.toContain(" mm");
  });

  it("MagnetPocketPanel formats wall/depth status and summary in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const spec = normalizeMagnetPocketSpec({ diameter: 6, height: 2, gap: 0.175, well: false });
    const baseProps = {
      targetName: "Box",
      spec,
      both: false,
      partner: { state: "none" as const },
      partnerResult: null,
      ready: true,
      result: {
        invalid: false,
        allowed: true,
        wall: 6.35,
        materialDepth: 12.7,
        requiredWall: 1.6,
        requiredDepth: 3.2,
        wallShort: false,
        depthShort: false,
        minimumOuterDiameter: 10,
      },
      busy: false,
      made: 0,
      coordinates: null,
      corner: "frontLeft" as const,
      allCorners: false,
      cornersProblem: null,
      centerAvailable: false,
      onSpec: noop,
      onBoth: noop,
      onCoordinates: noop,
      onCorner: noop,
      onAllCorners: noop,
      onCenter: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    };

    const htmlMm = renderToStaticMarkup(createElement(MagnetPocketPanel, { ...baseProps, workspace: MM_WS }));
    expect(htmlMm).toContain("6.35 mm of wall");
    expect(htmlMm).toContain("12.7 mm of depth");

    const htmlIn = renderToStaticMarkup(createElement(MagnetPocketPanel, { ...baseProps, workspace: INCH_WS }));
    expect(htmlIn).toContain("¼ in of wall");
    expect(htmlIn).toContain("½ in of depth");
    expect(htmlIn).toContain("Ø ¼ in");

    const shortResult = {
      ...baseProps.result,
      allowed: false,
      wall: 3.175,
      requiredWall: 6.35,
      materialDepth: 3.175,
      requiredDepth: 6.35,
      wallShort: true,
      depthShort: true,
      minimumOuterDiameter: 12.7,
    };
    const shortIn = renderToStaticMarkup(createElement(MagnetPocketPanel, { ...baseProps, result: shortResult, workspace: INCH_WS }));
    expect(shortIn).toContain("⅛ in of the ¼ in needed");
    expect(shortIn).toContain("⅛ in of the ¼ in the pocket needs");
  });

  it("ThreadInsertPanel formats summary, allowed, wallShort, and depthShort in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const spec = { name: "M3", d3: 6.35, L: 12.7, W: 3.175 } as unknown as Parameters<typeof ThreadInsertPanel>[0]["spec"];
    const baseProps = {
      targetName: "Block",
      preset: "M3",
      customDiameter: "4",
      customLength: "5.7",
      spec,
      ready: true,
      result: {
        invalid: false,
        allowed: false,
        wall: 3.175,
        materialDepth: 6.35,
        requiredWall: 6.35,
        requiredDepth: 12.7,
        wallShort: true,
        depthShort: true,
        minimumOuterDiameter: 12.7,
      },
      busy: false,
      made: 0,
      coordinates: null,
      corner: "frontLeft" as const,
      allCorners: false,
      cornersProblem: null,
      centerAvailable: false,
      onPreset: noop,
      onCustomDiameter: noop,
      onCustomLength: noop,
      onCoordinates: noop,
      onCorner: noop,
      onAllCorners: noop,
      onCenter: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    };

    const htmlMm = renderToStaticMarkup(createElement(ThreadInsertPanel, { ...baseProps, workspace: MM_WS }));
    expect(htmlMm).toContain("Hole Ø 6.35 mm, 12.7 mm deep, wall of 3.17 mm round it");

    const htmlIn = renderToStaticMarkup(createElement(ThreadInsertPanel, { ...baseProps, workspace: INCH_WS }));
    expect(htmlIn).toContain("Hole Ø ¼ in, ½ in deep, wall of ⅛ in round it");
    expect(htmlIn).toContain("⅛ in of the ¼ in needed");
    expect(htmlIn).toContain("¼ in of the ½ in needed");
    expect(htmlIn).not.toContain(" mm");
  });

  it("bed.side.* and threadInsert.status.created* do not duplicate units", () => {
    setLanguage("en");
    expect(t("bed.side.left", { mm: formatLengthWithUnit(25.4, INCH_WS) })).toBe("1 in left");
    expect(t("bed.side.top", { mm: formatLengthWithUnit(10, MM_WS) })).toBe("10 mm too tall");
    expect(t("threadInsert.status.created", { size: "M3", diameter: formatLengthWithUnit(6.35, INCH_WS), depth: formatLengthWithUnit(12.7, INCH_WS) }))
      .toBe("Thread insert hole M3: Ø ¼ in, ½ in deep");
  });
});
