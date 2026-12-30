// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ClearancePanel } from "@/components/workplane/ClearancePanel";
import { GuideLinePanel, DEFAULT_GUIDE_LINE_SETTINGS } from "@/components/workplane/GuideLinePanel";
import { IconTagPanel } from "@/components/workplane/IconTagPanel";
import { LayerCheckPanel, LAYER_VIEW_DEFAULTS, type LayerCheckToolState } from "@/components/workplane/LayerCheckPanel";
import { MateFacesPanel } from "@/components/workplane/MateFacesPanel";
import { MeshSimplifyPanel } from "@/components/workplane/MeshSimplifyPanel";
import { OffsetPanel } from "@/components/workplane/OffsetPanel";
import { PaintPanel } from "@/components/workplane/PaintPanel";
import { PrintCheckPanel } from "@/components/workplane/PrintCheckPanel";
import { QrCodePanel } from "@/components/workplane/QrCodePanel";
import { ScalePercentPanel, DEFAULT_SCALE_PERCENT_SETTINGS } from "@/components/workplane/ScalePercentPanel";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_LAYER_CHECK_OPTIONS } from "@/lib/layerCheck";
import { DEFAULT_PAINT_TOOL_SETTINGS } from "@/lib/paint";
import { SETTING_CARD_TEXT, SETTING_CARD_TITLE } from "@/lib/settingHelpCard";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Options whose label alone already says everything they do, so they stay without a hover card.
 * Keyed as "<Window>: <English label>" so every exception is explicit and scoped to its window.
 */
export const SELF_EVIDENT_PANEL_OPTIONS = new Set<string>([
  // LayerCheckPanel
  "LayerCheckPanel: Kind",
  "LayerCheckPanel: Part",
  "LayerCheckPanel: Speed",
  // PaintPanel
  "PaintPanel: Color",
  "PaintPanel: Colour",
  "PaintPanel: Basic colors",
  "PaintPanel: Basic colours",
  "PaintPanel: Diameter",
  // QrCodePanel
  "QrCodePanel: Text or address",
  "QrCodePanel: Width (mm)",
  "QrCodePanel: Height (mm)",
  "QrCodePanel: Plate thickness (mm)",
  // TopActionPanel
  "TopActionPanel: File name",
  // WorkspaceSettingsModal - colour pickers
  "WorkspaceSettingsModal: Window background (light theme)",
  "WorkspaceSettingsModal: Workplane under the grid (light theme)",
  "WorkspaceSettingsModal: Edge line color",
  "WorkspaceSettingsModal: Own hole color",
  "WorkspaceSettingsModal: Sketch: window background (light theme)",
  "WorkspaceSettingsModal: Sketch: area under the grid (light theme)",
  "WorkspaceSettingsModal: Sketch: grid color (light theme)",
  "WorkspaceSettingsModal: Sketch: darker line color (light theme)",
  "WorkspaceSettingsModal: Grid color",
  "WorkspaceSettingsModal: Darker line color",
  "WorkspaceSettingsModal: Color",
  // WorkspaceSettingsModal - basic dimensions & pickers
  "WorkspaceSettingsModal: Width",
  "WorkspaceSettingsModal: Length",
  "WorkspaceSettingsModal: Height",
  "WorkspaceSettingsModal: Diameter",
  "WorkspaceSettingsModal: Shape",
  "WorkspaceSettingsModal: Name",
  "WorkspaceSettingsModal: Size in millimetres",
  // WorkspaceSettingsModal - 3D mouse invert directions (grouped under explicit sentence)
  "WorkspaceSettingsModal: Shift left/right",
  "WorkspaceSettingsModal: Shift up/down",
  "WorkspaceSettingsModal: Zoom",
  "WorkspaceSettingsModal: Tilt",
  "WorkspaceSettingsModal: Twist",
]);

const rootDir = process.cwd();

let mountedRoot: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(() => {
  setLanguage("en");
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unmount() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
  if (typeof URL.createObjectURL !== "function") {
    URL.createObjectURL = () => "blob:mock";
  }
  if (typeof URL.revokeObjectURL !== "function") {
    URL.revokeObjectURL = () => undefined;
  }
});

afterEach(() => {
  act(() => mountedRoot?.unmount());
  mountedRoot = null;
  container?.remove();
  container = null;
  vi.restoreAllMocks();
});

function render(element: ReactElement): HTMLElement {
  if (!container) {
    container = document.createElement("div");
    document.body.appendChild(container);
    mountedRoot = createRoot(container);
  }
  act(() => {
    mountedRoot!.render(element);
  });
  return container;
}

/** Normalise dynamic suffix values on range/select labels (e.g. "Shadow strength: 30 %" -> "Shadow strength"). */
function baseOptionName(raw: string): string {
  return raw
    .replace(/:\s*-?\d+(?:[.,]\d+)?\s*(?:%|°)?(?:\s*\([^)]*\))?$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

type OptionCheck = {
  label: string;
  hasHint: boolean;
};

/**
 * Inspects rendered DOM of a panel/modal and returns every visible option control with its name
 * and whether its name element (or control itself, for unlabelled radio groups) carries a non-empty
 * `data-help-card-text` attribute.
 */
function collectRenderedOptions(rootEl: HTMLElement): OptionCheck[] {
  const results: OptionCheck[] = [];
  const seenElements = new Set<Element>();

  const hasCardText = (el: Element | null): boolean => {
    if (!el) return false;
    if (el.getAttribute(SETTING_CARD_TEXT)?.trim()) return true;
    const nested = el.querySelector(`[${SETTING_CARD_TEXT}]`);
    return Boolean(nested?.getAttribute(SETTING_CARD_TEXT)?.trim());
  };

  // 1. EdgeModifierSlider rows (.range-property)
  for (const row of rootEl.querySelectorAll(".range-property")) {
    const nameEl = row.querySelector(".range-property-name");
    if (!nameEl) continue;
    seenElements.add(row);
    const label = baseOptionName(nameEl.textContent ?? "");
    if (!label) continue;
    results.push({ label, hasHint: hasCardText(nameEl) });
  }

  // 2. Radio groups and option groups with a visible label span/strong
  for (const group of rootEl.querySelectorAll('[role="radiogroup"], [role="group"]')) {
    if (group.closest(".color-grid") || group.classList.contains("color-grid")) continue;
    if (group.classList.contains("workspace-color-popover")) continue;
    if (group.classList.contains("workspace-printer-play-values")) continue;
    if (group.classList.contains("layer-check-presets")) continue;
    const labelEl = group.querySelector(":scope > span:not(.shell-openings-summary):not(.guide-line-hint), :scope > strong");
    if (labelEl) {
      seenElements.add(group);
      const label = baseOptionName(labelEl.textContent ?? "");
      if (label) results.push({ label, hasHint: hasCardText(labelEl) });
    } else {
      const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
      if (radios.length > 0 && group.getAttribute("aria-label")) {
        seenElements.add(group);
        const allButtonsHinted = radios.every((btn) => Boolean(btn.getAttribute(SETTING_CARD_TEXT)?.trim()));
        const sectionHeading = group.closest("section")?.querySelector(".export-section-heading strong");
        const headingHinted = hasCardText(sectionHeading ?? null);
        const label = baseOptionName(sectionHeading?.textContent ?? group.getAttribute("aria-label") ?? "");
        if (label) results.push({ label, hasHint: allButtonsHinted || headingHinted });
      }
    }
  }

  // 3. Labels wrapping an input, select, or textarea
  for (const labelEl of rootEl.querySelectorAll("label")) {
    if (seenElements.has(labelEl) || labelEl.closest(".range-property")) continue;
    if (labelEl.classList.contains("custom-color")) continue;
    if (labelEl.classList.contains("print-check-nozzle-field")) continue;
    if (labelEl.classList.contains("mesh-compare-field")) continue;
    // Skip individual ribbon/viewbar button checkboxes (they are button names under the section heading).
    if (labelEl.classList.contains("ribbon-buttons-row") && labelEl.closest(".ribbon-buttons-tools")) continue;
    const control = labelEl.querySelector("input, select, textarea");
    if (!control) continue;
    if (control instanceof HTMLInputElement && control.hidden) continue;
    if (labelEl.hasAttribute("hidden")) continue;

    // Find the name element inside the label
    const copySpan = labelEl.querySelector(".workspace-toggle-copy > span:first-child");
    const strongEl = labelEl.querySelector(":scope > strong, :scope > span > strong");
    const directSpan = labelEl.querySelector(":scope > span:not(.shell-openings-summary):not(.guide-line-hint):not(.workspace-shape-picker-control):not(.workspace-wheel-step-field)");
    const nameEl = copySpan ?? strongEl ?? directSpan ?? labelEl;
    const rawText = (copySpan ?? strongEl ?? directSpan)?.textContent ?? labelEl.textContent ?? "";
    const label = baseOptionName(rawText);
    if (!label || label === "mm" || label === "%") continue;
    results.push({ label, hasHint: hasCardText(nameEl) || hasCardText(labelEl) });
  }

  // 4. Standalone label[htmlFor] (WheelStepField, PrinterPlaySetting, export file name)
  for (const labelEl of rootEl.querySelectorAll("label[for]")) {
    if (labelEl.querySelector("input, select, textarea")) continue;
    const label = baseOptionName(labelEl.textContent ?? "");
    if (!label) continue;
    results.push({ label, hasHint: hasCardText(labelEl) });
  }

  // 5. ColorSettingControl rows
  for (const row of rootEl.querySelectorAll(".workspace-grid-color-row")) {
    const span = row.querySelector(":scope > span");
    if (!span) continue;
    const label = baseOptionName(span.textContent ?? "");
    if (!label) continue;
    results.push({ label, hasHint: hasCardText(span) });
  }

  // 6. Export section headings with controls (e.g., Material / Saved action history)
  for (const heading of rootEl.querySelectorAll(".export-section-heading strong")) {
    const section = heading.closest("section");
    if (!section || !section.querySelector("select, input[type='range'], [role='radiogroup']")) continue;
    const label = baseOptionName(heading.textContent ?? "");
    if (!label) continue;
    results.push({ label, hasHint: hasCardText(heading) });
  }

  // 7. Export combine colors row
  for (const combine of rootEl.querySelectorAll(".export-color-combine")) {
    const span = combine.querySelector(":scope > span:first-child");
    if (!span) continue;
    const label = baseOptionName(span.textContent ?? "");
    if (label) results.push({ label, hasHint: hasCardText(span) });
  }

  return results;
}

function assertAllOptionsHinted(windowName: string, rootEl: HTMLElement) {
  const options = collectRenderedOptions(rootEl);
  const missing: string[] = [];
  for (const opt of options) {
    if (opt.hasHint) continue;
    const key = `${windowName}: ${opt.label}`;
    if (SELF_EVIDENT_PANEL_OPTIONS.has(key)) continue;
    if (!missing.includes(key)) missing.push(key);
  }
  expect(missing, `${windowName} has options without hover help cards`).toEqual([]);
  // Also verify every hinted element has a non-empty title attribute
  for (const hinted of rootEl.querySelectorAll(`[${SETTING_CARD_TEXT}]`)) {
    expect(hinted.getAttribute(SETTING_CARD_TITLE)?.trim(), `${windowName} missing title on hinted element`).toBeTruthy();
  }
}

describe("hover help cards on tool windows and workspace settings", () => {
  it("covers ClearancePanel", () => {
    const el = render(createElement(ClearancePanel, {
      scope: "All bodies",
      settings: { threshold: 0.2, splitParts: false },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      result: null,
      running: false,
      stale: false,
      error: null,
      activeRow: null,
      onChange: () => undefined,
      onCheck: () => undefined,
      onRow: () => undefined,
      onClose: () => undefined,
    }));
    assertAllOptionsHinted("ClearancePanel", el);
  });

  it("covers GuideLinePanel", () => {
    const el = render(createElement(GuideLinePanel, {
      targetName: "Box",
      settings: DEFAULT_GUIDE_LINE_SETTINGS,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange: () => undefined,
      onApply: () => undefined,
      onCancel: () => undefined,
    }));
    assertAllOptionsHinted("GuideLinePanel", el);
  });

  it("covers IconTagPanel", () => {
    const el = render(createElement(IconTagPanel, {
      onClose: () => undefined,
      onCreate: async () => undefined,
    }));
    assertAllOptionsHinted("IconTagPanel", el);
  });

  it("covers LayerCheckPanel in default, advanced, and layer-view range states", () => {
    const state: LayerCheckToolState = {
      settings: { ...DEFAULT_LAYER_CHECK_OPTIONS },
      result: {
        layerHeight: 0.2,
        nozzle: 0.4,
        coarsened: false,
        unchecked: [],
        layers: [
          { number: 1, bottom: 0, top: 0.2, areaMm2: 100, islands: 1 },
          { number: 2, bottom: 0.2, top: 0.4, areaMm2: 100, islands: 1 },
        ],
        findings: [
          { id: "f1", kind: "thinWall", level: "hint", partIds: ["p1"], partName: "Box", layerFrom: 1, layerTo: 2, box: { min: [0, 0, 0], max: [1, 1, 1] } },
          { id: "f2", kind: "overhang", level: "problem", partIds: ["p2"], partName: "Lid", layerFrom: 2, layerTo: 2, box: { min: [0, 0, 0], max: [1, 1, 1] } },
        ],
      },
      running: false,
      progress: 1,
      stopped: false,
      error: null,
      checked: null,
      scopeIds: null,
      activeId: null,
      request: 0,
      filterKind: "",
      filterPart: "",
      view: { ...LAYER_VIEW_DEFAULTS, open: true, layer: 2, from: 1, mode: "range" },
    };
    const el = render(createElement(LayerCheckPanel, {
      scope: "All bodies",
      state,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      stale: false,
      onChange: () => undefined,
      onCheck: () => undefined,
      onStop: () => undefined,
      onFinding: () => undefined,
      onStep: () => undefined,
      onAction: () => undefined,
      onFilter: () => undefined,
      onView: () => undefined,
      onClose: () => undefined,
    }));
    const details = el.querySelector("details");
    if (details) details.open = true;
    assertAllOptionsHinted("LayerCheckPanel", el);
  });

  it("covers MateFacesPanel across all modes", () => {
    for (const mode of ["against", "flush", "concentric", "point"] as const) {
      const el = render(createElement(MateFacesPanel, {
        targetName: "Box",
        step: "source",
        mode,
        gap: 0,
        center: false,
        axes: { x: true, y: true, z: true },
        pair: 1,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onModeChange: () => undefined,
        onGapChange: () => undefined,
        onCenterChange: () => undefined,
        onAxesChange: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      }));
      assertAllOptionsHinted("MateFacesPanel", el);
    }
  });

  it("covers MeshSimplifyPanel", () => {
    const base = makeShapeFromAsset(toolbarShapeAssets[0]);
    const meshShape: WorkplaneShape = {
      ...base,
      importedMesh: {
        positions: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 0, 0, 0, 10],
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
      },
    };
    const el = render(createElement(MeshSimplifyPanel, {
      shape: meshShape,
      onApply: () => undefined,
      onCancel: () => undefined,
    }));
    assertAllOptionsHinted("MeshSimplifyPanel", el);
  });

  it("covers OffsetPanel with keepCopy on and off", () => {
    for (const keepCopy of [false, true]) {
      const el = render(createElement(OffsetPanel, {
        targetName: "Box",
        distance: 0.4,
        shrink: false,
        sideways: false,
        keepCopy,
        copyAs: "hole",
        edges: "round",
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        busy: false,
        error: null,
        appliedFeatureCount: 0,
        reversibleFeatureCount: 0,
        historyOptions: [],
        onRemoveFeature: () => undefined,
        onDistanceChange: () => undefined,
        onShrinkChange: () => undefined,
        onSidewaysChange: () => undefined,
        onKeepCopyChange: () => undefined,
        onCopyAsChange: () => undefined,
        onEdgesChange: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      }));
      assertAllOptionsHinted("OffsetPanel", el);
    }
  });

  it("covers PaintPanel across all modes", () => {
    for (const mode of ["fill", "circle", "brush", "height", "lasso", "magnet"] as const) {
      const el = render(createElement(PaintPanel, {
        targetName: "Box",
        settings: { ...DEFAULT_PAINT_TOOL_SETTINGS, color: "#e0842f", mode },
        colors: ["#e0842f", "#0e69f1"],
        strokes: 1,
        wholeFaces: false,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onChange: () => undefined,
        onClear: () => undefined,
        onFillGaps: () => undefined,
        onClose: () => undefined,
      }));
      assertAllOptionsHinted("PaintPanel", el);
    }
  });

  it("covers PrintCheckPanel", () => {
    const el = render(createElement(PrintCheckPanel, {
      scope: "All bodies",
      settings: { nozzle: 0.4 },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      result: null,
      running: false,
      stale: false,
      error: null,
      active: null,
      overhangsShown: false,
      onChange: () => undefined,
      onCheck: () => undefined,
      onShow: () => undefined,
      onExport: () => undefined,
      onClose: () => undefined,
    }));
    assertAllOptionsHinted("PrintCheckPanel", el);
  });

  it("covers QrCodePanel across styles and size modes", () => {
    const el = render(createElement(QrCodePanel, {
      onClose: () => undefined,
      onCreate: async () => undefined,
    }));
    assertAllOptionsHinted("QrCodePanel", el);
    // Switch to raised and engraved styles, and module size mode
    const radios = [...el.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const clickByText = (text: string) => {
      const btn = radios.find((b) => b.textContent?.trim() === text);
      if (btn) act(() => btn.click());
    };
    clickByText("Module size");
    assertAllOptionsHinted("QrCodePanel", el);
    clickByText("Raised on plate");
    assertAllOptionsHinted("QrCodePanel", el);
    clickByText("Engraved in plate");
    assertAllOptionsHinted("QrCodePanel", el);
  });

  it("covers ScalePercentPanel across percent, model scale, real size, and multi-part states", () => {
    for (const settings of [
      { ...DEFAULT_SCALE_PERCENT_SETTINGS, by: "percent" as const },
      { ...DEFAULT_SCALE_PERCENT_SETTINGS, by: "scale" as const, useRealSize: false },
      { ...DEFAULT_SCALE_PERCENT_SETTINGS, by: "scale" as const, useRealSize: true },
    ]) {
      const el = render(createElement(ScalePercentPanel, {
        targetName: "2 parts",
        count: 2,
        selectionSize: { width: 20, depth: 20, height: 20 },
        settings,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        error: null,
        onChange: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      }));
      assertAllOptionsHinted("ScalePercentPanel", el);
    }
  });

  it("covers TopActionPanel in import and every export format", () => {
    const baseProps = {
      projectName: "Test",
      shapeCount: 2,
      estimateShapes: [],
      onlyHoles: false,
      hiddenCount: 0,
      lylSelectedCount: 2,
      stepExporting: false,
      lylExporting: false,
      drawingExporting: false,
      fileExporting: false,
      exportColors: ["#e0842f", "#0e69f1"],
      onReplaceExportColor: () => undefined,
      plateScope: { value: "all" as const, plates: ["Plate 1", "Plate 2"], onChange: () => undefined },
      keepOverlaps: { value: false, onChange: () => undefined },
      onClose: () => undefined,
      onPickFile: () => undefined,
      onPickProjectFile: () => undefined,
      onPickInsertProjectFile: () => undefined,
      onPickReferenceImage: () => undefined,
      onInsertDesignFile: () => undefined,
      onImportFiles: () => undefined,
      onExport: () => undefined,
      onExportStep: () => undefined,
      onExportDrawing: () => undefined,
      onExportImage: () => undefined,
      onExportLyl: () => undefined,
    };

    const importEl = render(createElement(TopActionPanel, { ...baseProps, panel: "import" }));
    assertAllOptionsHinted("TopActionPanel", importEl);

    const exportEl = render(createElement(TopActionPanel, { ...baseProps, panel: "export" }));
    const formatButtons = [...exportEl.querySelectorAll<HTMLButtonElement>('.export-format-slider [role="radio"]')];
    expect(formatButtons.length).toBeGreaterThan(0);
    for (const btn of formatButtons) {
      act(() => btn.click());
      // If stencil bridges checkbox is present, toggle it on to verify width/count selects too
      const bridgesCheckbox = exportEl.querySelector<HTMLInputElement>('.export-image-option input[type="checkbox"]');
      if (bridgesCheckbox && !bridgesCheckbox.checked && exportEl.querySelector('.export-format-slider')?.getAttribute("data-format") === "dxf") {
        act(() => bridgesCheckbox.click());
      }
      assertAllOptionsHinted("TopActionPanel", exportEl);
    }
  });

  it("covers WorkspaceSettingsModal across every tab and conditional option", () => {
    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial" as const,
      showHoverHints: false,
      gridBlockPreset: "Custom",
      booleanTriangleLimit: 123_456,
      historyLimit: 77,
    };
    const el = render(createElement(WorkspaceSettingsModal, {
      workspace,
      snap: "1 mm",
      moveDimensionsEnabled: true,
      originDimensionsEnabled: true,
      startInPerspective: true,
      hasStartView: false,
      onWorkspaceChange: () => undefined,
      onSnapChange: () => undefined,
      onMoveDimensionsEnabledChange: () => undefined,
      onOriginDimensionsEnabledChange: () => undefined,
      onStartInPerspectiveChange: () => undefined,
      onResetStartView: () => undefined,
      onMakeDefault: () => undefined,
      onClose: () => undefined,
    }));

    // Visit every tab in the left nav
    const navButtons = [...el.querySelectorAll<HTMLButtonElement>(".workspace-settings-nav > button")];
    expect(navButtons.length).toBeGreaterThanOrEqual(8);
    for (const btn of navButtons) {
      act(() => btn.click());
      assertAllOptionsHinted("WorkspaceSettingsModal", el);
    }

    // Also check Metric workplane tab (which shows "Darker grid line every")
    const metricEl = render(createElement(WorkspaceSettingsModal, {
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)" },
      snap: "1 mm",
      moveDimensionsEnabled: true,
      originDimensionsEnabled: true,
      startInPerspective: true,
      hasStartView: false,
      onWorkspaceChange: () => undefined,
      onSnapChange: () => undefined,
      onMoveDimensionsEnabledChange: () => undefined,
      onOriginDimensionsEnabledChange: () => undefined,
      onStartInPerspectiveChange: () => undefined,
      onResetStartView: () => undefined,
      onMakeDefault: () => undefined,
      onClose: () => undefined,
    }));
    const workplaneTab = [...metricEl.querySelectorAll<HTMLButtonElement>(".workspace-settings-nav > button")].find((b) =>
      b.textContent?.includes("Workplane"),
    );
    expect(workplaneTab).toBeTruthy();
    act(() => workplaneTab!.click());
    assertAllOptionsHinted("WorkspaceSettingsModal", metricEl);
  });

  it("verifies SpaceMouseSetting and RibbonButtonsSetting sub-controls in source", () => {
    const spaceMouseSrc = readFileSync(join(rootDir, "apps/web/src/components/workplane/SpaceMouseSetting.tsx"), "utf8");
    expect(spaceMouseSrc).toContain("settingHintProps");
    expect(spaceMouseSrc).toContain("workspace.spaceMouseSpeedHint");
    expect(spaceMouseSrc).toContain("workspace.spaceMouse3dxHint");

    const ribbonSrc = readFileSync(join(rootDir, "apps/web/src/components/workplane/RibbonButtonsSetting.tsx"), "utf8");
    expect(ribbonSrc).toContain("settingHintProps");
    expect(ribbonSrc).toContain("workspace.ribbonFoldHint");
    expect(ribbonSrc).toContain("favorites.floatHint");
  });
});
