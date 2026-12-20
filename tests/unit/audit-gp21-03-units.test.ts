import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { gridfinityFloorMaxHeight, gridfinityLabelWedgeReach } from "@/lib/gridfinityGeometry";
import { setLanguage } from "@/lib/i18n";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { MESSAGES_EN } from "@/lib/messages.en";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 };
const INCH_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "fraction" };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };

const REPO_ROOT = path.resolve(__dirname, "../..");
const LIB_DIR = path.join(REPO_ROOT, "apps/web/src/lib");
const ALL_LANGS = [
  "ar", "cs", "da", "de", "en", "es", "fi", "fr", "he", "hu", "it", "ja", "ko",
  "ms", "nb", "nl", "pl", "pt-br", "pt-pt", "ro", "ru", "sl", "sv", "th", "tr", "zh-cn", "zh-tw",
] as const;

function readLocaleMessage(lang: string, key: string): string {
  const text = readFileSync(path.join(LIB_DIR, `messages.${lang}.ts`), "utf8");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text);
  if (!match) throw new Error(`Missing key ${key} in messages.${lang}.ts`);
  return match[1];
}

function placeholderSet(template: string): string[] {
  return [...new Set([...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
}

function makeGridfinityShape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "test-gf",
    kind: "gridfinity",
    name: "Gridfinity",
    x: 0,
    y: 0,
    z: 0,
    width: 84,
    depth: 84,
    height: 28,
    size: 84,
    rotationX: 0,
    rotationY: 0,
    rotationZ: 0,
    color: "#3b82f6",
    mode: "solid",
    gridfinityType: "bin",
    gridfinityUnitsX: 2,
    gridfinityUnitsZ: 2,
    gridfinityHeightUnits: 4,
    ...extra,
  } as WorkplaneShape;
}

function renderInspector(shape: WorkplaneShape, workspace: WorkplaneWorkspaceSettings, extraProps: Record<string, unknown> = {}) {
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
    ...extraProps,
  }));
}

describe("Audit gp21-03: remaining mm-fixed runtime texts in workspace units", () => {
  it("ShapeInspector formats Gridfinity runtime hints (bedLimitHint, floorHeightLipHint, labelWedgeReachHint) in workspace units while keeping mm identical", () => {
    setLanguage("en");
    const bin = makeGridfinityShape({
      gridfinityType: "bin",
      gridfinityLip: true,
      gridfinityLabelOutsideFront: "wedge",
    });
    const stackFloor = gridfinityFloorMaxHeight(bin);
    const wedgeReach = gridfinityLabelWedgeReach(bin).front;

    const htmlMm = renderInspector(bin, MM_WS);
    expect(htmlMm).toContain("Up to 252 mm across and deep:");
    expect(htmlMm).toContain(`Up to ${stackFloor} mm another bin still stacks on it`);
    expect(htmlMm).toContain(`The wedge stands ${wedgeReach} mm out of the wall`);
    expect(htmlMm).not.toContain("mm mm");

    const htmlIn = renderInspector(bin, INCH_WS);
    const bedIn = formatLengthWithUnit(252, INCH_WS);
    const floorIn = formatLengthWithUnit(stackFloor, INCH_WS);
    const reachIn = formatLengthWithUnit(wedgeReach, INCH_WS);
    expect(htmlIn).toContain(`Up to ${bedIn} across and deep:`);
    expect(htmlIn).toContain(`Up to ${floorIn} another bin still stacks on it`);
    expect(htmlIn).toContain(`The wedge stands ${reachIn} out of the wall`);
    expect(htmlIn).not.toContain("in mm");

    const htmlCm = renderInspector(bin, CM_WS);
    expect(htmlCm).toContain("Up to 25.2 cm across and deep:");
    expect(htmlCm).toContain(`Up to ${formatLengthWithUnit(stackFloor, CM_WS)} another bin still stacks on it`);
    expect(htmlCm).toContain(`The wedge stands ${formatLengthWithUnit(wedgeReach, CM_WS)} out of the wall`);
  });

  it("all 27 locales drop hardcoded mm after placeholders in the 10 runtime Gridfinity keys and preserve placeholders", () => {
    const keys = [
      "gridfinity.bedLimitHint",
      "gridfinity.floorHeightLipHint",
      "gridfinity.splitStripsHint",
      "gridfinity.splitStripsWholeHint",
      "gridfinity.labelWedgeReachHint",
      "status.gridfinityOutlineTooSmall",
      "status.gridfinityOutlineTooLarge",
      "status.gridfinityOutlineTooLargeSwitch",
      "status.gridfinityStripsWhole",
      "status.gridfinityStripsMade",
    ] as const;

    const placeholderWithUnit = /\{(size|height|reach|large)\}\s*(mm|мм|مم|מ״מ)/i;
    for (const key of keys) {
      const enPlaceholders = placeholderSet(MESSAGES_EN[key]);
      for (const lang of ALL_LANGS) {
        const val = readLocaleMessage(lang, key);
        expect(placeholderSet(val), `${lang}:${key} placeholders`).toEqual(enPlaceholders);
        expect(val, `${lang}:${key} still has unit after placeholder`).not.toMatch(placeholderWithUnit);
      }
    }
  });

  it("all 27 locales drop hardcoded mm in status.editingInsetProfile and status.measured (keeping French word order) and LayerlingEditor formats them with statusLength", () => {
    const keys = ["status.editingInsetProfile", "status.measured"] as const;
    const placeholderWithUnit = /\{(distance|radius|value)\}\s*(mm|мм|مم|מ״מ)/i;
    for (const key of keys) {
      const enPlaceholders = placeholderSet(MESSAGES_EN[key]);
      for (const lang of ALL_LANGS) {
        const val = readLocaleMessage(lang, key);
        expect(placeholderSet(val), `${lang}:${key} placeholders`).toEqual(enPlaceholders);
        expect(val, `${lang}:${key} still has unit after placeholder`).not.toMatch(placeholderWithUnit);
      }
    }
    expect(readLocaleMessage("fr", "status.measured")).toBe("Mesuré : {value}");

    const editorSrc = readFileSync(path.join(REPO_ROOT, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editorSrc).toContain('t("status.editingInsetProfile", { distance: statusLength(');
    expect(editorSrc).toContain('t("status.measured", {\n        value: statusLength(');
  });
});
