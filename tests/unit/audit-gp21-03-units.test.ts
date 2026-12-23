import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { gridfinityFloorMaxHeight, gridfinityLabelWedgeReach } from "@/lib/gridfinityGeometry";
import { setLanguage, t } from "@/lib/i18n";
import { magnetHoleSizeName, magnetSizeLabel, magnetSizeName } from "@/lib/magnetPocket";
import { makeMagnetPocketHole } from "@/lib/magnetPocketGeometry";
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
  "ms", "nb", "nl", "pl", "pt-br", "pt-pt", "ro", "ru", "sl", "sv", "th", "tr", "uk", "zh-cn", "zh-tw",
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

  it("all 27 locales drop hardcoded mm in magnetPocket.status.created* and custom magnet hole names use workspace units", () => {
    const keys = [
      "magnetPocket.status.created",
      "magnetPocket.status.createdCorners",
      "magnetPocket.status.createdBoth",
      "magnetPocket.status.createdPartnerSkipped",
    ] as const;
    const placeholderWithUnit = /\{size\}\s*(mm|мм|مم|מ״מ|毫米|公釐)/i;
    for (const key of keys) {
      const enPlaceholders = placeholderSet(MESSAGES_EN[key]);
      for (const lang of ALL_LANGS) {
        const val = readLocaleMessage(lang, key);
        expect(placeholderSet(val), `${lang}:${key} placeholders`).toEqual(enPlaceholders);
        expect(val, `${lang}:${key} still has unit after placeholder`).not.toMatch(placeholderWithUnit);
      }
    }

    setLanguage("en");
    const face = {
      workplane: {
        origin: { x: 0, y: 10, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
        xAxis: { x: 1, y: 0, z: 0 },
        zAxis: { x: 0, y: 0, z: 1 },
      },
      curved: false,
    } as unknown as Parameters<typeof makeMagnetPocketHole>[0];
    const catalogueSpec = { diameter: 6, height: 2, gap: 0.15, well: false };
    const customSpec = { diameter: 6.35, height: 3.175, gap: 0.15, well: false };

    // Catalogue sizes stay metric in every workspace
    expect(makeMagnetPocketHole(face, catalogueSpec).name).toBe("Magnet pocket 6 × 2");
    expect((makeMagnetPocketHole as (f: typeof face, s: typeof catalogueSpec, ws?: WorkplaneWorkspaceSettings) => { name: string })(face, catalogueSpec, INCH_WS).name).toBe("Magnet pocket 6 × 2");

    // Custom sizes keep mm identical and format in workspace unit for non-mm workspaces
    expect((makeMagnetPocketHole as (f: typeof face, s: typeof customSpec, ws?: WorkplaneWorkspaceSettings) => { name: string })(face, { diameter: 7, height: 2, gap: 0.15, well: false }, MM_WS).name).toBe("Magnet pocket 7 × 2");
    expect((makeMagnetPocketHole as (f: typeof face, s: typeof customSpec, ws?: WorkplaneWorkspaceSettings) => { name: string })(face, customSpec, INCH_WS).name).toBe("Magnet pocket ¼ × ⅛ in");
    expect((makeMagnetPocketHole as (f: typeof face, s: typeof customSpec, ws?: WorkplaneWorkspaceSettings) => { name: string })(face, { diameter: 7, height: 2, gap: 0.15, well: false }, CM_WS).name).toBe("Magnet pocket 0.7 × 0.2 cm");

    // Existing magnetSizeName stays unchanged for catalogue/MCP callers
    expect(magnetSizeName(catalogueSpec)).toBe("6 × 2");
    expect(magnetSizeLabel(catalogueSpec, MM_WS)).toBe("6 × 2 mm");
    expect(magnetSizeLabel(catalogueSpec, INCH_WS)).toBe("6 × 2 mm");
    expect(magnetSizeLabel({ diameter: 7, height: 2 }, MM_WS)).toBe("7 × 2 mm");
    expect(magnetSizeLabel(customSpec, INCH_WS)).toBe("¼ × ⅛ in");
    expect(magnetSizeLabel({ diameter: 7, height: 2 }, CM_WS)).toBe("0.7 × 0.2 cm");
    expect(magnetHoleSizeName(customSpec, INCH_WS)).toBe("¼ × ⅛ in");
    expect(magnetHoleSizeName(catalogueSpec, INCH_WS)).toBe("6 × 2");
    expect(t("magnetPocket.status.created", { size: magnetSizeLabel(catalogueSpec, MM_WS) })).toBe("Magnet pocket 6 × 2 mm made");
    expect(t("magnetPocket.status.created", { size: magnetSizeLabel(customSpec, INCH_WS) })).toBe("Magnet pocket ¼ × ⅛ in made");
  });
});
