"use client";

import { writeBrowserBackLeaves } from "@/lib/browserBackGuard";
import { storeViewHabits } from "@/lib/viewHabits";
import { setAppTheme } from "@/lib/appTheme";
import { writeStartCornerRulerPlace, writeStartWithCornerRuler } from "@/lib/cornerRulerStore";
import { setCornerRulerColor } from "@/lib/cornerRulerColor";
import { writeCustomShortcuts } from "@/lib/customShortcuts";
import { writeStartView } from "@/lib/designView";
import {
  MOVE_DIMENSIONS_ENABLED_STORAGE_KEY,
  ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY,
  START_IN_PERSPECTIVE_STORAGE_KEY,
  writeEditorViewPreference,
} from "@/lib/editorViewPreferences";
import { writeFavoriteTools } from "@/lib/favoriteTools";
import { writeFileBackupSettings } from "@/lib/fileBackups";
import { replacePrinterPlays, setPrinterPlayFor } from "@/lib/printerPlay";
import { writeRibbonFold } from "@/lib/ribbonFold";
import { writeRibbonHidden } from "@/lib/ribbonHidden";
import { writeViewBarHidden } from "@/lib/viewBarHidden";
import { writeRibbonMore } from "@/lib/ribbonMore";
import { writeRibbonOrder } from "@/lib/ribbonOrder";
import { writeRibbonToolOrder } from "@/lib/ribbonToolOrder";
import { buildSettingsFile, readBrowserSettings, type SettingsFile } from "@/lib/settingsFile";
import { setShapeColors } from "@/lib/shapeColors";
import { writeStoredSurfaceTextureDefault } from "@/lib/surfaceTextureDefaultStorage";
import { setConfirmTabClose } from "@/lib/confirmTabClose";
import { setPresentationBackground } from "@/lib/presentationBackground";
import { setToolbarSize } from "@/lib/toolbarSize";
import { setViewCubePosition } from "@/lib/viewCubePosition";
import { writeViewBars } from "@/lib/viewBars";
import { mergedWorkspaceProfiles, readWorkspaceProfiles, writeWorkspaceProfiles } from "@/lib/workspaceProfiles";
import { DEFAULT_SNAP_GRID, normalizeWorkspaceSettings, readWorkspaceDefault, saveWorkspaceDefault } from "@/lib/workplaneSettings";

/**
 * Takes a settings file over in this browser: its workspace becomes the default for new designs, and the settings that
 * are the browser's (theme, toolbar size, view cube, shape colours, printers, keys, ribbon) are set. Used by "Import
 * settings" and by "Restore backup" when the backup's settings are to come along (Discussion #1678). An open design is
 * not touched here; "Import settings" puts the file on it by itself.
 */
export function applySettingsFile(file: SettingsFile) {
  storeViewHabits(file.workspace);
  saveWorkspaceDefault(file.workspace, file.snap);
  setAppTheme(file.browser.theme);
  setToolbarSize(file.browser.toolbarSize);
  setViewCubePosition(file.browser.viewCubePosition);
  setShapeColors(file.browser.shapeColors);
  // The file's plays per printer take the place of this browser's (every settings file has them), and its play
  // without a printer, where it has one: a file saved before that was written leaves this browser's as it is.
  replacePrinterPlays(file.browser.printerPlays);
  if (file.browser.printerPlay !== undefined) setPrinterPlayFor("", file.browser.printerPlay);
  // A file from before your own keys existed has none and leaves this browser's keys as they are.
  if (file.browser.customShortcuts) writeCustomShortcuts(file.browser.customShortcuts);
  if (file.browser.ribbonHidden) writeRibbonHidden(file.browser.ribbonHidden);
  if (typeof file.browser.ribbonMore === "boolean") writeRibbonMore(file.browser.ribbonMore);
  if (file.browser.viewBarHidden) writeViewBarHidden(file.browser.viewBarHidden);
  if (file.browser.ribbonOrder) writeRibbonOrder(file.browser.ribbonOrder);
  if (file.browser.ribbonToolOrder) writeRibbonToolOrder(file.browser.ribbonToolOrder);
  if (file.browser.ribbonFold) writeRibbonFold(file.browser.ribbonFold);
  if (file.browser.viewBars) writeViewBars(file.browser.viewBars);
  if (file.browser.favoriteTools) writeFavoriteTools(file.browser.favoriteTools);
  if (typeof file.browser.confirmTabClose === "boolean") setConfirmTabClose(file.browser.confirmTabClose);
  if (typeof file.browser.moveDimensionsEnabled === "boolean") {
    writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, file.browser.moveDimensionsEnabled);
  }
  if (typeof file.browser.originDimensionsEnabled === "boolean") {
    writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, file.browser.originDimensionsEnabled);
  }
  if (typeof file.browser.startInPerspective === "boolean") {
    writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, file.browser.startInPerspective);
  }
  if (file.browser.presentationBackground !== undefined) setPresentationBackground(file.browser.presentationBackground);
  if (file.browser.startView !== undefined) writeStartView(file.browser.startView);
  if (typeof file.browser.startWithCornerRuler === "boolean") writeStartWithCornerRuler(file.browser.startWithCornerRuler);
  if (typeof file.browser.browserBackLeaves === "boolean") writeBrowserBackLeaves(file.browser.browserBackLeaves);
  if (file.browser.startCornerRulerPlace === "origin" || file.browser.startCornerRulerPlace === "plateCorner") {
    writeStartCornerRulerPlace(file.browser.startCornerRulerPlace);
  }
  if (file.browser.cornerRulerColor !== undefined) setCornerRulerColor(file.browser.cornerRulerColor);
  if (file.browser.fileBackupSettings) writeFileBackupSettings(file.browser.fileBackupSettings);
  if (file.browser.surfaceTextureDefault !== undefined) writeStoredSurfaceTextureDefault(file.browser.surfaceTextureDefault);
  // The file's profiles come to the ones of this browser; one of the same name is taken from the file. This
  // browser's own stay in any case: when both together are more than the list holds, it is the file's new
  // ones at the end that do not fit, not your own.
  if (file.browser.workspaceProfiles?.length) {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    writeWorkspaceProfiles(mergedWorkspaceProfiles(readWorkspaceProfiles(storage), file.browser.workspaceProfiles), storage);
  }
}

/**
 * The settings of this browser as a settings file, for a full backup (Discussion #1678): the default for new designs
 * (what "Make default" saved, or the app's own when none was saved) and the browser's own settings.
 */
export function browserSettingsFile(now = new Date()): SettingsFile {
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  const saved = readWorkspaceDefault(storage);
  return buildSettingsFile(saved?.workspace ?? normalizeWorkspaceSettings(undefined), saved?.snap ?? DEFAULT_SNAP_GRID, readBrowserSettings(storage), now);
}
