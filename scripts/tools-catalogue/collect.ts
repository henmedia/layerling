/**
 * Collects all workspace settings, common property cards, editing/view/sketch tools and keyboard shortcuts
 * directly from the editor's own TypeScript sources and message tables for the printable PDF reference
 * (`npm run tools:pdf`). Nothing here runs in the browser app.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import * as shortcutsModal from "@/components/workplane/ShortcutsModal";
import { APP_THEME_OPTIONS } from "@/lib/appTheme";
import { REMINDER_DAY_OPTIONS, SNAPSHOT_COUNT, SNAPSHOT_MINUTE_OPTIONS } from "@/lib/fileBackupRules";
import { getLanguage, numberLocale, setLanguage, shownNumber, t } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { LANGUAGE_INFO, type Language } from "@/lib/languages";
import { measurementOptionLabel, WORKSPACE_UNIT_OPTIONS } from "@/lib/measurementUnits";
import { MESSAGES_EN, type MessageKey } from "@/lib/messages.en";
import { DEFAULT_OVERHANG_ANGLE, MAX_OVERHANG_ANGLE, MIN_OVERHANG_ANGLE } from "@/lib/overhangLimits";
import { TOOLBAR_SIZE_OPTIONS } from "@/lib/toolbarSize";
import { TOOL_CARDS, type ToolCardSource } from "@/lib/toolCards";
import { VIEW_CUBE_POSITION_OPTIONS } from "@/lib/viewCubePosition";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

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
  kind: "number" | "switch" | "choice" | "text";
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
  const rounded = Math.round(v * 1000) / 1000;
  return Math.abs(rounded) >= 10000 ? rounded.toLocaleString(numberLocale(), { maximumFractionDigits: 3 }) : shownNumber(rounded);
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
        start: safeT("backups.everyMinutes", { minutes: 5 }),
        values: SNAPSHOT_MINUTE_OPTIONS.map((minutes) => safeT("backups.everyMinutes", { minutes })).join(" · "),
        kind: "choice",
      };
    case "backups.reminderDays":
      return {
        start: safeT("backups.afterDays", { days: 7 }),
        values: REMINDER_DAY_OPTIONS.map((days) => (days === 0 ? safeT("backups.never") : safeT("backups.afterDays", { days }))).join(" · "),
        kind: "choice",
      };
    case "workspace.fastMode": return sw(false);
    case "workspace.shapeColors": return sw(true);
    case "workspace.showAxes": return sw(ws.showAxes !== false);
    case "workspace.edgeLines": return sw(Boolean(ws.edgeLines));
    case "workspace.strongHoles": return sw(Boolean(ws.strongHoles));
    case "workspace.showMoveDimensions": return sw(ws.showMoveDimensions !== false);
    case "workspace.showOriginDimensions": return sw(Boolean(ws.showOriginDimensions));
    case "workspace.dimensionsAlwaysVisible": return sw(Boolean(ws.dimensionsAlwaysVisible));
    case "workspace.dimensionAxisColors": return sw(ws.dimensionAxisColors !== false);
    case "workspace.showShadows": return sw(ws.showShadows !== false);
    case "workspace.softLight": return sw(Boolean(ws.softLight));
    case "workspace.cameraInertia": return sw(ws.cameraInertia !== false);
    case "workspace.objectSnap": return sw(ws.objectSnap !== false);
    case "workspace.snapHighlight": return sw(Boolean(ws.snapHighlight));
    case "workspace.selectBeforeMoving": return sw(Boolean(ws.selectBeforeMoving));
    case "workspace.pasteCentered": return sw(Boolean(ws.pasteCentered));
    case "workspace.moveAlongShapeAxes": return sw(Boolean(ws.moveAlongShapeAxes));
    case "workspace.doubleClickOpensSketch": return sw(ws.doubleClickOpensSketch !== false);
    case "workspace.doubleClickOpensGroup": return sw(ws.doubleClickOpensGroup !== false);
    case "workspace.doubleClickCentersView": return sw(Boolean(ws.doubleClickCentersView));
    case "workspace.cruise": return sw(Boolean(ws.cruise));
    case "workspace.showGrid": return sw(ws.showGrid !== false);
    case "workspace.showPlateLabels": return sw(ws.showPlateLabels !== false);
    case "workspace.warnBedOverhang": return sw(ws.warnBedOverhang !== false);
    case "workspace.gridLinesGrow": return sw(Boolean(ws.gridLinesGrow));
    case "workspace.stlAsDownload": return sw(false);
    case "workspace.lylAsDownload": return sw(false);
    case "workspace.confirmTabClose": return sw(true);
    case "workspace.memoryBar": return sw(true);
    case "workspace.simpleMode": return sw(false);
    case "workspace.overhangAngle":
      return { start: `${fmtNum(DEFAULT_OVERHANG_ANGLE)}°`, values: `${fmtNum(MIN_OVERHANG_ANGLE)}° – ${fmtNum(MAX_OVERHANG_ANGLE)}°`, kind: "number" };
    case "workspace.zoomSpeed":
      return { start: fmtNum(ws.zoomSpeed ?? 5), values: "1 – 14", kind: "number" };
    case "workspace.panSpeed":
      return { start: fmtNum(ws.panSpeed ?? 5), values: "1 – 9", kind: "number" };
    case "workspace.holeOpacity":
      return { start: "52 %", values: "10 – 90 %", kind: "number" };
    case "workspace.surfaceOpacityBelow":
      return { start: "100 %", values: "0 – 100 %", kind: "number" };
    case "workspace.lightAzimuth":
      return { start: `${fmtNum(ws.lightAzimuth ?? 45)}°`, values: "0° – 360°", kind: "number" };
    case "workspace.lightElevation":
      return { start: `${fmtNum(ws.lightElevation ?? 55)}°`, values: "0° – 90°", kind: "number" };
    case "workspace.gridBlockSize":
      return { start: `${fmtNum(ws.gridBlockSize ?? 10)} mm`, values: "1 – 100 mm", kind: "number" };
    case "workspace.gridMajorEvery":
      return { start: fmtNum(ws.gridMajorEvery ?? 5), values: "5 · 10", kind: "choice" };
    case "workspace.savedHistory":
      return { start: fmtNum(ws.savedHistory ?? 100), values: "0 – 500", kind: "number" };
    case "workspace.units":
      return {
        start: measurementOptionLabel("Metric"),
        values: WORKSPACE_UNIT_OPTIONS.map((o) => measurementOptionLabel(o)).join(" · "),
        kind: "choice",
      };
    case "workspace.accuracy":
      return { start: fmtNum(ws.accuracy ?? 2), values: "0 – 4", kind: "number" };
    case "workspace.snapGrid":
      return { start: `${fmtNum(ws.snapGrid ?? 1)} mm`, values: "0.01 – 50 mm", kind: "number" };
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
  "workspace.mouseSchemeLayerling",
  "workspace.mouseSchemeFusion",
  "workspace.mouseSchemeSolidWorks",
  "workspace.mouseSchemeSlicer",
]);

/** Reads the 9 WorkspaceSettingsModal sections directly from source so new settings appear automatically. */
function collectWorkspaceChapter(root: string, ui: ToolsUiStrings): ToolsCatalogueChapter {
  const modalPath = path.join(root, "apps/web/src/components/workplane/WorkspaceSettingsModal.tsx");
  const backupsPath = path.join(root, "apps/web/src/components/workplane/FileBackupSettingsSection.tsx");
  const wsCode = readFileSync(modalPath, "utf8");
  const backupCode = readFileSync(backupsPath, "utf8");

  const parts = wsCode.split(/data-settings-section="([^"]+)"/);
  const groups: ToolsCatalogueGroup[] = [];

  for (let i = 1; i < parts.length; i += 2) {
    const secId = parts[i];
    const body = secId === "backups" ? `${parts[i + 1]}\n${backupCode}` : parts[i + 1];
    const seen = new Set<string>();
    const rows: SettingRow[] = [];

    const prefix = secId === "backups" ? "(?:workspace|backups)" : "workspace";
    const re = new RegExp(`t\\("(${prefix}\\.[a-zA-Z0-9_.]+)"`, "g");
    for (const match of body.matchAll(re)) {
      const key = match[1];
      if (key.endsWith("Hint") || seen.has(key) || SKIP_WORKSPACE_KEYS.has(key)) continue;
      const hintKey = `${key}Hint`;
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
function collectPropertiesChapter(ui: ToolsUiStrings): ToolsCatalogueChapter {
  const cardDefs: Array<{ id: string; labelKey: string; hintKey: string; start?: string; values?: string; kind?: SettingRow["kind"] }> = [
    { id: "prop-solid-hole", labelKey: "inspector.solid", hintKey: "shortcuts.hole", start: safeT("inspector.solid") || "Solid", values: [safeT("inspector.solid"), safeT("inspector.hole")].filter(Boolean).join(" · "), kind: "choice" },
    { id: "prop-transparent", labelKey: "inspector.transparent", hintKey: "shortcuts.transparent", start: ui.off, values: `${ui.on} / ${ui.off}`, kind: "switch" },
    { id: "prop-position", labelKey: "inspector.position", hintKey: "prop.positionXHint", start: "0 · 0 · 0 mm", values: "X · Y · Z", kind: "text" },
    { id: "prop-rotation", labelKey: "inspector.rotation", hintKey: "prop.rotateXHint", start: "0° · 0° · 0°", values: "−180° – 180°", kind: "number" },
    { id: "prop-taper", labelKey: "inspector.taper", hintKey: "prop.taperAngleHint", start: "0°", values: "−80° – 80°", kind: "number" },
    { id: "prop-twist", labelKey: "inspector.twist", hintKey: "prop.twistAngleHint", start: "0°", values: "−720° – 720°", kind: "number" },
    { id: "prop-slope", labelKey: "inspector.slope", hintKey: "prop.slopeAngleHint", start: "0°", values: "0° – 80°", kind: "number" },
    { id: "prop-narrow", labelKey: "inspector.narrow", hintKey: "prop.narrowEndWidthHint", start: "—", values: "0 – 100 %", kind: "number" },
    { id: "prop-surface", labelKey: "inspector.surfaceTexture", hintKey: "shortcuts.copyTexture", start: ui.off, values: `${ui.on} / ${ui.off}`, kind: "switch" },
  ];

  const cardRows: SettingRow[] = [];
  for (const def of cardDefs) {
    const label = safeT(def.labelKey);
    const hint = safeT(def.hintKey);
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
    { id: "input-arith", label: "15*3 · (40+2)/2", start: "45 · 21", values: "+  −  *  /  ( )", hint: ui.howTo[2]?.[1] ?? "", kind: "text" },
    { id: "input-percent", label: "50 % · 110 %", start: "0.5× · 1.1×", values: "%", hint: safeT("workspace.wheelFieldStepHint") || ui.howTo[2]?.[1] || "", kind: "text" },
    { id: "input-units", label: "5/8 in · 1 ft 2 in", start: "mm / in", values: "mm · cm · m · in · ft", hint: safeT("workspace.unitsHint") || "", kind: "text" },
    { id: "input-wheel", label: comboLabel("Wheel", false), start: "1×", values: `${comboLabel("Shift+Wheel", false)} (10×) · ${comboLabel("Ctrl+Wheel", false)} (0.1×) · ${comboLabel("Alt+Wheel", false)} (0.01×)`, hint: safeT("workspace.wheelFieldStepHint") || "", kind: "text" },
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
  stencilBridges: "stencil.title",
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
    const title = group.mode === "sketch" && group.title !== "shortcuts.groupSketch" && rawTitle !== ui.shortcutsModeSketch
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
      collectPropertiesChapter(ui),
      collectToolsChapter(ui, toolCardsJson),
      collectShortcutsChapter(ui),
    ];

    const settingsCount = chapters[0].groups.reduce((sum, g) => sum + g.rows.length, 0)
      + chapters[1].groups.reduce((sum, g) => sum + g.rows.length, 0);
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
