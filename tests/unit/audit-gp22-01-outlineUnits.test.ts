import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { gridfinityOutlineLimit } from "@/lib/gridfinityGeometry";
import { setLanguage } from "@/lib/i18n";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 };
const INCH_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "decimal" };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };

const REPO_ROOT = path.resolve(__dirname, "../..");
const LIB_DIR = path.join(REPO_ROOT, "apps/web/src/lib");
const ALL_LANGS = [
  "ar", "cs", "da", "de", "en", "es", "fi", "fr", "he", "hu", "it", "ja", "ko",
  "ms", "nb", "nl", "pl", "pt-br", "pt-pt", "ro", "ru", "sl", "sv", "th", "tr", "uk", "zh-cn", "zh-tw",
] as const;

function readLocaleMessage(lang: string, key: string): string {
  const text = readFileSync(path.join(LIB_DIR, `messages.${lang}.ts`), "utf8");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text);
  if (!match) throw new Error(`Missing key ${key} in messages.${lang}.ts`);
  return match[1];
}

function makeLargeOutlineBaseplate(): WorkplaneShape {
  return {
    id: "test-gf-outline",
    kind: "gridfinity",
    name: "Gridfinity Baseplate",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: 400,
    depth: 200,
    height: 4.65,
    size: 400,
    color: "#3b82f6",
    gridfinityType: "baseplate",
    gridfinityLargePlate: true,
    gridfinityOutline: [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 1, z: 1 },
      { x: 0, z: 1 },
    ],
  } as WorkplaneShape;
}

function renderInspector(shape: WorkplaneShape, workspace: WorkplaneWorkspaceSettings) {
  const noop = () => {};
  return renderToStaticMarkup(createElement(ShapeInspector, {
    shape,
    snap: 1,
    snapOpen: false,
    workspace,
    onUpdate: noop,
    onSnapChange: noop,
    onSnapOpenChange: noop,
    onUnitsChange: noop,
    onObjectSnapChange: noop,
    onSnapHighlightChange: noop,
  }));
}

describe("Audit gp22-01: gridfinity.outlineNeedsLargePlate in workspace units", () => {
  it("formats the large-plate threshold in mm, cm, and inches", () => {
    setLanguage("en");
    const plate = makeLargeOutlineBaseplate();
    const limitMm = gridfinityOutlineLimit({ ...plate, gridfinityLargePlate: false });

    const mmHtml = renderInspector(plate, MM_WS);
    expect(mmHtml).toContain(`wider or deeper than ${formatLengthWithUnit(limitMm, MM_WS)}`);

    const cmHtml = renderInspector(plate, CM_WS);
    expect(cmHtml).toContain(`wider or deeper than ${formatLengthWithUnit(limitMm, CM_WS)}`);
    expect(cmHtml).not.toContain(`wider or deeper than ${limitMm} mm`);

    const inHtml = renderInspector(plate, INCH_WS);
    expect(inHtml).toContain(`wider or deeper than ${formatLengthWithUnit(limitMm, INCH_WS)}`);
    expect(inHtml).not.toContain(`wider or deeper than ${limitMm} mm`);
  });

  it("removes hardcoded mm unit from gridfinity.outlineNeedsLargePlate in all 27 locales while keeping {size}", () => {
    for (const lang of ALL_LANGS) {
      const template = readLocaleMessage(lang, "gridfinity.outlineNeedsLargePlate");
      expect(template, `${lang}: missing {size}`).toContain("{size}");
      expect(template, `${lang}: hardcoded mm left`).not.toMatch(/\{size\}\s*(mm|мм|مم|מ״מ)/);
    }
  });
});
