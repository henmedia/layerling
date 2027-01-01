import { BROWSER_BACK_LEAVES_STORAGE_KEY } from "@/lib/browserBackGuard";
import { normalizeAppThemePreference, type AppThemePreference } from "@/lib/appTheme";
import { viewHabitsIn } from "@/lib/viewHabits";
import {
  START_CORNER_RULER_PLACE_STORAGE_KEY,
  START_WITH_CORNER_RULER_STORAGE_KEY,
  type StartCornerRulerPlace,
} from "@/lib/cornerRulerStore";
import { CORNER_RULER_COLOR_STORAGE_KEY, normalizeCornerRulerColor } from "@/lib/cornerRulerColor";
import { CUSTOM_SHORTCUTS_STORAGE_KEY, normalizeCustomShortcuts, type CustomShortcuts } from "@/lib/customShortcuts";
import { normalizeDesignView, START_VIEW_STORAGE_KEY, type DesignView } from "@/lib/designView";
import {
  MOVE_DIMENSIONS_ENABLED_STORAGE_KEY,
  ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY,
  START_IN_PERSPECTIVE_STORAGE_KEY,
} from "@/lib/editorViewPreferences";
import { FAVORITE_TOOLS_STORAGE_KEY, normalizeFavoriteTools, type FavoriteTools } from "@/lib/favoriteTools";
import {
  FILE_BACKUP_SETTINGS_STORAGE_KEY,
  isValidFileBackupSettings,
  normalizeFileBackupSettings,
  type FileBackupSettings,
} from "@/lib/fileBackupRules";
import { normalizePrinterPlay, normalizePrinterPlays, PRINTER_PLAY_STORAGE_KEY, PRINTER_PLAYS_STORAGE_KEY } from "@/lib/printerPlay";
import { normalizeRibbonHidden, RIBBON_HIDDEN_STORAGE_KEY } from "@/lib/ribbonHidden";
import { normalizeViewBarHidden, VIEW_BAR_HIDDEN_STORAGE_KEY } from "@/lib/viewBarHidden";
import { normalizeRibbonMore, RIBBON_MORE_STORAGE_KEY } from "@/lib/ribbonMore";
import { normalizeRibbonOrder, RIBBON_ORDER_STORAGE_KEY } from "@/lib/ribbonOrder";
import { normalizeViewBars, VIEW_BARS_STORAGE_KEY } from "@/lib/viewBars";
import { normalizeRibbonFold, RIBBON_FOLD_STORAGE_KEY, type RibbonFoldMap } from "@/lib/ribbonFold";
import { normalizeRibbonToolOrder, RIBBON_TOOL_ORDER_STORAGE_KEY, type RibbonToolOrder } from "@/lib/ribbonToolOrder";
import { normalizeShapeColors, SHAPE_COLORS_STORAGE_KEY } from "@/lib/shapeColors";
import { readStoredSurfaceTextureDefault, sanitizeStoredSurfaceTextureDefault } from "@/lib/surfaceTextureDefaultStorage";
import type { SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { normalizeToolbarSize, TOOLBAR_SIZE_STORAGE_KEY, type ToolbarSize } from "@/lib/toolbarSize";
import { normalizeViewCubePosition, VIEW_CUBE_POSITION_STORAGE_KEY, type ViewCubePosition } from "@/lib/viewCubePosition";
import { normalizeWorkspaceProfiles, readWorkspaceProfiles, type WorkspaceProfile } from "@/lib/workspaceProfiles";
import { APP_THEME_STORAGE_KEY } from "@/lib/appTheme";
import { CONFIRM_TAB_CLOSE_STORAGE_KEY, normalizeConfirmTabClose } from "@/lib/confirmTabClose";
import { normalizePresentationBackground, PRESENTATION_BACKGROUND_STORAGE_KEY } from "@/lib/presentationBackground";
import { DEFAULT_SNAP_GRID, normalizeSnapGrid, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { GridSize, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * The settings of the settings window in a file (Discussion #1407): the colours, grid, shadows, camera and shape
 * starts of the window, and the few choices of this browser that sit beside them (theme, toolbar size, view cube,
 * shape colours, the play of each printer, your own keys of #1399). It is what a person sets up once and wants back on another computer or
 * after the browser's data went. Nothing of a design is in it: not its plates, not its objects.
 */
export const SETTINGS_FILE_FORMAT = "layerling-settings";
export const SETTINGS_FILE_VERSION = 1;
/** A settings file is a few kilobytes; one far beyond that is not one. */
export const SETTINGS_FILE_MAX_BYTES = 2_000_000;

export type BrowserSettings = {
  theme: AppThemePreference;
  toolbarSize: ToolbarSize;
  viewCubePosition: ViewCubePosition;
  shapeColors: boolean;
  /** The play of each printer, from the printer's id to millimetres. */
  printerPlays: Record<string, number>;
  /**
   * The play kept without a printer, the one every printer without its own uses (null: not measured). Always written;
   * read from a file only when it has it, so a file saved before it was written leaves this browser's alone.
   */
  printerPlay?: number | null;
  /**
   * Your own keys (Discussion #1399), by command. Always written; read from a file only when it has them, so a file
   * saved before they existed leaves the keys of this browser alone.
   */
  customShortcuts?: CustomShortcuts;
  /** Groups and buttons taken out of the ribbon (Discussion #1519); like the keys, read only from a file that has them. */
  ribbonHidden?: string[];
  /** Whether an arrow under a group shows the buttons taken out of it (Discussion #3319); read only from a file that has it. */
  ribbonMore?: boolean;
  /** Buttons taken out of the view bar (Discussion #2645); read only from a file that has them. */
  viewBarHidden?: string[];
  /** The order of the ribbon's groups (Discussion #1519, #1502); read only from a file that has it. */
  ribbonOrder?: string[];
  /** The order of the buttons inside each group (Discussion #1519); read only from a file that has it. */
  ribbonToolOrder?: Record<string, string[]>;
  /** How each group folds (Discussion #1551); read only from a file that has it. */
  ribbonFold?: Record<string, string>;
  /** The favourites and their bar (Discussion #2327); read only from a file that has them. */
  favoriteTools?: FavoriteTools;
  /** Whether the view bar is shown and whether the measuring tools have a bar of their own (#2073). */
  viewBars?: { viewBar: boolean; measureBar: boolean; memoryBar: boolean };
  /** "Ask before closing the tab" of this browser (Discussion #2450); only when it chose, read only from a file that has it. */
  confirmTabClose?: boolean;
  /** The presentation's own background (Discussion #3092), "" for the editor's; always written, read only from a file that has it. */
  presentationBackground?: string;
  /** The named workspace profiles (#850); read only from a file that has them. */
  workspaceProfiles?: WorkspaceProfile[];
  /** Distance dimensions while moving a shape; always written, read only from a file that has it. */
  moveDimensionsEnabled?: boolean;
  /** Distance dimensions from the workplane origin; always written, read only from a file that has it. */
  originDimensionsEnabled?: boolean;
  /** Whether a design opens in perspective (true) or orthographic (false); always written, read only from a file that has it. */
  startInPerspective?: boolean;
  /** The custom start view of this browser (#853), or null for the standard view; always written, read only from a file that has it. */
  startView?: DesignView | null;
  /** Whether a new design starts with a framing square (#1386); always written, read only from a file that has it. */
  startWithCornerRuler?: boolean;
  /** Whether the browser's Back leaves an open design; always written, read only from a file that has it. */
  browserBackLeaves?: boolean;
  /** Where the framing square of a new design starts (Discussion #1961); always written, read only from a file that has it. */
  startCornerRulerPlace?: StartCornerRulerPlace;
  /** The framing square's own colour, "" for the theme's; always written, read only from a file that has it. */
  cornerRulerColor?: string;
  /** Automatic backup timing (snapshotMinutes, reminderDays), never the folder handle; always written, read only from a file that has it. */
  fileBackupSettings?: FileBackupSettings;
  /** Saved default surface texture of this browser (Discussion #2676), or null when none is saved; always written, read only from a file that has it. */
  surfaceTextureDefault?: Partial<SurfaceTextureSettings> | null;
};

export type SettingsFile = {
  format: typeof SETTINGS_FILE_FORMAT;
  version: number;
  savedAt: string;
  workspace: WorkplaneWorkspaceSettings;
  snap: GridSize;
  browser: BrowserSettings;
};

/** The file name a download gets: layerling-settings-2026-11-06.json. */
export function settingsFileName(now: Date) {
  return `layerling-settings-${now.toISOString().slice(0, 10)}.json`;
}

function readText(storage: Pick<Storage, "getItem"> | null, key: string) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** The choices of this browser that go into the file, as they are stored now. */
export function readBrowserSettings(storage: Pick<Storage, "getItem"> | null): BrowserSettings {
  let printerPlays: Record<string, number> = {};
  try {
    printerPlays = normalizePrinterPlays(JSON.parse(readText(storage, PRINTER_PLAYS_STORAGE_KEY) ?? "{}"));
  } catch {
    printerPlays = {};
  }
  let customShortcuts: CustomShortcuts = {};
  try {
    customShortcuts = normalizeCustomShortcuts(JSON.parse(readText(storage, CUSTOM_SHORTCUTS_STORAGE_KEY) ?? "{}"));
  } catch {
    customShortcuts = {};
  }
  let ribbonHidden: string[] = [];
  try {
    ribbonHidden = normalizeRibbonHidden(JSON.parse(readText(storage, RIBBON_HIDDEN_STORAGE_KEY) ?? "[]"));
  } catch {
    ribbonHidden = [];
  }
  let viewBarHidden: string[] = [];
  try {
    viewBarHidden = normalizeViewBarHidden(JSON.parse(readText(storage, VIEW_BAR_HIDDEN_STORAGE_KEY) ?? "[]"));
  } catch {
    viewBarHidden = [];
  }
  let ribbonOrder: string[] = [];
  try {
    ribbonOrder = normalizeRibbonOrder(JSON.parse(readText(storage, RIBBON_ORDER_STORAGE_KEY) ?? "[]"));
  } catch {
    ribbonOrder = normalizeRibbonOrder([]);
  }
  let ribbonToolOrder: RibbonToolOrder = {};
  try {
    ribbonToolOrder = normalizeRibbonToolOrder(JSON.parse(readText(storage, RIBBON_TOOL_ORDER_STORAGE_KEY) ?? "{}"));
  } catch {
    ribbonToolOrder = {};
  }
  let viewBars: unknown = null;
  try {
    viewBars = JSON.parse(readText(storage, VIEW_BARS_STORAGE_KEY) ?? "null");
  } catch {
    viewBars = null;
  }
  let ribbonFold: RibbonFoldMap = {};
  try {
    ribbonFold = normalizeRibbonFold(JSON.parse(readText(storage, RIBBON_FOLD_STORAGE_KEY) ?? "{}"));
  } catch {
    ribbonFold = {};
  }
  let favoriteTools: FavoriteTools;
  try {
    favoriteTools = normalizeFavoriteTools(JSON.parse(readText(storage, FAVORITE_TOOLS_STORAGE_KEY) ?? "null"));
  } catch {
    favoriteTools = normalizeFavoriteTools(null);
  }
  const workspaceProfiles = readWorkspaceProfiles(storage);
  const confirmTabClose = normalizeConfirmTabClose(readText(storage, CONFIRM_TAB_CLOSE_STORAGE_KEY));
  let startView: DesignView | null = null;
  try {
    const storedStartView = readText(storage, START_VIEW_STORAGE_KEY);
    startView = storedStartView ? normalizeDesignView(JSON.parse(storedStartView)) : null;
  } catch {
    startView = null;
  }
  let fileBackupSettings: FileBackupSettings;
  try {
    fileBackupSettings = normalizeFileBackupSettings(JSON.parse(readText(storage, FILE_BACKUP_SETTINGS_STORAGE_KEY) ?? "null"));
  } catch {
    fileBackupSettings = normalizeFileBackupSettings(null);
  }
  return {
    theme: normalizeAppThemePreference(readText(storage, APP_THEME_STORAGE_KEY)),
    toolbarSize: normalizeToolbarSize(readText(storage, TOOLBAR_SIZE_STORAGE_KEY)),
    viewCubePosition: normalizeViewCubePosition(readText(storage, VIEW_CUBE_POSITION_STORAGE_KEY)),
    shapeColors: normalizeShapeColors(readText(storage, SHAPE_COLORS_STORAGE_KEY)),
    printerPlays,
    printerPlay: normalizePrinterPlay(readText(storage, PRINTER_PLAY_STORAGE_KEY)),
    customShortcuts,
    ribbonHidden,
    ribbonMore: normalizeRibbonMore(readText(storage, RIBBON_MORE_STORAGE_KEY)),
    viewBarHidden,
    ribbonOrder,
    ribbonToolOrder: { ...ribbonToolOrder } as Record<string, string[]>,
    ribbonFold: { ...ribbonFold },
    viewBars: { ...normalizeViewBars(viewBars) },
    favoriteTools,
    moveDimensionsEnabled: readText(storage, MOVE_DIMENSIONS_ENABLED_STORAGE_KEY) !== "false",
    originDimensionsEnabled: readText(storage, ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY) !== "false",
    startInPerspective: readText(storage, START_IN_PERSPECTIVE_STORAGE_KEY) !== "false",
    startView,
    startWithCornerRuler: readText(storage, START_WITH_CORNER_RULER_STORAGE_KEY) === "true",
    browserBackLeaves: readText(storage, BROWSER_BACK_LEAVES_STORAGE_KEY) !== "false",
    startCornerRulerPlace: readText(storage, START_CORNER_RULER_PLACE_STORAGE_KEY) === "plateCorner" ? "plateCorner" : "origin",
    cornerRulerColor: normalizeCornerRulerColor(readText(storage, CORNER_RULER_COLOR_STORAGE_KEY)) ?? "",
    fileBackupSettings,
    surfaceTextureDefault: readStoredSurfaceTextureDefault(storage),
    presentationBackground: normalizePresentationBackground(readText(storage, PRESENTATION_BACKGROUND_STORAGE_KEY)) ?? "",
    ...(workspaceProfiles.length ? { workspaceProfiles } : {}),
    ...(confirmTabClose === null ? {} : { confirmTabClose }),
  };
}

export function buildSettingsFile(
  workspace: WorkplaneWorkspaceSettings,
  snap: GridSize,
  browser: BrowserSettings,
  now: Date,
): SettingsFile {
  return {
    format: SETTINGS_FILE_FORMAT,
    version: SETTINGS_FILE_VERSION,
    savedAt: now.toISOString(),
    // A design's plates (and how many sit in a row) are its own, as in "Make default".
    // Keep the view habits passed in rather than overwriting them with window.localStorage (#2902).
    workspace: { ...normalizeWorkspaceSettings(workspace), ...viewHabitsIn(workspace), plates: undefined, platesPerRow: undefined, filaments: undefined },
    snap: normalizeSnapGrid(snap, DEFAULT_SNAP_GRID),
    browser,
  };
}

export function settingsFileText(file: SettingsFile) {
  return `${JSON.stringify(file, null, 2)}\n`;
}

/**
 * What a settings file holds, each value brought into range the way the app reads its own storage, or null when the
 * text is not a layerling settings file (not JSON, another format, or a newer version than this one knows).
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function parseSettingsFile(text: string): SettingsFile | null {
  if (text.length > SETTINGS_FILE_MAX_BYTES) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    return null;
  }
  if (!isPlainRecord(raw)) return null;
  const file = raw;
  if (file.format !== SETTINGS_FILE_FORMAT) return null;
  if (typeof file.version !== "number" || file.version < 1 || file.version > SETTINGS_FILE_VERSION) return null;
  if (!isPlainRecord(file.workspace)) return null;
  const browser = isPlainRecord(file.browser) ? file.browser : {};
  const printerPlay = browser.printerPlay === null ? null : normalizePrinterPlay(browser.printerPlay);
  const hasValidPrinterPlay = browser.printerPlay === null || printerPlay !== null;
  const startView = browser.startView === null ? null : normalizeDesignView(browser.startView);
  const hasValidStartView = browser.startView === null || startView !== null;
  const surfaceTextureDefault = browser.surfaceTextureDefault === null
    ? null
    : sanitizeStoredSurfaceTextureDefault(browser.surfaceTextureDefault);
  const presentationBackground = normalizePresentationBackground(browser.presentationBackground);
  const cornerRulerColor = normalizeCornerRulerColor(browser.cornerRulerColor);
  const hasValidSurfaceTextureDefault = browser.surfaceTextureDefault === null || surfaceTextureDefault !== null;
  return {
    format: SETTINGS_FILE_FORMAT,
    version: SETTINGS_FILE_VERSION,
    savedAt: typeof file.savedAt === "string" ? file.savedAt : "",
    workspace: { ...normalizeWorkspaceSettings(file.workspace), ...viewHabitsIn(file.workspace), plates: undefined, platesPerRow: undefined, filaments: undefined },
    snap: normalizeSnapGrid(file.snap, DEFAULT_SNAP_GRID),
    browser: {
      theme: normalizeAppThemePreference(browser.theme),
      toolbarSize: normalizeToolbarSize(browser.toolbarSize),
      viewCubePosition: normalizeViewCubePosition(browser.viewCubePosition),
      shapeColors: typeof browser.shapeColors === "boolean" ? browser.shapeColors : true,
      printerPlays: normalizePrinterPlays(browser.printerPlays),
      ...(hasValidPrinterPlay ? { printerPlay } : {}),
      ...(isPlainRecord(browser.customShortcuts) ? { customShortcuts: normalizeCustomShortcuts(browser.customShortcuts) } : {}),
      ...(Array.isArray(browser.ribbonHidden) ? { ribbonHidden: normalizeRibbonHidden(browser.ribbonHidden) } : {}),
      ...(typeof browser.ribbonMore === "boolean" ? { ribbonMore: browser.ribbonMore } : {}),
      ...(Array.isArray(browser.viewBarHidden) ? { viewBarHidden: normalizeViewBarHidden(browser.viewBarHidden) } : {}),
      ...(Array.isArray(browser.ribbonOrder) ? { ribbonOrder: normalizeRibbonOrder(browser.ribbonOrder) } : {}),
      ...(isPlainRecord(browser.ribbonToolOrder) ? { ribbonToolOrder: { ...normalizeRibbonToolOrder(browser.ribbonToolOrder) } as Record<string, string[]> } : {}),
      ...(isPlainRecord(browser.ribbonFold) ? { ribbonFold: { ...normalizeRibbonFold(browser.ribbonFold) } } : {}),
      ...(Array.isArray(browser.workspaceProfiles) ? { workspaceProfiles: normalizeWorkspaceProfiles(browser.workspaceProfiles) } : {}),
      ...(isPlainRecord(browser.viewBars) ? { viewBars: { ...normalizeViewBars(browser.viewBars) } } : {}),
      ...(Array.isArray(browser.favoriteTools) || isPlainRecord(browser.favoriteTools) ? { favoriteTools: normalizeFavoriteTools(browser.favoriteTools) } : {}),
      ...(typeof browser.confirmTabClose === "boolean" ? { confirmTabClose: browser.confirmTabClose } : {}),
      ...(typeof browser.moveDimensionsEnabled === "boolean" ? { moveDimensionsEnabled: browser.moveDimensionsEnabled } : {}),
      ...(typeof browser.originDimensionsEnabled === "boolean" ? { originDimensionsEnabled: browser.originDimensionsEnabled } : {}),
      ...(typeof browser.startInPerspective === "boolean" ? { startInPerspective: browser.startInPerspective } : {}),
      ...(hasValidStartView ? { startView } : {}),
      ...(presentationBackground === null ? {} : { presentationBackground }),
      ...(typeof browser.startWithCornerRuler === "boolean" ? { startWithCornerRuler: browser.startWithCornerRuler } : {}),
      ...(typeof browser.browserBackLeaves === "boolean" ? { browserBackLeaves: browser.browserBackLeaves } : {}),
      ...(browser.startCornerRulerPlace === "origin" || browser.startCornerRulerPlace === "plateCorner"
        ? { startCornerRulerPlace: browser.startCornerRulerPlace }
        : {}),
      ...(cornerRulerColor === null ? {} : { cornerRulerColor }),
      ...(isValidFileBackupSettings(browser.fileBackupSettings)
        ? { fileBackupSettings: normalizeFileBackupSettings(browser.fileBackupSettings) }
        : {}),
      ...(hasValidSurfaceTextureDefault ? { surfaceTextureDefault } : {}),
    },
  };
}
