// @vitest-environment jsdom
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ArrayPanel } from "@/components/workplane/ArrayPanel";
import { CookieCutterPanel, COOKIE_CUTTER_SETTINGS_DEFAULTS } from "@/components/workplane/CookieCutterPanel";
import { CutOutPanel } from "@/components/workplane/CutOutPanel";
import { EdgeModifierPanel } from "@/components/workplane/EdgeModifierPanel";
import { FaceToolPanel } from "@/components/workplane/FaceToolPanel";
import { FlexiPanel, type FlexiToolSettings } from "@/components/workplane/FlexiPanel";
import { HolePatternPanel } from "@/components/workplane/HolePatternPanel";
import { MoldPanel } from "@/components/workplane/MoldPanel";
import { PunchPanel } from "@/components/workplane/PunchPanel";
import { RuinPanel } from "@/components/workplane/RuinPanel";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { StencilBridgePanel } from "@/components/workplane/StencilBridgePanel";
import { RUIN_DEFAULTS } from "@/lib/brickRuin";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_MOLD_OPTIONS, type MoldOptions } from "@/lib/moldTool";
import { SETTING_CARD_TEXT } from "@/lib/settingHelpCard";
import type { ArraySettings } from "@/lib/shapeArray";
import type { HolePatternSettings } from "@/lib/holePattern";
import { DEFAULT_SPLIT_CONNECTORS, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Self-evident option labels in this package that intentionally stay WITHOUT a hover help card:
 * their label alone says everything there is to say.
 */
export const SELF_EVIDENT_PANEL_LABELS = new Set([
  // HolePatternPanel
  "Diameter (Ø)",
  "Side length",
  "Width",
  "Height",
  "Shaft diameter",
  "Head diameter",
  "Head depth",
  "Hole depth",
  "Top layer colour",
  // SplitPanel
  "Plate width",
  "Plate diameter",
  "Plate depth",
  "Magnet diameter (mm)",
  "Magnet height (mm)",
  "Diameter",
]);

const ws = DEFAULT_WORKPLANE_WORKSPACE;
const noop = () => undefined;

const OPTION_LABEL_SELECTORS = [
  ".range-property-name",
  '[role="radiogroup"] > span:first-child',
  "label.edge-modifier-check > span",
  "label.edge-modifier-field.offset-copy > span",
  "label.split-see-through > span",
  "label.edge-modifier-field:not(.edge-modifier-slider):not(.offset-copy) > span",
  "label.tool-role-select-row > span:not(.outliner-swatch)",
  "fieldset.split-axis-control > legend",
  ".split-position-control > span > strong",
  ".split-position-face > strong",
].join(", ");

function collectOptions(container: HTMLElement) {
  const found: Array<{ label: string; hint: string | null }> = [];
  for (const el of container.querySelectorAll<HTMLElement>(OPTION_LABEL_SELECTORS)) {
    const label = (el.textContent ?? "").replace(/:$/, "").trim();
    if (!label) continue;
    const hint = el.getAttribute(SETTING_CARD_TEXT)?.trim() || null;
    found.push({ label, hint });
  }
  return found;
}

describe("panel hover hints (split package)", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    setLanguage("en");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  function renderAndCheck(panelName: string, variants: Array<{ state: string; element: ReactElement }>) {
    const missing: string[] = [];
    const unresolved: string[] = [];
    const selfEvidentWithHint: string[] = [];
    const seen = new Set<string>();

    for (const { state, element } of variants) {
      act(() => root.render(element));
      const options = collectOptions(host);
      expect(options.length, `${panelName} (${state}) rendered no options`).toBeGreaterThan(0);
      for (const { label, hint } of options) {
        seen.add(label);
        if (hint) {
          if (/\{[a-zA-Z0-9_]+\}/.test(hint)) {
            unresolved.push(`${state}: "${label}" -> "${hint}"`);
          }
          if (SELF_EVIDENT_PANEL_LABELS.has(label)) {
            selfEvidentWithHint.push(`${state}: "${label}"`);
          }
        } else if (!SELF_EVIDENT_PANEL_LABELS.has(label)) {
          missing.push(`${state}: "${label}"`);
        }
      }
    }

    expect(missing, `${panelName} has options without hover hints`).toEqual([]);
    expect(unresolved, `${panelName} has unresolved placeholders in hints`).toEqual([]);
    expect(selfEvidentWithHint, `${panelName} has self-evident labels with hints`).toEqual([]);
    return seen;
  }

  it("StencilBridgePanel covers every option", () => {
    renderAndCheck("StencilBridgePanel", [
      {
        state: "default",
        element: createElement(StencilBridgePanel, {
          targetName: "Plate",
          settings: { width: 2, count: 2, height: null, position: "bottom" },
          workspace: ws,
          plan: { ok: true, parts: 2, unheld: 0, minY: 0, maxY: 4, bridges: [] },
          bridgeCount: 4,
          replaced: 0,
          busy: false,
          onChange: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
    ]);
  });

  it("RuinPanel covers every option", () => {
    renderAndCheck("RuinPanel", [
      {
        state: "default",
        element: createElement(RuinPanel, {
          houseName: "Wall",
          shapeName: "Box",
          settings: RUIN_DEFAULTS,
          fallen: 12,
          workspace: ws,
          working: false,
          busy: false,
          error: null,
          onChange: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
    ]);
  });

  it("CookieCutterPanel covers every option in bridges and plate modes", () => {
    renderAndCheck("CookieCutterPanel", [
      {
        state: "bridges",
        element: createElement(CookieCutterPanel, {
          targetName: "Star",
          settings: { ...COOKIE_CUTTER_SETTINGS_DEFAULTS, support: "bridges" },
          workspace: ws,
          busy: false,
          error: null,
          onChange: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
      {
        state: "plate",
        element: createElement(CookieCutterPanel, {
          targetName: "Star",
          settings: { ...COOKIE_CUTTER_SETTINGS_DEFAULTS, support: "plate" },
          workspace: ws,
          busy: false,
          error: null,
          onChange: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
    ]);
  });

  it("CutOutPanel covers every option for 2 bodies and many bodies", () => {
    renderAndCheck("CutOutPanel", [
      {
        state: "two-bodies",
        element: createElement(CutOutPanel, {
          partName: "Shaft",
          hostName: "Collar",
          clearance: 0.2,
          keepBoth: false,
          removeLoose: false,
          workspace: ws,
          busy: false,
          error: null,
          onClearanceChange: noop,
          onKeepBothChange: noop,
          onRemoveLooseChange: noop,
          onSwap: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
      {
        state: "many-bodies",
        element: createElement(CutOutPanel, {
          partName: "Shaft",
          hostName: "Collar",
          parts: [{ id: "a", name: "A" }, { id: "b", name: "B" }],
          hostId: "c",
          options: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "Collar" }],
          clearance: 0.2,
          keepBoth: false,
          removeLoose: false,
          workspace: ws,
          busy: false,
          error: null,
          onClearanceChange: noop,
          onKeepBothChange: noop,
          onRemoveLooseChange: noop,
          onSwap: noop,
          onHostChange: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
    ]);
  });

  it("PunchPanel covers every option in through and depth modes", () => {
    renderAndCheck("PunchPanel", [
      {
        state: "through",
        element: createElement(PunchPanel, {
          punchName: "Star",
          targetName: "Block",
          axis: "y",
          depthMode: "through",
          depth: 5,
          maxDepth: 20,
          clearance: 0.2,
          removeLoose: false,
          workspace: ws,
          busy: false,
          error: null,
          onAxisChange: noop,
          onDepthModeChange: noop,
          onDepthChange: noop,
          onClearanceChange: noop,
          onRemoveLooseChange: noop,
          onSwap: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
      {
        state: "depth",
        element: createElement(PunchPanel, {
          punchName: "Star",
          targetName: "Block",
          axis: "y",
          depthMode: "depth",
          depth: 5,
          maxDepth: 20,
          clearance: 0.2,
          removeLoose: false,
          workspace: ws,
          busy: false,
          error: null,
          onAxisChange: noop,
          onDepthModeChange: noop,
          onDepthChange: noop,
          onClearanceChange: noop,
          onRemoveLooseChange: noop,
          onSwap: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
    ]);
  });

  it("FaceToolPanel covers every option", () => {
    renderAndCheck("FaceToolPanel", [
      {
        state: "out",
        element: createElement(FaceToolPanel, {
          targetName: "Box",
          faceCount: 1,
          settings: { direction: "out", inset: 2, radius: 1, depth: 5, separate: false },
          workspace: ws,
          thickness: 20,
          emptyCount: 0,
          busy: false,
          onChange: noop,
          onRepick: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
      {
        state: "in",
        element: createElement(FaceToolPanel, {
          targetName: "Box",
          faceCount: 1,
          settings: { direction: "in", inset: 2, radius: 1, depth: 5, separate: true },
          workspace: ws,
          thickness: 20,
          emptyCount: 0,
          busy: false,
          onChange: noop,
          onRepick: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
    ]);
  });

  it("FlexiPanel covers every option in side and fold modes", () => {
    const base: FlexiToolSettings = {
      axis: "auto",
      bend: "side",
      joints: 5,
      clearance: 0.4,
      swing: 30,
      autoSize: false,
      size: 10,
      evenLinks: false,
      start: 15,
      end: 15,
    };
    renderAndCheck("FlexiPanel", [
      {
        state: "side-custom",
        element: createElement(FlexiPanel, {
          targetName: "Fish",
          settings: base,
          length: 100,
          workspace: ws,
          busy: false,
          error: null,
          onChange: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
      {
        state: "fold",
        element: createElement(FlexiPanel, {
          targetName: "Keychain",
          settings: { ...base, bend: "fold", swing: 45, autoSize: true, evenLinks: true },
          length: 100,
          workspace: ws,
          busy: false,
          error: null,
          onChange: noop,
          onApply: noop,
          onCancel: noop,
        }),
      },
    ]);
  });

  it("EdgeModifierPanel covers every option across fillet, chamfer and chamfillet states", () => {
    const base = {
      amount: 2,
      maxAmount: 10,
      chamferAngle: 45,
      quality: "standard" as const,
      sharpAngle: 25,
      workspace: ws,
      tangentChain: true,
      onlyVisibleEdges: true,
      preserveEdgeSize: false,
      targetName: "Box",
      groupedCount: 0,
      appliedFeatureCount: 0,
      reversibleFeatureCount: 0,
      historyOptions: [],
      selectedCount: 1,
      availableCount: 12,
      busy: false,
      prepared: true,
      error: null,
      onAmountChange: noop,
      onChamferAngleChange: noop,
      onQualityChange: noop,
      onSharpAngleChange: noop,
      onTangentChainChange: noop,
      onOnlyVisibleEdgesChange: noop,
      onPreserveEdgeSizeChange: noop,
      onSelectAll: noop,
      onClear: noop,
      onRemoveFeature: noop,
      onApply: noop,
      onCancel: noop,
      onConcaveChange: noop,
      onOutwardChange: noop,
      onEndAmountChange: noop,
      onSideAmountChange: noop,
      onKindChange: noop,
    };
    renderAndCheck("EdgeModifierPanel", [
      { state: "fillet-round", element: createElement(EdgeModifierPanel, { ...base, kind: "fillet" }) },
      { state: "fillet-variable", element: createElement(EdgeModifierPanel, { ...base, kind: "fillet", endAmount: 4 }) },
      { state: "fillet-uneven", element: createElement(EdgeModifierPanel, { ...base, kind: "fillet", sideAmount: 3 }) },
      { state: "chamfer", element: createElement(EdgeModifierPanel, { ...base, kind: "chamfer" }) },
      { state: "chamfillet", element: createElement(EdgeModifierPanel, { ...base, kind: "chamfillet" }) },
    ]);
  });

  it("ArrayPanel covers every option in row, fit, grid and circle modes", () => {
    const base: ArraySettings = {
      mode: "row",
      count: 4,
      rows: 3,
      rowSpacing: 20,
      layers: 2,
      layerSpacing: 15,
      spacingX: 20,
      spacingY: 0,
      spacingZ: 0,
      angle: 360,
      centerX: 0,
      centerY: 0,
      rotateCopies: true,
      rise: 0,
      radiusChange: 0,
      rings: 3,
      ringSpacing: 15,
      ringsSameCount: false,
      ringRadius: 30,
      fit: null,
    };
    const common = {
      targetName: "Pin",
      workspace: ws,
      plateCenter: { x: 0, y: 0 },
      pivotSet: false,
      fitBody: { id: "plate", name: "Plate" },
      fitGap: 10,
      fitGapMax: 50,
      onFitGap: noop,
      onChange: noop,
      onApply: noop,
      onCancel: noop,
    };
    renderAndCheck("ArrayPanel", [
      { state: "row", element: createElement(ArrayPanel, { ...common, settings: { ...base, mode: "row" } }) },
      { state: "row-fit", element: createElement(ArrayPanel, { ...common, settings: { ...base, mode: "row", fit: { axis: "x", bodyId: "plate" } } }) },
      { state: "grid", element: createElement(ArrayPanel, { ...common, settings: { ...base, mode: "grid" } }) },
      { state: "circle", element: createElement(ArrayPanel, { ...common, settings: { ...base, mode: "circle" } }) },
    ]);
  });

  it("HolePatternPanel covers every option across all arrangements, forms and options", () => {
    const base: HolePatternSettings = {
      form: "round",
      size: 6,
      height: 10,
      spacing: 12,
      rowSpacing: 15,
      arrangement: "grid",
      margin: 5,
      depth: null,
    };
    const common = {
      targetName: "Plate",
      step: "ready" as const,
      workspace: ws,
      thickness: 10,
      holeCount: 8,
      tooMany: false,
      customChoices: [{ id: "c1", name: "Rivet" }],
      customIsHole: true,
      busy: false,
      onChange: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    };
    renderAndCheck("HolePatternPanel", [
      { state: "grid-round-topLayer", element: createElement(HolePatternPanel, { ...common, settings: { ...base, topLayer: true, topLayerThickness: 1, margin: 0, edgeBorder: 2 } }) },
      { state: "grid-counterbore-customDepth", element: createElement(HolePatternPanel, { ...common, settings: { ...base, holeType: "counterbore", headSize: 10, headDepth: 4, depth: 5 } }) },
      { state: "grid-counterbore-farSide", element: createElement(HolePatternPanel, { ...common, settings: { ...base, holeType: "counterbore", headSize: 10, headDepth: 4, depth: null, headOnFarSide: true } }) },
      { state: "grid-rectangle", element: createElement(HolePatternPanel, { ...common, settings: { ...base, form: "rectangle", holeAngle: 15, holeTilt: 10 } }) },
      { state: "grid-hexagon", element: createElement(HolePatternPanel, { ...common, settings: { ...base, form: "hexagon" } }) },
      { state: "grid-square", element: createElement(HolePatternPanel, { ...common, settings: { ...base, form: "square" } }) },
      { state: "grid-custom", element: createElement(HolePatternPanel, { ...common, settings: { ...base, form: "custom", customId: "c1" } }) },
      { state: "perimeter", element: createElement(HolePatternPanel, { ...common, ring: { length: 100, onCorners: false }, settings: { ...base, arrangement: "perimeter", perimeterBy: "count", perimeterCount: 8, perimeterCorners: false, perimeterStart: 5, centerHole: true, centerHoleSize: 8 } }) },
      { state: "random", element: createElement(HolePatternPanel, { ...common, settings: { ...base, form: "square", arrangement: "random", randomCount: 10, randomSeed: 3, randomSizeSpread: 20, randomTurnSpread: 30 } }) },
      { state: "mounting-screws", element: createElement(HolePatternPanel, { ...common, roundFace: false, settings: { ...base, arrangement: "corners", rack: false, cornerCount: 6, cornerToCenter: true, centerHole: true } }) },
      { state: "mounting-rack", element: createElement(HolePatternPanel, { ...common, settings: { ...base, arrangement: "corners", rack: true, rackUnits: 2 } }) },
      { state: "round-wall", element: createElement(HolePatternPanel, { ...common, wall: { diameter: 40, closed: true, columns: 8, spacing: 15, rowSpacing: 15 }, settings: { ...base, perRow: 8 } }) },
    ]);
  });

  it("SplitPanel covers every option across split, stretch, fit, colors and all connector kinds", () => {
    const common = {
      axis: "x" as const,
      rotation: [0, 0] as [number, number],
      position: 0,
      facePosition: 0,
      min: -50,
      max: 50,
      targetCount: 1,
      workspace: ws,
      busy: false,
      error: null,
      picking: false,
      connectorPreview: { state: "idle" as const },
      workplaneAlignable: true,
      fitBed: { width: 220, depth: 220, height: 250, round: false },
      fitBedSource: "Printer",
      fitMargin: 5,
      colors: ["#ff0000", "#00ff00"],
      onPickToggle: noop,
      onAxisChange: noop,
      onAlignToWorkplane: noop,
      onRotationChange: noop,
      onPositionChange: noop,
      onConnectorsChange: noop,
      onApply: noop,
      onCancel: noop,
    };
    const conn = (patch: Partial<SplitConnectorOptions>): SplitConnectorOptions => ({ ...DEFAULT_SPLIT_CONNECTORS, spots: [], ...patch });
    renderAndCheck("SplitPanel", [
      { state: "split-dowels", element: createElement(SplitPanel, { ...common, mode: "split", connectors: conn({ kind: "dowels", dowelFilament: false }) }) },
      { state: "split-lip", element: createElement(SplitPanel, { ...common, mode: "split", connectors: conn({ kind: "lip" }) }) },
      { state: "split-dovetail", element: createElement(SplitPanel, { ...common, mode: "split", connectors: conn({ kind: "dovetail", dovetailStop: 3, dovetailAutoTurn: false }) }) },
      { state: "split-teeth", element: createElement(SplitPanel, { ...common, mode: "split", connectors: conn({ kind: "teeth" }) }) },
      { state: "split-magnets", element: createElement(SplitPanel, { ...common, mode: "split", connectors: conn({ kind: "magnets" }) }) },
      { state: "split-snaps", element: createElement(SplitPanel, { ...common, mode: "split", connectors: conn({ kind: "snaps" }) }) },
      { state: "stretch-pattern", element: createElement(SplitPanel, { ...common, mode: "stretch", stretchFill: "pattern", connectors: conn({ kind: "none" }) }) },
      { state: "fit-rect", element: createElement(SplitPanel, { ...common, mode: "fit", connectors: conn({ kind: "none" }) }) },
      { state: "fit-round", element: createElement(SplitPanel, { ...common, mode: "fit", fitBed: { width: 200, depth: 200, height: 250, round: true }, connectors: conn({ kind: "none" }) }) },
      { state: "colors", element: createElement(SplitPanel, { ...common, mode: "colors", colorFit: true, connectors: conn({ kind: "none" }) }) },
    ]);
  });

  it("MoldPanel covers every option across all 7 mold kinds and advanced sections", () => {
    const opt = (patch: Partial<MoldOptions>): MoldOptions => ({ ...DEFAULT_MOLD_OPTIONS, castMaterial: "resin", openings: [], ventsOff: [], ...patch });
    const common = {
      targetName: "Vase",
      workspace: ws,
      busy: false,
      error: null,
      onChange: noop,
      onApply: noop,
      onCancel: noop,
    };
    renderAndCheck("MoldPanel", [
      { state: "twoPart-manual", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "twoPart", direction: "free", autoParting: false, ownOpenings: false, keys: true, sprue: true, vents: true, wick: true, ears: true, screws: true, bands: true, outer: "block", castMaterial: "resin" }) }) },
      { state: "twoPart-ownOpenings", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "twoPart", ownOpenings: true, pieces: "two", pour: "top" }) }) },
      { state: "box", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "box", boxShape: "contour" }) }) },
      { state: "skin", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "skin", shellSplit: true, vents: true }) }) },
      { state: "core", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "core", shellSplit: true, keys: true, drain: true }) }) },
      { state: "halves", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "halves", autoParting: false, keys: true, sprue: true }) }) },
      { state: "slip", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "slip", slipAuto: false, slipMake: "cases", slipSides: 2, slipBase: true, slipSpout: true, slipStraps: true, keys: true, slipThickBase: true }) }) },
      { state: "tray", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "tray" }) }) },
      { state: "die-form", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "die", dieMode: "form", pins: true }) }) },
      { state: "die-relief", element: createElement(MoldPanel, { ...common, settings: opt({ kind: "die", dieMode: "relief" }) }) },
    ]);
  });
});
