/**
 * Collects all workspace settings, common property cards, editing/view/sketch tools and keyboard shortcuts
 * directly from the editor's own TypeScript sources and message tables for the printable PDF reference
 * (`npm run tools:pdf`). Nothing here runs in the browser app.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import * as shortcutsModal from "@/components/workplane/ShortcutsModal";
import { APP_THEME_OPTIONS } from "@/lib/appTheme";
import { fitTestPinBaseChosen } from "@/lib/breakawayBase";
import { readBrowserBackLeaves } from "@/lib/browserBackGuard";
import { readStartWithCornerRuler } from "@/lib/cornerRulerStore";
import { readMoveDimensionsEnabled, readOriginDimensionsEnabled, readStartInPerspective } from "@/lib/editorViewPreferences";
import { DEFAULT_FAVORITE_TOOLS } from "@/lib/favoriteTools";
import { DEFAULT_FILE_BACKUP_SETTINGS, REMINDER_DAY_OPTIONS, SNAPSHOT_COUNT, SNAPSHOT_MINUTE_OPTIONS } from "@/lib/fileBackupRules";
import { getLanguage, numberLocale, setLanguage, shownNumber, t } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { LANGUAGE_INFO, type Language } from "@/lib/languages";
import { measurementOptionLabel, scaleOptionsForUnits, WORKSPACE_UNIT_OPTIONS } from "@/lib/measurementUnits";
import { MESSAGES_EN, type MessageKey } from "@/lib/messages.en";
import { DEFAULT_OVERHANG_ANGLE, MAX_OVERHANG_ANGLE, MIN_OVERHANG_ANGLE } from "@/lib/overhangLimits";
import { MAX_PRINTER_PLAY, MIN_PRINTER_PLAY } from "@/lib/printerPlay";
import { readRibbonMore } from "@/lib/ribbonMore";
import { readSpaceMouseStopAtTop, SPACE_MOUSE_SPEED_DEFAULT, SPACE_MOUSE_SPEED_MAX, SPACE_MOUSE_SPEED_MIN } from "@/lib/spaceMouse";
import { TOOLBAR_SIZE_OPTIONS } from "@/lib/toolbarSize";
import { TOOL_CARDS, type ToolCardSource } from "@/lib/toolCards";
import { DEFAULT_VIEW_BARS } from "@/lib/viewBars";
import { VIEW_CUBE_POSITION_OPTIONS } from "@/lib/viewCubePosition";
import {
  DEFAULT_BOOLEAN_TRIANGLE_LIMIT,
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  HOLE_OPACITY_AUTO,
  HOLE_OPACITY_MAX,
  HOLE_OPACITY_MIN,
  MAX_BOOLEAN_TRIANGLE_LIMIT,
  MAX_CUSTOM_SHAPE_DIMENSION,
  MAX_CUSTOM_SNAP_GRID,
  MAX_GRID_BLOCK_SIZE,
  MAX_WORKSPACE_SIZE,
  MIN_BOOLEAN_TRIANGLE_LIMIT,
  MIN_CUSTOM_SHAPE_DIMENSION,
  MIN_GRID_BLOCK_SIZE,
  MIN_WORKSPACE_SIZE,
  PAN_SPEED_SLIDER_MAX,
  ZOOM_SPEED_SLIDER_MAX,
} from "@/lib/workplaneSettings";

export type ToolsUiStrings = {
  title: string;
  coverTitleStart: string;
  coverTitleEnd: string;
  coverText: string;
  version: string;
  settingsCount: string;
  toolsCount: string;
  shortcutsCount: string;
  howToPage: string;
  howToTitle: string;
  howToLead: string;
  howTo: [string, string][];
  contents: string;
  index: string;
  indexPage: string;
  chapterNumber: string;
  itemsOne: string;
  itemsMany: string;
  colSetting: string;
  colStart: string;
  colValues: string;
  colHint: string;
  colTool: string;
  colShortcut: string;
  colAction: string;
  chapterWorkspace: string;
  chapterProperties: string;
  chapterTools: string;
  chapterShortcuts: string;
  propGroupCards: string;
  propGroupInput: string;
  toolsGroup3d: string;
  toolsGroupView: string;
  toolsGroupSketch: string;
  shortcutsMode3d: string;
  shortcutsModeSketch: string;
  shortcutsMacNote: string;
  on: string;
  off: string;
  or: string;
  continued: string;
};

export type SettingRow = {
  id: string;
  label: string;
  start: string;
  values: string;
  hint: string;
  kind: "number" | "switch" | "choice" | "text" | "ltr";
};

export type ToolRow = {
  id: string;
  name: string;
  hint: string;
};

export type ShortcutRow = {
  combos: string[];
  label: string;
};

export type ToolsCatalogueGroup =
  | { id: string; kind: "settings"; title: string; rows: SettingRow[] }
  | { id: string; kind: "tools"; title: string; rows: ToolRow[] }
  | { id: string; kind: "shortcuts"; title: string; mode: "geometry" | "sketch"; rows: ShortcutRow[] };

export type ToolsCatalogueChapter = {
  number: string;
  id: string;
  title: string;
  note?: string;
  groups: ToolsCatalogueGroup[];
};

type ShortcutGroupDef = {
  title: MessageKey;
  mode: "geometry" | "sketch";
  shortcuts: { combos: string[]; label: MessageKey }[];
};

type ToolCardJson = Record<string, { t?: string; title?: string; body?: string }>;

const hasMessage = (key: string): key is MessageKey => Object.prototype.hasOwnProperty.call(MESSAGES_EN, key);

function safeT(key: string, params?: Record<string, string | number>): string {
  if (!hasMessage(key)) return "";
  return t(key, params).replace(/\{[a-zA-Z0-9_]+\}/g, "").replace(/\s+/g, " ").trim();
}

function fmtNum(v: number): string {
  const rounded = Math.abs(v) > 0 && Math.abs(v) < 0.001
    ? Math.round(v * 10000) / 10000
    : Math.round(v * 1000) / 1000;
  return Math.abs(rounded) >= 10000 ? rounded.toLocaleString(numberLocale(), { maximumFractionDigits: 4 }) : shownNumber(rounded);
}

const VIEW_CUBE_KEYS: Record<(typeof VIEW_CUBE_POSITION_OPTIONS)[number], MessageKey> = {
  "top-left": "workspace.viewCubePositionTopLeft",
  "top-right": "workspace.viewCubePositionTopRight",
  "bottom-left": "workspace.viewCubePositionBottomLeft",
  "bottom-right": "workspace.viewCubePositionBottomRight",
};

const TOOLBAR_SIZE_KEYS: Record<(typeof TOOLBAR_SIZE_OPTIONS)[number], MessageKey> = {
  small: "workspace.toolbarSizeSmall",
  medium: "workspace.toolbarSizeMedium",
  large: "workspace.toolbarSizeLarge",
};

/** Known defaults and ranges for workspace settings read from live editor constants. */
function settingMeta(key: string, ui: ToolsUiStrings): { start: string; values: string; kind: SettingRow["kind"] } {
  const onOff = `${ui.on} / ${ui.off}`;
  const sw = (v: boolean) => ({ start: v ? ui.on : ui.off, values: onOff, kind: "switch" as const });
  const ws = DEFAULT_WORKPLANE_WORKSPACE;

  switch (key) {
    case "workspace.theme":
      return {
        start: safeT("theme.short.system") || "System",
        values: APP_THEME_OPTIONS.map((o) => safeT(`theme.short.${o.value}`) || o.label).join(" · "),
        kind: "choice",
      };
    case "workspace.viewCubePosition":
      return {
        start: safeT(VIEW_CUBE_KEYS["top-left"]) || "Top left",
        values: VIEW_CUBE_POSITION_OPTIONS.map((o) => safeT(VIEW_CUBE_KEYS[o]) || o).join(" · "),
        kind: "choice",
      };
    case "workspace.toolbarSize":
      return {
        start: safeT(TOOLBAR_SIZE_KEYS.medium) || "Medium",
        values: TOOLBAR_SIZE_OPTIONS.map((o) => safeT(TOOLBAR_SIZE_KEYS[o]) || o).join(" · "),
        kind: "choice",
      };
    case "workspace.inchFormat":
      return {
        start: safeT("workspace.inchFormatFraction") || "Fractions (1 5/8)",
        values: [safeT("workspace.inchFormatFraction"), safeT("workspace.inchFormatDecimal")].filter(Boolean).join(" · "),
        kind: "choice",
      };
    case "backups.snapshotMinutes":
      return {
        start: safeT("backups.everyMinutes", { minutes: DEFAULT_FILE_BACKUP_SETTINGS.snapshotMinutes }),
        values: SNAPSHOT_MINUTE_OPTIONS.map((minutes) => safeT("backups.everyMinutes", { minutes })).join(" · "),
        kind: "choice",
      };
    case "backups.reminderDays":
      return {
        start: safeT("backups.afterDays", { days: DEFAULT_FILE_BACKUP_SETTINGS.reminderDays }),
        values: REMINDER_DAY_OPTIONS.map((days) => (days === 0 ? safeT("backups.never") : safeT("backups.afterDays", { days }))).join(" · "),
        kind: "choice",
      };
    case "workspace.fastMode": return sw(ws.fastMode);
    case "workspace.shapeColors": return sw(true);
    case "workspace.showAxes": return sw(ws.showAxes);
    case "workspace.edgeLines": return sw(ws.edgeLines);
    case "workspace.strongHoles": return sw(ws.strongHoles);
    case "workspace.holeColor":
      return {
        start: safeT("workspace.holeColorGrey") || "Grey",
        values: [safeT("workspace.holeColorGrey"), safeT("workspace.holeColorBody"), safeT("workspace.holeColorCustom")].filter(Boolean).join(" · "),
        kind: "choice",
      };
    case "workspace.flushFaces":
      return {
        start: safeT("workspace.flushFacesHatch") || "Hatching",
        values: [safeT("workspace.flushFacesCalm"), safeT("workspace.flushFacesFlicker"), safeT("workspace.flushFacesHatch")].filter(Boolean).join(" · "),
        kind: "choice",
      };
    case "workspace.showMoveDimensions": return sw(readMoveDimensionsEnabled());
    case "workspace.showOriginDimensions": return sw(readOriginDimensionsEnabled());
    case "workspace.dimensionsAlwaysVisible": return sw(ws.dimensionsAlwaysVisible);
    case "workspace.dimensionAxisColors": return sw(ws.dimensionAxisColors);
    case "workspace.showRotationAngles": return sw(ws.showRotationAngles);
    case "workspace.rotationArrowsOnPlate": return sw(ws.rotationArrowsOnPlate);
    case "workspace.showSlideArrows": return sw(ws.showSlideArrows);
    case "workspace.showHoverHints": return sw(ws.showHoverHints);
    case "workspace.hoverHintsOffOnWorkplaneOnly": return sw(ws.hoverHintsOffOnWorkplaneOnly);
    case "workspace.showToolCards": return sw(ws.showToolCards);
    case "workspace.startInPerspective": return sw(readStartInPerspective());
    case "workspace.startWithScrollbars": return sw(ws.startWithScrollbars);
    case "workspace.showViewBar": return sw(DEFAULT_VIEW_BARS.viewBar);
    case "workspace.measureBar": return sw(DEFAULT_VIEW_BARS.measureBar);
    case "workspace.viewBarOpensOnHover": return sw(ws.viewBarOpensOnHover);
    case "workspace.showStepNotices": return sw(ws.showStepNotices);
    case "workspace.viewCubeKeepsTurn": return sw(ws.viewCubeKeepsTurn);
    case "workspace.viewCubeLocksSideView": return sw(ws.viewCubeSideLock);
    case "workspace.viewCentredOnOpenArea": return sw(ws.viewCentredOnOpenArea);
    case "workspace.showShadows": return sw(ws.showShadows);
    case "workspace.shadowStrength":
      return { start: `${fmtNum(ws.shadowStrength)} %`, values: "0 – 100 %", kind: "number" };
    case "workspace.shadowSoftness":
      return { start: `${fmtNum(ws.shadowSoftness)} %`, values: "0 – 100 %", kind: "number" };
    case "workspace.softLighting": return sw(ws.softLighting);
    case "workspace.shadeContrast":
      return { start: fmtNum(ws.shadeContrast), values: "−100 – 100", kind: "number" };
    case "workspace.booleanTriangleLimit":
      return {
        start: fmtNum(DEFAULT_BOOLEAN_TRIANGLE_LIMIT),
        values: `${fmtNum(MIN_BOOLEAN_TRIANGLE_LIMIT)} – ${fmtNum(MAX_BOOLEAN_TRIANGLE_LIMIT)}`,
        kind: "number",
      };
    case "workspace.mouseScheme":
      return {
        start: safeT("workspace.mouseSchemeLayerling") || "layerling",
        values: [
          safeT("workspace.mouseSchemeLayerling"),
          safeT("workspace.mouseSchemeSlicer"),
          safeT("workspace.mouseSchemeFusion"),
          safeT("workspace.mouseSchemeSolidWorks"),
        ].filter(Boolean).join(" · "),
        kind: "choice",
      };
    case "workspace.cameraInertia": return sw(ws.cameraInertia);
    case "workspace.objectSnap": return sw(ws.objectSnap);
    case "workspace.snapHighlight": return sw(ws.snapHighlight);
    case "workspace.selectBeforeMoving": return sw(ws.selectBeforeMove);
    case "workspace.frameByDirection": return sw(ws.frameByDirection);
    case "workspace.pasteCentered": return sw(ws.pasteCentered);
    case "workspace.moveAlongShapeAxes": return sw(ws.moveAlongShapeAxes);
    case "workspace.showShapeWorkplaneWhileMoving": return sw(ws.showShapeWorkplaneWhileMoving);
    case "workspace.doubleClickOpensSketch": return sw(ws.doubleClickOpensSketch);
    case "workspace.doubleClickOpensGroup": return sw(ws.doubleClickOpensGroup);
    case "workspace.doubleClickCentersView": return sw(ws.doubleClickCentersView);
    case "workspace.cruise": return sw(ws.clickToPlaceShapes);
    case "workspace.spaceMouse3dx": return sw(false);
    case "workspace.spaceMouseStopAtTop": return sw(readSpaceMouseStopAtTop());
    case "workspace.spaceMouseSpeed":
      return { start: fmtNum(SPACE_MOUSE_SPEED_DEFAULT), values: `${fmtNum(SPACE_MOUSE_SPEED_MIN)} – ${fmtNum(SPACE_MOUSE_SPEED_MAX)}`, kind: "number" };
    case "workspace.ribbonMore": return sw(readRibbonMore());
    case "workspace.ribbonGroupShown": return sw(true);
    case "workspace.ribbonFold":
      return {
        start: safeT("workspace.ribbonFoldAuto") || "Auto",
        values: [safeT("workspace.ribbonFoldAuto"), safeT("workspace.ribbonFoldAlways"), safeT("workspace.ribbonFoldKeep")].filter(Boolean).join(" · "),
        kind: "choice",
      };
    case "favorites.float": return sw(DEFAULT_FAVORITE_TOOLS.floating);
    case "workspace.scale":
      return {
        start: measurementOptionLabel(ws.scale),
        values: scaleOptionsForUnits(ws.units).map((o) => measurementOptionLabel(o)).join(" · "),
        kind: "choice",
      };
    case "workspace.showFieldStepButtons": return sw(ws.showFieldStepButtons);
    case "workspace.wheelFieldStep":
      return {
        start: safeT("workspace.wheelAuto") || "Auto",
        values: `${safeT("workspace.wheelAuto") || "Auto"} · ${fmtNum(0.0001)} – ${fmtNum(1000)} mm`,
        kind: "choice",
      };
    case "workspace.wheelDragStep":
      return { start: `${fmtNum(ws.wheelDragStep)} mm`, values: `${fmtNum(0.0001)} – ${fmtNum(1000)} mm`, kind: "number" };
    case "workspace.wheelTurnStep":
      return { start: `${fmtNum(ws.wheelTurnStep)}°`, values: `${fmtNum(0.0001)}° – ${fmtNum(1000)}°`, kind: "number" };
    case "workspace.browserBackLeaves": return sw(readBrowserBackLeaves());
    case "workspace.startWithCornerRuler": return sw(readStartWithCornerRuler());
    case "workspace.startCornerRulerPlace":
      return {
        start: safeT("workspace.startCornerRulerPlace.origin") || "At the origin",
        values: [safeT("workspace.startCornerRulerPlace.origin"), safeT("workspace.startCornerRulerPlace.plateCorner")].filter(Boolean).join(" · "),
        kind: "choice",
      };
    case "workspace.printer":
      return { start: safeT("workspace.printerNone") || "—", values: "—", kind: "choice" };
    case "workspace.printerPlay":
      return {
        start: safeT("workspace.printerPlayNone") || "—",
        values: `${fmtNum(MIN_PRINTER_PLAY)} – ${fmtNum(MAX_PRINTER_PLAY)} mm`,
        kind: "choice",
      };
    case "workspace.fitTestBase": return sw(fitTestPinBaseChosen());
    case "workspace.size":
      return {
        start: `${fmtNum(ws.width)} × ${fmtNum(ws.depth)} mm`,
        values: `${fmtNum(MIN_WORKSPACE_SIZE)} – ${fmtNum(MAX_WORKSPACE_SIZE)} mm`,
        kind: "number",
      };
    case "workspace.showGrid": return sw(ws.showGrid);
    case "workspace.showPlateLabels": return sw(ws.showPlateLabels);
    case "workspace.warnBedOverhang": return sw(ws.warnBedOverhang);
    case "workspace.gridLinesGrow": return sw(ws.gridLinesGrow);
    case "workspace.stlAsDownload": return sw(ws.stlAsDownload);
    case "workspace.lylAsDownload": return sw(ws.lylAsDownload);
    case "workspace.confirmTabClose": return sw(ws.confirmTabClose);
    case "workspace.memoryBar": return sw(DEFAULT_VIEW_BARS.memoryBar);
    case "workspace.simpleMode": return sw(false);
    case "workspace.customLimit":
      return {
        start: "—",
        values: `${fmtNum(MIN_CUSTOM_SHAPE_DIMENSION)} – ${fmtNum(MAX_CUSTOM_SHAPE_DIMENSION)} mm`,
        kind: "number",
      };
    case "workspace.overhangAngle":
      return { start: `${fmtNum(DEFAULT_OVERHANG_ANGLE)}°`, values: `${fmtNum(MIN_OVERHANG_ANGLE)}° – ${fmtNum(MAX_OVERHANG_ANGLE)}°`, kind: "number" };
    case "workspace.zoomSpeed":
      return { start: fmtNum(ws.zoomSpeed), values: `1 – ${fmtNum(ZOOM_SPEED_SLIDER_MAX)}`, kind: "number" };
    case "workspace.panSpeed":
      return { start: fmtNum(ws.panSpeed), values: `1 – ${fmtNum(PAN_SPEED_SLIDER_MAX)}`, kind: "number" };
    case "workspace.holeOpacity":
      return { start: `${fmtNum(HOLE_OPACITY_AUTO)} %`, values: `${fmtNum(HOLE_OPACITY_MIN)} – ${fmtNum(HOLE_OPACITY_MAX)} %`, kind: "number" };
    case "workspace.surfaceOpacityBelow":
      return { start: `${fmtNum(ws.surfaceOpacityBelow)} %`, values: "0 – 100 %", kind: "number" };
    case "workspace.lightAzimuth":
      return { start: `${fmtNum(ws.lightAzimuth)}°`, values: "−180° – 180°", kind: "number" };
    case "workspace.lightElevation":
      return { start: `${fmtNum(ws.lightElevation)}°`, values: "10° – 90°", kind: "number" };
    case "workspace.gridBlockSize":
      return { start: `${fmtNum(ws.gridBlockSize)} mm`, values: `${fmtNum(MIN_GRID_BLOCK_SIZE)} – ${fmtNum(MAX_GRID_BLOCK_SIZE)} mm`, kind: "number" };
    case "workspace.gridMajorEvery":
      return { start: fmtNum(ws.gridMajorInterval), values: "5 · 10", kind: "choice" };
    case "workspace.savedHistory":
      return {
        start: fmtNum(ws.historyLimit),
        values: `30 · 50 · 100 · ${safeT("workspace.unlimited") || "∞"} (1 – ${fmtNum(5000)})`,
        kind: "choice",
      };
    case "workspace.units":
      return {
        start: measurementOptionLabel(ws.units),
        values: WORKSPACE_UNIT_OPTIONS.map((o) => measurementOptionLabel(o)).join(" · "),
        kind: "choice",
      };
    case "workspace.accuracy":
      return { start: `0.${"0".repeat(ws.accuracy)}`, values: "0.0 · 0.00 · 0.000", kind: "choice" };
    case "workspace.snapGrid":
      return {
        start: `${fmtNum(parseFloat(DEFAULT_SNAP_GRID))} mm`,
        values: `${measurementOptionLabel("Off")} · ${fmtNum(0.1)} – ${fmtNum(5)} mm · ${measurementOptionLabel("Brick")} (≤ ${fmtNum(MAX_CUSTOM_SNAP_GRID)} mm)`,
        kind: "choice",
      };
    default:
      return { start: "—", values: "—", kind: "text" };
  }
}

const SECTION_TITLE_KEYS: Record<string, MessageKey> = {
  appearance: "workspace.appearance",
  controls: "workspace.controls",
  output: "workspace.output",
  ribbon: "workspace.ribbon",
  measurement: "workspace.measurement",
  workplane: "workspace.workplane",
  shapes: "workspace.shapeDefaults",
  backups: "backups.settingsTitle",
  history: "workspace.history" as MessageKey,
};

const SKIP_WORKSPACE_KEYS = new Set([
  "workspace.appearance",
  "workspace.controls",
  "workspace.output",
  "workspace.ribbon",
  "workspace.measurement",
  "workspace.workplane",
  "workspace.shapeDefaults",
  "workspace.shapeDetails",
  "workspace.spaceMouseReport",
  "workspace.ribbonFoldAll",
  "workspace.ribbonUnfoldAll",
  "workspace.mouseSchemeLayerling",
  "workspace.mouseSchemeFusion",
  "workspace.mouseSchemeSolidWorks",
  "workspace.mouseSchemeSlicer",
]);

const WORKSPACE_ALT_HINT_KEYS: Record<string, MessageKey> = {
  "workspace.booleanTriangleLimit": "workspace.booleanTriangleLimitNote",
  "workspace.mouseScheme": "workspace.mouseSchemeLayerlingHint",
  "favorites.title": "favorites.settingsHint",
};

/** Reads the 9 WorkspaceSettingsModal sections directly from source so new settings appear automatically. */
function collectWorkspaceChapter(root: string, ui: ToolsUiStrings): ToolsCatalogueChapter {
  const workplaneDir = path.join(root, "apps/web/src/components/workplane");
  const wsCode = readFileSync(path.join(workplaneDir, "WorkspaceSettingsModal.tsx"), "utf8");
  const backupCode = readFileSync(path.join(workplaneDir, "FileBackupSettingsSection.tsx"), "utf8");
  const spaceMouseCode = readFileSync(path.join(workplaneDir, "SpaceMouseSetting.tsx"), "utf8");
  const ribbonButtonsCode = readFileSync(path.join(workplaneDir, "RibbonButtonsSetting.tsx"), "utf8");
  const viewBarButtonsCode = readFileSync(path.join(workplaneDir, "ViewBarButtonsSetting.tsx"), "utf8");
  const printerPlayCode = readFileSync(path.join(workplaneDir, "PrinterPlaySetting.tsx"), "utf8");

  const helperIdx = wsCode.indexOf("function SimpleModeSetting");
  const simpleModeCode = helperIdx >= 0 ? wsCode.slice(helperIdx, wsCode.indexOf("\nfunction ", helperIdx + 1)) : "";
  const customSnapIdx = wsCode.indexOf("function CustomSnapGridList");
  const customSnapCode = customSnapIdx >= 0 ? wsCode.slice(customSnapIdx) : "";

  const parts = wsCode.split(/data-settings-section="([^"]+)"/);
  const groups: ToolsCatalogueGroup[] = [];

  for (let i = 1; i < parts.length; i += 2) {
    const secId = parts[i];
    const rawBody = parts[i + 1];
    const closeIdx = rawBody.indexOf("</section>");
    let body = closeIdx >= 0 ? rawBody.slice(0, closeIdx) : rawBody;
    if (secId === "backups") body = `${body}\n${backupCode}`;
    if (body.includes("<SimpleModeSetting")) body = `${body}\n${simpleModeCode}`;
    if (body.includes("<CustomSnapGridList")) body = `${body}\n${customSnapCode}`;
    if (body.includes("<SpaceMouseSetting")) body = `${body}\n${spaceMouseCode}`;
    if (body.includes("<RibbonButtonsSetting")) body = `${body}\n${ribbonButtonsCode}`;
    if (body.includes("<ViewBarButtonsSetting")) body = `${body}\n${viewBarButtonsCode}`;
    if (body.includes("<PrinterPlaySetting")) body = `${body}\n${printerPlayCode}`;
    const seen = new Set<string>();
    const rows: SettingRow[] = [];

    const prefix = secId === "backups"
      ? "(?:workspace|backups)"
      : secId === "ribbon"
        ? "(?:workspace|favorites)"
        : "workspace";
    const re = new RegExp(`t\\("(${prefix}\\.[a-zA-Z0-9_.]+)"`, "g");
    for (const match of body.matchAll(re)) {
      const key = match[1];
      if (key.endsWith("Hint") || seen.has(key) || SKIP_WORKSPACE_KEYS.has(key)) continue;
      const hintKey = WORKSPACE_ALT_HINT_KEYS[key] ?? `${key}Hint`;
      if (!hasMessage(key) || !hasMessage(hintKey)) continue;
      seen.add(key);
      const label = safeT(key, { angle: fmtNum(DEFAULT_OVERHANG_ANGLE) });
      const hint = safeT(hintKey, { count: SNAPSHOT_COUNT, button: safeT("dashboard.backupAll") });
      if (!label || !hint) continue;
      const meta = settingMeta(key, ui);
      rows.push({ id: key, label, hint, ...meta });
    }

    const titleKey = SECTION_TITLE_KEYS[secId];
    const title = (titleKey && safeT(titleKey)) || secId;
    if (rows.length > 0) {
      groups.push({ id: `ws-${secId}`, kind: "settings", title, rows });
    }
  }

  return { number: "01", id: "workspace", title: ui.chapterWorkspace, groups };
}

/** Chapter 2: Common property cards & number-field/wheel input tricks. */
function collectPropertiesChapter(ui: ToolsUiStrings, toolCardsJson: ToolCardJson): ToolsCatalogueChapter {
  const twistHint = [
    `${safeT("prop.twist")}, ${safeT("prop.widthOffset")}, ${safeT("prop.lengthOffset")}.`,
    safeT("prop.twistRoundHint"),
  ].filter(Boolean).join(" ");
  const surfaceHint = toolCardsJson.surfaceTexture?.t?.trim()
    || `${[safeT("surfaceTexture.grooves"), safeT("surfaceTexture.knurl"), safeT("surfaceTexture.honeycomb"), safeT("surfaceTexture.bumps")].filter(Boolean).join(", ")} — ${safeT("surfaceTexture.cylinderHint")}`;

  const cardDefs: Array<{ id: string; labelKey: string; hintKey?: string; hint?: string; start?: string; values?: string; kind?: SettingRow["kind"] }> = [
    { id: "prop-solid-hole", labelKey: "inspector.solid", hintKey: "shortcuts.hole", start: safeT("inspector.solid") || "Solid", values: [safeT("inspector.solid"), safeT("inspector.hole")].filter(Boolean).join(" · "), kind: "choice" },
    { id: "prop-transparent", labelKey: "inspector.transparent", hintKey: "shortcuts.transparent", start: ui.off, values: `${ui.on} / ${ui.off}`, kind: "switch" },
    { id: "prop-position", labelKey: "inspector.position", hintKey: "guide.select.position", start: "0 · 0 · 0 mm", values: "X · Y · Z", kind: "text" },
    { id: "prop-rotation", labelKey: "inspector.rotation", hintKey: "guide.shapes.inspector", start: "0° · 0° · 0°", values: "−180° – 180°", kind: "number" },
    { id: "prop-taper", labelKey: "inspector.taper", hintKey: "prop.taperAngleHint", start: "0°", values: "−80° – 80°", kind: "number" },
    { id: "prop-twist", labelKey: "inspector.twist", hint: twistHint, start: "0°", values: "−720° – 720°", kind: "number" },
    { id: "prop-slope", labelKey: "inspector.slope", hintKey: "prop.slopeAngleHint", start: "0°", values: "0° – <90°", kind: "number" },
    { id: "prop-narrow", labelKey: "inspector.narrow", hintKey: "narrow.endHint", start: "—", values: "≥ 0 mm", kind: "number" },
    { id: "prop-surface", labelKey: "inspector.surfaceTexture", hint: surfaceHint, start: ui.off, values: `${ui.on} / ${ui.off}`, kind: "switch" },
  ];

  const cardRows: SettingRow[] = [];
  for (const def of cardDefs) {
    const label = safeT(def.labelKey);
    const hint = def.hint ?? (def.hintKey ? safeT(def.hintKey) : "");
    if (!label) continue;
    cardRows.push({
      id: def.id,
      label,
      start: def.start ?? "—",
      values: def.values ?? "—",
      hint: hint || label,
      kind: def.kind ?? "text",
    });
  }

  const inputRows: SettingRow[] = [
    { id: "input-arith", label: "15*3 · (40+2)/2", start: "45 · 21", values: "+  −  *  /  ( )", hint: ui.howTo[2]?.[1] ?? "", kind: "ltr" },
    { id: "input-percent", label: "50 % · 110 %", start: `${fmtNum(0.5)}× · ${fmtNum(1.1)}×`, values: "%", hint: ui.howTo[2]?.[1] ?? "", kind: "ltr" },
    { id: "input-units", label: "5/8 in · 1 ft 2 in", start: "mm / in", values: "mm · cm · m · in · ft", hint: ui.howTo[2]?.[1] ?? "", kind: "ltr" },
    { id: "input-wheel", label: comboLabel("Wheel", false), start: "1×", values: `${comboLabel("Shift+Wheel", false)} (${fmtNum(10)}×) · ${comboLabel("Ctrl+Wheel", false)} (${fmtNum(0.1)}×) · ${comboLabel("Alt+Wheel", false)} (${fmtNum(0.01)}×)`, hint: safeT("workspace.wheelFieldStepHint") || "", kind: "ltr" },
  ];

  return {
    number: "02",
    id: "properties",
    title: ui.chapterProperties,
    groups: [
      { id: "prop-cards", kind: "settings", title: ui.propGroupCards, rows: cardRows },
      { id: "prop-input", kind: "settings", title: ui.propGroupInput, rows: inputRows },
    ],
  };
}

const EXTRA_TOOL_KEYS: Record<string, string> = {
  chamfer: "editor.tool.chamfer",
  fillet: "editor.tool.fillet",
  hollow: "editor.tool.hollow",
  offset: "editor.tool.offset",
  deleteFace: "editor.tool.deleteFace",
  stencilBridges: "stencilBridges.title",
  "sketch-construction": "sketch.construction",
  "sketch-mirror": "sketch.mirror",
};

/** Finds a concise localized description for a tool from tool-cards.json or messages.<lang>.ts. */
function toolDescription(id: string, card: ToolCardSource, toolCardsJson: ToolCardJson): string {
  const fromGuide = (toolCardsJson[id]?.t ?? toolCardsJson[id]?.body)?.trim();
  if (fromGuide) return fromGuide;
  const key = card.key ?? EXTRA_TOOL_KEYS[id];
  if (key) {
    if (hasMessage(`${key}Hint`)) return safeT(`${key}Hint`);
    const prefix = key.split(".")[0];
    if (prefix && prefix !== "editor" && prefix !== "camera" && prefix !== "sketch") {
      if (hasMessage(`${prefix}.subtitle`)) return safeT(`${prefix}.subtitle`);
      if (hasMessage(`${prefix}.help`)) return safeT(`${prefix}.help`);
    }
  }
  return "";
}

/** Chapter 3: All 3D Ribbon, View Bar and Sketch Mode tools directly from TOOL_CARDS (excluding shape library entries). */
function collectToolsChapter(ui: ToolsUiStrings, toolCardsJson: ToolCardJson): ToolsCatalogueChapter {
  const ribbonTools: ToolRow[] = [];
  const viewTools: ToolRow[] = [];
  const sketchTools: ToolRow[] = [];

  for (const [id, card] of Object.entries(TOOL_CARDS)) {
    if (id.startsWith("shape-") || id.startsWith("top-") || id === "view-turn-direction" || id === "view-plate-hide") continue;
    const key = card.key ?? EXTRA_TOOL_KEYS[id];
    const name = (key && safeT(key)) || toolCardsJson[id]?.title || "";
    if (!name) continue;
    const hint = toolDescription(id, card, toolCardsJson);
    const row: ToolRow = { id, name, hint: hint || name };
    if (id.startsWith("view-")) viewTools.push(row);
    else if (id.startsWith("sketch-")) sketchTools.push(row);
    else ribbonTools.push(row);
  }

  return {
    number: "03",
    id: "tools",
    title: ui.chapterTools,
    groups: [
      { id: "tools-3d", kind: "tools", title: ui.toolsGroup3d, rows: ribbonTools },
      { id: "tools-view", kind: "tools", title: ui.toolsGroupView, rows: viewTools },
      { id: "tools-sketch", kind: "tools", title: ui.toolsGroupSketch, rows: sketchTools },
    ],
  };
}

/** Chapter 4: Complete keyboard shortcut reference directly from ShortcutsModal.tsx (PC Ctrl names + Mac note). */
function collectShortcutsChapter(ui: ToolsUiStrings): ToolsCatalogueChapter {
  const rawGroups = (shortcutsModal as unknown as { SHORTCUT_GROUPS?: ShortcutGroupDef[] }).SHORTCUT_GROUPS ?? [];
  const groups: ToolsCatalogueGroup[] = rawGroups.map((group, index) => {
    const rawTitle = safeT(group.title) || group.title;
    const title = group.mode === "sketch" && group.title !== "shortcuts.group.sketch" && rawTitle !== ui.shortcutsModeSketch
      ? `${ui.shortcutsModeSketch} · ${rawTitle}`
      : rawTitle;
    return {
      id: `shortcuts-${group.mode}-${index}`,
      kind: "shortcuts",
      mode: group.mode,
      title,
      rows: group.shortcuts.map((shortcut) => ({
        combos: shortcut.combos.map((combo) => comboLabel(combo, false)),
        label: safeT(shortcut.label) || shortcut.label,
      })),
    };
  });

  return {
    number: "04",
    id: "shortcuts",
    title: ui.chapterShortcuts,
    note: ui.shortcutsMacNote,
    groups,
  };
}

export async function collect(
  language: Language,
  ui: ToolsUiStrings,
  version: string,
  root: string,
  toolCardsJson: ToolCardJson = {},
) {
  const before = getLanguage();
  await setLanguage(language, false);
  if (getLanguage() !== language) throw new Error(`Tools catalogue: the language "${language}" did not load.`);
  try {
    const chapters: ToolsCatalogueChapter[] = [
      collectWorkspaceChapter(root, ui),
      collectPropertiesChapter(ui, toolCardsJson),
      collectToolsChapter(ui, toolCardsJson),
      collectShortcutsChapter(ui),
    ];

    const settingsCount = chapters[0].groups.reduce((sum, g) => sum + g.rows.length, 0)
      + (chapters[1].groups[0]?.rows.length ?? 0);
    const toolsCount = chapters[2].groups.reduce((sum, g) => sum + g.rows.length, 0);
    const shortcutsCount = chapters[3].groups.reduce((sum, g) => sum + g.rows.length, 0);

    return {
      chapters,
      counts: { settings: settingsCount, tools: toolsCount, shortcuts: shortcutsCount },
      strings: ui,
      htmlLang: LANGUAGE_INFO[language].htmlLang,
      locale: numberLocale(),
      version,
    };
  } finally {
    await setLanguage(before, false);
  }
}
