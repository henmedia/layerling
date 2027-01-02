"use client";

import { sliceStartSafe } from "@/lib/exportNames";
import { requestPersistentStorage } from "@/lib/persistentStorage";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import {
  answerForOpeningTab,
  anyOpeningTabAlive,
  clearDesignOpening,
  forgetDesignOpening,
  markDesignOpening,
  pendingForeignOpeningTabs,
  resolveOpeningTab,
  takeDeadForeignOpening,
  takeUnfinishedOpening,
} from "@/lib/openingDesignGuard";
import { editorAddress } from "@/lib/editorAddress";
import { watchBrowserBack } from "@/lib/browserBackGuard";
import { designInAddress, hasStartBelow, isFramed, keepStartBelow, layStartBelow, showDesignAddress, showStartAddress } from "@/lib/startPageHistory";
import { designMatchesQuery, designQuery, nameMatchesQuery } from "@/lib/designSearch";
import { keepShownSelection, localDesignKey, selectionHasStale, serverDesignKey, toggleDesignSelection } from "@/lib/designSelection";
import { Archive, ArchiveRestore, Check, History, CheckSquare, Clock3, Copy, CopyPlus, EllipsisVertical, FileSpreadsheet, FileText, Folder, FolderInput, FolderKanban, FolderPlus, FolderUp, GraduationCap, Grid3X3, List, LoaderCircle, MonitorDown, Pencil, Plus, RefreshCw, Search, Server, Shapes, Settings, SlidersHorizontal, Sparkles, Star, Trash2, X } from "lucide-react";
import { cardMenuShouldOpenUp } from "@/lib/cardMenuPlacement";
import { useIncrementalCardCount, useNearViewport } from "@/lib/lazyCardGrid";
import { useStartPageFileDrop } from "@/lib/useStartPageFileDrop";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type DragEvent, type FormEvent, type ReactNode, type RefObject } from "react";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { scrollIntoViewSmooth } from "@/lib/scrollIntoView";
import { modalDialogsInFront, modalHoldsKeys } from "@/lib/editorKeyTargets";
import { moveMenuFocus } from "@/lib/menuKeys";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { AppFooter } from "@/components/AppFooter";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { useAppUpdate } from "@/lib/useAppUpdate";
import { runsOnThisComputer } from "@/lib/appUpdate";
import { shownVersion } from "@/lib/shownVersion.mjs";
import { guideHref } from "@/lib/guideLinks";
import { sharedListingFailureOutcome, sharedProjectSaveTarget, sharedProjectThumbnailUrl } from "@/lib/sharedProjectTarget";
import { storeFolderMoveProblem, storeFolderMoveTargets, storeFolderNameProblem, suggestStoreFolderName } from "@/lib/storeFolderName";
import { cardTooltip } from "@/lib/cardTooltip";
import { folderNameParts } from "@/lib/folderEmoji";
import {
  DESIGN_FOLDERS_STORAGE_KEY,
  childFolders,
  sortDesignFolders,
  sortSharedFolders,
  createDesignFolder,
  deleteDesignFolder,
  designFolderNameProblem,
  ensureFolderPath,
  folderAndDescendants,
  folderContents,
  folderOfDesign,
  folderPathFrom,
  folderPathNames,
  folderTrail,
  foldersEmptiedByMove,
  joinDesignFolders,
  moveDesignFolder,
  moveDesignsToFolder,
  normalizeDesignFolders,
  renameDesignFolder,
  stampChangedFolders,
  suggestDesignFolderName,
  type DesignFolder,
} from "@/lib/designFolders";
import { didFolderViewChange, isFolderDoubleClickExemptTarget, isFolderDoubleClickTail } from "@/lib/folderDoubleClick";
import dynamic from "next/dynamic";
import { fetchServerDefaults, type NewDesignsOnServerSetting } from "@/lib/serverDefaults";
import { setServerSimpleMode } from "@/lib/simpleMode";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { useBrandLogoSrc } from "@/lib/useBrandLogoSrc";
import { applyAppTheme, getAppThemePreference, hasStoredAppTheme, readStoredAppTheme, resolveAppTheme, setAppTheme, storeAppTheme, subscribeToAppTheme, type AppThemePreference, type ResolvedAppTheme } from "@/lib/appTheme";
import type { EditorHistoryEntry } from "@/lib/editorHistory";
import { signatureFromSerialized } from "@/lib/resourceSignature";
import { notesForHistoryIndex } from "@/lib/workplaneNotes";
import { detectLanguage, getRequestedLanguage, loadAllSentences, numberLocale, setLanguage, t, tPlural, translate, type Language } from "@/lib/i18n";
import { compareNames, comparePaths } from "@/lib/nameOrder";
import { isProgramLoadError } from "@/lib/programLoadError";
import { recoveredLylProjectNotice, shouldProbeLylRecovery } from "@/lib/lylRecoveryNotice";
import { localizedError, localizedThrownError } from "@/lib/userErrors";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import { describeSaveError, probeBrowserStorage, saveFailureKind, retryQuotaWrite, storageWriteRefused, storageProbeText } from "@/lib/saveFailureDiagnosis";
import type { UnsavedDesign } from "@/components/UnsavedDesignBanner";
import { UnsavedCardBadge } from "@/components/UnsavedCardBadge";
import { reportBugReportError } from "@/lib/bugReport";
import { leaveGuardReleased, provideDesignSaveState } from "@/lib/leaveGuard";
import { SAVE_NOW_EVENT } from "@/lib/useNewVersionNotice";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { WelcomeGuideBody } from "@/components/WelcomeGuide";
import { DashboardWelcome, useWelcomeHidden } from "@/components/DashboardWelcome";
import {
  DESIGN_FAVORITES_STORAGE_KEY,
  emptyDesignFavorites,
  isBrowserFavorite,
  isServerFavorite,
  mergeUnsavedFavorites,
  migrateBrowserFavoriteToServer,
  migrateServerFavoriteToBrowser,
  parseDesignFavorites,
  removeBrowserFavorites,
  removeServerFavorite,
  removeServerFavoritesUnderFolder,
  rewriteServerFavoritesFolder,
  shouldShowFavoritesSection,
  syncServerFavoritesFromListing,
  toggleBrowserFavorite,
  toggleServerFavorite,
  updateServerFavorite,
  writeDesignFavorites,
  type DesignFavorites,
  type ServerFavoriteDesign,
} from "@/lib/designFavorites";
import { FavoriteDesignsSection, FavoriteStarMark, type FavoriteDesignCardItem } from "@/components/FavoriteDesignsSection";
import { BackupStatusShield, BrowserBackupNote, DesignTabs, YourBackupCard, backupStatus, type DesignTab } from "@/components/DesignTabs";
import { InstallAppHint } from "@/components/InstallAppHint";
import { TabletHint } from "@/components/TabletHint";
import { WhatsNewCard } from "@/components/WhatsNewCard";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { UpdatePreview } from "@/components/UpdatePreview";
import { useWhatsNew } from "@/lib/useWhatsNew";
import { useAnnouncements } from "@/lib/useAnnouncements";
import { TabPresenceNotice } from "@/components/TabPresenceNotice";
import { lazyPanel, reloadableComponent } from "@/lib/lazyPanel";
import { SafeModeErrorBoundary } from "@/components/SafeModeErrorBoundary";
import { duplicateName, type DuplicateNamePatterns } from "@/lib/duplicateName";
import { findNewerRevision, openProjectShapesDatabase, PROJECT_SHAPE_RESOURCES_STORE_NAME, PROJECT_SHAPES_STORE_NAME } from "@/lib/projectShapesDb";
import { sessionRaisePolicy } from "@/lib/projectShapesRaisePolicy";
import { LEGACY_PROJECT_SHAPES_MIGRATED_KEY, migrateLegacyProjectShapes, migrateLegacyStorageKeys } from "@/lib/storageMigration";
import { useLanguage } from "@/lib/useLanguage";
import { INPUT_PAUSE_MAX_MS, waitForInputPause, watchUserInput } from "@/lib/inputPause";
import { createLocalId } from "@/lib/localIds";
import type { HistoryProjectRequest } from "@/components/LayerlingEditor";
import {
  horizontalPlacementWorkplane,
  normalizePlacementWorkplane,
  placementWorkplaneFingerprint,
  type PlacementWorkplane,
} from "@/lib/placementWorkplaneFrame";
import { loadRepairing, reportIfProgramLoadError } from "@/lib/programFileRepair";
import { ensureVasePatternMaps, historyNeedsVasePatternMaps, shapesNeedVasePatternMaps, vasePatternMapsReady as areVasePatternMapsReady } from "@/lib/vasePatternMaps";
import { dedupeProjectAssets, dedupeProjectAssetsKeepingBytes } from "@/lib/projectAssets";
import { formatFileSize } from "@/lib/formatFileSize";
import { hydrateProjectShapeState, idleStoredProjectIds, nextProjectRevision, reconcileLoadedProjectShapeCacheEntry, settledProjectSaves, type ImportedMeshResource } from "@/lib/projectShapePersistence";
import { ToolbarHistoryIcon, ToolbarImportIcon } from "@/components/toolbarIcons";
import { readDesignView, readSavedViews, writeDesignView, writeSavedViews } from "@/lib/designView";
import { readSelectionSets, writeSelectionSets } from "@/lib/selectionSets";
import { readCornerRulers, seedStartCornerRuler, writeCornerRulers } from "@/lib/cornerRulerStore";
import { readTape, writeTape } from "@/lib/tapeStore";
import { readDesignDrawingInfo, writeDesignDrawingInfo } from "@/lib/drawingInfo";
import { readPresentationText, storedPresentationText, writePresentationText } from "@/lib/presentationText";
import { DESIGN_DESCRIPTION_MAX_LENGTH, DESIGN_DESCRIPTION_STORAGE_PREFIX, normalizeDesignDescription, readDesignDescription, writeDesignDescription } from "@/lib/designDescription";
import { DesignDescriptionPopover } from "@/components/DesignDescriptionPopover";
import { loadServerDescription, saveServerDescription, sendServerDescription, type ServerDescription } from "@/lib/serverDescription";
import { useFileAccept } from "@/lib/fileAccept";
import { deleteSketchDraft, hasPendingSketchDraftWrites, hasUnstoredSketchDrafts } from "@/lib/sketchDraftStore";
import { dropBackupTarget, forgetExportFile, forgetLylFile, linkedLylFile, lylFileAccessSupported, lylFileStamp, onLylFilesLaunched, pickBackupTarget, pickFilesToImport, rememberLylFile, writeBackupTarget, type LylFileHandle } from "@/lib/lylFileAccess";
import { LYL_CREATED_WITH_VERSION, LYL_MEDIA_TYPE, PICTURE_FILE_ACCEPT } from "@/lib/lylConstants";
import type { RemeshCadBrep } from "@/lib/cadMeshRelief";
import type { LylRestoredProject } from "@/lib/lylProject";
import { closeNewerDesignWarning, newerDesignWarnings, subscribeToNewerDesigns, warnOfNewerDesign } from "@/lib/newerDesignWarning";
import { backupCopiesHere, backupDesignAlreadyThere, backupDifference, backupRenamedOnServer, designsWithoutStoredContent, backupRefillsDesign, backupEntryPaths, backupFileName, backupFolderPaths, manualBackupFileName, backupNamePrefix, backupThumbnailPath, isBackupFileName, SETTINGS_BACKUP_FILE, type BackupDiffersChoice } from "@/lib/projectBackupNames";
import { applySettingsFile, browserSettingsFile } from "@/lib/applySettingsFile";
import { parseSettingsFile, settingsFileText } from "@/lib/settingsFile";
import { CUSTOM_SHAPES_FOLDER } from "@/lib/customShapesServer";
import { DESIGN_BACKUPS_KEY, LAST_FOLDER_BACKUP_KEY, LAST_FULL_BACKUP_KEY, NO_DESIGN_BACKUPS, backupMissingNames, backupNoteState, noteDesignsSeen, readDesignBackups, readLastFolderBackup, readLastFullBackup, rememberFolderBackup, rememberRestoredDesignBackup, rememberZipBackup, syncUnkeptDesignBackups, type DesignBackups } from "@/lib/backupState";
import type { FileBackupsScope } from "@/components/FileBackupsDialog";
import { addFileBackup, allowBackupFolder, backupFolderState, backupFolderSupported, backupFolderWritable, chooseBackupFolder, FILE_BACKUP_SETTINGS_EVENT, FILE_BACKUPS_CHANGED_EVENT, pickBackupFromFolder, readFileBackupSettings, writeFullBackupIntoFolder, type BackupFolderState } from "@/lib/fileBackups";
import { backupUrgency, BACKUP_STORE_LIMIT_BYTES, daysBetween, DEFAULT_FILE_BACKUP_SETTINGS, FILE_BACKUP_SETTINGS_STORAGE_KEY, FULL_BACKUP_INTERVAL_MS, folderBackupStale, fullBackupDue } from "@/lib/fileBackupRules";
import { backupDoneKey, backupShareFile, downloadBackup, pngDataUrl, shareBackupFile, type BackupShareResult, projectThumbnailBlob, projectThumbnailPngBytes, serverCustomShapesBackupEntries, writeServerBackup } from "@/lib/backupDownload";
import { csvSeparator, designListCsv } from "@/lib/designList";
import { shareFileBackupChanges } from "@/lib/fileBackupsAcrossTabs";
import { emptyBackupNotice, joinNotices, restoredShapesNotice, unreadableLibraryName } from "@/lib/backupNotices";
import { shapesForHourlyBackup, useShapesLeftOut } from "@/lib/useShapesLeftOut";
import { customShapesBackupEntries, restoreCustomShapesFromBackup } from "@/lib/myShapes";
import { SHARED_PROJECTS_ENDPOINT } from "@/lib/sharedProjectsEndpoint";
import { createEmbedHostLink, fetchEmbedHostOrigins, type EmbedHost, type EmbedHostLink, type EmbedHostOpenRequest } from "@/lib/embedHost";
import { sendSavedWorkspaceDefaultsToServer, syncWorkspaceDefaultWithServer } from "@/lib/serverWorkspaceDefault";
import { designsToRecover, hiddenCopiesOf, inspectProjectListStorage, isDesignMarkedDeleted, isInlineThumbnail, joinDesignLists, LOST_DESIGNS_RECOVERED_KEY, LOST_DESIGNS_SIDECARS_DUE_KEY, markDesignsDeleted, mergedForStorage, orphanedProjectIds, projectListForLocalStorage, projectListsDiffer, pruneDeletedDesignMarks, readDeletedDesignMarks, sameListBesidesTimes, stampChangedCards, stampChangedFiles, validStoredProjectEntries, withDesignsOfOtherTabs, withStoredThumbnails, writeProjectList } from "@/lib/designListStorage";
import { designStorageValues, removeDesignStorage, takeBackDesignStorage, writeDesignStorageValues } from "@/lib/designStorageCleanup";
import { deleteDesignThumbnail, loadDesignThumbnails, saveDesignThumbnail } from "@/lib/designThumbnailStore";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeSnapGrid, normalizeWorkspaceSettings, readWorkspaceDefault, workplaneSettingsFingerprint } from "@/lib/workplaneSettings";
import type { GridSize, ProjectAsset, ProjectAttachment, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { attachmentsFingerprint } from "@/lib/projectAttachments";
import { DESIGN_SIDES_EVENT, designPartsOf, designSidesOf, joinedSides, sameFiles, sameNotes, serverDesignParts, serverFilesChanged, serverPartsLimitText, sidesContents, sidesUnsent, type DesignSides, type HeldDesignState, type PackedDesignParts, type ServerDesignParts } from "@/lib/serverDesignParts";
import { buildUnsavedRescueCard, createUnsavedRescueTracker, formatUnsavedCopyTime, inactiveOvertakenUnsavedIds, shouldDeferUnsavedTakeover, unsavedContentKey, unsavedCopyName, unsavedStateDiffers, type EditorRescueHold } from "@/lib/unsavedRescue";
import { answerForOpenDesigns, canAskOtherTabs, openInAnotherTab } from "@/lib/serverDesignTabs";
import { useHeightColoursQuestion } from "@/components/HeightColoursQuestion";

type AppView = "dashboard" | "editor";
type ViewMode = "grid" | "list";
type DashboardSection = "home" | "shared";

type DashboardProject = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  shapes: number;
  accent: "cyan" | "green" | "gold" | "red";
  thumbnailUrl?: string | null;
  thumbnailVersion?: number;
  revision?: number;
  workspace?: WorkplaneWorkspaceSettings;
  snapGrid?: GridSize;
  placementElevation?: number;
  placementWorkplane?: PlacementWorkplane;
  sketchPlacementWorkplane?: PlacementWorkplane;
  sharedProject?: { fileName: string; revision: string; path?: string };
  /** The folder of this browser the design is in (#496); none at the top level. */
  folderId?: string | null;
  /** When its name or folder was last changed: of two tabs, the one that did it last is right (#3049). */
  cardAt?: number;
  /** When it was last tied to a server file, to another state of it or to none (lib/designListStorage.ts). */
  sharedAt?: number;
};

type SharedProject = {
  fileName: string;
  /** Folder inside the store, "" at the top. Projects saved before folders existed have none. */
  path?: string;
  name: string;
  updatedAt: number;
  size: number;
  revision: string;
  thumbnailUrl?: string;
  /** The description that came with the file's last save (Discussion #2278). */
  description?: string;
};

/**
 * The search on the start page looks through the name and the description, so words written
 * into a description work as tags: "coaster, drinks" there finds the design by "coaster"
 * (Discussion #2278). `normalizedQuery` is already trimmed and lower case.
 */
/**
 * Whether a drag left a drop target only for something inside it (a card's title, its picture). It is still over the
 * target then and the next dragover marks it again; clearing the mark in between only renders the start page twice
 * more. A browser that gives no relatedTarget clears it as before.
 */
function dragLeftForInside(event: { currentTarget: EventTarget; relatedTarget: EventTarget | null }) {
  const into = event.relatedTarget;
  return into instanceof Node && event.currentTarget instanceof Node && event.currentTarget.contains(into);
}

/**
 * What the start page shows of a card menu's surroundings: the box it scrolls in (not the window), from under the title
 * bar that stays at the top to the bottom of the window (Discussion #2318).
 */
function cardMenuView(menu: HTMLElement) {
  let scroller: HTMLElement | null = menu.parentElement;
  while (scroller && !(/(auto|scroll)/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight)) scroller = scroller.parentElement;
  const box = scroller?.getBoundingClientRect();
  const titleBar = document.querySelector(".dashboard-topbar")?.getBoundingClientRect();
  const top = Math.max(0, box?.top ?? 0, titleBar && titleBar.bottom > 0 ? titleBar.bottom : 0);
  const bottom = Math.min(window.innerHeight, box?.bottom ?? window.innerHeight);
  return { scroller, top, bottom };
}

/**
 * The order of the designs on the start page: by name, by when they were created (Discussion #2278:
 * opening a design moves it up under Recent, this order stays put), or by when they were last used.
 * Designs on a server keep no creation date and go by their last change there.
 */
function sortDesigns<T extends { name: string; updatedAt: number; createdAt?: number }>(designs: T[], mode: string): T[] {
  if (mode === "name") return [...designs].sort((a, b) => compareNames(a.name, b.name));
  if (mode === "created") return [...designs].sort((a, b) => (b.createdAt ?? b.updatedAt) - (a.createdAt ?? a.updatedAt));
  return [...designs].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** The order chosen on the start page, kept in this browser. */
const DASHBOARD_SORT_STORAGE_KEY = "layerling.dashboardSort";
/** Icons or list on the start page, kept in this browser (#2599). */
const DASHBOARD_VIEW_STORAGE_KEY = "layerling.dashboardView";

/** Counts come with the listing, so a confirmation can say what is at stake. */
/** `path` traegt nur ein Suchtreffer: der Ordner, in dem dieser Ordner liegt. */
type SharedFolder = { name: string; path?: string; projects?: number; folders?: number; updatedAt?: number };

/**
 * Was die Suche ueber den ganzen Serverspeicher gefunden hat. `query` steht
 * dabei, damit die Anzeige weiss, ob die Treffer noch zum Suchfeld passen -
 * getippt wird schneller, als geantwortet wird.
 */
type SharedSearchResult = {
  query: string;
  projects: SharedProject[];
  folders: SharedFolder[];
  truncated: boolean;
};

/** The query both endpoints expect: the file, and the folder when there is one. */
function storeQuery(path: string, fileName?: string) {
  const query = new URLSearchParams();
  if (fileName) query.set("fileName", fileName);
  if (path) query.set("path", path);
  return query.toString();
}

/**
 * Ein Entwurf auf dem Server, eindeutig benannt. Der Dateiname allein reicht
 * nicht: In einer Trefferliste stehen Entwuerfe aus mehreren Ordnern
 * nebeneinander, und zwei davon duerfen durchaus gleich heissen.
 */
function sharedProjectKey(project: Pick<SharedProject, "fileName" | "path">) {
  return `${project.path ?? ""}/${project.fileName}`;
}

/** Joins a folder path with a name, without leaving a stray slash at the front. */
/** How long a design must have been open before its opening counts as done (#1157, lib/openingDesignGuard.ts). */
const DESIGN_OPENED_AFTER_MS = 10_000;
/** Opening a .lyl file: read, check, store, place. A large one takes a few seconds; after this the notice says which step it is on (#1639). */
const OPENING_STEPS = 4;
const OPENING_SLOW_NOTICE_MS = 15_000;

function joinStorePath(path: string, name: string) {
  return path ? `${path}/${name}` : name;
}

/** The folder one level up, or "" when already at the top. */
function parentStorePath(path: string) {
  const cut = path.lastIndexOf("/");
  return cut === -1 ? "" : path.slice(0, cut);
}

/**
 * The students' folder a teacher reads on the server (LAYERLING_TEACHERS, Discussion #2536). Only a teacher is shown
 * it, and the server lets nobody write there: a design opened from it becomes a copy in the teacher's own folder.
 */
const STUDENTS_STORE_FOLDER = ".users";

function inStudentsFolder(path: string | undefined) {
  return (path ?? "").split("/")[0] === STUDENTS_STORE_FOLDER;
}

/** Where a new or sent design goes on the server: the open folder, or the teacher's own top folder instead of a student's. */
function writableStorePath(path: string) {
  return inStudentsFolder(path) ? "" : path;
}

/** The name a step of the path is shown under: the students' folder by its word, every other one by its own name. */
function storeFolderLabel(path: string) {
  return path === STUDENTS_STORE_FOLDER ? t("shared.studentsFolder") : path.split("/").slice(-1)[0];
}

type StoredDashboardProject = Partial<DashboardProject> & {
  designShapes?: unknown;
};

type ProjectShapeCacheEntry = {
  revision: number;
  shapes: WorkplaneShape[];
  history: EditorHistoryEntry[];
  historyIndex: number;
  assets: ProjectAsset[];
  /** The files kept with the design (#820). They travel in the stored package, like the assets. */
  attachments: ProjectAttachment[];
};

type ProjectShapeRecord = {
  id: string;
  revision: number;
  lylPackage?: Uint8Array;
  /** The same package under the field name used before the rename. Read, never written. */
  skfPackage?: Uint8Array;
  shapes?: WorkplaneShape[];
  history?: EditorHistoryEntry[];
  historyIndex?: number;
  assets?: ProjectAsset[];
  /** Read from the stored package when a project is loaded; never written to the record itself. */
  attachments?: ProjectAttachment[];
  meshResourceIds?: string[];
  assetResourceIds?: string[];
  updatedAt: number;
};

type ProjectShapeSaveContext = {
  projectName: string;
  createdAt: number;
  workspace: WorkplaneWorkspaceSettings;
  snapGrid: GridSize;
  placementElevation: number;
  placementWorkplane: PlacementWorkplane;
  sketchPlacementWorkplane: PlacementWorkplane;
};

type ProjectShapeResourceRecord =
  | {
      id: string;
      projectId: string;
      resourceId: string;
      kind: "mesh";
      mesh: ImportedMeshResource;
    }
  | {
      id: string;
      projectId: string;
      resourceId: string;
      kind: "asset";
      asset: ProjectAsset;
    };

const PROJECTS_STORAGE_KEY = "layerling.projects";
/** Whether a new design starts in the server folder when there is one (#316). Kept in this browser. */
const NEW_DESIGNS_ON_SERVER_KEY = "layerling.newDesignsOnServer";
/**
 * Where "Back up all" is, noted before each design (#887). When the browser runs out of memory on a large design,
 * Safari reloads the page and the backup never gets to say anything; the start page reads this afterwards and
 * names the design it stopped at. Cleared when the backup ends, either way.
 */
const BACKUP_PROGRESS_KEY = "layerling.backupInProgress";
type BackupProgress = { index: number; total: number; name: string };

function backupDoneNotice(count: number, shapes: number, name: string) {
  const key = backupDoneKey(count, shapes);
  return tPlural(count, key, key, { shapes, name });
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function safeSessionStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function writeBackupProgress(progress: BackupProgress | null) {
  try {
    if (progress) window.localStorage.setItem(BACKUP_PROGRESS_KEY, JSON.stringify(progress));
    else window.localStorage.removeItem(BACKUP_PROGRESS_KEY);
  } catch {
    // Without storage the backup still works; only the note after a reload is missing.
  }
}

/** A backup that was cut off by a reload, read once: the note goes with it. */
function takeInterruptedBackup(): BackupProgress | null {
  try {
    const raw = window.localStorage.getItem(BACKUP_PROGRESS_KEY);
    window.localStorage.removeItem(BACKUP_PROGRESS_KEY);
    const value = raw ? JSON.parse(raw) as Partial<BackupProgress> : null;
    return value && typeof value.name === "string" && typeof value.index === "number" && typeof value.total === "number" ? value as BackupProgress : null;
  } catch {
    return null;
  }
}

/** How long a new design waits for the server's answer before it goes where the start page says. */
const SERVER_ANSWER_WAIT_MS = 8000;

/**
 * The answers the start page waits for before it knows where a new design goes and how it starts: the
 * server's defaults, the first look at its folder and the "Make default" kept in its store. `wait()` holds
 * until each has come, or for SERVER_ANSWER_WAIT_MS at most.
 */
function serverAnswerGate() {
  let defaults = () => {};
  let listing = () => {};
  let settings = () => {};
  const answered = Promise.all([
    new Promise<void>((resolve) => { defaults = resolve; }),
    new Promise<void>((resolve) => { listing = resolve; }),
    new Promise<void>((resolve) => { settings = resolve; }),
  ]);
  const wait = () => Promise.race([answered, new Promise((resolve) => setTimeout(resolve, SERVER_ANSWER_WAIT_MS))]).then(() => undefined);
  return { defaults: () => defaults(), listing: () => listing(), settings: () => settings(), wait };
}
/** So lang darf ein Entwurfsname werden - so lang kuerzt auch das Umbenennen. */
const PROJECT_NAME_LIMIT = 80;
/** Und so lang der Dateiname auf dem Server, ohne Endung: beide Speicher kuerzen dort. */
const SHARED_PROJECT_NAME_LIMIT = 115;
const PROJECT_ACCENTS: DashboardProject["accent"][] = ["cyan", "green", "gold", "red"];
const STATIC_EXPORT_BUILD = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";
const EDITOR_SKELETON_MIN_DURATION_MS = 320;

/**
 * The editor - three.js, CSG, the CAD tooling and the text typefaces - is its
 * own chunk, so the dashboard does not download and parse it before it can
 * show a single project card. The typefaces are awaited with it because text
 * geometry is built synchronously inside the editor. A failed attempt is
 * dropped so the next one fetches again.
 */
let editorModulePromise: Promise<typeof import("@/components/LayerlingEditor")> | null = null;

function loadEditorModule() {
  // Fonts of one's own kept in this browser come along; without them the built-in ones still work.
  editorModulePromise ??= Promise.all([
    import("@/components/LayerlingEditor"),
    // The start page has only its own sentences.
    loadAllSentences(),
    // The editor reports its designs to the start page, which stores them by the history's rules.
    loadEditorHistory(),
    // The typefaces' loaders come with the editor too: the start page draws no text of its own.
    import("@/lib/textFonts").then(({ loadTextFonts }) => loadTextFonts()),
    import("@/lib/customFontStore").then(({ loadStoredCustomFonts }) => loadStoredCustomFonts()),
    // The 2D kernel builds the wider layers of a name tag and every text fill (#215); drawn before
    // it is there, such a text stands as plain letters for a moment. It comes with the editor
    // (0.6 MB, kept by the browser); should it fail, the editor opens and texts ask for it again.
    import("@/lib/editorMeshCore").then((core) => core.getManifoldRuntime()).catch(() => undefined),
  ])
    .then(([editorModule]) => editorModule)
    .catch((error) => {
      editorModulePromise = null;
      throw error;
    });
  return editorModulePromise;
}

const LayerlingEditor = reloadableComponent<NonNullable<ComponentProps<(typeof import("@/components/LayerlingEditor"))["LayerlingEditor"]>>>(
  () => loadEditorModule().then((editorModule) => editorModule.LayerlingEditor),
  (load) => dynamic(load, { ssr: false, loading: () => <EditorLoadingSkeleton /> }),
);
const knownProjectResourceKeys = new Map<string, Set<string>>();

/**
 * One date formatter per language and style: making one is far dearer than using it, and the start page dates
 * every card at each render (400 cards in Node: 39 ms with a new one each time, 0.8 ms kept, measured).
 */
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
function localTimeZoneKey() {
  const now = new Date();
  const year = now.getFullYear();
  return `${new Date(year, 0, 1).getTimezoneOffset()}|${new Date(year, 6, 1).getTimezoneOffset()}|${now.getTimezoneOffset()}`;
}
function dateFormatter(language: Language, style: "day" | "dayTime" | "dayTimeYear") {
  const key = `${language}|${style}|${localTimeZoneKey()}`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    if (dateFormatters.size > 64) dateFormatters.clear();
    formatter = new Intl.DateTimeFormat(numberLocale(language), style === "day"
      ? { month: "short", day: "numeric" }
      : { year: style === "dayTimeYear" ? "numeric" : undefined, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    dateFormatters.set(key, formatter);
  }
  return formatter;
}

function formatUpdated(timestamp: number, language: Language) {
  if (!Number.isFinite(timestamp)) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  const nowMs = Date.now();
  const age = nowMs - timestamp;
  if (age >= -60_000 && age < 60_000) return t("dashboard.justNow");
  if (age >= 60_000 && age < 3_600_000) return t("dashboard.minutesAgo", { count: Math.max(1, Math.round(age / 60_000)) });
  const now = new Date(nowMs);
  if (age >= 0 && age < 86_400_000 && date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) {
    return t("dashboard.today");
  }
  return dateFormatter(language, "day").format(date);
}

/** The last backup's time for the notice over the designs: day and clock, the year only when it is another one. */
function formatBackupTime(timestamp: number, language: Language) {
  if (!Number.isFinite(timestamp)) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return dateFormatter(language, sameYear ? "dayTime" : "dayTimeYear").format(date);
}

/** A backup's ZIP code (projectBackup.ts with fflate): loaded when a backup is made or opened, not with the start page. */
const loadBackupZip = () => loadRepairing(() => import("@/lib/projectBackup"));

let editorHistoryLoading: Promise<typeof import("@/lib/editorHistory")> | null = null;
let editorHistoryLoaded: typeof import("@/lib/editorHistory") | null = null;

/**
 * The history's rules bring every shape's along (its form as stored, the limits of its settings): some 2 MB of code
 * the start page does not need to show its cards. They load behind it and are awaited where a design is read,
 * restored or compared. A copy damaged on this computer is replaced (Issue #3036): it stopped the opening before the editor,
 * whose own loading replaces its files, was there to do so.
 */
function loadEditorHistory() {
  editorHistoryLoading ??= loadRepairing(() => import("@/lib/editorHistory")).then(
    (mod) => {
      editorHistoryLoaded = mod;
      return mod;
    },
    (error) => {
      editorHistoryLoading = null;
      throw error;
    },
  );
  return editorHistoryLoading;
}

/** An empty design's entry, as the history's rules give it for no shapes (editorHistoryEntry; tested to be the same). */
function emptyProjectShapeCacheEntry(revision: number, assets: ProjectAsset[] = [], attachments: ProjectAttachment[] = []): ProjectShapeCacheEntry {
  const shapes: WorkplaneShape[] = [];
  return { revision, shapes, history: [{ shapes, selectedIds: [], ...signatureFromSerialized("[]") }], historyIndex: 0, assets: dedupeProjectAssets(assets), attachments };
}

function projectShapeCacheEntry(
  revision: number,
  shapes: WorkplaneShape[],
  history?: EditorHistoryEntry[],
  historyIndex?: number,
  assets: ProjectAsset[] = [],
  attachments: ProjectAttachment[] = [],
): ProjectShapeCacheEntry {
  const lib = editorHistoryLoaded;
  if (!lib) {
    // A new design is made at a click, before the rules may be there: its one step holds nothing to bring into form.
    if (shapes.length === 0 && !(Array.isArray(history) && history.length > 0)) return emptyProjectShapeCacheEntry(revision, assets, attachments);
    throw new Error("The history rules are not loaded.");
  }
  const hydrated = lib.hydrateEditorHistoryState(shapes, history, historyIndex, "unlimited", notesForHistoryIndex(history, historyIndex));
  return {
    revision,
    shapes: hydrated.entries[hydrated.index]?.shapes ?? shapes,
    history: hydrated.entries,
    historyIndex: hydrated.index,
    assets: dedupeProjectAssetsKeepingBytes(assets),
    attachments,
  };
}

/**
 * What a version of a design holds - bodies, notes and attached files; saving, opening and restoring change its times,
 * not this. The files count as the server save counts them: a backup with other files is not the same design
 * (Antigravity round 30).
 */
function designContentFingerprint(entry: { shapes: WorkplaneShape[]; history?: ProjectShapeCacheEntry["history"]; historyIndex?: number; attachments?: readonly ProjectAttachment[] }) {
  const hydrated = projectShapeCacheEntry(0, entry.shapes, entry.history, entry.historyIndex);
  if (!editorHistoryLoaded) throw new Error("The history rules are not loaded.");
  return editorHistoryLoaded.projectSceneFingerprint(hydrated.shapes, notesForHistoryIndex(hydrated.history, hydrated.historyIndex)) + attachmentsFingerprint(entry.attachments ?? []);
}

/** The fingerprint of the bodies as the editor works it out (lib/serverDesignParts.ts). Once the history rules are there. */
function bodiesFingerprint(shapes: WorkplaneShape[]) {
  if (!editorHistoryLoaded) throw new Error("The history rules are not loaded.");
  return editorHistoryLoaded.projectShapesFingerprint(editorHistoryLoaded.canonicalShapeList(shapes));
}
function heldDesignState({ shapes, history, historyIndex, assets, attachments }: ProjectShapeCacheEntry): HeldDesignState {
  return { shapes, history, historyIndex, assets, attachments, bodies: bodiesFingerprint(shapes) };
}

// Windows that open on a click come when they are first opened, not with the start page: the settings alone
// brought the workspace settings' window with every shape's defaults, the colour picker and the kernel's types.
// One whose file is lost on the way is asked for again, and says so when that fails too; the start page stays.
const StartPageSettings = lazyPanel(() => import("@/components/StartPageSettings").then((mod) => mod.StartPageSettings));
const FileBackupsDialog = lazyPanel(() => import("@/components/FileBackupsDialog").then((mod) => mod.FileBackupsDialog));
const BackupDiffersDialog = lazyPanel(() => import("@/components/BackupDiffersDialog").then((mod) => mod.BackupDiffersDialog), undefined, ({ onAnswer }) => onAnswer("skip"));
const BackupLostDialog = lazyPanel(() => import("@/components/BackupLostDialog").then((mod) => mod.BackupLostDialog), undefined, ({ onAnswer }) => onAnswer(false));
const DesignDetailsDialog = lazyPanel(() => import("@/components/DesignDetailsDialog").then((mod) => mod.DesignDetailsDialog));
const NewerDesignDialog = lazyPanel(() => import("@/components/NewerDesignDialog").then((mod) => mod.NewerDesignDialog));

/** Coarsening over-fine CAD meshes of a design that is opened: only asked for where a design is read from a file. */
async function relieveOverFineCadMeshes<T extends { shapes: WorkplaneShape[]; history?: EditorHistoryEntry[] }>(project: T, remesh: RemeshCadBrep) {
  return (await loadRepairing(() => import("@/lib/cadMeshRelief"))).relieveOverFineCadMeshes(project, remesh);
}

let lylProjectModulePromise: Promise<typeof import("@/lib/lylProject")> | null = null;
let lylProjectModuleLoaded: typeof import("@/lib/lylProject") | null = null;

function loadLylProject() {
  lylProjectModulePromise ??= Promise.all([loadRepairing(() => import("@/lib/lylProject")), loadEditorHistory()]).then(
    ([mod]) => {
      lylProjectModuleLoaded = mod;
      return mod;
    },
    (error) => {
      lylProjectModulePromise = null;
      throw error;
    },
  );
  return lylProjectModulePromise;
}

/**
 * Keeps the stored version of a design among its earlier versions before a restore replaces it, whatever the settings
 * say about states while working. False when it could not be kept; the design is then not replaced. `unsaved` as in
 * `projectPackageBytes`.
 */
async function keepBeforeReplacing(project: DashboardProject, unsaved?: ProjectShapeCacheEntry) {
  try {
    if (!unsaved && !(await loadProjectPackage(project.id))) return false;
    const { bytes } = await projectPackageBytes(project, unsaved);
    // One larger than this goes into a backup folder only, never into the browser.
    if (bytes.byteLength > BACKUP_STORE_LIMIT_BYTES / 2) return false;
    await addFileBackup({ kind: "snapshot", bytes, projectId: project.id, projectName: project.name });
    return true;
  } catch {
    return false;
  }
}

function projectShapeCacheEntryFromEditor(
  revision: number,
  shapes: WorkplaneShape[],
  history: EditorHistoryEntry[],
  historyIndex: number,
  assets: ProjectAsset[],
  attachments: ProjectAttachment[],
): ProjectShapeCacheEntry {
  if (history.length === 0) {
    return projectShapeCacheEntry(revision, shapes, history, historyIndex, assets, attachments);
  }
  return {
    revision,
    shapes,
    history,
    historyIndex: Math.min(Math.max(0, historyIndex), history.length - 1),
    assets: dedupeProjectAssetsKeepingBytes(assets),
    attachments,
  };
}

function projectShapeSaveContext(project: Pick<DashboardProject, "name" | "createdAt" | "workspace" | "snapGrid" | "placementElevation" | "placementWorkplane" | "sketchPlacementWorkplane">): ProjectShapeSaveContext {
  const placementElevation = Number.isFinite(project.placementElevation) ? project.placementElevation ?? 0 : 0;
  return {
    projectName: project.name,
    createdAt: project.createdAt,
    workspace: normalizeWorkspaceSettings(project.workspace),
    snapGrid: normalizeSnapGrid(project.snapGrid),
    placementElevation,
    placementWorkplane: normalizePlacementWorkplane(project.placementWorkplane, placementElevation),
    sketchPlacementWorkplane: normalizePlacementWorkplane(project.sketchPlacementWorkplane),
  };
}

function safeIndexedDb(): IDBFactory | null {
  try {
    return typeof window !== "undefined" ? (window.indexedDB ?? null) : null;
  } catch {
    return null;
  }
}

function openProjectShapesConnection() {
  const idb = safeIndexedDb();
  if (!idb) {
    return Promise.reject<IDBDatabase>(new Error("Project shape storage is unavailable"));
  }
  // A storage that can still be raised asks the other tabs in the background; until the answer is in, it is used as it stands.
  return openProjectShapesDatabase(idb, sessionRaisePolicy());
}

/**
 * The projects written before the rename live in a database of the old name.
 * They are carried over once per session, before the first read, so nobody
 * meets an empty dashboard.
 */
let projectShapesMigration: Promise<unknown> | null = null;

async function openProjectShapesDb() {
  const idb = safeIndexedDb();
  if (idb) {
    let migratedBefore = false;
    try {
      migratedBefore = window.localStorage.getItem(LEGACY_PROJECT_SHAPES_MIGRATED_KEY) !== null;
    } catch {
      // Without localStorage, fall back to running once per session.
    }
    if (!migratedBefore) {
      projectShapesMigration ??= migrateLegacyProjectShapes(idb, openProjectShapesConnection, [
        PROJECT_SHAPES_STORE_NAME,
        PROJECT_SHAPE_RESOURCES_STORE_NAME,
      ]).then(() => {
        try {
          window.localStorage.setItem(LEGACY_PROJECT_SHAPES_MIGRATED_KEY, String(Date.now()));
        } catch {
          // Ignore storage write refusal.
        }
      }).catch(() => undefined);
      await projectShapesMigration;
    }
  }
  return openProjectShapesConnection();
}

function projectResourceKey(kind: ProjectShapeResourceRecord["kind"], resourceId: string) {
  return `${kind}:${resourceId}`;
}

function projectResourceRecordId(projectId: string, kind: ProjectShapeResourceRecord["kind"], resourceId: string) {
  return `${projectId}:${projectResourceKey(kind, resourceId)}`;
}

/** The kernel's worker is only loaded for a design that has a body to mesh lighter (lib/cadMeshRelief.ts). */
const remeshCadBrepLater: RemeshCadBrep = (brep, deflection, capped) => loadRepairing(() => import("@/lib/editorSketchCad")).then(({ remeshCadBrep }) => remeshCadBrep(brep, deflection, capped));

/** A read that fails closes the database it came through: a connection left open blocks the next upgrade of it. */
function closingOnFailure<T>(database: IDBDatabase, pending: Promise<T>) {
  return pending.catch((error: unknown) => {
    database.close();
    throw error;
  });
}

async function readStoredProjectPackage(projectId: string): Promise<ArrayBuffer | Uint8Array | null> {
  const database = await openProjectShapesDb();
  const record = await closingOnFailure(database, new Promise<ProjectShapeRecord | null>((resolve, reject) => {
    const transaction = database.transaction(PROJECT_SHAPES_STORE_NAME, "readonly");
    const request = transaction.objectStore(PROJECT_SHAPES_STORE_NAME).get(projectId);
    request.onerror = () => reject(request.error ?? new Error("Could not load project shapes"));
    request.onsuccess = () => resolve((request.result as ProjectShapeRecord | undefined) ?? null);
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not load project shapes"));
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not load project shapes"));
  }));
  database.close();
  return record?.lylPackage ?? record?.skfPackage ?? null;
}

async function loadProjectShapes(projectId: string, options: { currentStateOnly?: boolean; inPassing?: boolean } = {}) {
  const database = await openProjectShapesDb();
  const record = await closingOnFailure(database, new Promise<ProjectShapeRecord | null>((resolve, reject) => {
    const transaction = database.transaction(PROJECT_SHAPES_STORE_NAME, "readonly");
    const request = transaction.objectStore(PROJECT_SHAPES_STORE_NAME).get(projectId);
    request.onerror = () => reject(request.error ?? new Error("Could not load project shapes"));
    request.onsuccess = () => resolve((request.result as ProjectShapeRecord | undefined) ?? null);
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not load project shapes"));
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not load project shapes"));
  }));
  if (!record) {
    database.close();
    return null;
  }
  const storedPackage = record.lylPackage ?? record.skfPackage;
  if (storedPackage) {
    database.close();
    const { importLylProject } = await loadLylProject();
    const { project: restored, relieved } = await relieveOverFineCadMeshes(await importLylProject(storedPackage, options), remeshCadBrepLater);
    return {
      ...record,
      shapes: restored.shapes,
      history: restored.history,
      historyIndex: restored.historyIndex,
      assets: restored.assets,
      attachments: restored.attachments,
      // Bodies meshed lighter than they were stored (Discussion #1042): the design is saved so again.
      relievedMeshes: relieved,
      savedWithNewerVersion: restored.savedWithNewerVersion,
    };
  }

  const meshResourceIds = record.meshResourceIds ?? [];
  const assetResourceIds = record.assetResourceIds ?? [];
  if (meshResourceIds.length === 0 && assetResourceIds.length === 0) {
    database.close();
    return {
      ...record,
      shapes: record.shapes ?? [],
    };
  }

  const resourceRecords = await closingOnFailure(database, new Promise<ProjectShapeResourceRecord[]>((resolve, reject) => {
    const transaction = database.transaction(PROJECT_SHAPE_RESOURCES_STORE_NAME, "readonly");
    const store = transaction.objectStore(PROJECT_SHAPE_RESOURCES_STORE_NAME);
    const records: ProjectShapeResourceRecord[] = [];
    const requests = [
      ...meshResourceIds.map((resourceId) => store.get(projectResourceRecordId(projectId, "mesh", resourceId))),
      ...assetResourceIds.map((resourceId) => store.get(projectResourceRecordId(projectId, "asset", resourceId))),
    ];
    requests.forEach((request) => {
      request.onsuccess = () => {
        if (request.result) records.push(request.result as ProjectShapeResourceRecord);
      };
      request.onerror = () => {
        transaction.abort();
      };
    });
    transaction.oncomplete = () => resolve(records);
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not load project shape resources"));
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not load project shape resources"));
  }));
  database.close();

  const meshResources = new Map<string, ImportedMeshResource>();
  const assets: ProjectAsset[] = [];
  resourceRecords.forEach((resource) => {
    if (resource.kind === "mesh") meshResources.set(resource.resourceId, resource.mesh);
    else assets.push(resource.asset);
  });
  if (meshResources.size !== meshResourceIds.length || assets.length !== assetResourceIds.length) {
    throw new Error("Project shape resources are incomplete");
  }
  knownProjectResourceKeys.set(projectId, new Set([
    ...meshResourceIds.map((resourceId) => projectResourceKey("mesh", resourceId)),
    ...assetResourceIds.map((resourceId) => projectResourceKey("asset", resourceId)),
  ]));
  const hydrated = hydrateProjectShapeState(record.shapes ?? [], record.history, meshResources);
  return {
    ...record,
    shapes: hydrated.shapes,
    history: hydrated.history,
    assets,
  };
}

/**
 * What the browser keeps beside a design (saved views, named selections, drawing fields, presentation text, description, framing square,
 * tape measure), taken from a file that replaces what is here: one it does not have goes, rather than an older value
 * of this browser being packed with the design. The view is left to the caller: a working copy keeps its own.
 */
function writeReplacedSidecars(projectId: string, restored: LylRestoredProject) {
  writeSavedViews(projectId, restored.savedViews ?? null);
  writeSelectionSets(projectId, restored.selectionSets ?? null);
  writeDesignDrawingInfo(projectId, restored.drawingInfo ?? null);
  writePresentationText(projectId, restored.presentationText ?? null);
  writeDesignDescription(projectId, restored.description ?? "");
  writeCornerRulers(projectId, restored.cornerRulers ?? null);
  writeTape(projectId, restored.tapeMeasurements ?? null);
}

const DESIGN_SIDECAR_PREFIXES = [
  "layerling.designView.",
  "layerling.savedViews.",
  "layerling.selectionSets.",
  "layerling.cornerRulers.",
  "layerling.tapeMeasurements.",
  "layerling.drawingInfo.",
  "layerling.designDescription.",
  "layerling.presentationText.",
] as const;

/**
 * Whether localStorage still holds any sidecar for this design. Every IndexedDB package was packed from localStorage,
 * so any present key proves localStorage was not wiped for this design and absent keys were cleared by the user.
 */
function hasAnyDesignSidecar(projectId: string): boolean {
  try {
    return DESIGN_SIDECAR_PREFIXES.some((prefix) => window.localStorage.getItem(prefix + projectId) !== null);
  } catch {
    return true;
  }
}

type RecoveredSidecars = Pick<
  LylRestoredProject,
  "view" | "savedViews" | "selectionSets" | "drawingInfo" | "presentationText" | "description" | "cornerRulers" | "tapeMeasurements"
>;

/**
 * Restores what the browser keeps beside a design from its stored package only when localStorage genuinely lost it
 * (none of the 8 sidecar keys exist). Never overwrites newer state or brings back sidecars the user cleared.
 */
function writeRecoveredSidecars(projectId: string, restored: RecoveredSidecars) {
  if (hasAnyDesignSidecar(projectId)) return;
  if (restored.view) writeDesignView(projectId, restored.view);
  if (restored.savedViews) writeSavedViews(projectId, restored.savedViews);
  if (restored.selectionSets) writeSelectionSets(projectId, restored.selectionSets);
  if (restored.drawingInfo) writeDesignDrawingInfo(projectId, restored.drawingInfo);
  if (restored.presentationText) writePresentationText(projectId, restored.presentationText);
  if (restored.description) writeDesignDescription(projectId, restored.description);
  if (restored.cornerRulers) writeCornerRulers(projectId, restored.cornerRulers);
  if (restored.tapeMeasurements) writeTape(projectId, restored.tapeMeasurements);
}

/** What a design has beside its scene here (lib/serverDesignParts.ts). */
function sidesHere(project: DashboardProject): DesignSides {
  return designSidesOf({
    ...project,
    tapeMeasurements: readTape(project.id),
    cornerRulers: readCornerRulers(project.id),
    drawingInfo: readDesignDrawingInfo(project.id),
    presentationText: readPresentationText(project.id),
  });
}

/** What the browser keeps beside a design, given to a copy of it. Before its first save, which packs them with it. */
function copyDesignSidecars(sourceId: string, copyId: string) {
  // The bodies keep their ids in the copy, so the measurements of the tape measure fit it as they did the original (#881).
  // So do the named selections, the saved views and the framing square.
  writeTape(copyId, readTape(sourceId));
  writeDesignView(copyId, readDesignView(sourceId));
  writeSavedViews(copyId, readSavedViews(sourceId));
  writeSelectionSets(copyId, readSelectionSets(sourceId));
  writeCornerRulers(copyId, readCornerRulers(sourceId));
  // The drawing number and revision go with it, to be changed for the copy's own drawings.
  writeDesignDrawingInfo(copyId, readDesignDrawingInfo(sourceId));
  writePresentationText(copyId, readPresentationText(sourceId));
  writeDesignDescription(copyId, readDesignDescription(sourceId));
}

/** A design's state packed as a .lyl, as the browser keeps it. */
async function packProjectEntry(
  projectId: string,
  entry: Pick<ProjectShapeCacheEntry, "revision" | "shapes" | "assets" | "attachments">,
  context: ProjectShapeSaveContext,
  history: ProjectShapeCacheEntry["history"],
  historyIndex: number,
) {
  const { exportLylProject } = await loadLylProject();
  return exportLylProject({
    projectId,
    projectName: context.projectName,
    createdAt: context.createdAt,
    modifiedAt: entry.revision,
    shapes: entry.shapes,
    notes: notesForHistoryIndex(history, historyIndex),
    history,
    historyIndex,
    assets: entry.assets,
    attachments: entry.attachments,
    workspace: context.workspace,
    snapGrid: context.snapGrid,
    placementElevation: context.placementElevation,
    placementWorkplane: context.placementWorkplane,
    sketchPlacementWorkplane: context.sketchPlacementWorkplane,
    compressionLevel: 1,
  });
}

/**
 * The .lyl bytes of a project: the stored package, or one packed from a record of the older kind. `missing` says that
 * the browser holds nothing for the design, so the bytes are an empty design under its name and settings: a backup
 * says so instead of carrying it along unnoticed (#1638). `unsaved`: the newest state, where the browser did not store it
 * and only this page has it (`unsavedEntryOf`); the stored package is older then.
 */
async function projectPackageBytes(project: DashboardProject, unsaved?: ProjectShapeCacheEntry): Promise<{ bytes: Uint8Array; missing: boolean }> {
  if (unsaved) {
    let bytes: Uint8Array | null = null;
    await saveWithLessHistoryIfNeeded(
      unsaved.history,
      unsaved.historyIndex,
      (history, historyIndex) => packProjectEntry(project.id, unsaved, projectShapeSaveContext(project), history, historyIndex),
      async (packed) => { bytes = packed; },
    );
    return { bytes: bytes!, missing: false };
  }
  const storedRecord = await loadProjectShapeRecord(project.id);
  const rawStored = storedRecord?.lylPackage ?? storedRecord?.skfPackage ?? null;
  const stored = rawStored && !(rawStored instanceof Uint8Array) ? new Uint8Array(rawStored) : rawStored;
  // Under the card's name: a rename on the start page leaves the old one in the saved package (#689).
  // The description written on the start page goes in the same way (Discussion #2278).
  if (stored) {
    const { withLylProjectName } = await loadLylProject();
    // So does what was changed beside the bodies since: measurements, the title block, the plates. Where a large design
    // cannot be packed anew for that, it goes without. When IndexedDB holds a newer revision (saved by another tab),
    // do not overwrite its workspace/snapGrid with a stale card's settings.
    const description = readDesignDescription(project.id);
    const cardFresh = (storedRecord?.revision ?? 0) <= Math.max(project.revision ?? 0, project.updatedAt ?? 0);
    const beside = {
      projectId: project.id,
      workspace: cardFresh ? project.workspace : undefined,
      snapGrid: cardFresh ? project.snapGrid : undefined,
    };
    const bytes = await withLylProjectName(stored, project.name, description, beside).catch(() => withLylProjectName(stored, project.name, description));
    return { bytes, missing: false };
  }
  // A record written before designs were kept as packages has its shapes beside it; packing nothing lost them.
  const record = await loadProjectShapes(project.id);
  await loadEditorHistory();
  const entry = projectShapeCacheEntry(project.updatedAt, record?.shapes ?? [], record?.history, record?.historyIndex, record?.assets, record?.attachments);
  const bytes = await packProjectEntry(project.id, entry, projectShapeSaveContext(project), entry.history, entry.historyIndex);
  return { bytes, missing: !record };
}

/**
 * The designs whose card counts shapes while this browser holds nothing for them (#2411): a backup would keep them
 * empty. Read from the keys only, so it is quick enough to ask before the save dialog. A database that cannot be read
 * names none; the backup itself still notes them.
 */
async function designsWithoutContent(designs: DashboardProject[]): Promise<DashboardProject[]> {
  if (!designs.some((project) => project.shapes > 0)) return [];
  return designsWithoutStoredContent(designs, await storedProjectShapeIds().catch(() => designs.map((project) => project.id)));
}

/** Die beiden Muster, aus denen der Name einer Kopie entsteht. */
function duplicateNamePatterns(): DuplicateNamePatterns {
  return { copy: t("dashboard.copyOf"), numbered: t("dashboard.copyOfNumbered") };
}

/**
 * Das Kartenbild als Datenadresse, egal wie es abgelegt ist: im statischen
 * Export steht es schon so da, sonst liegt es hinter einer Adresse und wird
 * dafuer einmal geholt. So bekommt eine Kopie ihr eigenes Bild, statt auf das
 * des Originals zu zeigen - das mit dem Original verschwaende.
 */
async function projectThumbnailDataUrl(thumbnailUrl: string | null | undefined): Promise<string | null> {
  if (!thumbnailUrl) return null;
  if (thumbnailUrl.startsWith("data:")) return thumbnailUrl;
  const blob = await projectThumbnailBlob(thumbnailUrl);
  if (!blob) return null;
  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

/**
 * The finished .lyl package of a project, straight out of the browser's own
 * storage. The editor writes it there on every change, so nothing has to be
 * exported again just to hand the project to the server.
 */
async function loadProjectPackage(projectId: string): Promise<Uint8Array | null> {
  const database = await openProjectShapesDb();
  const record = await closingOnFailure(database, new Promise<ProjectShapeRecord | null>((resolve, reject) => {
    const transaction = database.transaction(PROJECT_SHAPES_STORE_NAME, "readonly");
    const request = transaction.objectStore(PROJECT_SHAPES_STORE_NAME).get(projectId);
    request.onerror = () => reject(request.error ?? new Error("Could not load project shapes"));
    request.onsuccess = () => resolve((request.result as ProjectShapeRecord | undefined) ?? null);
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not load project shapes"));
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not load project shapes"));
  }));
  database.close();
  const stored = record?.lylPackage ?? record?.skfPackage ?? null;
  // The database hands over bytes of the page's own: a copy of them only took their size once more.
  return stored && !(stored instanceof Uint8Array) ? new Uint8Array(stored) : stored;
}

/** What a save did besides saving: the stored copy keeps a part of the history only, because the whole one was too big (#475). */
/** `skipped`: not written, because a newer state of the same design was already waiting to be saved. */
/** `overtaken`: refused at first, and once there was room another tab had stored a newer state: that one stands there, this one does not. */
type ProjectShapesSaveResult = { historyTrimmed?: { kept: number; total: number }; skipped?: true; overtaken?: true; overtakenInFlight?: true };

async function saveProjectShapes(
  projectId: string,
  entry: ProjectShapeCacheEntry,
  context: ProjectShapeSaveContext,
  options?: { superseded?: () => boolean; deleted?: () => boolean; retryQuota?: boolean; onQuotaRetryFailed?: () => void; guardRevision?: number },
): Promise<ProjectShapesSaveResult> {
  // Too big with the whole history, out of memory packing it (#1652), or refused by the browser (#1728): the newest
  // steps that fit are kept, so the design is saved all the same.
  const superseded = options?.superseded;
  const deleted = options?.deleted;
  let refused = false;
  let overtakenInTx = false;
  const write = async (bytes: Uint8Array) => {
    try {
      const outcome = await writeProjectPackage(projectId, entry.revision, bytes, deleted, options?.guardRevision);
      if (outcome === "overtaken") overtakenInTx = true;
    } catch (error: unknown) {
      refused = true;
      throw error;
    }
  };
  const saved: ProjectShapesSaveResult = await saveWithLessHistoryIfNeeded(
    entry.history,
    entry.historyIndex,
    (history, historyIndex) => packProjectEntry(projectId, entry, context, history, historyIndex),
    options?.retryQuota === false
      ? write
      : retryQuotaWrite(
          write,
          superseded ?? (() => false),
          reportBugReportError,
          options?.onQuotaRetryFailed ? { onRetryFailed: options.onQuotaRetryFailed } : undefined,
        ),
    superseded,
  );
  if (overtakenInTx && !saved.skipped && (options?.guardRevision !== undefined || refused)) {
    return { ...saved, overtaken: true, overtakenInFlight: true };
  }
  return refused && !saved.skipped && await newerProjectShapesStored(projectId, entry.revision).catch(() => false)
    ? { ...saved, overtaken: true, overtakenInFlight: true }
    : saved;
}

/** Whether the browser's storage holds a newer state of the design than this one. */
async function newerProjectShapesStored(projectId: string, revision: number): Promise<boolean> {
  const database = await openProjectShapesDb();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const transaction = database.transaction(PROJECT_SHAPES_STORE_NAME, "readonly");
      const failed = () => reject(transaction.error ?? new Error("Could not load project shapes"));
      findNewerRevision(transaction.objectStore(PROJECT_SHAPES_STORE_NAME), projectId, revision, resolve, failed);
      transaction.onerror = failed;
      transaction.onabort = failed;
    });
  } finally {
    database.close();
  }
}

/** Designs whose shapes this tab has seen in the browser: when they are gone from there, the design was deleted. */
const seenStoredDesigns = new Set<string>();

async function writeProjectPackage(
  projectId: string,
  revision: number,
  lylPackage: Awaited<ReturnType<typeof import("@/lib/lylProject").exportLylProject>>,
  deleted?: () => boolean,
  guardRevision?: number,
): Promise<"wrote" | "overtaken" | "deleted"> {
  const isDeleted = () => Boolean(deleted?.()) || isDesignDeleted(undefined, readDeletedDesignMarks())(projectId);
  if (isDeleted()) return "deleted";
  const checkRevision = guardRevision !== undefined ? Math.min(revision, guardRevision) : revision;
  const database = await openProjectShapesDb();
  let outcome: "wrote" | "overtaken" | "deleted" = "deleted";
  // A transaction the browser refuses outright throws: the database is closed then as well (Antigravity, 04.12.2026).
  return closingOnFailure(database, new Promise<"wrote" | "overtaken" | "deleted">((resolve, reject) => {
    const transaction = database.transaction(PROJECT_SHAPES_STORE_NAME, "readwrite");
    const store = transaction.objectStore(PROJECT_SHAPES_STORE_NAME);
    findNewerRevision(store, projectId, checkRevision, (newer) => {
      if (isDeleted()) {
        outcome = "deleted";
        return;
      }
      if (newer) {
        outcome = "overtaken";
        return;
      }
      outcome = "wrote";
      store.put({
        id: projectId,
        revision,
        lylPackage,
        updatedAt: Date.now(),
      } satisfies ProjectShapeRecord);
    }, () => {
      transaction.abort();
    });
    transaction.oncomplete = () => {
      if (outcome === "wrote") seenStoredDesigns.add(projectId);
      database.close();
      resolve(outcome);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not save project shapes"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not save project shapes"));
    };
  }));
}

/** The newest revision of each project that the editor has asked to be saved. */
const newestRequestedRevision = new Map<string, number>();
/** Wakers for saves waiting on an input pause or idle slot: superseded or urgent flushes wake them at once. */
const waitingProjectSaveFlushes = new Map<string, Set<() => void>>();

/** Since when a project has a change that is not written yet: each newer change starts its wait anew, and without it work without a pause would put the save off for ever. */
const projectUnsavedSince = new Map<string, number>();

function wakeWaitingProjectSaves(projectId: string) {
  const waiters = waitingProjectSaveFlushes.get(projectId);
  if (!waiters) return;
  [...waiters].forEach((wake) => wake());
}

function saveProjectShapesWhenIdle(
  projectId: string,
  entry: ProjectShapeCacheEntry,
  context: ProjectShapeSaveContext,
  immediate = false,
  retryQuota = true,
  deleted?: () => boolean,
  guardRevision?: number,
): Promise<ProjectShapesSaveResult | void> {
  // Saves of one project run one after another. Each change queues one, so a
  // run of quick changes would otherwise be written once per change, and a
  // dense design takes over a second to write. An older state whose newer one
  // is already waiting is skipped: the newer save holds everything it has.
  const isDeleted = () => Boolean(deleted?.());
  const superseded = () => (newestRequestedRevision.get(projectId) ?? 0) > entry.revision || isDeleted();
  return new Promise<ProjectShapesSaveResult | void>((resolve, reject) => {
    const written = () => projectUnsavedSince.delete(projectId);
    const save = () => {
      if (superseded()) {
        resolve({ skipped: true });
        return;
      }
      // Past the longest wait it is written whatever comes in while it is packed, or a dense design worked on without a
      // pause would be packed over and over and never kept.
      const overdue = performance.now() - (projectUnsavedSince.get(projectId) ?? Number.POSITIVE_INFINITY) >= INPUT_PAUSE_MAX_MS;
      const saveOptions = {
        ...(overdue ? {} : { superseded }),
        ...(deleted ? { deleted: isDeleted } : {}),
        retryQuota,
        ...(guardRevision !== undefined ? { guardRevision } : {}),
      };
      void saveProjectShapes(projectId, entry, context, saveOptions).then((result) => {
        if (!result?.skipped) written();
        resolve(result);
      }, (error) => {
        if (superseded()) {
          resolve({ skipped: true });
          return;
        }
        written();
        reject(error);
      });
    };
    if (superseded()) {
      resolve({ skipped: true });
      return;
    }
    // A hidden window or an explicit exit flush may be frozen or unloaded before it is ever idle again.
    if (immediate || typeof window === "undefined" || document.visibilityState === "hidden") {
      save();
      return;
    }
    // Hold back while someone is dragging or typing; a click that comes in during a save has to wait for it.
    watchUserInput();
    let started = false;
    let idleId: number | null = null;
    let timerId: ReturnType<typeof globalThis.setTimeout> | null = null;
    const pauseAbort = new AbortController();
    const runNow = () => {
      if (started) return;
      started = true;
      pauseAbort.abort();
      if (idleId !== null && "cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
      if (timerId !== null) globalThis.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onLeave);
      window.removeEventListener("pagehide", runNow);
      window.removeEventListener(SAVE_NOW_EVENT, runNow);
      const waiters = waitingProjectSaveFlushes.get(projectId);
      if (waiters) {
        waiters.delete(runNow);
        if (waiters.size === 0) waitingProjectSaveFlushes.delete(projectId);
      }
      save();
    };
    const onLeave = () => {
      if (document.visibilityState === "hidden") runNow();
    };
    const waiters = waitingProjectSaveFlushes.get(projectId) ?? new Set<() => void>();
    waiters.add(runNow);
    waitingProjectSaveFlushes.set(projectId, waiters);
    document.addEventListener("visibilitychange", onLeave);
    window.addEventListener("pagehide", runNow);
    window.addEventListener(SAVE_NOW_EVENT, runNow);
    const unsavedSince = projectUnsavedSince.get(projectId) ?? performance.now();
    projectUnsavedSince.set(projectId, unsavedSince);
    void waitForInputPause(undefined, Math.max(0, INPUT_PAUSE_MAX_MS - (performance.now() - unsavedSince)), pauseAbort.signal).then(() => {
      if (started) return;
      // The pause also ends when the window is hidden: then at once, as above. A timer in a hidden window is held
      // back by the browser, and a frozen one never runs it.
      if (document.visibilityState === "hidden" || superseded()) {
        runNow();
        return;
      }
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(runNow, { timeout: 1200 });
        return;
      }
      timerId = globalThis.setTimeout(runNow, 32);
    });
  });
}

async function deleteProjectShapes(projectId: string) {
  const database = await openProjectShapesDb();
  knownProjectResourceKeys.delete(projectId);
  newestRequestedRevision.delete(projectId);
  projectUnsavedSince.delete(projectId);
  seenStoredDesigns.delete(projectId);
  return closingOnFailure(database, new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([PROJECT_SHAPES_STORE_NAME, PROJECT_SHAPE_RESOURCES_STORE_NAME], "readwrite");
    transaction.objectStore(PROJECT_SHAPES_STORE_NAME).delete(projectId);
    // A design stored before designs were kept as packages has its meshes and pictures beside it, under
    // "<design>:<kind>:<id>". Nothing writes there any more, so nothing else would ever take them away.
    // Design ids hold no ":" (createLocalId), so the range holds this design's records only; an id that did would
    // share its range with another design's, and its records stay.
    if (!projectId.includes(":")) {
      transaction.objectStore(PROJECT_SHAPE_RESOURCES_STORE_NAME).delete(IDBKeyRange.bound(`${projectId}:`, `${projectId}:\uffff`));
    }
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not delete project shapes"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not delete project shapes"));
    };
  }));
}

/** The ids of every design whose shapes are kept in this browser. */
async function storedProjectShapeIds(): Promise<string[]> {
  const database = await openProjectShapesDb();
  try {
    return await new Promise<string[]>((resolve, reject) => {
      const transaction = database.transaction(PROJECT_SHAPES_STORE_NAME, "readonly");
      const request = transaction.objectStore(PROJECT_SHAPES_STORE_NAME).getAllKeys();
      request.onsuccess = () => resolve(request.result.filter((key): key is string => typeof key === "string"));
      request.onerror = () => reject(request.error ?? new Error("Could not list project shapes"));
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not list project shapes"));
      transaction.onabort = () => reject(transaction.error ?? new Error("Could not list project shapes"));
    });
  } finally {
    database.close();
  }
}

async function loadProjectShapeRecord(projectId: string): Promise<ProjectShapeRecord | null> {
  const database = await openProjectShapesDb();
  try {
    return await new Promise<ProjectShapeRecord | null>((resolve, reject) => {
      const transaction = database.transaction(PROJECT_SHAPES_STORE_NAME, "readonly");
      const request = transaction.objectStore(PROJECT_SHAPES_STORE_NAME).get(projectId);
      request.onsuccess = () => resolve((request.result as ProjectShapeRecord | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error("Could not load project shapes"));
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not load project shapes"));
      transaction.onabort = () => reject(transaction.error ?? new Error("Could not load project shapes"));
    });
  } finally {
    database.close();
  }
}

/**
 * Cards for the designs whose shapes are still here although the list lost them - a full storage could wipe the
 * list before 1.95.0 (#656), and another tab could write it without them (#3049). Name, dates and settings come from
 * the stored package; one that cannot be read is left where it is, and so is a second copy of a design that is
 * already back.
 */
type RecoveredProject = { project: DashboardProject; sidecars: RecoveredSidecars };

async function recoverOrphanedProjects(listed: DashboardProject[]): Promise<RecoveredProject[]> {
  const deleted = isDesignDeleted(undefined, readDeletedDesignMarks());
  const candidates = (await orphanedProjectRecords(listed.map((project) => project.id))).filter((candidate) => !deleted(candidate.id));
  const recovered: RecoveredProject[] = [];
  let fontsRead: (() => void) | undefined;
  try {
    for (const { id: projectId, revision } of designsToRecover(listed, candidates)) {
      try {
        const record = await loadProjectShapeRecord(projectId);
        const stored = record?.lylPackage ?? record?.skfPackage;
        if (!record || !stored) continue;
        const bytes = stored instanceof Uint8Array ? stored : new Uint8Array(stored);
        const { importLylProject, readingPassingFonts } = await loadLylProject();
        fontsRead ??= readingPassingFonts();
        const restored = await importLylProject(bytes, { inPassing: true });
        if (isDesignDeleted()(projectId)) continue;
        const updatedAt = Number.isFinite(restored.modifiedAt) ? restored.modifiedAt : (record.updatedAt ?? Date.now());
        recovered.push({
          project: {
            id: projectId,
            name: restored.projectName,
            createdAt: Number.isFinite(restored.createdAt) ? restored.createdAt : updatedAt,
            updatedAt,
            shapes: restored.shapes.length,
            accent: PROJECT_ACCENTS[(listed.length + recovered.length) % PROJECT_ACCENTS.length],
            thumbnailUrl: null,
            revision,
            workspace: restored.workspace,
            snapGrid: restored.snapGrid,
            placementElevation: restored.placementElevation,
            placementWorkplane: restored.placementWorkplane,
            sketchPlacementWorkplane: restored.sketchPlacementWorkplane,
            folderId: null,
          },
          sidecars: {
            view: restored.view,
            savedViews: restored.savedViews,
            selectionSets: restored.selectionSets,
            drawingInfo: restored.drawingInfo,
            presentationText: restored.presentationText,
            description: restored.description,
            cornerRulers: restored.cornerRulers,
            tapeMeasurements: restored.tapeMeasurements,
          },
        });
      } catch {
        // Unreadable: it stays in the database untouched, nothing is lost by leaving it.
      }
    }
  } finally {
    fontsRead?.();
  }
  return recovered;
}

/** Deletes the copies of designs a restore left behind without a card, scanning orphans once for the whole batch (#656). */
async function deleteHiddenCopies(designs: ReadonlyArray<Pick<DashboardProject, "name" | "createdAt">>, listedIds: string[]) {
  if (designs.length === 0) return;
  const orphans = await orphanedProjectRecords(listedIds);
  const toDelete = new Set<string>();
  for (const design of designs) {
    for (const projectId of hiddenCopiesOf(design, orphans)) toDelete.add(projectId);
  }
  for (const projectId of toDelete) {
    await deleteProjectShapes(projectId);
    void deleteDesignThumbnail(projectId);
    void deleteSketchDraft(projectId).catch(() => undefined);
  }
  if (toDelete.size > 0) removeDesignStorage([...toDelete]);
}

/** The stored designs no card points to, with name and creation time read from their package. */
async function orphanedProjectRecords(listedIds: string[]) {
  const orphans = orphanedProjectIds(listedIds, await storedProjectShapeIds());
  const candidates: Array<{ id: string; name: string; createdAt: number; revision: number }> = [];
  for (const projectId of orphans) {
    try {
      const record = await loadProjectShapeRecord(projectId);
      const stored = record?.lylPackage ?? record?.skfPackage;
      if (!record || !stored) continue;
      const bytes = stored instanceof Uint8Array ? stored : new Uint8Array(stored);
      const { inspectLylProjectPackage } = await loadLylProject();
      const summary = await inspectLylProjectPackage(bytes);
      candidates.push({ id: projectId, name: summary.projectName, createdAt: summary.createdAt, revision: record.revision });
    } catch {
      // Unreadable: it stays in the database untouched, nothing is lost by leaving it.
    }
  }
  return candidates;
}

/** The card pictures read from their own database, so a list read again from localStorage gets them back. */
const knownDesignThumbnails = new Map<string, string>();

/** An earlier tab in the background answered up to 4.9 s after the start of this one (gp35r-E). */
const TAB_MAY_CLOSE_MS = 8000;

/** Deleted in this tab or another one; `here`: what this tab deleted, also where the browser had no room for the mark. */
const isDesignDeleted = (here?: ReadonlySet<string>, marked?: ReadonlySet<string>) => (projectId: string) => (
  Boolean(here?.has(projectId)) || (marked ? marked.has(projectId) : isDesignMarkedDeleted(projectId))
);

/** The list as it is stored, or the one a storage event brings along. Without the designs that were deleted. */
function readStoredProjects(listed?: string | null, deleted?: (projectId: string) => boolean) {
  const legacyShapes: Record<string, { revision: number; shapes: WorkplaneShape[] }> = {};
  if (typeof window === "undefined") return { projects: [] as DashboardProject[], legacyShapes };
  try {
    const parsed: unknown = JSON.parse((listed === undefined ? window.localStorage.getItem(PROJECTS_STORAGE_KEY) : listed) ?? "[]");
    const isDeleted = deleted ?? isDesignDeleted(undefined, readDeletedDesignMarks());
    const projects = validStoredProjectEntries<StoredDashboardProject>(parsed)
      .filter((project) => !isDeleted(project.id as string))
      .map((project, index) => {
        const id = project.id as string;
        const updatedAt = typeof project.updatedAt === "number" ? project.updatedAt : Date.now();
        const revision = typeof project.revision === "number" ? project.revision : updatedAt;
        const designShapes = Array.isArray(project.designShapes) ? (project.designShapes as WorkplaneShape[]) : null;
        if (designShapes) {
          legacyShapes[id] = { revision, shapes: designShapes };
        }
        return {
          id,
          name: project.name as string,
          createdAt: typeof project.createdAt === "number" ? project.createdAt : Date.now(),
          updatedAt,
          shapes: typeof project.shapes === "number" ? project.shapes : (designShapes?.length ?? 0),
          accent: PROJECT_ACCENTS.includes(project.accent as DashboardProject["accent"]) ? (project.accent as DashboardProject["accent"]) : PROJECT_ACCENTS[index % PROJECT_ACCENTS.length],
          thumbnailUrl: typeof project.thumbnailUrl === "string" && project.thumbnailUrl ? project.thumbnailUrl : (knownDesignThumbnails.get(id) ?? null),
          thumbnailVersion: typeof project.thumbnailVersion === "number" ? project.thumbnailVersion : undefined,
          revision,
          workspace: normalizeWorkspaceSettings(project.workspace),
          snapGrid: normalizeSnapGrid(project.snapGrid),
          placementElevation: typeof project.placementElevation === "number" && Number.isFinite(project.placementElevation) ? project.placementElevation : 0,
          placementWorkplane: normalizePlacementWorkplane(project.placementWorkplane, project.placementElevation),
          sketchPlacementWorkplane: normalizePlacementWorkplane(project.sketchPlacementWorkplane),
          sharedProject: typeof project.sharedProject?.fileName === "string" && typeof project.sharedProject.revision === "string"
            ? {
              fileName: project.sharedProject.fileName,
              revision: project.sharedProject.revision,
              path: typeof project.sharedProject.path === "string" ? project.sharedProject.path : "",
            }
            : undefined,
          folderId: typeof project.folderId === "string" && project.folderId ? project.folderId : null,
          ...(typeof project.cardAt === "number" ? { cardAt: project.cardAt } : {}),
          ...(typeof project.sharedAt === "number" ? { sharedAt: project.sharedAt } : {}),
        };
      });
    return { projects, legacyShapes };
  } catch {
    return { projects: [], legacyShapes };
  }
}

function readProjects() {
  return readStoredProjects().projects;
}

function projectForStorage(project: DashboardProject): DashboardProject {
  return {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    shapes: project.shapes,
    accent: project.accent,
    thumbnailUrl: project.thumbnailUrl ?? null,
    thumbnailVersion: project.thumbnailVersion,
    revision: project.revision,
    workspace: normalizeWorkspaceSettings(project.workspace),
    snapGrid: normalizeSnapGrid(project.snapGrid),
    placementElevation: typeof project.placementElevation === "number" && Number.isFinite(project.placementElevation) ? project.placementElevation : 0,
    placementWorkplane: normalizePlacementWorkplane(project.placementWorkplane, project.placementElevation),
    sketchPlacementWorkplane: normalizePlacementWorkplane(project.sketchPlacementWorkplane),
    sharedProject: project.sharedProject,
    ...(project.folderId ? { folderId: project.folderId } : {}),
    ...(project.cardAt ? { cardAt: project.cardAt } : {}),
    sharedAt: project.sharedAt ?? 0,
  };
}

/** What goes into the list: the designs of this tab, and those another tab has put there meanwhile (#3049). */
function mergeProjectsForStorage(projects: DashboardProject[], deletedHere: ReadonlySet<string>) {
  const deleted = isDesignDeleted(deletedHere, readDeletedDesignMarks());
  const storedProjects = readStoredProjects(undefined, deleted).projects;
  const storedById = new Map(storedProjects.map((project) => [project.id, project]));
  const mine = projects.filter((project) => !deleted(project.id)).map((project) => mergedForStorage(project, storedById.get(project.id)));
  return withDesignsOfOtherTabs(mine, storedProjects.filter((project) => !deletedHere.has(project.id))).map(projectForStorage);
}

/** The folders as they are stored, or those a storage event brings along. */
function readDesignFolders(listed?: string | null): DesignFolder[] {
  if (typeof window === "undefined") return [];
  try {
    return normalizeDesignFolders(JSON.parse((listed === undefined ? window.localStorage.getItem(DESIGN_FOLDERS_STORAGE_KEY) : listed) ?? "[]"));
  } catch {
    return [];
  }
}

function newProject(name: string, index: number, shapeCount = 0, folderId: string | null = null): DashboardProject {
  const now = Date.now();
  const savedDefault = readWorkspaceDefault();
  return {
    id: createLocalId("project"),
    name,
    createdAt: now,
    updatedAt: now,
    shapes: shapeCount,
    accent: PROJECT_ACCENTS[index % PROJECT_ACCENTS.length],
    revision: now,
    workspace: savedDefault?.workspace ?? DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: savedDefault?.snap ?? DEFAULT_SNAP_GRID,
    placementElevation: 0,
    placementWorkplane: horizontalPlacementWorkplane(),
    sketchPlacementWorkplane: horizontalPlacementWorkplane(),
    ...(folderId ? { folderId } : {}),
  };
}

function projectNameFromFileName(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").trim() || "Imported design";
}

/** An editor sends five seconds after the last change, and the save itself takes a while. */
const OTHER_TAB_SAVE_WAIT_MS = 8000;
const OTHER_TAB_ASK_AGAIN_MS = 400;
/** Time for a deletion in another tab to reach the stored shapes. */
const KEPT_DESIGN_CHECK_MS = 3000;
const EMPTY_STRING_SET: ReadonlySet<string> = new Set();

export default function Home() {
  const language = useLanguage();
  const languageRef = useRef(language);
  languageRef.current = language;
  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<AppView>("dashboard");
  const [editorStarted, setEditorStarted] = useState(false);
  const [editorLoading, setEditorLoading] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [bareEditorStart, setBareEditorStart] = useState(false);
  const [projects, setProjects] = useState<DashboardProject[]>([]);
  // Folders for the designs of this browser (#496), and the one that is open on the start page.
  const [designFolders, setDesignFolders] = useState<DesignFolder[]>([]);
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const openFolderIdRef = useRef<string | null>(openFolderId);
  openFolderIdRef.current = openFolderId;
  const designFoldersJsonRef = useRef<string | null>(null);
  // Favorite designs on the start page (Discussion #2810), kept in this browser only.
  const [designFavorites, setDesignFavorites] = useState<DesignFavorites>(emptyDesignFavorites);
  const designFavoritesRef = useRef<DesignFavorites>(designFavorites);
  const designFavoritesJsonRef = useRef<string | null>(null);
  const lastStoredFavoritesRef = useRef<DesignFavorites>(emptyDesignFavorites());
  const designFavoritesUnsavedRef = useRef(false);
  designFavoritesRef.current = designFavorites;
  useEffect(() => {
    const syncFavorites = () => {
      const storage = safeLocalStorage();
      let raw: string | null = null;
      try {
        raw = storage?.getItem(DESIGN_FAVORITES_STORAGE_KEY) ?? null;
      } catch {
        return;
      }
      // Missing or unreadable storage must not wipe in-memory favourites (clearing the last star writes valid JSON).
      const stored = parseDesignFavorites(raw);
      if (!stored) return;
      const next = designFavoritesUnsavedRef.current
        ? mergeUnsavedFavorites(stored, lastStoredFavoritesRef.current, designFavoritesRef.current)
        : stored;
      designFavoritesJsonRef.current = raw;
      lastStoredFavoritesRef.current = stored;
      if (designFavoritesUnsavedRef.current && JSON.stringify(next) === JSON.stringify(stored)) {
        designFavoritesUnsavedRef.current = false;
      }
      designFavoritesRef.current = next;
      setDesignFavorites(next);
    };
    syncFavorites();
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === DESIGN_FAVORITES_STORAGE_KEY) syncFavorites();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const updateDesignFavorites = useCallback((transform: (current: DesignFavorites) => DesignFavorites) => {
    const storage = safeLocalStorage();
    let base = designFavoritesRef.current;
    if (storage) {
      try {
        const raw = storage.getItem(DESIGN_FAVORITES_STORAGE_KEY);
        if (raw !== null && raw !== designFavoritesJsonRef.current) {
          const stored = parseDesignFavorites(raw);
          if (stored) {
            designFavoritesJsonRef.current = raw;
            base = designFavoritesUnsavedRef.current
              ? mergeUnsavedFavorites(stored, lastStoredFavoritesRef.current, designFavoritesRef.current)
              : stored;
            lastStoredFavoritesRef.current = stored;
          }
        }
      } catch {
        // Keep in-memory favourites when storage cannot be read.
      }
    }
    const next = transform(base);
    if (next !== designFavoritesRef.current) {
      designFavoritesRef.current = next;
      setDesignFavorites(next);
    }
    if (next !== base || (designFavoritesUnsavedRef.current && storage !== null)) {
      const saved = writeDesignFavorites(next, storage);
      if (saved) {
        designFavoritesUnsavedRef.current = false;
        lastStoredFavoritesRef.current = next;
        designFavoritesJsonRef.current = JSON.stringify(next);
      } else {
        designFavoritesUnsavedRef.current = JSON.stringify(next) !== JSON.stringify(lastStoredFavoritesRef.current);
      }
    }
  }, []);
  const toServerFavorite = useCallback((project: SharedProject): ServerFavoriteDesign => {
    const path = project.path ?? "";
    const thumbnailUrl = project.thumbnailUrl
      ?? (project.revision ? sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName: project.fileName, path, revision: project.revision }) : undefined);
    const entry: ServerFavoriteDesign = {
      path,
      fileName: project.fileName,
      name: project.name,
      updatedAt: project.updatedAt,
      size: project.size,
      revision: project.revision,
    };
    if (thumbnailUrl) entry.thumbnailUrl = thumbnailUrl;
    if (project.description) entry.description = project.description;
    return entry;
  }, []);
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>("home");
  const dashboardSectionRef = useRef<DashboardSection>(dashboardSection);
  dashboardSectionRef.current = dashboardSection;
  const [query, setQuery] = useState("");
  // Bumped only when all local design descriptions must be re-read (e.g. localStorage.clear());
  // single-key updates re-read only the named design instead of scanning every card.
  const [descriptionsReloadAll, setDescriptionsReloadAll] = useState(0);
  const [descriptionUpdates, setDescriptionUpdates] = useState<{
    forBase: ReadonlyMap<string, string> | null;
    values: ReadonlyMap<string, string>;
  }>({ forBase: null, values: new Map() });
  const baseDescriptionsRef = useRef<ReadonlyMap<string, string>>(new Map());
  const updateDescriptions = useCallback((changes: ReadonlyArray<readonly [string, string]>) => {
    const base = baseDescriptionsRef.current;
    if (changes.length === 0) return;
    setDescriptionUpdates((current) => {
      const active = current.forBase === base ? current.values : null;
      let next: Map<string, string> | null = null;
      for (const [projectId, text] of changes) {
        if (!base.has(projectId)) continue;
        const prev = (next ?? active)?.has(projectId) ? (next ?? active)!.get(projectId) : base.get(projectId);
        if (prev === text) continue;
        if (!next) next = new Map(active ?? undefined);
        next.set(projectId, text);
      }
      return next ? { forBase: base, values: next } : current;
    });
  }, []);
  useEffect(() => {
    const pendingIds = new Set<string>();
    let burstTimer: number | null = null;
    const flushPending = () => {
      burstTimer = null;
      if (pendingIds.size === 0) return;
      const base = baseDescriptionsRef.current;
      const changes: Array<readonly [string, string]> = [];
      for (const projectId of pendingIds) {
        if (!base.has(projectId)) continue;
        changes.push([projectId, readDesignDescription(projectId)]);
      }
      pendingIds.clear();
      if (changes.length > 0) updateDescriptions(changes);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null) {
        pendingIds.clear();
        if (burstTimer !== null) {
          window.clearTimeout(burstTimer);
          burstTimer = null;
        }
        setDescriptionsReloadAll((count) => count + 1);
        return;
      }
      if (!event.key.startsWith(DESIGN_DESCRIPTION_STORAGE_PREFIX)) return;
      const projectId = event.key.slice(DESIGN_DESCRIPTION_STORAGE_PREFIX.length);
      if (!projectId || !baseDescriptionsRef.current.has(projectId)) return;
      if (burstTimer !== null) {
        pendingIds.add(projectId);
        return;
      }
      updateDescriptions([[projectId, readDesignDescription(projectId)]]);
      burstTimer = window.setTimeout(flushPending, 80);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      if (burstTimer !== null) window.clearTimeout(burstTimer);
    };
  }, [updateDescriptions]);
  // The design whose name and description are open in a window, from its card or from the editor (Discussion #2998).
  const [detailsDesignId, setDetailsDesignId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [sortMode, setSortMode] = useState("recent");
  // The order chosen last time; read after the first render so the page matches what the server sent.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(DASHBOARD_SORT_STORAGE_KEY);
      if (stored === "name" || stored === "created") setSortMode(stored);
    } catch {
      // Without storage the start page begins with Recent.
    }
  }, []);
  // The view chosen last time (#2599), read after the first render like the order.
  useEffect(() => {
    try {
      if (window.localStorage.getItem(DASHBOARD_VIEW_STORAGE_KEY) === "list") setViewMode("list");
    } catch {
      // Without storage the start page begins with icons.
    }
  }, []);
  const changeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(DASHBOARD_VIEW_STORAGE_KEY, mode);
    } catch {
      // The choice then lasts until the page is left.
    }
  };
  const changeSortMode = (mode: string) => {
    setSortMode(mode);
    try {
      window.localStorage.setItem(DASHBOARD_SORT_STORAGE_KEY, mode);
    } catch {
      // The choice then lasts until the page is left.
    }
  };
  // What the person chose (null: nothing yet) and what the server says (LAYERLING_NEW_DESIGNS_ON_SERVER):
  // "on" is the start for whoever has not chosen, "always" holds for everyone.
  const [newDesignsChoice, setNewDesignsChoice] = useState<boolean | null>(null);
  const [serverNewDesigns, setServerNewDesigns] = useState<NewDesignsOnServerSetting | null>(null);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(NEW_DESIGNS_ON_SERVER_KEY);
      setNewDesignsChoice(stored === "1" ? true : stored === "0" ? false : null);
    } catch {
      // A browser that refuses storage keeps the answer for this visit only.
    }
  }, []);
  const newDesignsOnServerLocked = serverNewDesigns === "always";
  const newDesignsOnServer = newDesignsOnServerLocked || (newDesignsChoice ?? serverNewDesigns === "on");
  const changeNewDesignsOnServer = useCallback((on: boolean) => {
    setNewDesignsChoice(on);
    try {
      window.localStorage.setItem(NEW_DESIGNS_ON_SERVER_KEY, on ? "1" : "0");
    } catch {
      // See above.
    }
  }, []);
  const [themePreference, setThemePreference] = useState<AppThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedAppTheme>("light");
  const [dashboardNoticeState, setDashboardNoticeState] = useState<{ text: string; language: Language; keep: boolean }>({
    text: "",
    language: getRequestedLanguage(),
    keep: false,
  });
  const dashboardNotice = dashboardNoticeState.text;
  const setDashboardNotice = useCallback((text: string, keep = false) => {
    setDashboardNoticeState({ text, language: getRequestedLanguage(), keep: Boolean(text) && keep });
  }, []);
  // Like the editor's status line, a start-page notice carries translated text rather than a key.
  // Switching the language clears ordinary messages so stale-language text does not linger, but
  // warnings about lost or unsaved work stay visible (Audit gp35-89).
  useEffect(() => {
    setDashboardNoticeState((current) => (
      current.text && !current.keep && current.language !== language
        ? { text: "", language, keep: false }
        : current
    ));
  }, [language]);
  // A notice may carry one button, shown while that notice stands: a backup whose save dialog handed back no file
  // offers to make it a download instead (Facebook group, 12.11.2026).
  const [dashboardNoticeAction, setDashboardNoticeAction] = useState<{ notice: string; label: string; run: () => void } | null>(null);
  // A button belongs to its message: once another message replaces it, or it is cleared, the button goes too, and with
  // it whatever its click held on to - a packed backup ZIP waiting for the share sheet, say. Such a backup then does not
  // count as made, so the note about the last backup still asks for one.
  useEffect(() => {
    setDashboardNoticeAction((action) => (action && action.notice !== dashboardNotice ? null : action));
  }, [dashboardNotice]);
  const noticeNoBackupChosen = useCallback((retryAsDownload: () => void) => {
    const notice = t("notice.backupNothingChosen");
    setDashboardNotice(notice, true);
    setDashboardNoticeAction({ notice, label: t("status.saveAsDownload"), run: retryAsDownload });
  }, []);
  // A finished backup ZIP without a picked file: a download, or on an iPhone or iPad the share sheet with "Save to
  // Files" (mail from Jürgen Keller, 03.12.2026). true when it is out now; false when `onSaved` follows later, after a
  // tap on the message once the browser wants a fresh one, or never, when the sheet is closed without saving.
  // One backup at a time: a second tap on Back up while the first is packing or its share sheet is open would ask for a
  // second sheet, which iOS refuses.
  const backupBusyRef = useRef(false);
  const restoreBusyRef = useRef(false);
  const [restoreRunning, setRestoreRunning] = useState(false);
  // The hourly backup into the folder (backupAllIntoFolder below) while it packs or writes. A backup by hand does not
  // start beside it: the two together would hold every design twice in memory (#887; review of #2396). It is not
  // made to wait either, as a save dialog or share sheet may only open soon after the tap: it says so instead.
  const autoBackupRunningRef = useRef(false);
  const oneBackupAtATime = useCallback(async (run: () => Promise<void>) => {
    if (backupBusyRef.current) return;
    if (autoBackupRunningRef.current) {
      setDashboardNotice(t("notice.autoBackupRunning"));
      return;
    }
    backupBusyRef.current = true;
    try {
      await run();
    } finally {
      backupBusyRef.current = false;
    }
  }, []);
  const handOverBackup = useCallback(async (fileName: string, zip: Blob, onSaved: () => void): Promise<boolean> => {
    const file = backupShareFile(zip, fileName);
    if (!file) {
      downloadBackup(zip, fileName);
      return true;
    }
    // A second try from the tap on "Save backup" that fails again, or a sheet that cannot open at all, offers the
    // download from a fresh tap: a download started without one may be blocked on iOS without a word.
    const settle = (result: BackupShareResult, retried = false): boolean => {
      if (result === "saved") return true;
      if (result === "needsTap" && !retried) {
        const notice = t("notice.backupShareReady", { name: fileName });
        setDashboardNotice(notice, true);
        setDashboardNoticeAction({ notice, label: t("status.backupShareNow"), run: () => void oneBackupAtATime(async () => { if (settle(await shareBackupFile(file), true)) onSaved(); }) });
        return false;
      }
      const notice = t(result === "cancelled" ? "notice.backupShareCancelled" : "notice.backupShareFailed");
      setDashboardNotice(notice, true);
      setDashboardNoticeAction({ notice, label: t("status.saveAsDownload"), run: () => {
        downloadBackup(zip, fileName);
        onSaved();
      } });
      return false;
    };
    return settle(await shareBackupFile(file));
  }, [oneBackupAtATime]);
  // A backup that holds the settings of the browser it came from asks, before it is restored, whether they come along
  // (Discussion #1678). The answer: true or false for the tick box, null for Cancel.
  const [backupSettingsAsk, setBackupSettingsAsk] = useState<{ fileName: string; take: boolean; resolve: (answer: boolean | null) => void } | null>(null);
  const answerBackupSettings = (answer: boolean | null) => {
    backupSettingsAsk?.resolve(answer);
    setBackupSettingsAsk(null);
  };
  // Designs of a backup that are already here, with a newer version in the backup: asked once, at the end of a restore.
  const [backupDiffersAsk, setBackupDiffersAsk] = useState<{ names: string[]; resolve: (choice: BackupDiffersChoice) => void } | null>(null);
  const answerBackupDiffers = (choice: BackupDiffersChoice) => {
    backupDiffersAsk?.resolve(choice);
    setBackupDiffersAsk(null);
  };
  // Designs whose content this browser lost, asked about before a backup by hand (#2411).
  const [backupLostAsk, setBackupLostAsk] = useState<{ names: string[]; resolve: (backUp: boolean) => void } | null>(null);
  // Designs of a newer layerling opened here: the window stays until it is closed, also over the editor.
  const newerDesigns = useSyncExternalStore(subscribeToNewerDesigns, newerDesignWarnings, newerDesignWarnings);
  const answerBackupLost = (backUp: boolean) => {
    backupLostAsk?.resolve(backUp);
    setBackupLostAsk(null);
  };
  // When "Back up all" last took every design of this browser, for the notice over them; read once on the page.
  const [lastFullBackup, setLastFullBackup] = useState<number | null>(null);
  useEffect(() => setLastFullBackup(readLastFullBackup()), []);
  // When single designs last went into a file: chosen ones, a folder, a .lyl saved in the editor (#3148).
  const [designBackups, setDesignBackups] = useState<DesignBackups>(NO_DESIGN_BACKUPS);
  // When all designs last went into the backup folder by themselves.
  const [lastFolderBackup, setLastFolderBackup] = useState<number | null>(null);
  useEffect(() => setLastFolderBackup(readLastFolderBackup()), []);
  // Whether the last try to write into the folder in this visit failed: only then the start page calls it stale.
  const [folderBackupFailed, setFolderBackupFailed] = useState(false);
  // Why the folder backup is held back (a design without content, #2411), and which designs there were then.
  const [folderBackupHeld, setFolderBackupHeld] = useState("");
  const folderBackupHeldIdsRef = useRef<string[]>([]);
  // The automatic backups' settings, for how loud the notice over the designs grows; they belong to the browser.
  const [fileBackupSettings, setFileBackupSettings] = useState(DEFAULT_FILE_BACKUP_SETTINGS);
  useEffect(() => {
    setFileBackupSettings(readFileBackupSettings());
    const follow = () => setFileBackupSettings(readFileBackupSettings());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === FILE_BACKUP_SETTINGS_STORAGE_KEY) follow();
    };
    window.addEventListener(FILE_BACKUP_SETTINGS_EVENT, follow);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(FILE_BACKUP_SETTINGS_EVENT, follow);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  // An open list of earlier versions in another tab follows as well.
  useEffect(() => shareFileBackupChanges(), []);
  // The backup folder (Chrome and Edge): with one the page may write to, all designs are backed up by themselves.
  const [backupFolder, setBackupFolder] = useState<BackupFolderState>(null);
  useEffect(() => {
    let alive = true;
    let seq = 0;
    let folderName: string | null | undefined;
    const read = (event?: Event) => {
      const current = ++seq;
      // Told by the folder choice itself: a folder of the same name elsewhere is another folder all the same.
      const folderChanged = (event as CustomEvent<{ folderChanged?: boolean } | null> | undefined)?.detail?.folderChanged === true;
      void backupFolderState()
        .then((state) => {
          if (!alive || current !== seq) return;
          setBackupFolder(state);
          // A folder chosen or forgotten in the editor's settings starts without a last backup: the next one is due
          // at once, not an hour after the last try into the old folder.
          const name = state?.name ?? null;
          if (folderChanged || (folderName !== undefined && name !== folderName)) {
            autoBackupTriedRef.current = 0;
            setFolderBackupFailed(false);
            setFolderBackupHeld("");
            folderBackupHeldIdsRef.current = [];
          }
          folderName = name;
          setLastFolderBackup(readLastFolderBackup());
        })
        .catch(() => {
          if (!alive || current !== seq) return;
          setBackupFolder(null);
        });
    };
    // Another tab wrote a backup, cleared storage, or chose another folder: this one follows.
    const otherTab = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key === null || event.key === LAST_FULL_BACKUP_KEY) setLastFullBackup(readLastFullBackup());
      if (event.key === null || event.key === DESIGN_BACKUPS_KEY) setDesignBackups(syncUnkeptDesignBackups());
      if (event.key !== null && event.key !== LAST_FOLDER_BACKUP_KEY) return;
      setFolderBackupFailed(false);
      setFolderBackupHeld("");
      folderBackupHeldIdsRef.current = [];
      read();
    };
    read();
    window.addEventListener(FILE_BACKUPS_CHANGED_EVENT, read);
    window.addEventListener("storage", otherTab);
    return () => {
      alive = false;
      seq += 1;
      window.removeEventListener(FILE_BACKUPS_CHANGED_EVENT, read);
      window.removeEventListener("storage", otherTab);
    };
  }, []);
  // "Earlier versions" open: of one design, or (null) of every design; undefined while closed.
  const [backupsScope, setBackupsScope] = useState<FileBackupsScope | undefined>(undefined);
  // A design left with nothing in it, waiting for an answer on whether it stays.
  const [emptyProjectPromptId, setEmptyProjectPromptId] = useState<string | null>(null);
  const [sharedProjects, setSharedProjects] = useState<SharedProject[]>([]);
  const [sharedFolders, setSharedFolders] = useState<SharedFolder[]>([]);
  const [sharedAllFolders, setSharedAllFolders] = useState<string[]>([]);
  const [sharedPath, setSharedPath] = useState("");
  /** Designs in the whole server store, for the server's tab; null until it has answered. */
  const [sharedTotal, setSharedTotal] = useState<number | null>(null);
  /** Decided once, when both counts are first known, so the tabs do not swap places under the pointer. */
  const [serverTabFirst, setServerTabFirst] = useState<boolean | null>(null);
  /** A tab was picked, or a design was left, before that: the open tab stays as it is. */
  const tabChosenRef = useRef(false);
  const [sharedProjectsEnabled, setSharedProjectsEnabled] = useState(false);
  const [sharedProjectsLoading, setSharedProjectsLoading] = useState(false);
  const [sharedSearch, setSharedSearch] = useState<SharedSearchResult | null>(null);
  const [sharedSearchLoading, setSharedSearchLoading] = useState(false);
  const [openingSharedKey, setOpeningSharedKey] = useState<string | null>(null);
  const openingSharedRef = useRef(false);
  // An app that frames layerling (Discussion #2144). The link lives here, not in the editor, so that it is there from
  // the start page on: an app may ask to open a design before any editor was shown (Discussion #2536).
  const embedHostLinkRef = useRef<EmbedHostLink | null>(null);
  const [embedHost, setEmbedHost] = useState<EmbedHost | null>(null);
  const openForEmbedHostRef = useRef<(request: EmbedHostOpenRequest) => void>(() => undefined);
  // One request waits while a design opens, the last one asked for. One for the design that is opening anyway does not.
  const pendingEmbedOpenRef = useRef<EmbedHostOpenRequest | null>(null);
  const openingSharedPathRef = useRef<string | null>(null);
  useEffect(() => {
    const link = createEmbedHostLink(window, setEmbedHost, {
      // Asked only when framed: a page in its own tab never makes this request.
      allowedOrigins: () => fetchEmbedHostOrigins(SHARED_PROJECTS_ENDPOINT),
      onOpen: (request) => openForEmbedHostRef.current(request),
    });
    embedHostLinkRef.current = link;
    return () => {
      pendingEmbedOpenRef.current = null;
      link?.dispose();
      embedHostLinkRef.current = null;
    };
  }, []);
  const sendToEmbedHost = useCallback(async (fileName: string, blob: Blob) => {
    const link = embedHostLinkRef.current;
    if (!link) throw new Error("No app to send to");
    await link.send(fileName, blob);
  }, []);
  // Hochgezaehlt, wenn sich am Server etwas geaendert hat: Eine Trefferliste
  // muss dann neu gefragt werden, sie haengt an keinem Ordner.
  const [sharedSearchNonce, setSharedSearchNonce] = useState(0);
  const [projectShapesById, setProjectShapesById] = useState<Record<string, ProjectShapeCacheEntry>>({});
  const projectShapesByIdRef = useRef(projectShapesById);
  // Shapes a very old version kept beside the list of designs: they stay in that list until they are stored as a
  // design of their own, and a design among them is not opened before its entry is made.
  const legacyShapesPendingRef = useRef<Record<string, { revision: number; shapes: WorkplaneShape[] }>>({});
  const legacyShapesAwaitedRef = useRef(false);
  projectShapesByIdRef.current = projectShapesById;
  /**
   * The entries of projectShapesById that are in the browser's storage as they stand: read from it, or written
   * to it. Only such an entry may leave memory (releaseIdleProjectShapes); one that is not yet stored stays.
   */
  const storedShapeEntriesRef = useRef(new WeakSet<ProjectShapeCacheEntry>());
  /**
   * A design made, opened from a file, imported, copied or cut from the start page is saved before it goes into
   * memory: once that save holds the whole history, the entry may leave memory like one read from the storage. Without
   * the mark it stayed until the tab was closed, unless it was edited (Antigravity round 40).
   */
  const markEntryStored = (entry: ProjectShapeCacheEntry, saved: ProjectShapesSaveResult | void) => {
    if (saved && !saved.historyTrimmed && !saved.skipped && !saved.overtaken) storedShapeEntriesRef.current.add(entry);
  };
  const historyTrimmedText = (trimmed?: { kept: number; total: number }) => (
    trimmed ? t("notice.projectHistoryTrimmed", { kept: trimmed.kept, total: trimmed.total }) : ""
  );
  const appendNoticeSentence = (base: string, extra: string) => {
    if (!extra) return base;
    if (!base) return extra;
    return `${/[.!?。]$/.test(base) ? base : `${base}.`} ${extra}`;
  };
  // Designs whose card counts shapes but whose content the browser no longer holds, already said so this visit (#2411).
  const contentMissingShownRef = useRef(new Set<string>());
  const projectsJsonRef = useRef("");
  const sharedPathRef = useRef("");
  // Where a new design goes is known only once the server has answered: its defaults (LAYERLING_NEW_DESIGNS_ON_SERVER)
  // and whether it has a folder at all. A design made before that, right after a container start, would land in this
  // browser behind the setting's back. The answers are kept in refs as they come, since the work that waits for them
  // runs before the next render.
  const [serverAnswer] = useState(serverAnswerGate);
  const serverNewDesignsRef = useRef<NewDesignsOnServerSetting | null>(null);
  const sharedEnabledRef = useRef(false);
  const newDesignsChoiceRef = useRef(newDesignsChoice);
  newDesignsChoiceRef.current = newDesignsChoice;
  const sharedProjectsRef = useRef(sharedProjects);
  sharedProjectsRef.current = sharedProjects;
  /** Whether a design made now starts in the server folder: "Create new 3D design", and every other way too. */
  const newDesignsGoToServer = useCallback(() => sharedEnabledRef.current && (
    serverNewDesignsRef.current === "always" || (newDesignsChoiceRef.current ?? serverNewDesignsRef.current === "on")
  ), []);
  // Left open on an iPad, which greys out files of types it does not know (#219).
  const dashboardImportAccept = useFileAccept(`.lyl,.skf,.zip,.stl,.obj,.mtl,.3mf,.step,.stp,.svg,.dxf,image/svg+xml,${PICTURE_FILE_ACCEPT}`);
  // A backup ZIP or a .lyl from a backup folder; left open on an iPad too, which greys out .lyl (#2385).
  const backupRestoreAccept = useFileAccept(".zip,application/zip,.lyl");
  const dashboardImportInputRef = useRef<HTMLInputElement | null>(null);
  const backupRestoreInputRef = useRef<HTMLInputElement | null>(null);
  const nextProjectRevisionRef = useRef(0);
  const projectShapeSaveQueuesRef = useRef<Record<string, Promise<ProjectShapesSaveResult | void>>>({});
  /** Designs whose stored history was cut for size and that were told so already (#475). */
  const trimmedHistoryToldRef = useRef<Set<string>>(new Set());
  /** Designs and folders deleted in this tab: a save of one that fails afterwards leaves nothing unsaved behind (ids are never reused). */
  const deletedProjectIdsRef = useRef<Set<string>>(new Set());
  /** Deleted designs and folders whose mark for the other tabs did not fit; the shorter list makes room for it. */
  const unmarkedDeletionsRef = useRef<Set<string>>(new Set());
  const markDeletionsLeft = () => {
    if (unmarkedDeletionsRef.current.size) unmarkedDeletionsRef.current = new Set(markDesignsDeleted(unmarkedDeletionsRef.current));
  };
  /** Before the list without them is written, so that a tab reading that one finds the marks. */
  const markFoldersDeleted = useCallback((folderIds: Iterable<string>) => {
    const ids = [...folderIds];
    ids.forEach((folderId) => deletedProjectIdsRef.current.add(folderId));
    markDesignsDeleted(ids).forEach((folderId) => unmarkedDeletionsRef.current.add(folderId));
  }, []);
  /** The upload to the server still running per design, so removing it can wait for its revision. */
  const sharedSavesRef = useRef<Record<string, Promise<SharedProject | undefined>>>({});
  /** The newest list, for work that resumes after waiting on a save. */
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const designFoldersRef = useRef(designFolders);
  designFoldersRef.current = designFolders;
  /** The folders as they are now in every tab, for work that has waited meanwhile (#3049). */
  const foldersNow = useCallback((folders: readonly DesignFolder[] = designFoldersRef.current) => (
    joinDesignFolders(folders, readDesignFolders(), isDesignDeleted(deletedProjectIdsRef.current))
  ), []);
  const viewRef = useRef(view);
  viewRef.current = view;
  // The browser's Back and Forward between the start page and the design above it (lib/startPageHistory.ts).
  /** The editor's own way to the start page, while it is up: "stay" where it stays, "blur" while a field commits first. */
  const leaveEditorRef = useRef<((afterBlur?: boolean, stayOnly?: boolean) => "left" | "stay" | "blur") | null>(null);
  /** Reports whether the open editor is dragging, running a CAD build, or inside an open group/sketch so unsaved cross-tab takeover waits. */
  const unsavedSyncGuardRef = useRef<(() => EditorRescueHold) | null>(null);
  const deferredUnsavedTakeoverRef = useRef(false);
  const [unsavedTakeoverTick, setUnsavedTakeoverTick] = useState(0);
  const onUnsavedSyncReady = useCallback(() => {
    if (!deferredUnsavedTakeoverRef.current) return;
    const hold = unsavedSyncGuardRef.current?.();
    if (hold && shouldDeferUnsavedTakeover(hold)) return;
    deferredUnsavedTakeoverRef.current = false;
    setUnsavedTakeoverTick((count) => count + 1);
  }, []);
  /** The strip about an earlier tab offers to close this one, which a browser allows only without a second entry. */
  const closeOfferedRef = useRef(false);
  /** The user chose "Keep working here" or the browser refused window.close(): the offer will not come again. */
  const closeDismissedRef = useRef(false);
  /** Whether the user has already interacted inside the editor, so a deferred layStartBelow has user activation. */
  const hadEditorInputRef = useRef(false);
  const tryLayStartBelowRef = useRef(() => {});
  /** The offer is there or can still come. */
  const tabMayClose = () => closeOfferedRef.current || (!closeDismissedRef.current && performance.now() < TAB_MAY_CLOSE_MS);
  const tellCloseOffered = useCallback((offered: boolean, dismissed = false) => {
    const wasOffered = closeOfferedRef.current;
    closeOfferedRef.current = offered;
    if (dismissed) closeDismissedRef.current = true;
    if ((wasOffered || dismissed) && !offered && hadEditorInputRef.current) tryLayStartBelowRef.current();
  }, []);
  /** Whether the start page has already been laid beneath this tab's history, so a hash entry never lays a second one. */
  const startLaidRef = useRef(false);
  /** Counts the designs opened, for whoever waits to see whether one did. */
  const editorsOpenedRef = useRef(0);
  /** Incremented whenever the editor opens a design or leaves for the start page, so a superseded new-design creation stops. */
  const navigationRunRef = useRef(0);
  const historyMovedRef = useRef(() => {});
  /** Whether a Back is to be ignored right now: the middle button, or the setting (lib/browserBackGuard.ts). */
  const backBlockedRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    if (isFramed()) return;
    const backWatch = watchBrowserBack(() => viewRef.current === "editor");
    backBlockedRef.current = backWatch.blocks;
    startLaidRef.current = hasStartBelow();
    let hashAboveDesign = false;
    const moved = () => {
      if (hasStartBelow()) startLaidRef.current = true;
      if (!window.location.hash) hashAboveDesign = false;
      historyMovedRef.current();
    };
    const onHashChange = (event: HashChangeEvent) => {
      if (designInAddress() === null) {
        hashAboveDesign = false;
        return;
      }
      if (startLaidRef.current) {
        keepStartBelow();
        return;
      }
      try {
        if (event.oldURL && designInAddress(new URL(event.oldURL).search) !== null) hashAboveDesign = true;
      } catch {
        hashAboveDesign = true;
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (hasStartBelow()) startLaidRef.current = true;
      if ((viewRef.current === "editor") !== Boolean(designInAddress())) historyMovedRef.current();
    };
    let later: number | undefined;
    const firstInput = () => {
      if (viewRef.current !== "editor") return;
      hadEditorInputRef.current = true;
      if (hashAboveDesign) return;
      if (!tabMayClose() || window.history.length > 1) {
        layStartBelow();
        if (hasStartBelow()) startLaidRef.current = true;
      }
      // Pressed before it is known whether the offer comes: caught up with then.
      else if (!closeOfferedRef.current) {
        window.clearTimeout(later);
        later = window.setTimeout(firstInput, Math.max(TAB_MAY_CLOSE_MS - performance.now(), 0) + 20);
      }
    };
    tryLayStartBelowRef.current = firstInput;
    window.addEventListener("popstate", moved);
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("pointerdown", firstInput, true);
    window.addEventListener("keydown", firstInput, true);
    return () => {
      backWatch.stop();
      backBlockedRef.current = () => false;
      tryLayStartBelowRef.current = () => {};
      window.clearTimeout(later);
      window.removeEventListener("popstate", moved);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("pointerdown", firstInput, true);
      window.removeEventListener("keydown", firstInput, true);
    };
  }, []);
  /**
   * A step against a design's server file, run after the one still on its way (save, rename): each reads the file name
   * and revision the step before it left, so an autosave during a rename does not post to the old name, and a rename
   * after an autosave does not ask for the old revision (Antigravity round 34).
   */
  const queueSharedStep = (projectId: string, step: () => Promise<SharedProject | undefined>) => {
    const previous = sharedSavesRef.current[projectId];
    const run = (previous ? previous.catch(() => undefined) : Promise.resolve(undefined)).then(step);
    const tracked = run.catch(() => undefined);
    sharedSavesRef.current[projectId] = tracked;
    void tracked.then(() => {
      if (sharedSavesRef.current[projectId] === tracked) delete sharedSavesRef.current[projectId];
    });
    return run;
  };
  /** What the server file of each design is known to hold beside its bodies, for the editor to merge (lib/serverDesignParts.ts). */
  const [serverPartsOf] = useState(() => {
    const byDesign = new Map<string, ServerDesignParts>();
    return (projectId: string) => {
      const parts = byDesign.get(projectId) ?? serverDesignParts(projectId);
      byDesign.set(projectId, parts);
      return parts;
    };
  });
  /** Such steps that read a server file: nothing the browser has to ask about before it closes, unlike a save queued behind one. */
  const readingSharedRef = useRef(new Set<unknown>());
  /**
   * Reads a design's server file and takes it over as one step, so that no save of this browser gets into the file
   * between the two: the older state would then count as what the file holds. A change the editor still owes the file
   * goes first. `read` gets the name and revision the file has when it is its turn.
   */
  const readSharedInTurn = async (sharedProject: SharedProject, read: (live: SharedProject, workingId: string | null) => Promise<void>) => {
    let { live, workingId } = await settledSharedCard(sharedProject, true);
    if (workingId && await settledInOtherTab(workingId)) ({ live, workingId } = await settledSharedCard(sharedProject, true));
    if (!workingId) return read(live, null);
    const reading: { step?: unknown } = {};
    const turn = queueSharedStep(workingId, async () => {
      readingSharedRef.current.add(reading.step);
      try {
        const binding = projectsRef.current.find((project) => project.id === workingId)?.sharedProject;
        await read(binding ? { ...live, fileName: binding.fileName, path: binding.path ?? "", revision: binding.revision } : live, workingId);
      } finally {
        readingSharedRef.current.delete(reading.step);
      }
      return undefined;
    });
    reading.step = sharedSavesRef.current[workingId];
    await turn;
  };
  /**
   * The stored copy has something another tab says it is sending: that save is waited for, a while, and the file read after
   * it holds the change. Whatever comes of it, what is unsent is looked at afterwards as without the wait (`unsentHere`).
   * True where there was something to wait for.
   */
  const settledInOtherTab = async (projectId: string) => {
    const look = serverDesignParts(projectId);
    // Nobody can be asked where the browser opens no channel: no wait for an answer that cannot come.
    if (!look.ofAnotherTab() || !canAskOtherTabs() || serverPartsOf(projectId).busy()) return false;
    const fontsRead = (await loadLylProject().catch(() => null))?.readingPassingFonts();
    let stored: Awaited<ReturnType<typeof loadProjectShapes>> | null;
    try {
      stored = await loadProjectShapes(projectId, { inPassing: true }).catch(() => null);
    } finally {
      fontsRead?.();
    }
    if (!stored) return false;
    const state = heldDesignState(projectShapeCacheEntry(stored.revision, stored.shapes, stored.history, stored.historyIndex, stored.assets, stored.attachments));
    const mine = designPartsOf(state);
    if (look.restore(stored.revision, mine, state.bodies) && !look.unsent(mine, state.bodies)) return false;
    let waited = false;
    for (const until = Date.now() + OTHER_TAB_SAVE_WAIT_MS; Date.now() < until && await openInAnotherTab(projectId); waited = true) {
      await new Promise((resolve) => window.setTimeout(resolve, OTHER_TAB_ASK_AGAIN_MS));
    }
    return waited;
  };
  // Another tab asks before it sends what one of them has unsent.
  useEffect(() => answerForOpenDesigns((projectId) => serverPartsOf(projectId).busy()), [serverPartsOf]);
  /**
   * What a working copy has that never reached its server file, as a whole state; null where there is nothing, or where
   * nothing was ever known of the file. `unsure`: it may have something (the rule in lib/serverDesignParts.ts). From the
   * editor that has the design open, otherwise from the browser's copy. `beside`: that copy, though an editor is open that
   * does not show it and will put its own state in its place. What the
   * editor only shows of another tab is its own here all the same: whether that tab sends it nobody can say for sure.
   */
  const unsentHere = async (project: DashboardProject): Promise<{ state: HeldDesignState; unsure: boolean; beside?: boolean } | null> => {
    const open = serverPartsOf(project.id).holds?.();
    const unsent = open !== undefined && serverPartsOf(project.id).unsent(designPartsOf(open), open.bodies);
    const hasUnsaved = unsavedProjectsRef.current.has(project.id);
    if (open) {
      const unsure = serverPartsOf(project.id).unsure();
      const unsavedWithoutBase = hasUnsaved && !serverPartsOf(project.id).recorded() && !serverPartsOf(project.id).unnoted;
      if (unsure || (unsent && !serverPartsOf(project.id).onlyShows()) || unsavedWithoutBase) {
        await keepStoredByOtherTab(project, open);
        return { state: open, unsure: unsure || unsavedWithoutBase };
      }
      // Nothing of this tab. Another one can have stored something the editor does not show yet, as a drag is held here;
      // the page may have read it already.
      const inPage = projectShapesByIdRef.current[project.id];
      const shows = !inPage || (bodiesFingerprint(inPage.shapes) === open.bodies && attachmentsFingerprint(inPage.attachments ?? []) === attachmentsFingerprint(open.attachments ?? [])
        && sameNotes(designPartsOf(inPage).notes, designPartsOf(open).notes));
      if (shows && (project.revision ?? 0) <= (inPage?.revision ?? 0)) {
        // That one may have gone before it wrote the list.
        const storedSince = serverPartsOf(project.id).ofAnotherTab() && ((await loadProjectShapeRecord(project.id).catch(() => null))?.revision ?? 0) > (inPage?.revision ?? 0);
        if (!storedSince) return unsent ? { state: open, unsure: false } : null;
      }
    }
    // For the copy of another tab a look of its own: the editor here goes on with what it stands on.
    const parts = open ? serverDesignParts(project.id) : serverPartsOf(project.id);
    const mayBeOnlyHere = isOnlyHere(project.id);
    await settledProjectSaves(projectShapeSaveQueuesRef.current, project.id);
    const unsavedNow = unsavedProjectsRef.current.has(project.id);
    // Without a record only this page can know, where the storage did not take one (or an unsaved edit lives here).
    if (!parts.recorded() && !parts.unnoted && !unsavedNow) return null;
    const cached = projectShapesByIdRef.current[project.id];
    // Not to be read: the server's state heals it, as it always did.
    const stored = await loadProjectShapes(project.id).catch(() => null);
    const entry = cached && cached.revision >= (stored?.revision ?? 0)
      ? cached
      : stored && projectShapeCacheEntry(stored.revision, stored.shapes, stored.history, stored.historyIndex, stored.assets, stored.attachments);
    if (!entry) return null;
    const here = heldDesignState(entry);
    if (mayBeOnlyHere && cached && cached !== entry) {
      if (unsavedProjectsRef.current.has(project.id)) {
        rescueUnsavedDesignRef.current(project, cached, entry);
      } else {
        await keepOnlyHere(project, here);
      }
    }
    const mine = designPartsOf(here);
    if (!parts.recorded()) {
      if (parts.unnoted) {
        return parts.unsent(mine, here.bodies) ? { state: here, unsure: entry !== cached && entry.revision !== newestRequestedRevision.get(project.id) } : null;
      }
      return unsavedNow && entry === cached ? { state: here, unsure: true } : null;
    }
    const sure = parts.restore(entry.revision, mine, here.bodies);
    if (sure && !parts.unsent(mine, here.bodies)) return null;
    // Stored once more there, and just what the editor shows here.
    if (open && unsent && sameDesignState(open, here)) return { state: open, unsure: false };
    // Another tab that will send it: the file's bodies then, and those of here stay beside them all the same.
    return { state: here, beside: Boolean(open), unsure: !sure || Boolean(open) || (parts.ofAnotherTab() && await openInAnotherTab(project.id)) };
  };
  /** The states of designs as they were read from the browser's storage, nothing changed in them here. */
  const readShapeEntriesRef = useRef(new WeakSet<ProjectShapeCacheEntry>());
  /** Server designs whose stored state the list of designs could not tell the other tabs of. */
  const unlistedProjectsRef = useRef(new Set<string>());
  /**
   * The bodies, notes and files of a server design's states as the editor handed them on. Those that follow each other
   * with the same ones share one, and `stored` says whether the browser's storage has had them.
   */
  const handedOnRef = useRef(new WeakMap<ProjectShapeCacheEntry, { bodies: string; parts: ReturnType<typeof designPartsOf>; stored: boolean }>());
  /** A save is under way that brings the storage something new; not one for a setting or a shorter history. */
  const storesSomethingNew = (projectId: string) => {
    if (!(projectId in projectShapeSaveQueuesRef.current)) return false;
    const cached = projectShapesByIdRef.current[projectId];
    if (!cached || !editorHistoryLoaded || !(handedOnRef.current.get(cached)?.stored ?? storedShapeEntriesRef.current.has(cached))) return true;
    const open = serverPartsOf(projectId).holds?.();
    return open !== undefined && !sameDesignState(open, heldDesignState(cached));
  };
  /** The browser's storage did not take the state of here, has not taken it yet, or could not note what another tab has to know of it. */
  const isOnlyHere = (projectId: string) => unsavedProjectsRef.current.has(projectId) || storesSomethingNew(projectId)
    || unlistedProjectsRef.current.has(projectId) || serverPartsOf(projectId).unnoted;
  const sameDesignState = (first: HeldDesignState, second: HeldDesignState) => first.bodies === second.bodies
    && sameNotes(designPartsOf(first).notes, designPartsOf(second).notes) && sameFiles(first.attachments, second.attachments);
  /** What was last kept by `keepOnlyHere` of a design, and when that is done. */
  const keptOnlyHereRef = useRef(new Map<string, { state: HeldDesignState; done: Promise<void> }>());
  /**
   * The copy another tab stored (`theirs`) is about to take the place of what this page has of a server design. That one
   * was made from it as a rule, and nothing is lost. Not where the storage was full (`isOnlyHere`): the other tab could not
   * know of the change made here, and nothing else has it. It becomes a design of its own first; where that cannot be
   * stored either, one that is in this page only, and the browser asks before the page is closed.
   */
  const keepOnlyHere = (project: DashboardProject, theirs: HeldDesignState): Promise<void> => {
    const parts = serverPartsOf(project.id);
    const cached = projectShapesByIdRef.current[project.id];
    const here = parts.holds?.() ?? (cached && heldDesignState(cached));
    if (!project.sharedProject || !cached || !here || parts.waiting() || sameDesignState(here, theirs)) return Promise.resolve();
    if (parts.wasInFile(designPartsOf(here), here.bodies) || (readShapeEntriesRef.current.has(cached) && sameDesignState(here, heldDesignState(cached)))) return Promise.resolve();
    const before = keptOnlyHereRef.current.get(project.id);
    // The list changes with the version kept, and what asked for it runs once more.
    if (before && sameDesignState(before.state, here)) return before.done;
    const done = keepBeside(project, here);
    keptOnlyHereRef.current.set(project.id, { state: here, done });
    return done;
  };
  /** The other way round: what is here goes over the stored copy, and that is a newer one of a tab this one has not heard of. */
  const keepStoredByOtherTab = async (project: DashboardProject, here: HeldDesignState) => {
    const known = Math.max(projectShapesByIdRef.current[project.id]?.revision ?? 0, newestRequestedRevision.get(project.id) ?? 0);
    if (((await loadProjectShapeRecord(project.id).catch(() => null))?.revision ?? 0) <= known) return;
    const stored = await loadProjectShapes(project.id).catch(() => null);
    if (!stored) return;
    const theirs = heldDesignState(projectShapeCacheEntry(stored.revision, stored.shapes, stored.history, stored.historyIndex, stored.assets, stored.attachments));
    const mine = designPartsOf(theirs);
    const look = serverDesignParts(project.id);
    if (sameDesignState(theirs, here) || (look.restore(stored.revision, mine, theirs.bodies) && !look.unsent(mine, theirs.bodies))) return;
    await keepBeside(project, theirs);
  };
  const keepBeside = (project: DashboardProject, state: HeldDesignState) => {
    let trimmed: { kept: number; total: number } | undefined;
    return keepOwnVersion(project, state, { whatever: true, onTrimmed: (info) => { trimmed = info; } }).then(
      (copy) => appendNoticeSentence(ownVersionText(project, copy), historyTrimmedText(trimmed)),
      () => t("notice.projectShapesSaveFailed"),
    ).then((text) => {
      // Nothing else is to be written into it.
      ownVersionsRef.current.delete(project.id);
      setOpenedMessage({ projectId: project.id, text, wrong: true });
    });
  };
  /**
   * The state of a server file as this browser takes it over: with what its working copy never got to the server put
   * into it (lib/serverDesignMerge.ts). Bodies changed on both sides: the file's are taken and the version of here becomes
   * a design of its own first, or nothing is taken over at all. `limit`: together they hold too much, and nothing was done.
   * `revision`: that of the file as it was read, if the server named one.
   */
  const joinedWithHere = async (existing: DashboardProject | undefined, restored: LylRestoredProject, revision: string | undefined) => {
    await loadEditorHistory();
    if (existing) ownVersionsRef.current.delete(existing.id);
    const entry = projectShapeCacheEntry(0, restored.shapes, restored.history, restored.historyIndex, restored.assets, restored.attachments);
    const theirs = heldDesignState(entry);
    const parts = existing && serverPartsOf(existing.id);
    const found = existing ? await unsentHere(existing) : null;
    const here = found?.state ?? null;
    const sameFile = Boolean(parts?.standsOn(revision));
    const unsure = Boolean(found?.unsure);
    const mine = here ?? (existing && existing.id === activeProjectIdRef.current ? projectShapesByIdRef.current[existing.id] : undefined);
    const limit = parts && mine ? parts.limitWith(designPartsOf(mine), designPartsOf(theirs)) : null;
    const joined = parts && here && !limit ? (await loadRepairing(() => import("@/lib/serverDesignMerge"))).mergedDesign(parts, here, theirs, { sameFile, unsure }) : null;
    const sidesThere = designSidesOf(restored);
    const known = parts?.knownSides() ?? null;
    const mineBeside = existing && known ? sidesHere(projectsRef.current.find((project) => project.id === existing.id) ?? existing) : null;
    const taken = joined?.bodies ?? (known?.bodies === theirs.bodies ? "mine" : "theirs");
    const sides = known && mineBeside ? joinedSides(known, mineBeside, sidesThere, taken) : sidesThere;
    const state = joined?.state ?? entry;
    // The state's own step has the workplane of the side it comes from.
    const stateWorkplane = (joined?.bodies === "mine" ? mineBeside : null)?.workplane ?? sidesThere.workplane;
    const placed = placementWorkplaneFingerprint(sides.workplane) !== placementWorkplaneFingerprint(stateWorkplane);
    const together = placed ? { ...state, ...(await loadRepairing(() => import("@/lib/serverDesignMerge"))).withWorkplanePlaced(state, sides.workplane) } : state;
    // Before anything of here is written over, and after everything else that can fail.
    const [both, there] = [joined && designPartsOf(joined.state), designPartsOf(theirs)];
    const partsLost = found?.beside && both && !(sameNotes(both.notes, there.notes) && sameFiles(both.attachments, there.attachments));
    let ownVersionTrimmed: { kept: number; total: number } | undefined;
    const ownVersion = existing && here && joined && (joined.bodies === "both" || partsLost)
      ? await keepOwnVersion(existing, here, { onTrimmed: (info) => { ownVersionTrimmed = info; } })
      : null;
    // What the editor may keep in a moment is no later state of another tab's version: not into the same copy.
    if (existing && found?.beside) ownVersionsRef.current.delete(existing.id);
    return {
      limit,
      ownVersion,
      ownVersionTrimmed,
      theirs: entry,
      state: together,
      merged: joined !== null || placed,
      sides,
      /** Whether `sides` has something of here, or the file's are to replace all of them (see writeJoinedSides). */
      sidesJoined: Boolean(known),
      file: {
        bodies: theirs.bodies, sides: sidesThere, workplane: known ? sides.workplane : undefined,
        copyBodies: joined?.copyBodies ?? theirs.bodies, sameFile, unsure, keptBodies: ownVersion ? here?.bodies : undefined,
      },
    };
  };
  /**
   * What a working copy has beside its scene once its server file is taken over. Where it is not known what the file held,
   * a file changed since says what it holds now, all of it; otherwise so do the names in it nobody merges. Open views do
   * not see it before the bodies are there too (`showJoinedSides`): a measurement on a body still missing would be taken
   * for one whose body was deleted. `undo` puts everything back.
   */
  const writeJoinedSides = (projectId: string, restored: LylRestoredProject, changedThere: boolean, sides: DesignSides, joined: boolean) => {
    const before = designStorageValues(projectId);
    const project = projectsRef.current.find((candidate) => candidate.id === projectId);
    // One that waits already is of the same view, which has seen neither.
    if (project && !beforeOpeningRef.current.has(projectId)) beforeOpeningRef.current.set(projectId, { project, beside: before, sides: besideHere(projectId) });
    // Other values there (the description can be written from the card): the copy's older ones would go back into the
    // file with the next save.
    if (changedThere) writeReplacedSidecars(projectId, restored);
    if (joined) {
      writeTape(projectId, sides.tape);
      writeCornerRulers(projectId, sides.rulers);
      writeDesignDrawingInfo(projectId, sides.drawing);
      writePresentationText(projectId, sides.presentation);
    }
    const written = designStorageValues(projectId);
    const undo = () => {
      beforeOpeningRef.current.delete(projectId);
      writeDesignStorageValues(before, { written });
    };
    // `whole`: all of it is there. Refused without a word by a full storage, it would count as removed here.
    const kept = (from: DesignSides) => {
      const { tape, rulers, drawing, presentation } = designSidesOf({ tapeMeasurements: from.tape, cornerRulers: from.rulers, drawingInfo: from.drawing, presentationText: from.presentation });
      return JSON.stringify([tape?.segments.length ? tape : null, rulers?.length ? rulers : null, drawing?.number || null, drawing?.revision || null, drawing?.dimensions?.length ? drawing.dimensions : null, presentation]);
    };
    return { undo, whole: !(joined || changedThere) || kept(besideHere(projectId)) === kept(sides) };
  };
  /** Designs as they were before a state of the server file was put to them that their editor has not taken yet. */
  const beforeOpeningRef = useRef(new Map<string, { project: DashboardProject; beside: Map<string, string | null>; sides: DesignSides }>());
  const besideHere = (projectId: string) => designSidesOf({ tapeMeasurements: readTape(projectId), cornerRulers: readCornerRulers(projectId), drawingInfo: readDesignDrawingInfo(projectId), presentationText: storedPresentationText(projectId) });
  /**
   * Shows the open view what stands beside the design now, once its editor has the bodies. What the view wrote of its own
   * until then goes with it. Without an editor nobody has to be shown anything.
   */
  const showJoinedSides = (projectId: string) => {
    const before = beforeOpeningRef.current.get(projectId)?.sides;
    if (!before) return;
    const written = besideHere(projectId);
    const parts = serverPartsOf(projectId);
    const show = () => {
      beforeOpeningRef.current.delete(projectId);
      const now = besideHere(projectId);
      if (sidesUnsent({ sides: sidesContents(written) }, now)) {
        const both = joinedSides({ sides: sidesContents(before) }, now, written, "theirs");
        writeTape(projectId, both.tape);
        writeCornerRulers(projectId, both.rulers);
        writeDesignDrawingInfo(projectId, both.drawing);
        writePresentationText(projectId, both.presentation);
      }
      if (sidesUnsent({ sides: sidesContents(before) }, besideHere(projectId))) window.dispatchEvent(new CustomEvent(DESIGN_SIDES_EVENT, { detail: projectId }));
    };
    if (parts.waiting() && parts.holds) parts.onTaken = show;
    else show();
  };
  /** The designs made of a version of here, by the design it was one of: a change made until the file's state is taken goes there too. */
  const ownVersionsRef = useRef(new Map<string, DashboardProject>());
  /**
   * The version of here of a design whose server file was changed as well, as a design of its own in this browser: not on
   * the server, where nobody asked for it. Its card comes once it is stored; rejects, with nothing left of it, when it
   * could not be. `into`: the version kept a moment ago, changed since. `beside`: what stood beside the design then.
   * `whatever`: nothing else has this version any more, so it stays in the page where it cannot be stored.
   */
  const keepOwnVersion = async (source: DashboardProject, own: HeldDesignState, { into, beside, whatever = false, onTrimmed }: { into?: DashboardProject; beside?: Map<string, string | null>; whatever?: boolean; onTrimmed?: (trimmed: { kept: number; total: number }) => void } = {}) => {
    const now = into ? await claimStoredWriteRevision(into.id, Date.now()) : Date.now();
    let claimStored = false;
    let copy: DashboardProject | undefined;
    let entry: ProjectShapeCacheEntry | undefined;
    try {
      const { sharedProject: _bound, ...carried } = source;
      copy = into ? { ...into, updatedAt: now, revision: now, shapes: own.shapes.length } : {
        ...carried,
        id: createLocalId("project"),
        name: duplicateName(source.name, projectsRef.current.map((project) => project.name), duplicateNamePatterns(), PROJECT_NAME_LIMIT),
        createdAt: now,
        updatedAt: now,
        revision: now,
        shapes: own.shapes.length,
        folderId: null,
        thumbnailUrl: null,
        thumbnailVersion: undefined,
      };
      entry = projectShapeCacheEntryFromEditor(now, own.shapes, own.history, own.historyIndex, own.assets, own.attachments);
      if (!into) {
        if (beside) writeDesignStorageValues(beside, { from: source.id, as: copy.id });
        else copyDesignSidecars(source.id, copy.id);
      }
      const saved = await saveProjectShapes(copy.id, entry, projectShapeSaveContext(copy));
      claimStored = true;
      markEntryStored(entry, saved);
      if (saved.historyTrimmed) onTrimmed?.(saved.historyTrimmed);
      updateProjectsNow((list) => (into ? list.map((project) => (project.id === copy!.id ? { ...project, updatedAt: now, revision: now, shapes: copy!.shapes } : project)) : [copy!, ...list]));
      if (!into && !storeProjectListNow()) throw new Error(t("notice.projectListSaveFailed"));
    } catch (error) {
      if (copy && entry) {
        if (!whatever) await dropOwnVersion(source, copy);
        else {
          // The browser asks before the page is closed.
          updateProjectsNow((list) => (list.some((project) => project.id === copy!.id) ? list : [copy!, ...list]));
          setProjectShapesById((current) => ({ ...current, [copy!.id]: entry! }));
          unsavedProjectsRef.current.set(copy.id, now);
        }
      }
      throw error;
    } finally {
      if (into) releaseStoredWriteClaim(into.id, now, claimStored);
    }
    setProjectShapesById((current) => ({ ...current, [copy.id]: entry }));
    ownVersionsRef.current.set(source.id, copy);
    if (!into) {
      void projectThumbnailDataUrl(source.thumbnailUrl)
        .then((image) => (image ? updateProjectSnapshot({ image, projectId: copy.id, shapes: own.shapes.length }) : undefined))
        .catch(() => undefined);
    }
    return copy;
  };
  /** The state it was kept for was not taken after all: the design is as it was, and the version would be there twice. */
  const dropOwnVersion = async (source: DashboardProject | undefined, copy: DashboardProject | null) => {
    if (!source || !copy) return;
    ownVersionsRef.current.delete(source.id);
    await removeWorkingCopies([copy.id]).catch(() => undefined);
    storeProjectListNow();
  };
  const listNotStored = () => {
    for (const { id, sharedProject } of projectsRef.current) if (sharedProject && projectShapesByIdRef.current[id]) unlistedProjectsRef.current.add(id);
  };
  /** Writes the list of designs now instead of after the next render, for what is written after it. False where it cannot be. */
  const storeProjectListNow = () => {
    const pendingLegacy = legacyShapesPendingRef.current;
    const storageProjects = mergeProjectsForStorage(projectsRef.current, deletedProjectIdsRef.current);
    const serialized = JSON.stringify(projectListForLocalStorage(storageProjects).map((project) => (
      pendingLegacy[project.id] ? { ...project, designShapes: pendingLegacy[project.id].shapes } : project
    )));
    if (withDesignsOfOtherTabs(projectsRef.current, storageProjects) !== projectsRef.current) {
      updateProjectsNow((list) => withDesignsOfOtherTabs(list, storageProjects));
    }
    if (sameListBesidesTimes(projectsJsonRef.current, serialized)) return true;
    if (!writeProjectList(safeLocalStorage(), PROJECTS_STORAGE_KEY, serialized)) {
      listNotStored();
      return false;
    }
    projectsJsonRef.current = serialized;
    unlistedProjectsRef.current.clear();
    markDeletionsLeft();
    return true;
  };
  const ownVersionText = (source: DashboardProject, copy: DashboardProject) => t("notice.ownVersionKept", { name: source.name, copy: copy.name });
  /** The binding a queued step left, written to the list at once so the next queued step reads it before the next render. */
  const setSharedBindingNow = (projectId: string, binding: NonNullable<DashboardProject["sharedProject"]>, sameDesign = true) => {
    updateProjectsNow((list) => list.map((project) => (project.id === projectId ? { ...project, sharedProject: binding } : project)), sameDesign);
  };
  /**
   * A change to the list that a queued step after it must read before the next render (Antigravity round 35).
   * `sameDesign`: another revision of a server file has the same design in it, not one that was read or sent.
   */
  const updateProjectsNow = (change: (list: DashboardProject[]) => DashboardProject[], sameDesign = true) => {
    const update = (list: DashboardProject[]) => stampChangedFiles(list, change(list));
    const files = new Map(projectsRef.current.map((project) => [project.id, project.sharedProject?.revision]));
    projectsRef.current = update(projectsRef.current);
    for (const { id, sharedProject } of projectsRef.current) {
      const before = files.get(id);
      // A rename, a move or a description; a file that was read or sent says itself what it holds.
      if (sameDesign && before && sharedProject && before !== sharedProject.revision) serverPartsOf(id).followed(before, sharedProject.revision);
    }
    setProjects(update);
  };
  /**
   * File names a design's server file had before a rename in this tab. A save packed before the rename finished still
   * names the old file; it belongs to the renamed one, not to a new file under the old name (Antigravity round 35).
   */
  const renamedAwayRef = useRef<Record<string, Set<string>>>({});
  /**
   * Designs whose description changed since a save of them was last seen to hold it. A save packed before the change and
   * sent after it still has the old text inside, and the file is what counts (Antigravity round 2, Discussion #2998).
   * Only these are looked into: reading the document of a large package on every automatic save would cost time.
   */
  const describedSinceSaveRef = useRef(new Set<string>());
  /**
   * The card of a server design with the file name, folder and revision its working copy here has once a save or
   * rename still on its way is done (Antigravity round 35). Read before that, a card fetched the older file, or asked
   * for a revision or a name the file no longer has. `workingId` is the working copy, if there is one.
   * `alsoOwed`: a change the open editor has not packed yet as well, if it can go now.
   */
  const settledSharedCard = async (sharedProject: SharedProject, alsoOwed = false) => {
    const where = sharedProject.path ?? "";
    const working = projectsRef.current.find((project) => project.sharedProject?.fileName === sharedProject.fileName && (project.sharedProject?.path ?? "") === where);
    if (!working) return { live: sharedProject, workingId: null as string | null };
    if (alsoOwed) await serverPartsOf(working.id).settled();
    // A step can be queued behind the one waited for; a few rounds, so steady autosaves cannot hold the card for ever.
    for (let round = 0; round < 8 && sharedSavesRef.current[working.id]; round += 1) {
      await sharedSavesRef.current[working.id]?.catch(() => undefined);
    }
    const binding = projectsRef.current.find((project) => project.id === working.id)?.sharedProject;
    return {
      live: binding ? { ...sharedProject, fileName: binding.fileName, path: binding.path ?? "", revision: binding.revision } : sharedProject,
      workingId: working.id,
    };
  };
  /** Saves of working copies inside a server folder still on their way, waited for before the folder is renamed or removed. */
  const settledSavesUnder = async (folderPath: string) => {
    for (let round = 0; round < 8; round += 1) {
      const pending = projectsRef.current
        .filter((project) => {
          const where = project.sharedProject?.path ?? "";
          return Boolean(project.sharedProject) && (where === folderPath || where.startsWith(`${folderPath}/`)) && Boolean(sharedSavesRef.current[project.id]);
        })
        .map((project) => sharedSavesRef.current[project.id]?.catch(() => undefined));
      if (pending.length === 0) return;
      await Promise.all(pending);
    }
  };
  // What an import on this page has to say beyond "done", for the editor it opens: the notice here is hidden behind it.
  const [openedMessage, setOpenedMessage] = useState<{ projectId: string; text: string; wrong: boolean; historyTrimmed?: boolean } | null>(null);
  const [projectSaveFailure, setProjectSaveFailure] = useState<{ projectId: string; message: string; at: number; historyTrimmed?: boolean; saidIn?: string } | null>(null);
  // Designs whose newest state could not be stored (#1652): the revision that failed, until a newer save gets through. While
  // one is listed, closing or reloading the tab asks first, and the editor keeps a red note up.
  const unsavedProjectsRef = useRef(new Map<string, number>());
  /** Revisions already known to be overtaken in IndexedDB by another tab, so retries do not keep repacking them. */
  const overtakenUnsavedRef = useRef(new Map<string, number>());
  /** Last stored IndexedDB revision this tab synced with or wrote for each design, used to guard unsaved edits against overwriting another tab. */
  const lastStoredRevisionRef = useRef(new Map<string, number>());
  /** Last revision whose IndexedDB write transaction completed in this tab (even if a follow-up check threw transiently). */
  const lastWrittenRevisionRef = useRef(new Map<string, number>());
  /** Newer stored revision written by another tab while this tab holds unsaved changes: prevents this tab from overwriting the original design. */
  const otherTabSavedRevisionRef = useRef(new Map<string, number>());
  /** Guarantees at most one rescued copy per lost unsaved revision across Strict Mode, retries and repeated syncs. */
  const [unsavedRescueTracker] = useState(createUnsavedRescueTracker);
  /** Forward ref to rescueUnsavedDesign so earlier callbacks and effects can invoke it without ordering cycles. */
  const rescueUnsavedDesignRef = useRef<(
    source: DashboardProject,
    unsavedEntry: ProjectShapeCacheEntry,
    incoming: ProjectShapeCacheEntry,
    options?: { replaceActive?: { projectId: string; entry: ProjectShapeCacheEntry; loadedRevision: number; force?: boolean }; dropFromCache?: boolean },
  ) => DashboardProject | null>(() => null);
  /** Forward ref to rescue an inactive unsaved design overtaken by another tab. */
  const rescueInactiveOvertakenRef = useRef<(projectId: string) => void>(() => undefined);
  /** Start-page writes that claimed a revision via `claimStoredWriteRevision` and have not finished storing yet. */
  const claimedWritesRef = useRef(new Map<string, number>());
  /** Pending editor saves skipped because a start-page write claimed a higher revision; re-queued if that write fails. */
  const claimSupersededRef = useRef(new Map<string, { entry: ProjectShapeCacheEntry; saveContext: ProjectShapeSaveContext }>());
  /** Finished sketch drafts waiting for their committed body revision to land in IndexedDB before deletion. */
  const pendingSketchDraftClearRef = useRef(new Map<string, { revision: number; upTo: number }>());
  const [unsavedDesignsById, setUnsavedDesignsById] = useState<Record<string, UnsavedDesign>>({});
  const unsavedDesignsByIdRef = useRef(unsavedDesignsById);
  unsavedDesignsByIdRef.current = unsavedDesignsById;
  /**
   * The newest state of a design whose last save the browser refused (full storage): only this page has it, and what is
   * stored is older or nothing at all. Asked for once no save of the design is under way.
   */
  const unsavedEntryOf = useCallback(async (projectId: string): Promise<ProjectShapeCacheEntry | undefined> => {
    const held = projectShapesByIdRef.current[projectId];
    if (!held || !unsavedProjectsRef.current.has(projectId)) return undefined;
    return await newerProjectShapesStored(projectId, held.revision).catch(() => false) ? undefined : held;
  }, []);
  const noteStoredRevision = useCallback((projectId: string, revision: number) => {
    if (revision > (lastStoredRevisionRef.current.get(projectId) ?? 0)) {
      lastStoredRevisionRef.current.set(projectId, revision);
    }
  }, []);
  const clearUnsavedProject = useCallback((projectId: string, revision: number, storedRevision = revision) => {
    if ((overtakenUnsavedRef.current.get(projectId) ?? 0) <= revision) overtakenUnsavedRef.current.delete(projectId);
    if (storedRevision > 0) noteStoredRevision(projectId, storedRevision);
    if ((otherTabSavedRevisionRef.current.get(projectId) ?? 0) <= storedRevision) {
      otherTabSavedRevisionRef.current.delete(projectId);
    }
    const pendingDraftClear = pendingSketchDraftClearRef.current.get(projectId);
    if (pendingDraftClear && pendingDraftClear.revision <= revision) {
      pendingSketchDraftClearRef.current.delete(projectId);
      void deleteSketchDraft(projectId, { ifNotNewerThan: pendingDraftClear.upTo }).catch(() => undefined);
    }
    const failedAt = unsavedProjectsRef.current.get(projectId);
    if (failedAt !== undefined && failedAt <= revision) {
      unsavedProjectsRef.current.delete(projectId);
      setUnsavedDesignsById((current) => {
        if (!(projectId in current)) return current;
        const next = { ...current };
        delete next[projectId];
        return next;
      });
    }
  }, [noteStoredRevision]);
  /**
   * The error with what the browser says about its storage and whether a tiny write gets through (#1639), for the
   * note, the console and the bug report. A failing design fails at every change, so the storage is asked once a
   * minute for the same error.
   */
  const lastSaveDiagnosisRef = useRef<{ detail: string; at: number; text: string; writeRefused: boolean } | null>(null);
  /** Per-tab identity for openingDesignGuard (#1157), kept in sessionStorage across reloads of the same tab. */
  const openingTabRef = useRef<{ tabId: string; isNewTab: boolean } | null>(null);
  const openingTabId = useCallback(() => {
    openingTabRef.current ??= resolveOpeningTab(safeSessionStorage());
    return openingTabRef.current.tabId;
  }, []);
  const diagnoseSaveFailure = useCallback(async (detail: string) => {
    const last = lastSaveDiagnosisRef.current;
    const now = Date.now();
    if (last && last.detail === detail && now >= last.at && now - last.at < 60000) return { text: last.text, writeRefused: last.writeRefused };
    const probe = await probeBrowserStorage();
    const text = `${detail} · ${storageProbeText(probe)}`;
    const writeRefused = storageWriteRefused(probe);
    lastSaveDiagnosisRef.current = { detail, at: Date.now(), text, writeRefused };
    console.error(`layerling: storage when the save failed: ${text}${writeRefused ? " (small write refused despite estimated free space)" : ""}`);
    reportBugReportError(`Save failed: ${text}`);
    return { text, writeRefused };
  }, []);
  const editorLoadingStartedAtRef = useRef(0);

  // Warm the editor chunk once the dashboard is idle, so opening a project
  // does not wait for the download the first page load skipped.
  useEffect(() => {
    // Not when the visitor asked the browser to save data: then the editor loads when a design is opened.
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const warm = () => void loadRepairing(loadEditorModule).catch(() => undefined);
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(warm, { timeout: 4000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = globalThis.setTimeout(warm, 1500);
    return () => globalThis.clearTimeout(timer);
  }, []);

  const startEditorTransition = useCallback(() => {
    editorLoadingStartedAtRef.current = Date.now();
    setEditorLoading(true);
  }, []);

  const sharedRefreshControllerRef = useRef<AbortController | null>(null);
  const sharedRefreshSeqRef = useRef(0);
  const refreshSharedProjects = useCallback(async (path?: string) => {
    sharedRefreshControllerRef.current?.abort();
    const controller = new AbortController();
    sharedRefreshControllerRef.current = controller;
    const seq = ++sharedRefreshSeqRef.current;
    let wanted = path ?? sharedPathRef.current;
    setSharedSearchNonce((current) => current + 1);
    setSharedProjectsLoading(true);
    const wasEnabled = sharedEnabledRef.current;
    try {
      type Listing = { enabled?: boolean; path?: string; total?: number; folders?: SharedFolder[]; allFolders?: string[]; projects?: SharedProject[]; error?: string };
      let response: Response;
      let payload: Listing | null;
      for (;;) {
        const query = wanted ? `?path=${encodeURIComponent(wanted)}` : "";
        response = await fetch(`${SHARED_PROJECTS_ENDPOINT}${query}`, { cache: "no-store", signal: controller.signal });
        payload = await response.json().catch(() => null) as Listing | null;
        if (seq !== sharedRefreshSeqRef.current || controller.signal.aborted) return;
        // A folder deleted or renamed in another tab answers 404 without "enabled": that hid the whole server tab.
        // The folder above it is shown instead (Antigravity round 33).
        if (response.status === 404 && wanted) {
          wanted = parentStorePath(wanted);
          continue;
        }
        break;
      }
      if (seq !== sharedRefreshSeqRef.current || controller.signal.aborted) return;
      if (!response.ok || !payload) {
        const outcome = sharedListingFailureOutcome({ status: response.status, payload, wasEnabled });
        sharedEnabledRef.current = outcome.keepEnabled;
        setSharedProjectsEnabled(outcome.keepEnabled);
        if (!outcome.keepEnabled) {
          sharedProjectsRef.current = [];
          setSharedProjects([]);
          setSharedFolders([]);
          setSharedAllFolders([]);
          setSharedTotal(null);
        }
        if (outcome.notice !== null) {
          setDashboardNotice(outcome.notice ? localizedError(outcome.notice) : t("notice.sharedLoadFailed"));
        }
        return;
      }
      sharedEnabledRef.current = Boolean(payload.enabled);
      setSharedProjectsEnabled(Boolean(payload.enabled));
      if (typeof payload.total === "number") setSharedTotal(payload.total);
      const listedProjects = Array.isArray(payload.projects) ? payload.projects : [];
      // Kept in the ref before serverAnswer.listing() wakes work that runs ahead of the next render.
      sharedProjectsRef.current = listedProjects;
      setSharedProjects(listedProjects);
      if (listedProjects.length > 0) {
        updateDesignFavorites((current) => syncServerFavoritesFromListing(current, listedProjects.map(toServerFavorite)));
      }
      setSharedFolders(Array.isArray(payload.folders) ? payload.folders : []);
      setSharedAllFolders(Array.isArray(payload.allFolders) ? payload.allFolders : []);
      // A folder that is gone takes us back to where it was, not to an error.
      const landed = typeof payload.path === "string" ? payload.path : "";
      sharedPathRef.current = landed;
      setSharedPath(sharedPathRef.current);
    } catch {
      if (seq !== sharedRefreshSeqRef.current || controller.signal.aborted) return;
      const outcome = sharedListingFailureOutcome({ status: null, payload: null, wasEnabled });
      sharedEnabledRef.current = outcome.keepEnabled;
      setSharedProjectsEnabled(outcome.keepEnabled);
      if (!outcome.keepEnabled) {
        sharedProjectsRef.current = [];
        setSharedProjects([]);
        setSharedFolders([]);
        setSharedAllFolders([]);
        setSharedTotal(null);
      }
      if (outcome.notice !== null) setDashboardNotice(t("notice.sharedLoadFailed"));
    } finally {
      if (seq === sharedRefreshSeqRef.current) {
        setSharedProjectsLoading(false);
        serverAnswer.listing();
      }
    }
  }, [serverAnswer]);

  /**
   * Was im Suchfeld steht, gilt fuer den **ganzen** Serverspeicher, nicht nur
   * fuer den Ordner, in dem man gerade steht - sonst blieben Treffer in
   * Unterordnern unsichtbar, und genau die sucht man ja.
   *
   * Gefragt wird erst nach einer kurzen Ruhe und immer nur einmal: Der Lauf
   * davor wird abgebrochen, damit nicht die Antwort auf ein halbes Wort die auf
   * das ganze ueberholt.
   */
  useEffect(() => {
    const term = query.trim();
    if (!sharedProjectsEnabled || !term) {
      setSharedSearch(null);
      setSharedSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSharedSearchLoading(true);
      void (async () => {
        try {
          const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?search=${encodeURIComponent(term)}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          const payload = await response.json() as { projects?: SharedProject[]; folders?: SharedFolder[]; truncated?: boolean };
          if (controller.signal.aborted) return;
          const searchProjects = Array.isArray(payload.projects) ? payload.projects : [];
          setSharedSearch({
            query: term,
            projects: searchProjects,
            folders: Array.isArray(payload.folders) ? payload.folders : [],
            truncated: Boolean(payload.truncated),
          });
          if (searchProjects.length > 0) {
            updateDesignFavorites((current) => syncServerFavoritesFromListing(current, searchProjects.map(toServerFavorite)));
          }
        } catch {
          // Eine Suche, die nicht durchkommt, ist keine Meldung wert - die
          // Liste bleibt leer und die Kurzmeldung dem Speichern vorbehalten.
          if (!controller.signal.aborted) setSharedSearch({ query: term, projects: [], folders: [], truncated: false });
        } finally {
          if (!controller.signal.aborted) setSharedSearchLoading(false);
        }
      })();
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, sharedProjectsEnabled, sharedSearchNonce]);

  useEffect(() => {
    const storage = safeLocalStorage();
    // Vor allem anderen: Einstellungen aus der Zeit vor der Umbenennung holen.
    migrateLegacyStorageKeys(storage);
    // Die erste Darstellung ist immer englisch, damit sie zum ausgelieferten
    // HTML passt; die gespeicherte oder erkannte Sprache greift direkt danach.
    // Every language but English is a file of its own (German too since Antigravity round 31): the start page waits
    // for it, at most LANGUAGE_WAIT_MS, so a German visitor does not see it in English for a moment first.
    const languageReady = Promise.race([
      setLanguage(detectLanguage(), false),
      new Promise<void>((resolve) => window.setTimeout(resolve, LANGUAGE_WAIT_MS)),
    ]);
    try {
      // Left behind by the retired Challenges tutorials; nothing reads it now.
      storage?.removeItem("layerling.activeChallengeTutorial");
      // The design name stays in the toolbar; the old switch is gone.
      storage?.removeItem("layerling.showProjectNameInToolbar");
    } catch {
      // Ignore storage write refusal in private/restricted browsers.
    }
    const storedTheme = readStoredAppTheme(storage);
    // A first visit takes the theme the server suggests (LAYERLING_DEFAULT_THEME), if it has one;
    // a browser that already has a theme on record keeps it. A static copy has no server to ask.
    const themeOnRecord = hasStoredAppTheme(storage);
    if (!STATIC_EXPORT_BUILD) {
      void fetchServerDefaults().then((defaults) => {
        serverNewDesignsRef.current = defaults.newDesignsOnServer;
        setServerNewDesigns(defaults.newDesignsOnServer);
        setServerSimpleMode(defaults.simpleMode);
        if (!themeOnRecord && defaults.theme && getAppThemePreference() === "system") setAppTheme(defaults.theme);
      }).finally(serverAnswer.defaults);
    } else {
      serverAnswer.defaults();
    }
    // "Make default" kept in the server store comes back to a browser that forgot it.
    void syncWorkspaceDefaultWithServer(storage).finally(serverAnswer.settings);
    setAppTheme(storedTheme, false);
    setThemePreference(storedTheme);
    const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setResolvedTheme(resolveAppTheme(storedTheme, systemPrefersDark));
    pruneDeletedDesignMarks();
    inspectProjectListStorage(storage, PROJECTS_STORAGE_KEY);
    let cancelled = false;
    const { projects: storedProjects, legacyShapes } = readStoredProjects();
    let restoreRecoveredSidecars = false;
    try {
      const rawProjects = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
      projectsJsonRef.current = rawProjects ?? "[]";
      const sidecarsDue = window.localStorage.getItem(LOST_DESIGNS_SIDECARS_DUE_KEY) !== null;
      const lookedFor = window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY) !== null;
      if (sidecarsDue || (rawProjects === null && !lookedFor)) {
        restoreRecoveredSidecars = true;
        if (!sidecarsDue) {
          try {
            window.localStorage.setItem(LOST_DESIGNS_SIDECARS_DUE_KEY, "1");
          } catch {
            // Keep going with the in-memory flag if localStorage refuses writes.
          }
        }
      }
    } catch {
      projectsJsonRef.current = "[]";
    }
    storedProjects.forEach((project) => {
      if (project.revision) noteStoredRevision(project.id, project.revision);
    });
    setProjects(storedProjects);
    // A backup the page did not live to finish says where it stopped (#887).
    const interruptedBackup = takeInterruptedBackup();
    // Worded once the language is there: formatted now, a German start page would keep it in English (Antigravity round 32).
    if (interruptedBackup) void languageReady.then(() => setDashboardNotice(t("notice.backupInterrupted", { ...interruptedBackup }), true));
    void (async () => {
      const thumbnails = await loadDesignThumbnails();
      if (cancelled) return;
      thumbnails.forEach((dataUrl, projectId) => {
        if (!knownDesignThumbnails.has(projectId)) knownDesignThumbnails.set(projectId, dataUrl);
      });
      // Designs whose card the list lost come back from their stored shapes (#656), looked for once per browser.
      let recovered: RecoveredProject[] = [];
      let recoveredBefore = true;
      try {
        recoveredBefore = window.localStorage.getItem(LOST_DESIGNS_RECOVERED_KEY) !== null;
      } catch {
        // Without localStorage there is no list to have lost either.
      }
      let recoveryDone = false;
      if (!recoveredBefore) {
        try {
          recovered = await recoverOrphanedProjects(storedProjects);
          recoveryDone = true;
        } catch {
          recovered = [];
        }
        if (cancelled) return;
      }
      if (cancelled) return;
      const listed = new Set([...projectsRef.current, ...readProjects()].map((project) => project.id));
      const deleted = isDesignDeleted(deletedProjectIdsRef.current);
      const kept = recovered.filter(({ project }) => !listed.has(project.id) && !deleted(project.id));
      if (restoreRecoveredSidecars) {
        for (const { project, sidecars } of kept) {
          if (!isDesignDeleted(deletedProjectIdsRef.current)(project.id)) writeRecoveredSidecars(project.id, sidecars);
        }
      }
      const addedCards = kept
        .map(({ project }) => project)
        .filter((project) => !isDesignDeleted(deletedProjectIdsRef.current)(project.id));
      let listStored = true;
      if (addedCards.length > 0) {
        updateProjectsNow((current) => {
          const currentListed = new Set(current.map((project) => project.id));
          const currentDeleted = isDesignDeleted(deletedProjectIdsRef.current);
          const added = addedCards.filter((project) => !currentListed.has(project.id) && !currentDeleted(project.id));
          return withStoredThumbnails(added.length ? [...current, ...added] : current, knownDesignThumbnails);
        }, false);
        listStored = storeProjectListNow();
      } else {
        setProjects((current) => withStoredThumbnails(current, knownDesignThumbnails));
      }
      if (recoveryDone && listStored) {
        try {
          window.localStorage.setItem(LOST_DESIGNS_RECOVERED_KEY, String(Date.now()));
        } catch {
          // Then it looks again next time, which is what it did before.
        }
      }
      if ((recoveryDone && listStored) || recoveredBefore) {
        try {
          window.localStorage.removeItem(LOST_DESIGNS_SIDECARS_DUE_KEY);
        } catch {
          // Ignore storage write refusal.
        }
      }
    })();
    const storedFolders = readDesignFolders();
    designFoldersJsonRef.current = JSON.stringify(storedFolders);
    setDesignFolders(storedFolders);
    if (Object.keys(legacyShapes).length > 0) {
      // Asked for first, so this runs before any opening that waits for the same rules: the design then finds its
      // shapes here and is not taken for one whose content was lost.
      legacyShapesPendingRef.current = { ...legacyShapes };
      legacyShapesAwaitedRef.current = true;
      void loadEditorHistory().then(() => {
        const entries = Object.fromEntries(Object.entries(legacyShapes).map(([projectId, legacy]) => [projectId, projectShapeCacheEntry(legacy.revision, legacy.shapes)]));
        legacyShapesAwaitedRef.current = false;
        projectShapesByIdRef.current = { ...entries, ...projectShapesByIdRef.current };
        setProjectShapesById((current) => ({ ...entries, ...current }));
        void Promise.all(Object.entries(entries).map(async ([projectId, entry]) => {
          const project = storedProjects.find((candidate) => candidate.id === projectId);
          // A card that is gone has nothing to store; one that could not be stored keeps its shapes in the list.
          if (project) markEntryStored(entry, await saveProjectShapes(projectId, entry, projectShapeSaveContext(project)));
          delete legacyShapesPendingRef.current[projectId];
        })).catch(() => {
          setDashboardNotice(t("notice.projectShapesMigrateFailed"), true);
        }).finally(() => {
          // The list is written again, now without the shapes that are stored.
          setProjects((current) => [...current]);
        });
      }).catch(() => {
        // The rules did not load: the shapes stay in the list for the next visit, and an opening held back goes on.
        legacyShapesAwaitedRef.current = false;
        setProjectShapesById((current) => ({ ...current }));
        setDashboardNotice(t("notice.projectShapesMigrateFailed"), true);
      });
    }

    const openingTab = openingTabRef.current ?? (openingTabRef.current = resolveOpeningTab(safeSessionStorage()));
    const stopAnsweringOpeningTab = answerForOpeningTab(openingTab.tabId);
    const params = new URLSearchParams(window.location.search);
    const requestedProjectId = params.get("project");
    const requestedProject = requestedProjectId ? storedProjects.find((project) => project.id === requestedProjectId) : undefined;
    const startRequestedEditor = () => {
      if (requestedProject) {
        setActiveProjectId(requestedProject.id);
      } else if (!requestedProjectId && params.get("editor") === "1") {
        // An editor opened by the AI (or by hand) at a bare /?editor=1 belongs to no design: nothing would be stored and
        // Home would drop it (Discussion #2317). It gets a design of its own, made once the list is in place.
        setBareEditorStart(true);
      }
      startEditorTransition();
      setEditorStarted(true);
      setView("editor");
    };
    const abortUnfinishedOpen = (name: string) => {
      // The last opening of this design never finished, most likely the browser ran out of memory:
      // reopening it straight away would crash the page again, so the start page comes first (#1157).
      void languageReady.then(() => setDashboardNotice(t("notice.designDidNotOpen", { name }), true));
      showStartAddress();
    };
    if (params.get("editor") === "1" && requestedProject && takeUnfinishedOpening(safeLocalStorage(), requestedProject.id, openingTab.tabId)) {
      abortUnfinishedOpen(requestedProject.name);
    } else if (params.get("editor") === "1" && requestedProject && openingTab.isNewTab) {
      const foreignTabs = pendingForeignOpeningTabs(safeLocalStorage(), requestedProject.id, openingTab.tabId);
      if (foreignTabs.length > 0) {
        void anyOpeningTabAlive(foreignTabs).then((alive) => {
          if (cancelled) return;
          if (!alive && takeDeadForeignOpening(safeLocalStorage(), requestedProject.id, foreignTabs)) {
            abortUnfinishedOpen(requestedProject.name);
          } else {
            startRequestedEditor();
          }
        });
      } else {
        startRequestedEditor();
      }
    } else if (requestedProjectId && !requestedProject) {
      // A design that is not in this browser (deleted, or the address came from another one) opens no editor without a
      // design, where nothing would be stored: the start page comes, as when such a design is opened from the list.
      showStartAddress();
    } else if (params.has("codexBooleanCase") || params.get("editor") === "1") {
      startRequestedEditor();
    }
    void languageReady.then(() => setMounted(true));
    return () => {
      cancelled = true;
      stopAnsweringOpeningTab();
    };
  }, [startEditorTransition]);

  // And a default saved here goes to the store, for the other browsers.
  useEffect(() => sendSavedWorkspaceDefaultsToServer(safeLocalStorage()), []);

  // Closed or reloaded in the usual way: nothing crashed while a design opened (#1157).
  useEffect(() => {
    const forget = () => {
      const storage = safeLocalStorage();
      if (storage) forgetDesignOpening(storage, openingTabId());
    };
    window.addEventListener("pagehide", forget);
    return () => window.removeEventListener("pagehide", forget);
  }, [openingTabId]);

  useEffect(() => {
    return subscribeToAppTheme(() => {
      const nextPref = getAppThemePreference();
      setThemePreference(nextPref);
      const systemPrefersDark = typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
        : false;
      setResolvedTheme(resolveAppTheme(nextPref, systemPrefersDark));
    });
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyCurrentTheme = () => {
      setResolvedTheme(resolveAppTheme(themePreference, media.matches));
      applyAppTheme(themePreference, media.matches);
    };
    storeAppTheme(safeLocalStorage(), themePreference);
    applyCurrentTheme();
    if (themePreference !== "system") return;
    media.addEventListener("change", applyCurrentTheme);
    return () => media.removeEventListener("change", applyCurrentTheme);
  }, [mounted, themePreference]);

  useEffect(() => {
    if (!mounted) return;
    void refreshSharedProjects();
  }, [mounted, refreshSharedProjects]);

  // The place with more designs gets the first tab, and opens first unless a tab was already picked.
  useEffect(() => {
    if (!mounted || serverTabFirst !== null || !sharedProjectsEnabled || sharedTotal === null) return;
    const first = sharedTotal > projects.filter((project) => !project.sharedProject).length;
    setServerTabFirst(first);
    if (first && !tabChosenRef.current) {
      dashboardSectionRef.current = "shared";
      setDashboardSection("shared");
    }
  }, [mounted, projects, serverTabFirst, sharedProjectsEnabled, sharedTotal]);

  useEffect(() => {
    if (!mounted) return;
    const storageProjects = mergeProjectsForStorage(projects, deletedProjectIdsRef.current);
    // The card pictures go to their own database; the list in localStorage stays small (#656).
    storageProjects.forEach((project) => {
      if (!isInlineThumbnail(project.thumbnailUrl) || knownDesignThumbnails.get(project.id) === project.thumbnailUrl) return;
      knownDesignThumbnails.set(project.id, project.thumbnailUrl);
      void saveDesignThumbnail(project.id, project.thumbnailUrl).catch(() => undefined);
    });
    const pendingLegacy = legacyShapesPendingRef.current;
    const serialized = JSON.stringify(projectListForLocalStorage(storageProjects).map((project) => (
      pendingLegacy[project.id] ? { ...project, designShapes: pendingLegacy[project.id].shapes } : project
    )));
    if (sameListBesidesTimes(projectsJsonRef.current, serialized)) {
      // Also when there is nothing to write: another tab's designs are in the list, but not on this page yet.
      setProjects((current) => withDesignsOfOtherTabs(current, storageProjects.filter((project) => !deletedProjectIdsRef.current.has(project.id))));
      return;
    }
    // Never overwrite a damaged or unreadable stored list with "[]".
    const storage = safeLocalStorage();
    if (serialized === "[]" && inspectProjectListStorage(storage, PROJECTS_STORAGE_KEY) !== "ok") {
      return;
    }
    // A list that does not fit leaves the one before it in place (#656). The browser's own text
    // ("QuotaExceededError ... exceeded the quota") helps nobody.
    if (!writeProjectList(storage, PROJECTS_STORAGE_KEY, serialized)) {
      listNotStored();
      setDashboardNotice(t("notice.projectListSaveFailed"), true);
      return;
    }
    projectsJsonRef.current = serialized;
    unlistedProjectsRef.current.clear();
    markDeletionsLeft();
    if (projectListsDiffer(storageProjects, projects)) {
      // A change made since comes with a list of its own, which is written right after this one.
      setProjects((current) => (current === projects ? storageProjects : current));
    }
  }, [mounted, projects]);

  // With a design to keep, ask the browser not to clear the storage first (lib/persistentStorage.ts).
  useEffect(() => {
    if (mounted && projects.length > 0) void requestPersistentStorage();
  }, [mounted, projects.length]);

  // Closing the window while a save is still being written would lose it; the
  // browser asks first. A save takes well under a second, so this rarely shows.
  useEffect(() => {
    const hasPendingSave = () => (
      Object.keys(projectShapeSaveQueuesRef.current).length > 0
      || Object.values(sharedSavesRef.current).some((step) => !readingSharedRef.current.has(step))
      || Boolean(activeProjectIdRef.current && serverPartsOf(activeProjectIdRef.current).sending())
      || hasPendingSketchDraftWrites()
    );
    const warnWhileSaving = (event: BeforeUnloadEvent) => {
      // A change of the last moment has not reached the save queue yet (the editor gathers changes for a moment
      // before it hands them on), so the tab would close without a word. Asking the editor to hand them on now
      // is done at once and does nothing when nothing waits.
      window.dispatchEvent(new Event(SAVE_NOW_EVENT));
      // Also once a save has failed: the newest state lives only in this tab then (#1652).
      if (!hasPendingSave() && unsavedProjectsRef.current.size === 0 && !hasUnstoredSketchDrafts()) return;
      // "Reload anyway" in the update notice was the answer already (#1639).
      if (leaveGuardReleased()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnWhileSaving);
    // A reload layerling starts itself waits for this and does not throw an unstored design away (#1639).
    provideDesignSaveState(() => ({
      saving: hasPendingSave(),
      unsaved: unsavedProjectsRef.current.size > 0 || hasUnstoredSketchDrafts(),
    }));
    return () => window.removeEventListener("beforeunload", warnWhileSaving);
  }, []);

  useEffect(() => {
    let checkTimer = 0;
    /** Designs kept although the stored list does not have them. */
    const kept = new Set<string>();
    /**
     * A tab still running an older layerling deletes without a mark. The shapes of its designs were in the browser and
     * are not any more, which tells them from those that were only left out. One whose shapes were never seen there may
     * be on its way, or unsaved in another tab, and stays.
     */
    const checkKeptDesigns = async () => {
      const ids = [...kept];
      kept.clear();
      const stored = new Set(await storedProjectShapeIds());
      const gone = projectsRef.current.filter((project) => ids.includes(project.id) && seenStoredDesigns.has(project.id)
        && !stored.has(project.id) && !projectShapeSaveQueuesRef.current[project.id]
        && !unsavedProjectsRef.current.has(project.id) && !legacyShapesPendingRef.current[project.id]).map((project) => project.id);
      stored.forEach((projectId) => seenStoredDesigns.add(projectId));
      if (!gone.length) return;
      // The one on screen: its editor closes with this list, as for a marked deletion below.
      const onScreen = viewRef.current === "editor" && gone.find((id) => id === activeProjectIdRef.current && !deletedProjectIdsRef.current.has(id));
      const openGone = onScreen ? projectsRef.current.find((project) => project.id === onScreen) : undefined;
      if (openGone) setDashboardNotice(t("notice.deletedInOtherTab", { name: openGone.name }), true);
      gone.forEach((projectId) => {
        seenStoredDesigns.delete(projectId);
        void deleteSketchDraft(projectId).catch(() => undefined);
      });
      forgetUnsavedDesigns(gone);
      updateProjectsNow((list) => list.filter((project) => !gone.includes(project.id)));
    };
    /** Shapes of a very old design that another tab has moved out of the list: putting them back would go on forever. */
    const dropMovedShapes = async (projectIds: string[]) => {
      const stored = new Set(await storedProjectShapeIds());
      for (const projectId of projectIds) if (stored.has(projectId)) delete legacyShapesPendingRef.current[projectId];
    };
    void checkKeptDesigns().catch(() => undefined);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== PROJECTS_STORAGE_KEY) return;
      try {
        projectsJsonRef.current = window.localStorage.getItem(PROJECTS_STORAGE_KEY) ?? "[]";
      } catch {
        projectsJsonRef.current = event.newValue ?? "[]";
      }
      const deleted = isDesignDeleted(deletedProjectIdsRef.current, readDeletedDesignMarks());
      const { projects: stored, legacyShapes } = readStoredProjects(undefined, deleted);
      const moved = stored.filter(({ id }) => legacyShapesPendingRef.current[id] && !legacyShapes[id]).map(({ id }) => id);
      if (moved.length) void dropMovedShapes(moved).catch(() => undefined);
      // Written over by this tab before it heard of it, the other tab's list is only in the event (#3049).
      const listed = joinDesignLists(stored, readStoredProjects(event.newValue, deleted).projects, deleted);
      // The effect that saves the list puts back what the stored one lacks.
      const joined = (mine: DashboardProject[]) => withStoredThumbnails(joinDesignLists(listed, mine, deleted), knownDesignThumbnails);
      const next = joined(projectsRef.current);
      const storedIds = new Set(stored.map((project) => project.id));
      for (const { id } of next) if (!storedIds.has(id)) kept.add(id);
      if (kept.size || next.some(({ id }) => !seenStoredDesigns.has(id))) {
        window.clearTimeout(checkTimer);
        checkTimer = window.setTimeout(() => void checkKeptDesigns().catch(() => undefined), KEPT_DESIGN_CHECK_MS);
      }
      // Another tab has written the server file, or tied the design to another one or to none: what it holds beside the bodies is not known here any more.
      for (const id of serverFilesChanged(projectsRef.current, next)) {
        const entry = projectShapesByIdRef.current[id];
        const [before, now] = [projectsRef.current, next].map((list) => list.find((project) => project.id === id)?.sharedProject);
        const sameFile = before && now && (before.fileName === now.fileName || serverPartsOf(id).recorded());
        serverPartsOf(id).wroteElsewhere(now ? (sameFile ? now.revision : undefined) : null, entry && editorHistoryLoaded ? { at: entry.revision, mine: designPartsOf(entry), bodies: bodiesFingerprint(entry.shapes) } : null);
      }
      const deletedElsewhere = [...new Set([...projectsRef.current.map((project) => project.id), ...unsavedProjectsRef.current.keys()])].filter((id) => deleted(id));
      if (deletedElsewhere.length) {
        // The one on screen: its editor closes with this list, and what was drawn last goes with it. That is said.
        const onScreen = viewRef.current === "editor" && deletedElsewhere.find((id) => id === activeProjectIdRef.current && !deletedProjectIdsRef.current.has(id));
        const gone = onScreen && projectsRef.current.find((project) => project.id === onScreen);
        if (gone) setDashboardNotice(t("notice.deletedInOtherTab", { name: gone.name }), true);
        deletedElsewhere.forEach((id) => {
          deletedProjectIdsRef.current.add(id);
          unsavedProjectsRef.current.delete(id);
          overtakenUnsavedRef.current.delete(id);
          lastStoredRevisionRef.current.delete(id);
          lastWrittenRevisionRef.current.delete(id);
          otherTabSavedRevisionRef.current.delete(id);
          unsavedRescueTracker.forget(id);
          claimSupersededRef.current.delete(id);
          pendingSketchDraftClearRef.current.delete(id);
          trimmedHistoryToldRef.current.delete(id);
          wakeWaitingProjectSaves(id);
          void deleteSketchDraft(id).catch(() => undefined);
        });
        setUnsavedDesignsById((current) => {
          let changed = false;
          const updated = { ...current };
          deletedElsewhere.forEach((id) => {
            if (id in updated) {
              delete updated[id];
              changed = true;
            }
          });
          return changed ? updated : current;
        });
        setProjectShapesById((current) => {
          let changed = false;
          const updated = { ...current };
          deletedElsewhere.forEach((id) => {
            if (id in updated) {
              delete updated[id];
              changed = true;
            }
          });
          return changed ? updated : current;
        });
      }
      // Record any newer saved revision written by another tab while this tab holds unsaved changes,
      // so deferred finishes (sketch/group/drag/CAD) never overwrite the other tab's saved work.
      for (const project of listed) {
        if (deleted(project.id)) continue;
        const otherRev = project.revision ?? 0;
        if (unsavedProjectsRef.current.has(project.id)) {
          const knownRev = lastStoredRevisionRef.current.get(project.id)
            ?? projectsRef.current.find((candidate) => candidate.id === project.id)?.revision
            ?? 0;
          if (otherRev > knownRev) {
            otherTabSavedRevisionRef.current.set(
              project.id,
              Math.max(otherTabSavedRevisionRef.current.get(project.id) ?? 0, otherRev),
            );
          }
        } else if (!(project.id in projectShapeSaveQueuesRef.current) && !projectShapesByIdRef.current[project.id] && otherRev > 0) {
          noteStoredRevision(project.id, otherRev);
        }
      }
      setProjects(joined);
      for (const overtakenId of inactiveOvertakenUnsavedIds({
        listed: next,
        activeProjectId: activeProjectIdRef.current,
        unsaved: unsavedProjectsRef.current,
        cachedRevisions: projectShapesByIdRef.current,
        storedRevisions: lastStoredRevisionRef.current,
        isDeleted: deleted,
      })) {
        rescueInactiveOvertakenRef.current(overtakenId);
      }
      if (next.some((project) => !project.thumbnailUrl)) {
        void loadDesignThumbnails().then((thumbnails) => {
          thumbnails.forEach((dataUrl, projectId) => knownDesignThumbnails.set(projectId, dataUrl));
          setProjects((current) => withStoredThumbnails(current, knownDesignThumbnails));
        });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearTimeout(checkTimer);
    };
  }, []);

  // The folders are kept beside the list of designs, and another tab sees a change at once.
  useEffect(() => {
    if (!mounted) return;
    // With what another tab has put there meanwhile, as for the designs (#3049).
    const folders = joinDesignFolders(designFolders, readDesignFolders(), isDesignDeleted(deletedProjectIdsRef.current, readDeletedDesignMarks()));
    const serialized = JSON.stringify(folders);
    if (!sameListBesidesTimes(designFoldersJsonRef.current, serialized)) {
      try {
        window.localStorage.setItem(DESIGN_FOLDERS_STORAGE_KEY, serialized);
        designFoldersJsonRef.current = serialized;
        markDeletionsLeft();
      } catch {
        setDashboardNotice(t("notice.projectListSaveFailed"), true);
      }
    }
    if (serialized !== JSON.stringify(designFolders)) setDesignFolders((current) => (current === designFolders ? folders : current));
  }, [designFolders, mounted]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== DESIGN_FOLDERS_STORAGE_KEY) return;
      try {
        designFoldersJsonRef.current = window.localStorage.getItem(DESIGN_FOLDERS_STORAGE_KEY) ?? "[]";
      } catch {
        designFoldersJsonRef.current = event.newValue ?? "[]";
      }
      const deleted = isDesignDeleted(deletedProjectIdsRef.current, readDeletedDesignMarks());
      const listed = joinDesignFolders(readDesignFolders(), readDesignFolders(event.newValue), deleted);
      // The effect above puts back what the stored list lacks.
      setDesignFolders((mine) => joinDesignFolders(listed, mine, deleted));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // A folder that is gone (deleted here or in another tab) is no place to stand in.
  useEffect(() => {
    if (openFolderId && !designFolders.some((folder) => folder.id === openFolderId)) setOpenFolderId(null);
  }, [designFolders, openFolderId]);

  useEffect(() => {
    if (!activeProjectId) return;
    if (projects.some((project) => project.id === activeProjectId)) return;
    setActiveProjectId(null);
    setView("dashboard");
    if (typeof window !== "undefined") {
      showStartAddress();
    }
  }, [activeProjectId, projects]);

  useEffect(() => {
    if (!mounted || !activeProjectId) return;
    const activeProject = projects.find((project) => project.id === activeProjectId);
    if (!activeProject) return;
    const cached = projectShapesById[activeProjectId];
    const otherTabPendingRev = otherTabSavedRevisionRef.current.get(activeProjectId) ?? 0;
    if (cached && cached.revision >= (activeProject.revision ?? 0) && otherTabPendingRev === 0) return;
    // Its shapes are still being brought into form (a very old design): this runs again when they are there, and no
    // opening mark is set that nothing would take away.
    if (legacyShapesAwaitedRef.current && legacyShapesPendingRef.current[activeProjectId]) return;
    const hasUnsavedHere = cached !== undefined && unsavedProjectsRef.current.has(activeProjectId);
    if (hasUnsavedHere) {
      const hold = unsavedSyncGuardRef.current?.();
      if (hold && shouldDeferUnsavedTakeover(hold)) {
        deferredUnsavedTakeoverRef.current = true;
        return;
      }
      deferredUnsavedTakeoverRef.current = false;
    }

    let canceled = false;
    // Only mark an initial opening of a design not yet loaded in this tab; reloading an update from another tab while
    // already open must not re-arm the crash guard (#1157).
    const tabId = openingTabId();
    const markedOpening = cached === undefined;
    if (markedOpening) {
      markDesignOpening(safeLocalStorage(), activeProjectId, tabId);
    }
    const serverParts = serverPartsOf(activeProjectId);
    const known = activeProject.sharedProject !== undefined && serverParts.recorded();
    const mayBeOnlyHere = cached !== undefined && activeProject.sharedProject !== undefined && !unsavedProjectsRef.current.has(activeProjectId) && isOnlyHere(activeProjectId);
    void Promise.all([loadProjectShapes(activeProjectId), loadEditorHistory()])
      .then(async ([record]) => {
        const read = record ? projectShapeCacheEntry(Math.max(record.revision, 1), record.shapes ?? [], record.history, record.historyIndex, record.assets, record.attachments) : null;
        const replaced = () => reconcileLoadedProjectShapeCacheEntry(projectShapesByIdRef.current[activeProjectId], read!, read!.revision) === read;
        if (!canceled && mayBeOnlyHere && read && !serverParts.waiting() && replaced()) {
          await keepOnlyHere(activeProject, heldDesignState(read));
          // Kept, sent before, or the same: nothing of here is unsaved any more.
          if (!canceled && replaced()) clearUnsavedProject(activeProjectId, read.revision);
        }
        if (canceled || !known || !read || serverParts.waiting()) return { record, read };
        // Read back after a reload, or stored by another tab: what of it never reached the server file is still known
        // (lib/serverDesignParts.ts). An editor that has newer changes keeps them, and what is known of those.
        const live = projectShapesByIdRef.current[activeProjectId];
        if (serverParts.holds && reconcileLoadedProjectShapeCacheEntry(live, read, read.revision) !== read) return { record, read };
        const [mine, bodies] = [designPartsOf(read), bodiesFingerprint(read.shapes)];
        serverParts.restore(record!.revision, mine, bodies);
        if (!serverParts.holds && serverParts.unsent(mine, bodies) && serverParts.ofAnotherTab() && await openInAnotherTab(activeProjectId)) serverParts.leaveToOtherTab();
        return { record, read };
      })
      .then(({ record, read }) => {
        // A newer run of this effect (the list written back, the design switched) owns the opening mark and its timer;
        // this one arms none, or it would clear the mark of a later opening (Antigravity, #2411).
        if (canceled) return;
        // A very old design whose shapes still stand in the list, because the rules did not load when the start page
        // came up (offline, a newer release on the server): they are there now, so its shapes come in and are stored
        // as a design of their own, as the start page would have done. It is not taken for a design whose content was
        // lost, and a second opening does not start it empty over them (Antigravity, round 22).
        const legacy = record ? undefined : legacyShapesPendingRef.current[activeProjectId];
        if (legacy) {
          if (markedOpening) window.setTimeout(() => clearDesignOpening(safeLocalStorage(), activeProjectId, tabId), DESIGN_OPENED_AFTER_MS);
          const legacyEntry = projectShapeCacheEntry(Math.max(legacy.revision, activeProject.revision ?? 0, 1), legacy.shapes);
          projectShapesByIdRef.current = { ...projectShapesByIdRef.current, [activeProjectId]: legacyEntry };
          setProjectShapesById((current) => (current[activeProjectId] ? current : { ...current, [activeProjectId]: legacyEntry }));
          void saveProjectShapes(activeProjectId, legacyEntry, projectShapeSaveContext(activeProject)).then(() => {
            delete legacyShapesPendingRef.current[activeProjectId];
            // The list is written again, now without the shapes that are stored.
            setProjects((current) => [...current]);
          }).catch(() => {
            setDashboardNotice(t("notice.projectShapesMigrateFailed"), true);
          });
          return;
        }
        // The card counts shapes, but the browser holds nothing for the design: its content was lost (the browser
        // cleared its storage, #2411). Opened empty, the first save would write the empty design over the card for
        // good. It stays on the start page instead, with a word on where the design can come back from; opening it a
        // second time starts it empty, so a card that cannot come back is not stuck.
        // Its opening mark goes at once, as for a design that could not be read: left for the usual 10 s, it would
        // greet the next opening with "did not open last time" and clear the mark of a design opened meanwhile.
        if (!record && activeProject.shapes > 0 && !projectShapesByIdRef.current[activeProjectId]
          && !contentMissingShownRef.current.has(activeProjectId)) {
          if (markedOpening) clearDesignOpening(safeLocalStorage(), activeProjectId, tabId);
          contentMissingShownRef.current.add(activeProjectId);
          setDashboardNotice(t("notice.designContentMissing", { name: activeProject.name }), true);
          setActiveProjectId(null);
          // No empty editor is left behind the start page (with its canvas and its place in the AI bridge).
          setEditorStarted(false);
          setEditorLoading(false);
          setView("dashboard");
          showStartAddress();
          return;
        }
        if (markedOpening) window.setTimeout(() => clearDesignOpening(safeLocalStorage(), activeProjectId, tabId), DESIGN_OPENED_AFTER_MS);
        // Stored by a newer layerling in this browser and opened by an older one, say after the server went back a version.
        if (record && "savedWithNewerVersion" in record) warnOfNewerDesign(activeProject.name, record.savedWithNewerVersion);
        const loadedRevision = record?.revision ?? 0;
        const revision = Math.max(activeProject.revision ?? 0, loadedRevision, 1);
        const loadedEntry = read ?? projectShapeCacheEntry(1, []);
        const entry = loadedEntry.revision === revision ? loadedEntry : { ...loadedEntry, revision };
        storedShapeEntriesRef.current.add(entry);
        readShapeEntriesRef.current.add(entry);
        keptOnlyHereRef.current.delete(activeProjectId);
        const existingNow = projectShapesByIdRef.current[activeProjectId];
        const otherTabPending = otherTabSavedRevisionRef.current.get(activeProjectId) ?? 0;
        const baseStored = lastStoredRevisionRef.current.get(activeProjectId) ?? 0;
        const forcedOtherTabTakeover = Boolean(otherTabPending > 0 && read && loadedRevision > baseStored);
        const replacesUnsaved = Boolean(
          existingNow
          && read
          && unsavedProjectsRef.current.has(activeProjectId)
          && !serverParts.waiting()
          && (forcedOtherTabTakeover || reconcileLoadedProjectShapeCacheEntry(existingNow, entry, loadedRevision) === entry),
        );
        if (replacesUnsaved) {
          const holdNow = unsavedSyncGuardRef.current?.();
          if (holdNow && shouldDeferUnsavedTakeover(holdNow)) {
            deferredUnsavedTakeoverRef.current = true;
            return;
          }
          rescueUnsavedDesignRef.current(activeProject, existingNow!, entry, {
            replaceActive: { projectId: activeProjectId, entry, loadedRevision, force: forcedOtherTabTakeover },
          });
        } else {
          if (loadedRevision > 0 && !unsavedProjectsRef.current.has(activeProjectId)) {
            noteStoredRevision(activeProjectId, loadedRevision);
          }
          setProjectShapesById((current) => {
            // IndexedDB reads are asynchronous. A local edit/import can update the live
            // cache while this older read is still in flight; never let that stale read
            // replace newer in-memory shapes. Bump the preserved entry to the requested
            // project revision so this effect does not immediately retry the same load.
            const existing = current[activeProjectId];
            const reconciled = reconcileLoadedProjectShapeCacheEntry(existing, entry, loadedRevision);
            if (reconciled === existing) return current;
            return {
              ...current,
              [activeProjectId]: reconciled,
            };
          });
        }
        if ((record && "relievedMeshes" in record && record.relievedMeshes > 0)
          || (record && !record.lylPackage && !record.skfPackage && loadedRevision > 0)) {
          // The lighter meshes (Discussion #1042) or legacy record are saved at the revision read from disk, serialized
          // in the project's save queue so deletion/backup waits for it and live edits outrank it.
          const projectId = activeProjectId;
          const supersededAlready = (newestRequestedRevision.get(projectId) ?? 0) > loadedEntry.revision;
          if (!supersededAlready && !isDesignDeleted(deletedProjectIdsRef.current)(projectId)) {
            const previousSave = projectShapeSaveQueuesRef.current[projectId] ?? Promise.resolve();
            const saveContext = projectShapeSaveContext(activeProject);
            const queuedSave = previousSave.catch(() => undefined).then(() => (
              isDesignDeleted(deletedProjectIdsRef.current)(projectId)
                ? { skipped: true as const }
                : saveProjectShapesWhenIdle(projectId, loadedEntry, saveContext)
            ));
            projectShapeSaveQueuesRef.current[projectId] = queuedSave;
            void queuedSave.catch(() => {
              // The stored design stays as it was and can retry on the next opening.
            }).finally(() => {
              if (projectShapeSaveQueuesRef.current[projectId] === queuedSave) {
                delete projectShapeSaveQueuesRef.current[projectId];
              }
            });
          }
        }
      })
      .catch((error) => {
        // A design that could not be read did not crash the page.
        if (markedOpening) clearDesignOpening(safeLocalStorage(), activeProjectId, tabId);
        if (canceled) return;
        // Live editor changes that came in while the read was pending stay as they are.
        if (projectShapesByIdRef.current[activeProjectId]) {
          setDashboardNotice(localizedThrownError(error, t("notice.projectShapesLoadFailed")), true);
          return;
        }
        // It does not open as an empty design: the editor would save that empty design over the stored one at the
        // first change, the card would count 0 and a backup or a copy would take the empty one (#1638, #1639).
        // Back on the start page the stored design is untouched and can be opened again or without history.
        const reason = localizedThrownError(error, t("notice.projectShapesLoadFailed"));
        const notice = t("notice.designNotOpened", { name: activeProject.name, reason });
        setDashboardNotice(notice, true);
        if (shouldProbeLylRecovery(error)) {
          const failedProjectId = activeProjectId;
          const failedProjectName = activeProject.name;
          void readStoredProjectPackage(failedProjectId).then(async (storedPackage) => {
            if (!storedPackage) return;
            const { recoverReadableLylProject } = await loadLylProject();
            const recovered = await recoverReadableLylProject(storedPackage, { inPassing: true }).catch(() => null);
            if (!recovered) return;
            setDashboardNoticeAction({
              notice,
              label: t("notice.openReadableBodies"),
              run: () => void openRecoveredFromBytesRef.current(storedPackage, failedProjectName),
            });
          }).catch(() => undefined);
        }
        setActiveProjectId(null);
        setEditorStarted(false);
        setEditorLoading(false);
        setView("dashboard");
        showStartAddress();
      });
    return () => {
      canceled = true;
    };
  }, [activeProjectId, mounted, openingTabId, projectShapesById, projects, unsavedTakeoverTick, view]);

  useEffect(() => {
    if (!editorLoading || view !== "editor") return;
    if (activeProjectId) {
      const activeProject = projects.find((project) => project.id === activeProjectId);
      const activeEntry = projectShapesById[activeProjectId];
      if (!activeProject || !activeEntry) return;
    }

    const elapsed = Date.now() - editorLoadingStartedAtRef.current;
    const remaining = Math.max(0, EDITOR_SKELETON_MIN_DURATION_MS - elapsed);
    let rafId: number | null = null;
    const timer = window.setTimeout(() => {
      rafId = window.requestAnimationFrame(() => setEditorLoading(false));
    }, remaining);
    return () => {
      window.clearTimeout(timer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [activeProjectId, editorLoading, projectShapesById, projects, view]);

  // The designs of this browser that the folder counts, without the ones that live on the server.
  // A project that lives on the server belongs in the folder, not twice in one view; if the server is
  // out of reach the local copy is all there is, so then it appears here rather than vanishing.
  const localDesigns = useMemo(() => (sharedProjectsEnabled ? projects.filter((project) => !project.sharedProject) : projects), [projects, sharedProjectsEnabled]);
  // Read anew on the way back from the editor too, which notes a design saved as a .lyl.
  const localDesignIds = useMemo(() => localDesigns.map((project) => project.id).join("\n"), [localDesigns]);
  useEffect(() => {
    if (localDesignIds) noteDesignsSeen(localDesignIds.split("\n"), Date.now());
    setDesignBackups(readDesignBackups());
  }, [localDesignIds, view]);
  const baseProjectDescriptions = useMemo(() => {
    void descriptionsReloadAll;
    return new Map(localDesigns.map((project) => [project.id, readDesignDescription(project.id)]));
  }, [localDesigns, descriptionsReloadAll]);
  baseDescriptionsRef.current = baseProjectDescriptions;
  const projectDescriptions = useMemo(() => {
    if (descriptionUpdates.forBase !== baseProjectDescriptions || descriptionUpdates.values.size === 0) {
      return baseProjectDescriptions;
    }
    const merged = new Map(baseProjectDescriptions);
    descriptionUpdates.values.forEach((text, id) => {
      if (merged.has(id)) merged.set(id, text);
    });
    return merged;
  }, [baseProjectDescriptions, descriptionUpdates]);

  const normalizedQuery = designQuery(query);
  const searchDescriptions = normalizedQuery ? projectDescriptions : null;
  const visibleProjects = useMemo(() => {
    // A search looks through every folder; otherwise the open folder shows what is in it.
    const folderIds = normalizedQuery ? null : new Set(designFolders.map((folder) => folder.id));
    const filtered = normalizedQuery
      ? localDesigns.filter((project) => designMatchesQuery({ name: project.name, description: searchDescriptions!.get(project.id) ?? "" }, normalizedQuery))
      : localDesigns.filter((project) => (project.folderId && folderIds!.has(project.folderId) ? project.folderId : null) === openFolderId);
    return sortDesigns(filtered, sortMode);
    // The language: names are sorted as it sorts them, here and in the lists below.
  }, [designFolders, localDesigns, normalizedQuery, openFolderId, searchDescriptions, sortMode, language]);

  const visibleFolders = useMemo(() => {
    const matching = normalizedQuery
      ? designFolders.filter((folder) => nameMatchesQuery(folder.name, normalizedQuery))
      : childFolders(designFolders, openFolderId);
    return sortDesignFolders(matching, designFolders, localDesigns, sortMode);
  }, [designFolders, localDesigns, normalizedQuery, openFolderId, sortMode, language]);

  const createFolder = (name: string) => {
    // Where it was asked for, also when another folder is opened during the wait.
    const parentId = openFolderIdRef.current;
    void (async () => {
      await serverAnswer.wait();
      // With new designs on the server, a folder belongs there too: one in the browser would only ever stay empty.
      if (newDesignsGoToServer()) {
        const made = await createStoreFolderRef.current(name);
        if (made) setDashboardNotice(t("notice.folderMadeOnServer", { name: name.trim() }));
        return;
      }
      // The name was free when it was typed; the same one asked for again during the wait gets a number.
      setDesignFolders((current) => createDesignFolder(current, suggestDesignFolderName(current, name, folderOfDesign(current, parentId)), parentId, createLocalId("folder"), Date.now()));
    })();
  };
  const changeFolders = (change: (folders: DesignFolder[]) => DesignFolder[]) => {
    setDesignFolders((current) => stampChangedFolders(current, change(current)));
  };
  const renameFolder = (folderId: string, name: string) => {
    changeFolders((current) => renameDesignFolder(current, folderId, name));
  };
  const deleteFolder = (folderId: string) => {
    // With what another tab has stored and this one has not heard of yet: a design moved into the folder there goes up
    // with the others, and into the folder it lies in by now. Read before the mark, which takes it out of every list.
    const deleted = isDesignDeleted(deletedProjectIdsRef.current, readDeletedDesignMarks());
    const folders = joinDesignFolders(designFolders, readDesignFolders(), deleted);
    const folder = folders.find((entry) => entry.id === folderId);
    if (!folder) return;
    const stored = readStoredProjects(undefined, deleted).projects;
    markFoldersDeleted([folderId]);
    setDesignFolders((current) => {
      // A folder another tab put in there and this one hears of only now is moved out as well, and says when.
      const joined = joinDesignFolders(current, folders, (id) => id !== folderId && deleted(id));
      return stampChangedFolders(joined, deleteDesignFolder(joined, [], folderId).folders);
    });
    setProjects((current) => {
      const known = withStoredThumbnails(joinDesignLists(stored, current, deleted), knownDesignThumbnails);
      return stampChangedCards(known, deleteDesignFolder(folders, known, folderId).designs);
    });
    if (openFolderId === folderId) setOpenFolderId(folder.parentId);
    setDashboardNotice(t("notice.folderDeleted", { name: folder.name }));
  };
  const moveDesign = (projectId: string, folderId: string | null) => {
    const project = projects.find((entry) => entry.id === projectId);
    if (!project || folderOfDesign(designFolders, project.folderId) === folderId) return;
    setProjects((current) => stampChangedCards(current, moveDesignsToFolder(current, [projectId], folderId)));
    const target = folderId ? designFolders.find((folder) => folder.id === folderId) : null;
    setDashboardNotice(target ? t("notice.movedToFolder", { name: project.name, folder: target.name }) : t("notice.movedToRoot", { name: project.name }));
  };
  // From the move dialog (Discussion #2502): the folder is made in the one the dialog names and the design goes into it.
  const moveDesignToNewFolder = (projectId: string, name: string, parentId: string | null) => {
    const project = projects.find((entry) => entry.id === projectId);
    if (!project || !name.trim()) return;
    const folderId = createLocalId("folder");
    setDesignFolders((current) => createDesignFolder(current, name, parentId, folderId, Date.now()));
    setProjects((current) => stampChangedCards(current, moveDesignsToFolder(current, [projectId], folderId)));
    setDashboardNotice(t("notice.movedToFolder", { name: project.name, folder: name.trim() }));
  };
  // The designs chosen in the list move together (Discussion #2562); one design goes the way of the card's menu.
  const moveDesigns = (projectIds: string[], folderId: string | null) => {
    const moving = projects.filter((entry) => projectIds.includes(entry.id) && folderOfDesign(designFolders, entry.folderId) !== folderId);
    if (moving.length === 0) return;
    if (moving.length === 1) {
      moveDesign(moving[0].id, folderId);
      return;
    }
    setProjects((current) => stampChangedCards(current, moveDesignsToFolder(current, moving.map((entry) => entry.id), folderId)));
    const target = folderId ? designFolders.find((folder) => folder.id === folderId) : null;
    setDashboardNotice(target
      ? tPlural(moving.length, "notice.movedManyToFolder", "notice.movedManyToFolder", { folder: target.name })
      : tPlural(moving.length, "notice.movedManyToRoot", "notice.movedManyToRoot"));
  };
  const moveDesignsToNewFolder = (projectIds: string[], name: string, parentId: string | null) => {
    const moving = projects.filter((entry) => projectIds.includes(entry.id));
    if (moving.length === 0 || !name.trim()) return;
    if (moving.length === 1) {
      moveDesignToNewFolder(moving[0].id, name, parentId);
      return;
    }
    const folderId = createLocalId("folder");
    setDesignFolders((current) => createDesignFolder(current, name, parentId, folderId, Date.now()));
    setProjects((current) => stampChangedCards(current, moveDesignsToFolder(current, moving.map((entry) => entry.id), folderId)));
    setDashboardNotice(tPlural(moving.length, "notice.movedManyToFolder", "notice.movedManyToFolder", { folder: name.trim() }));
  };
  const moveFolder = (folderId: string, targetId: string | null) => {
    changeFolders((current) => moveDesignFolder(current, folderId, targetId));
  };

  const visibleSharedProjects = useMemo(() => {
    const normalizedQuery = designQuery(query);
    const filtered = normalizedQuery ? sharedProjects.filter((project) => designMatchesQuery(project, normalizedQuery)) : sharedProjects;
    return sortDesigns(filtered, sortMode);
  }, [query, sharedProjects, sortMode, language]);

  const openEditor = (projectId: string | null, options: { allowMissingFromStorage?: boolean; keepQuery?: boolean } = {}) => {
    // Another design takes the place of the open one (a file dropped into the editor, opened by an AI or from the file
    // manager), and the editor is taken down with it: what waits there for a pause, a half drawn sketch too, is stored
    // first. Here and not as the editor goes: it goes as well where its design was deleted or replaced by a backup.
    const leaving = activeProjectIdRef.current;
    if (leaving && leaving !== projectId) window.dispatchEvent(new Event(SAVE_NOW_EVENT));
    if (projectId && typeof window !== "undefined" && !options.allowMissingFromStorage) {
      const deleted = isDesignDeleted(deletedProjectIdsRef.current, readDeletedDesignMarks());
      const storedProjects = joinDesignLists(readStoredProjects(undefined, deleted).projects, projectsRef.current, deleted);
      const storedProject = storedProjects.find((project) => project.id === projectId);
      if (!storedProject) {
        setProjects(storedProjects);
        setActiveProjectId(null);
        setView("dashboard");
        showStartAddress();
        return;
      }
      setProjects(storedProjects.map((project) => (project.id === projectId ? { ...project, updatedAt: Date.now() } : project)));
    } else if (projectId) {
      setProjects((current) => current.map((project) => (project.id === projectId ? { ...project, updatedAt: Date.now() } : project)));
    }
    startEditorTransition();
    navigationRunRef.current += 1;
    editorsOpenedRef.current += 1;
    setActiveProjectId(projectId);
    setEditorStarted(true);
    setView("editor");
    if (typeof window !== "undefined") {
      showDesignAddress(editorAddress(projectId, options.keepQuery ? window.location.search : undefined), tabMayClose());
      if (hasStartBelow()) startLaidRef.current = true;
    }
  };

  const updateProjectSnapshot = useCallback(async (snapshot: { image: string; projectId: string; shapes: number }, signal?: AbortSignal) => {
    const version = Date.now();
    if (signal?.aborted) throw new DOMException("Thumbnail upload aborted", "AbortError");
    if (STATIC_EXPORT_BUILD) {
      setProjects((current) =>
        current.map((project) =>
          project.id === snapshot.projectId
            ? { ...project, shapes: snapshot.shapes, thumbnailUrl: snapshot.image, thumbnailVersion: version, updatedAt: version }
            : project,
        ),
      );
      return;
    }

    setProjects((current) =>
      current.map((project) => (project.id === snapshot.projectId ? { ...project, shapes: snapshot.shapes, updatedAt: version } : project)),
    );
    try {
      const response = await fetch("/api/project-thumbnail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl: snapshot.image, projectId: snapshot.projectId }),
        signal,
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(payload?.error ?? t("error.thumbnailSave"));
      }
      const payload = await response.json() as { version?: number };
      if (signal?.aborted) throw new DOMException("Thumbnail upload aborted", "AbortError");
      const nextVersion = payload?.version ?? Date.now();
      const thumbnailUrl = `/api/project-thumbnail?projectId=${encodeURIComponent(snapshot.projectId)}&v=${nextVersion}`;
      setProjects((current) =>
        current.map((project) =>
          project.id === snapshot.projectId
            ? { ...project, shapes: snapshot.shapes, thumbnailUrl, thumbnailVersion: nextVersion, updatedAt: nextVersion }
            : project,
        ),
      );
    } catch (error) {
      if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) throw error;
      setProjects((current) =>
        current.map((project) => (project.id === snapshot.projectId ? { ...project, shapes: snapshot.shapes, updatedAt: version } : project)),
      );
      throw error;
    }
  }, []);

  /**
   * Whether the card of a design has no picture to show. A design that never had one, or one whose
   * picture is gone from the server - a Docker container created again, or designs brought back
   * from a backup - stayed blank until something in it changed; the editor now takes a picture
   * as soon as such a design is open.
   */
  const isProjectThumbnailMissing = useCallback(async (projectId: string) => {
    const project = projectsRef.current.find((candidate) => candidate.id === projectId);
    if (!project) return false;
    if (!project.thumbnailUrl) return true;
    if (project.thumbnailUrl.startsWith("data:")) return false;
    try {
      const response = await fetch(project.thumbnailUrl, { cache: "no-store" });
      return response.status === 404;
    } catch {
      return false;
    }
  }, []);

  /**
   * Lets the designs that are not open leave memory. Every design opened in a session stayed here whole - its
   * bodies, up to a hundred history states and the files it was imported from - until the tab was closed: a few
   * heavy designs looked at one after the other filled the memory of the tab. A design goes only when the browser's
   * storage holds exactly what is here (storedShapeEntriesRef), nothing of it is waiting to be saved and no save of
   * it has failed; opening it again reads it from the storage, as after a reload.
   */
  const activeProjectIdRef = useRef(activeProjectId);
  activeProjectIdRef.current = activeProjectId;
  const releaseIdleProjectShapes = useCallback(() => {
    setProjectShapesById((current) => {
      const idle = idleStoredProjectIds(Object.keys(current), {
        active: activeProjectIdRef.current,
        saving: (id) => id in projectShapeSaveQueuesRef.current,
        unsaved: (id) => unsavedProjectsRef.current.has(id) || unlistedProjectsRef.current.has(id),
        stored: (id) => storedShapeEntriesRef.current.has(current[id]),
      });
      if (idle.length === 0) return current;
      const next = { ...current };
      for (const id of idle) delete next[id];
      return next;
    });
  }, []);
  const releaseIdleProjectShapesRef = useRef(releaseIdleProjectShapes);
  releaseIdleProjectShapesRef.current = releaseIdleProjectShapes;
  useEffect(() => {
    releaseIdleProjectShapes();
    // What packing the last design kept ready is of no use to the next one.
    lylProjectModuleLoaded?.forgetProjectPackingCaches();
    // If an earlier deferred unsaved takeover belongs to a design that is no longer active, rescue it now.
    for (const overtakenId of [...otherTabSavedRevisionRef.current.keys()]) {
      if (overtakenId !== activeProjectId && unsavedProjectsRef.current.has(overtakenId)) {
        rescueInactiveOvertakenRef.current(overtakenId);
      }
    }
  }, [activeProjectId, releaseIdleProjectShapes]);

  /** With no design open and none being saved, what packing kept ready for the next save has nobody to serve. */
  const forgetIdlePackingCaches = useCallback(() => {
    if (activeProjectIdRef.current === null && Object.keys(projectShapeSaveQueuesRef.current).length === 0) lylProjectModuleLoaded?.forgetProjectPackingCaches();
  }, []);

  /** Stores a state of a design behind the saves of it under way. `again`: one the browser refused before (`storeUnsavedAgain`). */
  const queueProjectSave = useCallback((projectId: string, entry: ProjectShapeCacheEntry, saveContext: ProjectShapeSaveContext, { immediate = false, again = false } = {}) => {
    const revision = entry.revision;
    const wasUnsavedAtQueue = unsavedProjectsRef.current.has(projectId);
    const isServerDesign = () => projectsRef.current.some((project) => project.id === projectId && project.sharedProject);
    const isDeleted = () => isDesignDeleted(deletedProjectIdsRef.current)(projectId);
    const previousSave = projectShapeSaveQueuesRef.current[projectId] ?? Promise.resolve();
    const queuedSave = previousSave.catch(() => undefined).then(async () => {
      if (isDeleted()) return { skipped: true as const };
      const nowUnsaved = wasUnsavedAtQueue || unsavedProjectsRef.current.has(projectId);
      const writtenSelf = again && lastWrittenRevisionRef.current.get(projectId) === revision ? revision : 0;
      const guardRevision = nowUnsaved ? Math.max(lastStoredRevisionRef.current.get(projectId) ?? 0, writtenSelf) : undefined;
      if (nowUnsaved && otherTabSavedRevisionRef.current.has(projectId)) {
        return { overtaken: true as const };
      }
      // Already overtaken in IndexedDB by another tab: do not repack a large design only for writeProjectPackage to ignore it.
      if ((again || nowUnsaved) && (await newerProjectShapesStored(projectId, guardRevision ?? revision).catch(() => false))) {
        return { overtaken: true as const };
      }
      const result = await saveProjectShapesWhenIdle(projectId, entry, saveContext, immediate, !again, isDeleted, guardRevision);
      if (result?.skipped) {
        if (!isDeleted() && claimedWritesRef.current.has(projectId)) {
          const prev = claimSupersededRef.current.get(projectId);
          if (!prev || prev.entry.revision <= revision) claimSupersededRef.current.set(projectId, { entry, saveContext });
        }
        return result;
      }
      if (result?.overtaken) return result;
      lastWrittenRevisionRef.current.set(projectId, Math.max(lastWrittenRevisionRef.current.get(projectId) ?? 0, revision));
      // Time has passed since it was refused: where a newer state of another tab stands by now, nothing was written.
      if (!again) return result;
      const newer = await newerProjectShapesStored(projectId, revision).catch(() => "error" as const);
      if (newer === false) return result;
      return { ...result, overtaken: true as const, ...(newer === "error" ? { overtakenUnknown: true as const } : {}) };
    });
    projectShapeSaveQueuesRef.current[projectId] = queuedSave;

    /** The page has a newer state by now, another tab's too: this one is no longer what is here (`keepOnlyHere`). */
    const tookNewer = () => (projectShapesByIdRef.current[projectId]?.revision ?? 0) > revision;
    void queuedSave
      .then((result) => {
        // Skipped for a newer state: nothing was written, so nothing is known to be saved yet. The newer save says it.
        if (result?.skipped || isDeleted()) return;
        const unsavedNow = wasUnsavedAtQueue || unsavedProjectsRef.current.has(projectId);
        if (result?.overtaken && (again || unsavedNow || isServerDesign())) {
          const unknown = "overtakenUnknown" in result && result.overtakenUnknown;
          if (!unknown) overtakenUnsavedRef.current.set(projectId, revision);
          // Not stored after all. Where the newer one was not taken over yet (and this entry is still held), this page alone has it.
          if (!tookNewer() && Boolean(projectShapesByIdRef.current[projectId])) {
            unsavedProjectsRef.current.set(projectId, Math.max(unsavedProjectsRef.current.get(projectId) ?? 0, revision));
          }
          const inFlight = "overtakenInFlight" in result && result.overtakenInFlight;
          if (!unknown && wasUnsavedAtQueue && (!again || inFlight) && unsavedProjectsRef.current.has(projectId)) {
            otherTabSavedRevisionRef.current.set(projectId, Math.max(otherTabSavedRevisionRef.current.get(projectId) ?? 0, 1));
            if (projectId === activeProjectIdRef.current) {
              const hold = unsavedSyncGuardRef.current?.();
              if (hold && shouldDeferUnsavedTakeover(hold)) {
                deferredUnsavedTakeoverRef.current = true;
              } else {
                deferredUnsavedTakeoverRef.current = false;
                setUnsavedTakeoverTick((count) => count + 1);
              }
            } else {
              rescueInactiveOvertakenRef.current(projectId);
            }
          }
          return;
        }
        serverPartsOf(projectId).stored(revision);
        // A save that finds a newer state of another tab writes nothing and does not say so: looked at once more.
        const handedOn = handedOnRef.current.get(entry);
        if (handedOn && !handedOn.stored) {
          void newerProjectShapesStored(projectId, revision).then((newer) => { if (!newer) handedOn.stored = true; }).catch(() => undefined);
        }
        setProjectSaveFailure((current) => (current?.projectId === projectId ? null : current));
        // Stored with the whole history only: a copy stored with fewer steps is not what memory holds.
        if (!result?.historyTrimmed) storedShapeEntriesRef.current.add(entry);
        // A save that got through holds every change up to its revision, the failed one before it too (and clears any deferred sketch draft).
        clearUnsavedProject(projectId, revision);
        // Said once per design and session: the stored copy keeps only the newest steps of a very large history (#475).
        const trimmed = result?.historyTrimmed;
        if (trimmed && !trimmedHistoryToldRef.current.has(projectId)) {
          trimmedHistoryToldRef.current.add(projectId);
          setProjectSaveFailure({ projectId, message: t("notice.projectHistoryTrimmed", { kept: trimmed.kept, total: trimmed.total }), at: Date.now(), historyTrimmed: true });
        }
        setProjects((current) =>
          current.map((project) =>
            project.id === projectId && (project.revision ?? 0) <= revision
              ? { ...project, shapes: entry.shapes.length, updatedAt: revision, revision }
              : project,
          ),
        );
      })
      .catch((error) => {
        // Refused once more: the design is marked as not saved already, and the note about it is up.
        if (again) return;
        // A design deleted meanwhile has nothing left to save.
        if (projectShapeSaveQueuesRef.current[projectId] === queuedSave && !isDesignDeleted(deletedProjectIdsRef.current)(projectId) && !(isServerDesign() && tookNewer())) {
          // The dashboard is not on screen while someone works; the editor has to say it too.
          // With the reason when it is one a person can act on: too big for the project file, or no room left (#475).
          // An error of such a kind may come without any text (#1639); the reason is then the kind's own sentence.
          const kind = saveFailureKind(error);
          const raw = error instanceof Error ? localizedError(error.message) : "";
          const reason = kind === "outOfMemory" ? raw || t("error.outOfMemory") : kind === "tooLarge" || kind === "partTooLarge" ? raw : "";
          const message = reason ? t("notice.projectShapesSaveFailedWhy", { reason }) : t("notice.projectShapesSaveFailed");
          setDashboardNotice(message, true);
          // The last save of a design just left may fail only once the next one is open: said there too, with its name.
          const openNow = activeProjectIdRef.current;
          const elsewhere = openNow && openNow !== projectId ? openNow : undefined;
          const itsName = elsewhere && projectsRef.current.find((project) => project.id === projectId)?.name;
          setProjectSaveFailure({ projectId, message: itsName ? `${itsName}: ${message}` : message, at: Date.now(), saidIn: elsewhere });
          unsavedProjectsRef.current.set(projectId, Math.max(unsavedProjectsRef.current.get(projectId) ?? 0, revision));
          // The error itself, in the note, the console and the bug report, so a screenshot says why the browser refused (#1639).
          const detail = describeSaveError(error);
          console.error(`layerling: could not save the design: ${detail}`, error);
          // Kept while the browser's storage is probed again: dropping it flipped the note's reason and opened it folded away.
          setUnsavedDesignsById((current) => {
            const existing = current[projectId];
            return {
              ...current,
              [projectId]: {
                message,
                kind,
                detail,
                writeRefused: existing && existing.kind === kind && existing.writeRefused ? true : undefined,
              },
            };
          });
          void diagnoseSaveFailure(detail).then(({ text, writeRefused }) => {
            if (unsavedProjectsRef.current.get(projectId) !== revision) return;
            setUnsavedDesignsById((current) => {
              const existing = current[projectId];
              if (!existing) return current;
              return {
                ...current,
                [projectId]: {
                  ...existing,
                  detail: text,
                  writeRefused,
                  message: kind === "storageFull" && !writeRefused ? t("notice.projectShapesSaveFailedWhy", { reason: t("error.storageFull") }) : message,
                },
              };
            });
          }).catch(() => undefined);
        }
      })
      .finally(() => {
        if (projectShapeSaveQueuesRef.current[projectId] === queuedSave) {
          delete projectShapeSaveQueuesRef.current[projectId];
        }
        releaseIdleProjectShapesRef.current();
        forgetIdlePackingCaches();
      });
  }, [clearUnsavedProject, diagnoseSaveFailure, forgetIdlePackingCaches]);

  /**
   * Preserves an unsaved state of this tab as its own local design before another tab's newer state replaces it.
   * Only creates a copy when the unsaved state differs content-wise from the incoming state and has not already been
   * rescued for this revision. If storage is still full, the copy itself stays unsaved in memory and is persisted by
   * `storeUnsavedAgain` once room frees up.
   */
  const rescueUnsavedDesign = useCallback((
    source: DashboardProject,
    unsavedEntry: ProjectShapeCacheEntry,
    incoming: ProjectShapeCacheEntry,
    options: { replaceActive?: { projectId: string; entry: ProjectShapeCacheEntry; loadedRevision: number; force?: boolean }; dropFromCache?: boolean } = {},
  ): DashboardProject | null => {
    const projectId = source.id;
    if (isDesignDeleted(deletedProjectIdsRef.current)(projectId)) return null;
    const clearRev = Math.max(incoming.revision, unsavedEntry.revision);
    const replaceEntry = (existing: ProjectShapeCacheEntry | undefined, active: NonNullable<typeof options.replaceActive>) => (
      active.force ? active.entry : reconcileLoadedProjectShapeCacheEntry(existing, active.entry, active.loadedRevision)
    );
    const applyWithoutCopy = () => {
      otherTabSavedRevisionRef.current.delete(projectId);
      clearUnsavedProject(projectId, clearRev, incoming.revision);
      updateProjectsNow((list) =>
        list.map((project) =>
          project.id === projectId
            ? { ...project, shapes: incoming.shapes.length, revision: Math.max(project.revision ?? 0, incoming.revision) }
            : project,
        ),
      false);
      if (options.replaceActive) {
        const active = options.replaceActive;
        const reconciled = replaceEntry(projectShapesByIdRef.current[active.projectId], active);
        if (reconciled !== projectShapesByIdRef.current[active.projectId]) {
          projectShapesByIdRef.current = { ...projectShapesByIdRef.current, [active.projectId]: reconciled };
        }
        setProjectShapesById((current) => {
          const existing = current[active.projectId];
          const nextEntry = replaceEntry(existing, active);
          return nextEntry === existing ? current : { ...current, [active.projectId]: nextEntry };
        });
      } else if (options.dropFromCache) {
        if (projectId in projectShapesByIdRef.current) {
          const next = { ...projectShapesByIdRef.current };
          delete next[projectId];
          projectShapesByIdRef.current = next;
        }
        setProjectShapesById((current) => {
          if (!(projectId in current)) return current;
          const next = { ...current };
          delete next[projectId];
          return next;
        });
      }
      return null;
    };

    const unsavedState = heldDesignState(unsavedEntry);
    const incomingState = heldDesignState(incoming);
    if (!unsavedStateDiffers(unsavedState, incomingState)) {
      return applyWithoutCopy();
    }
    if (!unsavedRescueTracker.claim(projectId, unsavedEntry.revision, unsavedContentKey(unsavedState))) {
      return applyWithoutCopy();
    }

    const now = nextProjectRevision(Date.now(), nextProjectRevisionRef.current);
    nextProjectRevisionRef.current = now;
    const copyId = createLocalId("project");
    const clock = formatUnsavedCopyTime(now, numberLocale(languageRef.current));
    const copyName = unsavedCopyName(
      source.name,
      clock,
      t("notice.unsavedCopyName"),
      projectsRef.current.map((project) => project.name),
      duplicateNamePatterns(),
      PROJECT_NAME_LIMIT,
    );
    const folderId = source.sharedProject ? null : folderOfDesign(designFoldersRef.current, source.folderId);
    const copy = buildUnsavedRescueCard(source, {
      id: copyId,
      name: copyName,
      now,
      shapesCount: unsavedEntry.shapes.length,
      folderId,
    });
    const copyEntry = projectShapeCacheEntryFromEditor(
      now,
      unsavedEntry.shapes,
      unsavedEntry.history,
      unsavedEntry.historyIndex,
      unsavedEntry.assets,
      unsavedEntry.attachments,
    );
    copyDesignSidecars(projectId, copyId);
    newestRequestedRevision.set(copyId, now);

    // Mark the copy unsaved immediately so releaseIdleProjectShapes keeps it and beforeunload warns even if storage stays full.
    const inheritedFailure: UnsavedDesign = unsavedDesignsByIdRef.current[projectId] ?? {
      message: t("notice.projectShapesSaveFailed"),
      kind: "storageFull",
      detail: "",
    };
    unsavedProjectsRef.current.set(copyId, now);
    otherTabSavedRevisionRef.current.delete(projectId);
    clearUnsavedProject(projectId, clearRev, incoming.revision);
    setUnsavedDesignsById((current) => {
      const next = { ...current, [copyId]: inheritedFailure };
      delete next[projectId];
      return next;
    });

    updateProjectsNow((list) => {
      const updated = list.map((project) =>
        project.id === projectId
          ? { ...project, shapes: incoming.shapes.length, revision: Math.max(project.revision ?? 0, incoming.revision) }
          : project,
      );
      return updated.some((project) => project.id === copyId) ? updated : [copy, ...updated];
    }, false);
    const nextCache = { ...projectShapesByIdRef.current, [copyId]: copyEntry };
    if (options.replaceActive) {
      const active = options.replaceActive;
      nextCache[active.projectId] = replaceEntry(nextCache[active.projectId], active);
    } else if (options.dropFromCache) {
      delete nextCache[projectId];
    }
    projectShapesByIdRef.current = nextCache;
    setProjectShapesById((current) => {
      const next = { ...current, [copyId]: copyEntry };
      if (options.replaceActive) {
        const active = options.replaceActive;
        next[active.projectId] = replaceEntry(current[active.projectId], active);
      } else if (options.dropFromCache) {
        delete next[projectId];
      }
      return next;
    });

    void projectThumbnailDataUrl(source.thumbnailUrl)
      .then((image) => (image ? updateProjectSnapshot({ image, projectId: copyId, shapes: unsavedEntry.shapes.length }) : undefined))
      .catch(() => undefined);

    // Attempt saving right away: clears unsaved status if room is now free; otherwise stays unsaved quietly without replacing our notice.
    queueProjectSave(copyId, copyEntry, projectShapeSaveContext(copy), { immediate: true, again: true });

    const noticeText = t("notice.unsavedCopyKept", { name: source.name, copy: copy.name });
    setDashboardNotice(noticeText, true);
    const activeNow = activeProjectIdRef.current;
    if (activeNow && (activeNow === projectId || viewRef.current === "editor")) {
      setOpenedMessage({ projectId: activeNow, text: noticeText, wrong: true });
    }
    return copy;
  }, [clearUnsavedProject, queueProjectSave, unsavedRescueTracker, updateProjectSnapshot]);
  rescueUnsavedDesignRef.current = rescueUnsavedDesign;

  rescueInactiveOvertakenRef.current = (overtakenId: string) => {
    void Promise.all([loadProjectShapes(overtakenId), loadEditorHistory()]).then(([record]) => {
      if (!record || activeProjectIdRef.current === overtakenId || isDesignDeleted(deletedProjectIdsRef.current)(overtakenId)) return;
      if (!unsavedProjectsRef.current.has(overtakenId)) return;
      const held = projectShapesByIdRef.current[overtakenId];
      const currentCard = projectsRef.current.find((project) => project.id === overtakenId);
      const baseRev = lastStoredRevisionRef.current.get(overtakenId) ?? held?.revision ?? 0;
      if (!held || !currentCard || record.revision <= baseRev) return;
      const read = projectShapeCacheEntry(Math.max(record.revision, 1), record.shapes ?? [], record.history, record.historyIndex, record.assets, record.attachments);
      rescueUnsavedDesignRef.current(currentCard, held, read, { dropFromCache: true });
    }).catch(() => undefined);
  };

  const updateProjectShapes = useCallback((snapshot: {
    projectId: string;
    shapes: WorkplaneShape[];
    history: EditorHistoryEntry[];
    historyIndex: number;
    assets: ProjectAsset[];
    attachments: ProjectAttachment[];
    projectName: string;
    projectCreatedAt: number;
    workspace: WorkplaneWorkspaceSettings;
    snapGrid: GridSize;
    placementElevation: number;
    placementWorkplane: PlacementWorkplane;
    sketchPlacementWorkplane: PlacementWorkplane;
    immediate?: boolean;
    clearSketchDraftUpTo?: number;
  }) => {
    // Deleted meanwhile, here or in another tab: what its editor still hands on would bring its shapes back.
    if (isDesignDeleted(deletedProjectIdsRef.current)(snapshot.projectId)) return;
    // Newer than every revision the design has, or the cache and the storage below would throw this edit away (#1652).
    const revision = nextProjectRevision(
      Date.now(),
      nextProjectRevisionRef.current,
      projectShapesByIdRef.current[snapshot.projectId]?.revision,
      projectsRef.current.find((project) => project.id === snapshot.projectId)?.revision,
      newestRequestedRevision.get(snapshot.projectId),
    );
    nextProjectRevisionRef.current = revision;
    newestRequestedRevision.set(snapshot.projectId, revision);
    overtakenUnsavedRef.current.delete(snapshot.projectId);
    if (typeof snapshot.clearSketchDraftUpTo === "number") {
      pendingSketchDraftClearRef.current.set(snapshot.projectId, { revision, upTo: snapshot.clearSketchDraftUpTo });
    }
    // Wake any older queued save still waiting in inputPause/rIC so it skips immediately instead of blocking this one.
    wakeWaitingProjectSaves(snapshot.projectId);
    const entry = projectShapeCacheEntryFromEditor(revision, snapshot.shapes, snapshot.history, snapshot.historyIndex, snapshot.assets, snapshot.attachments);
    const isServerDesign = () => projectsRef.current.some((project) => project.id === snapshot.projectId && project.sharedProject);
    if (editorHistoryLoaded) {
      const bodies = bodiesFingerprint(snapshot.shapes);
      const parts = designPartsOf(entry);
      serverPartsOf(snapshot.projectId).handedOn(revision, bodies, parts);
      if (isServerDesign()) {
        const last = projectShapesByIdRef.current[snapshot.projectId];
        const before = last && (handedOnRef.current.get(last)
          ?? { bodies: bodiesFingerprint(last.shapes), parts: designPartsOf(last), stored: storedShapeEntriesRef.current.has(last) });
        const same = before && before.bodies === bodies && sameNotes(before.parts.notes, parts.notes) && sameFiles(before.parts.attachments, parts.attachments);
        handedOnRef.current.set(entry, same ? before : { bodies, parts, stored: false });
      }
    }
    // Another tab already saved a newer version of this design while this tab held unsaved edits (e.g. deferred during
    // an open sketch/group/drag/CAD build): keep the finished state in memory to rescue as a copy, and never overwrite
    // the original design in IndexedDB.
    if (unsavedProjectsRef.current.has(snapshot.projectId) && otherTabSavedRevisionRef.current.has(snapshot.projectId)) {
      projectShapesByIdRef.current = { ...projectShapesByIdRef.current, [snapshot.projectId]: entry };
      unsavedProjectsRef.current.set(snapshot.projectId, revision);
      setProjectShapesById((current) => ({ ...current, [snapshot.projectId]: entry }));
      if (snapshot.projectId === activeProjectIdRef.current) {
        const hold = unsavedSyncGuardRef.current?.();
        if (hold && shouldDeferUnsavedTakeover(hold)) {
          deferredUnsavedTakeoverRef.current = true;
        } else {
          deferredUnsavedTakeoverRef.current = false;
          setUnsavedTakeoverTick((count) => count + 1);
        }
      } else {
        rescueInactiveOvertakenRef.current(snapshot.projectId);
      }
      return undefined;
    }
    setProjectShapesById((current) => {
      const existing = current[snapshot.projectId];
      if (existing && existing.revision > revision) {
        return current;
      }
      return {
        ...current,
        [snapshot.projectId]: entry,
      };
    });

    const saveContext: ProjectShapeSaveContext = {
      projectName: snapshot.projectName,
      createdAt: snapshot.projectCreatedAt,
      workspace: normalizeWorkspaceSettings(snapshot.workspace),
      snapGrid: normalizeSnapGrid(snapshot.snapGrid),
      placementElevation: Number.isFinite(snapshot.placementElevation) ? snapshot.placementElevation : 0,
      placementWorkplane: normalizePlacementWorkplane(snapshot.placementWorkplane, snapshot.placementElevation),
      sketchPlacementWorkplane: normalizePlacementWorkplane(snapshot.sketchPlacementWorkplane),
    };
    queueProjectSave(snapshot.projectId, entry, saveContext, { immediate: Boolean(snapshot.immediate) });
    return revision;
  }, [queueProjectSave]);

  /**
   * The states the browser refused are stored as soon as it may have room again. Only the next change tried it before:
   * whoever deleted other designs to make room, and then closed the tab, lost the newest state all the same. One too
   * large or out of memory is left out, as room does not help it.
   */
  const storeUnsavedAgain = useCallback((immediate = false) => {
    for (const projectId of unsavedProjectsRef.current.keys()) {
      const entry = projectShapesByIdRef.current[projectId];
      const project = projectsRef.current.find((candidate) => candidate.id === projectId);
      const failure = unsavedDesignsByIdRef.current[projectId];
      const kind = failure?.kind;
      if (
        !entry
        || !project
        || projectId in projectShapeSaveQueuesRef.current
        || claimedWritesRef.current.has(projectId)
        || overtakenUnsavedRef.current.get(projectId) === entry.revision
        || otherTabSavedRevisionRef.current.has(projectId)
        || failure?.writeRefused
        || kind === "tooLarge"
        || kind === "partTooLarge"
        || kind === "outOfMemory"
      ) continue;
      if (isDesignDeleted(deletedProjectIdsRef.current)(projectId)) continue;
      // A write from the start page that failed may have asked for a newer revision: this state is the newest all the same.
      newestRequestedRevision.set(projectId, entry.revision);
      queueProjectSave(projectId, entry, projectShapeSaveContext(project), { again: true, immediate });
    }
  }, [queueProjectSave]);
  useEffect(() => {
    // Back from another tab or program, where room may have been made.
    const shown = () => {
      if (document.visibilityState === "visible") storeUnsavedAgain();
    };
    const onBackupsChanged = (event: Event) => {
      if ((event as CustomEvent<{ freed?: boolean } | null>).detail?.freed) storeUnsavedAgain();
    };
    // Leaving, or "Save and reload": without the wait for a quiet moment.
    const now = () => storeUnsavedAgain(true);
    window.addEventListener(SAVE_NOW_EVENT, now);
    window.addEventListener(FILE_BACKUPS_CHANGED_EVENT, onBackupsChanged);
    document.addEventListener("visibilitychange", shown);
    return () => {
      window.removeEventListener(SAVE_NOW_EVENT, now);
      window.removeEventListener(FILE_BACKUPS_CHANGED_EVENT, onBackupsChanged);
      document.removeEventListener("visibilitychange", shown);
    };
  }, [storeUnsavedAgain]);

  const updateProjectShapesRef = useRef(updateProjectShapes);
  updateProjectShapesRef.current = updateProjectShapes;

  /**
   * A revision for writing a design's stored copy from the start page (a backup restored over it, the design cut to its
   * current state): newer than every revision the design has or has asked to be saved, so the write is not refused by
   * `writeProjectPackage` as older. Saves still queued from the editor are superseded by it and skip; one already writing
   * is waited for, so it cannot land after this write (Antigravity round 32).
   */
  const claimStoredWriteRevision = useCallback(async (projectId: string, atLeast: number) => {
    const revision = nextProjectRevision(
      atLeast,
      nextProjectRevisionRef.current,
      projectShapesByIdRef.current[projectId]?.revision,
      projectsRef.current.find((project) => project.id === projectId)?.revision,
      newestRequestedRevision.get(projectId),
    );
    nextProjectRevisionRef.current = revision;
    newestRequestedRevision.set(projectId, revision);
    claimedWritesRef.current.set(projectId, revision);
    wakeWaitingProjectSaves(projectId);
    await settledProjectSaves(projectShapeSaveQueuesRef.current, projectId);
    projectUnsavedSince.delete(projectId);
    return revision;
  }, []);

  /**
   * Ends a start-page write claim. If the claiming write failed before storing, any editor save it caused to skip is
   * queued again so the newer state is still written (or marked unsaved if storage still refuses).
   */
  const releaseStoredWriteClaim = useCallback((projectId: string, revision: number, stored: boolean) => {
    if (claimedWritesRef.current.get(projectId) === revision) claimedWritesRef.current.delete(projectId);
    const skipped = claimSupersededRef.current.get(projectId);
    if (stored) {
      claimSupersededRef.current.delete(projectId);
      return;
    }
    if (newestRequestedRevision.get(projectId) !== revision) return;
    if (skipped && !isDesignDeleted(deletedProjectIdsRef.current)(projectId)) {
      claimSupersededRef.current.delete(projectId);
      if (unsavedProjectsRef.current.get(projectId) === revision) return;
      newestRequestedRevision.set(projectId, skipped.entry.revision);
      queueProjectSave(projectId, skipped.entry, skipped.saveContext, { immediate: true });
      return;
    }
    if (unsavedProjectsRef.current.has(projectId) && unsavedProjectsRef.current.get(projectId) !== revision) {
      const held = projectShapesByIdRef.current[projectId];
      if (held) newestRequestedRevision.set(projectId, held.revision);
    }
  }, [queueProjectSave]);

  const updateProjectWorkspace = useCallback((snapshot: {
    projectId: string;
    workspace: WorkplaneWorkspaceSettings;
    snap: GridSize;
    placementElevation?: number;
    placementWorkplane?: PlacementWorkplane;
    sketchPlacementWorkplane?: PlacementWorkplane;
  }) => {
    const version = Math.max(Date.now(), nextProjectRevisionRef.current + 1);
    nextProjectRevisionRef.current = version;
    const workspace = normalizeWorkspaceSettings(snapshot.workspace);
    const snapGrid = normalizeSnapGrid(snapshot.snap);
    const placementElevation = typeof snapshot.placementElevation === "number" && Number.isFinite(snapshot.placementElevation)
      ? snapshot.placementElevation
      : 0;
    const placementWorkplane = normalizePlacementWorkplane(snapshot.placementWorkplane, placementElevation);
    const sketchPlacementWorkplane = normalizePlacementWorkplane(snapshot.sketchPlacementWorkplane);
    const nextFingerprint = `${workplaneSettingsFingerprint(workspace, snapGrid)}:${placementElevation}:${placementWorkplaneFingerprint(placementWorkplane)}:${placementWorkplaneFingerprint(sketchPlacementWorkplane)}`;
    setProjects((current) => {
      let changed = false;
      const next = current.map((project) => {
        if (project.id !== snapshot.projectId) return project;
        const currentFingerprint = `${workplaneSettingsFingerprint(
          normalizeWorkspaceSettings(project.workspace),
          normalizeSnapGrid(project.snapGrid),
        )}:${project.placementElevation ?? 0}:${placementWorkplaneFingerprint(normalizePlacementWorkplane(project.placementWorkplane, project.placementElevation))}:${placementWorkplaneFingerprint(normalizePlacementWorkplane(project.sketchPlacementWorkplane))}`;
        if (currentFingerprint === nextFingerprint) return project;
        changed = true;
        // `revision` tracks the IndexedDB shape snapshot. Advancing it for a
        // workspace-only change can make the loader replace newer live shapes
        // with an older persisted snapshot while autosave is still pending.
        return {
          ...project,
          workspace,
          snapGrid,
          placementElevation,
          placementWorkplane,
          sketchPlacementWorkplane,
          updatedAt: version,
        };
      });
      if (!changed) return current;
      try {
        const storageProjects = mergeProjectsForStorage(next, deletedProjectIdsRef.current);
        const pendingLegacy = legacyShapesPendingRef.current;
    const serialized = JSON.stringify(projectListForLocalStorage(storageProjects).map((project) => (
      pendingLegacy[project.id] ? { ...project, designShapes: pendingLegacy[project.id].shapes } : project
    )));
        if (!writeProjectList(safeLocalStorage(), PROJECTS_STORAGE_KEY, serialized)) return next;
        projectsJsonRef.current = serialized;
        markDeletionsLeft();
        return withDesignsOfOtherTabs(next, storageProjects);
      } catch {
        return next;
      }
    });
  }, []);

  const createAndOpenProject = (name?: string, options: { keepQuery?: boolean; folderId?: string | null } = {}) => {
    const existing = projectsRef.current;
    const folderId = folderOfDesign(designFoldersRef.current, options.folderId === undefined ? openFolderIdRef.current : options.folderId);
    const project = newProject(name ?? t("dashboard.untitledDesign", { number: existing.length + 1 }), existing.length, 0, folderId);
    seedStartCornerRuler(project.id, project.workspace);
    // One entry for memory and the save, so the stored mark below is on the entry memory holds (Antigravity round 40).
    const entry = projectShapeCacheEntry(project.revision ?? project.updatedAt, []);
    setProjectShapesById((current) => ({
      ...current,
      [project.id]: entry,
    }));
    const previousSave = projectShapeSaveQueuesRef.current[project.id] ?? Promise.resolve();
    const queuedSave = previousSave.catch(() => undefined).then(() => (
      isDesignDeleted(deletedProjectIdsRef.current)(project.id)
        ? { skipped: true as const }
        : saveProjectShapes(project.id, entry, projectShapeSaveContext(project))
    ));
    projectShapeSaveQueuesRef.current[project.id] = queuedSave;
    void queuedSave.then((saved) => markEntryStored(entry, saved)).catch(() => {
      const message = t("notice.projectShapesPrepareFailed");
      setDashboardNotice(message, true);
      setOpenedMessage({ projectId: project.id, text: message, wrong: true });
    }).finally(() => {
      if (projectShapeSaveQueuesRef.current[project.id] === queuedSave) {
        delete projectShapeSaveQueuesRef.current[project.id];
      }
    });
    updateProjectsNow((current) => [project, ...current], false);
    openEditor(project.id, { allowMissingFromStorage: true, keepQuery: options.keepQuery });
  };

  useEffect(() => {
    if (!bareEditorStart || !mounted) return;
    setBareEditorStart(false);
    // What else the address carried (the screenshot script's guide mark, diagnose, test cases) stays on it.
    // Made at once and in this browser, also with new designs on the server: the editor is already up, and what is drawn
    // in it before its design is there would be lost. The server would get an empty file for every such address opened.
    createAndOpenProject(undefined, { keepQuery: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bareEditorStart, mounted]);

  const openRecoveredFromBytes = useCallback(async (rawBytes: ArrayBuffer | Uint8Array, fallbackName?: string) => {
    let putBack: (() => Promise<void>) | null = null;
    try {
      const { recoverReadableLylProject } = await loadLylProject();
      const recovery = await recoverReadableLylProject(rawBytes);
      if (!recovery) {
        setDashboardNotice(t("error.openProject"), true);
        return { ok: false, message: t("error.openProject") };
      }
      const restored = (await relieveOverFineCadMeshes(recovery.project, remeshCadBrepLater)).project;
      const now = Date.now();
      const taken = projectsRef.current.map((candidate) => candidate.name);
      const rawName = (fallbackName?.trim() || restored.projectName).replace(/\.(lyl|skf)$/i, "").trim() || restored.projectName;
      const baseName = sliceStartSafe(rawName, PROJECT_NAME_LIMIT);
      const nameTaken = taken.some((candidate) => candidate.trim().toLowerCase() === baseName.trim().toLowerCase());
      const copyName = nameTaken
        ? duplicateName(baseName, taken, duplicateNamePatterns(), PROJECT_NAME_LIMIT)
        : baseName;
      // Always a brand-new local copy: never linked to the damaged file handle, server file, or stored original.
      const project: DashboardProject = {
        ...newProject(copyName, projectsRef.current.length, restored.shapes.length, openFolderId),
        createdAt: now,
        updatedAt: now,
        revision: now,
        shapes: restored.shapes.length,
        workspace: restored.workspace,
        snapGrid: restored.snapGrid,
        placementElevation: restored.placementElevation,
        placementWorkplane: restored.placementWorkplane,
        sketchPlacementWorkplane: restored.sketchPlacementWorkplane,
        sharedProject: undefined,
      };
      const entry: ProjectShapeCacheEntry = {
        revision: now,
        shapes: restored.shapes,
        history: restored.history,
        historyIndex: restored.historyIndex,
        assets: restored.assets,
        attachments: restored.attachments ?? [],
      };
      putBack = () => { takeBackDesignStorage(project.id); return Promise.resolve(); };
      if (restored.view) writeDesignView(project.id, restored.view);
      if (restored.savedViews) writeSavedViews(project.id, restored.savedViews);
      if (restored.selectionSets) writeSelectionSets(project.id, restored.selectionSets);
      if (restored.drawingInfo) writeDesignDrawingInfo(project.id, restored.drawingInfo);
      if (restored.presentationText) writePresentationText(project.id, restored.presentationText);
      if (restored.description) writeDesignDescription(project.id, restored.description);
      if (restored.cornerRulers) writeCornerRulers(project.id, restored.cornerRulers);
      if (restored.tapeMeasurements) writeTape(project.id, restored.tapeMeasurements);
      const saved = await saveProjectShapes(project.id, entry, projectShapeSaveContext(project));
      markEntryStored(entry, saved);
      putBack = null;
      clearUnsavedProject(project.id, now);
      updateProjectsNow((current) => [project, ...current], false);
      setProjectShapesById((current) => ({ ...current, [project.id]: entry }));
      const recoveryMessage = recoveredLylProjectNotice(recovery);
      const versionMessage = restored.savedWithNewerVersion
        ? appendNoticeSentence(recoveryMessage, t("notice.newerDesignOpened", { saved: shownVersion(restored.savedWithNewerVersion), current: shownVersion(LYL_CREATED_WITH_VERSION) }))
        : recoveryMessage;
      const trimmedNotice = historyTrimmedText(saved.historyTrimmed);
      const message = appendNoticeSentence(versionMessage, trimmedNotice);
      setDashboardNoticeAction(null);
      setDashboardNotice(message, true);
      if (saved.historyTrimmed) trimmedHistoryToldRef.current.add(project.id);
      setOpenedMessage({
        projectId: project.id,
        text: message,
        wrong: true,
        ...(saved.historyTrimmed ? { historyTrimmed: true } : {}),
      });
      warnOfNewerDesign(project.name, restored.savedWithNewerVersion);
      openEditor(project.id, { allowMissingFromStorage: true });
      return { ok: true, message };
    } catch (error) {
      await putBack?.();
      const message = localizedThrownError(error, t("error.openProject"));
      setDashboardNotice(message, true);
      return { ok: false, message };
    }
  }, [clearUnsavedProject, openFolderId]);
  const openRecoveredFromBytesRef = useRef(openRecoveredFromBytes);
  openRecoveredFromBytesRef.current = openRecoveredFromBytes;

  const openLylProjectFromFile = useCallback(async (file: File, sharedProject?: SharedProject, fileHandle?: LylFileHandle, options?: { name?: string; onSlow?: (message: string) => void; fileRevision?: string; openIf?: () => boolean }) => {
    setDashboardNotice(t("notice.validatingFile", { name: file.name }));
    // An opening that does not end said nothing at all: "Validating …" stayed and nothing came (#1639). After a while
    // the notice says which step it is on, and so does the bug report, whose last messages are these.
    let step = 1;
    let openClaim: { id: string; rev: number; ok: boolean } | null = null;
    const startedAt = Date.now();
    const slowTimer = window.setInterval(() => {
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      const message = t("notice.stillOpening", { name: file.name, step, total: OPENING_STEPS, seconds });
      setDashboardNotice(message);
      options?.onSlow?.(message);
    }, OPENING_SLOW_NOTICE_MS);
    // Set while something is written that has to be put back if the design cannot be stored.
    let putBack: (() => Promise<void>) | null = null;
    // Only set when `importLylProject` itself refused the file (never on step 3+ storage failures or read errors).
    let importRefusedBytes: ArrayBuffer | null = null;
    try {
      const bytes = await file.arrayBuffer();
      step = 2;
      const { importLylProject } = await loadLylProject();
      let imported: Awaited<ReturnType<typeof importLylProject>>;
      try {
        imported = await importLylProject(bytes);
      } catch (importError) {
        importRefusedBytes = bytes;
        throw importError;
      }
      const restored = (await relieveOverFineCadMeshes(imported, remeshCadBrepLater)).project;
      step = 3;
      const now = Date.now();
      // A project on the server has one working copy here, not one per opening.
      // Without this, every visit to the folder left another namesake behind.
      const existing = sharedProject
        ? projectsRef.current.find((project) => project.sharedProject?.fileName === sharedProject.fileName
          && (project.sharedProject?.path ?? "") === (sharedProject.path ?? ""))
        : undefined;
      const { limit, ownVersion, ownVersionTrimmed, theirs, state, merged, sides, sidesJoined, file: opened } = await joinedWithHere(existing, restored, options?.fileRevision);
      putBack = () => dropOwnVersion(existing, ownVersion);
      if (existing && limit) {
        // Nothing is taken over, the older revision included, and no automatic save goes until the design is opened again.
        serverPartsOf(existing.id).refuse();
        const message = `${serverPartsLimitText(limit)} ${t("status.serverSaveStopped")}`;
        setDashboardNotice(message, true);
        setOpenedMessage({ projectId: existing.id, text: message, wrong: true });
        if (!options?.openIf || options.openIf()) openEditor(existing.id, { allowMissingFromStorage: true });
        return { ok: false, message };
      }
      // Deleted in this tab, or marked as deleted by another one.
      const deleted = isDesignDeleted(deletedProjectIdsRef.current);
      const claimId = existing && !deleted(existing.id) ? existing.id : null;
      const writeRevision = claimId ? await claimStoredWriteRevision(claimId, now) : now;
      if (claimId) openClaim = { id: claimId, rev: writeRevision, ok: false };
      // If the working copy was deleted while opening the server file, bind to a fresh local id so future saves are not dropped as deleted.
      const activeExisting = existing && !deleted(existing.id) ? existing : undefined;
      const project: DashboardProject = {
        // Der Dateiname sticht den Namen im Paket: Auf der Karte steht der
        // Dateiname, und eine Kopie traegt den des Originals im Paket, bis der
        // erste Speicherlauf ihn nachzieht.
        // A backup opened from "Earlier versions" comes with a name that says which one it is.
        ...(activeExisting ?? newProject(sharedProject?.name ?? options?.name ?? restored.projectName, projectsRef.current.length, restored.shapes.length, sharedProject ? null : openFolderId)),
        createdAt: restored.createdAt,
        updatedAt: writeRevision,
        revision: writeRevision,
        shapes: state.shapes.length,
        workspace: sides.workspace,
        snapGrid: sides.snapGrid,
        placementElevation: sides.placementElevation,
        placementWorkplane: sides.workplane,
        sketchPlacementWorkplane: restored.sketchPlacementWorkplane,
        sharedProject: sharedProject ? { fileName: sharedProject.fileName, revision: sharedProject.revision, path: sharedProject.path ?? "" } : undefined,
      };
      const entry: ProjectShapeCacheEntry = { ...state, revision: writeRevision };
      let sidesWhole = true;
      // A file saved with a view opens in it; the working copy of a server design keeps its own. Written before the
      // save: the package it stores, and the one that goes to the server, read these values, and written afterwards
      // they were missing from both until the design was next changed.
      // A fresh one in place of a deleted working copy has nothing beside it either, and leaves nothing if it is not stored.
      if (!activeExisting) {
        putBack = () => { takeBackDesignStorage(project.id); return dropOwnVersion(existing, ownVersion); };
        if (restored.view) writeDesignView(project.id, restored.view);
        if (restored.savedViews) writeSavedViews(project.id, restored.savedViews);
        if (restored.selectionSets) writeSelectionSets(project.id, restored.selectionSets);
        if (restored.drawingInfo) writeDesignDrawingInfo(project.id, restored.drawingInfo);
        if (restored.presentationText) writePresentationText(project.id, restored.presentationText);
        if (restored.description) writeDesignDescription(project.id, restored.description);
        if (restored.cornerRulers) writeCornerRulers(project.id, restored.cornerRulers);
        if (restored.tapeMeasurements) writeTape(project.id, restored.tapeMeasurements);
        // What was put together from here and the file goes with the bodies, which were too.
        if (sidesJoined) {
          writeTape(project.id, sides.tape);
          writeCornerRulers(project.id, sides.rulers);
          writeDesignDrawingInfo(project.id, sides.drawing);
          writePresentationText(project.id, sides.presentation);
        }
      } else if (sharedProject) {
        const { undo, whole } = writeJoinedSides(project.id, restored, activeExisting.sharedProject?.revision !== sharedProject.revision, sides, sidesJoined);
        sidesWhole = whole;
        putBack = () => { undo(); return dropOwnVersion(existing, ownVersion); };
      }
      const saved = await saveProjectShapes(project.id, entry, projectShapeSaveContext(project));
      if (openClaim) openClaim.ok = true;
      if (activeExisting && deleted(project.id)) {
        // Deleted while it was being stored: nothing of it stays, and the file opens as one that has no working copy.
        putBack = null;
        beforeOpeningRef.current.delete(project.id);
        await deleteProjectShapes(project.id).catch(() => undefined);
        removeDesignStorage([project.id]);
        projectsRef.current = projectsRef.current.filter((entryProject) => entryProject.id !== project.id);
        return await openLylProjectFromFile(file, sharedProject, fileHandle, options);
      }
      markEntryStored(entry, saved);
      putBack = null;
      clearUnsavedProject(project.id, writeRevision);
      step = 4;
      // A file opened as a new design goes where new designs go; a server design is there already.
      const { project: placed, problem } = sharedProject || existing ? { project } : await placeNewDesignRef.current(project);
      if (placed.sharedProject && !sharedProject) void refreshSharedProjects();
      updateProjectsNow((current) => current.some((entryProject) => entryProject.id === project.id)
        ? current.map((entryProject) => (entryProject.id === project.id ? project : entryProject))
        : [placed, ...current], false);
      if (sharedProject) {
        // The settings and the workplane are in the list. Where that or the rest could not be written, it is not known
        // what was changed here beside the bodies, and the file's counts the next time.
        const listed = storeProjectListNow();
        const file = { ...opened, sides: sidesWhole && listed ? opened.sides : undefined, revision: sharedProject.revision, storedAt: writeRevision };
        // An editor that has the design puts the two together itself, with what is dragged or typed there by then.
        if (merged && !serverPartsOf(project.id).holds) serverPartsOf(project.id).opened(designPartsOf(theirs), file);
        else serverPartsOf(project.id).came(merged ? theirs : entry, { ...file, shownHistory: entry.history });
        showJoinedSides(project.id);
      }
      setProjectShapesById((current) => ({ ...current, [project.id]: entry }));
      // Saving later writes into the file it came from (#251).
      if (fileHandle) rememberLylFile(project.id, fileHandle, lylFileStamp(file));
      const openedMessage = sharedProject
        ? t("notice.openedServerProject", { name: sharedProject.name })
        : t("notice.openedLocalProject", { name: file.name });
      // Saved by a newer layerling: say so, what it added may look different here.
      const versionMessage = restored.savedWithNewerVersion
        ? `${openedMessage}. ${t("notice.newerDesignOpened", { saved: shownVersion(restored.savedWithNewerVersion), current: shownVersion(LYL_CREATED_WITH_VERSION) })}`
        : openedMessage;
      const trimmed = saved.historyTrimmed ?? ownVersionTrimmed;
      const trimmedNotice = historyTrimmedText(trimmed);
      const message = [versionMessage, problem, ownVersion && ownVersionText(project, ownVersion), trimmedNotice]
        .filter((part): part is string => Boolean(part))
        .reduce((acc, part) => appendNoticeSentence(acc, part), "");
      setDashboardNotice(message, Boolean(problem || ownVersion || trimmedNotice));
      if (ownVersion) {
        if (saved.historyTrimmed) trimmedHistoryToldRef.current.add(project.id);
        setOpenedMessage({
          projectId: project.id,
          text: appendNoticeSentence(ownVersionText(project, ownVersion), trimmedNotice),
          wrong: true,
          ...(saved.historyTrimmed ? { historyTrimmed: true } : {}),
        });
      } else if (trimmedNotice) {
        trimmedHistoryToldRef.current.add(project.id);
        setOpenedMessage({ projectId: project.id, text: trimmedNotice, wrong: true, historyTrimmed: true });
      }
      warnOfNewerDesign(project.name, restored.savedWithNewerVersion);
      if (!options?.openIf || options.openIf()) openEditor(project.id, { allowMissingFromStorage: true });
      return { ok: true, message };
    } catch (error) {
      await putBack?.();
      const message = localizedThrownError(error, t("error.openProject"));
      if (importRefusedBytes && shouldProbeLylRecovery(error)) {
        try {
          const { recoverReadableLylProject } = await loadLylProject();
          const recovered = await recoverReadableLylProject(importRefusedBytes, { inPassing: true });
          if (recovered) {
            const bytesCopy = importRefusedBytes;
            const fallbackName = sharedProject?.name ?? options?.name ?? file.name;
            const label = t("notice.openReadableBodies");
            const run = () => { void openRecoveredFromBytes(bytesCopy, fallbackName); };
            setDashboardNotice(message, true);
            setDashboardNoticeAction({ notice: message, label, run });
            return { ok: false, message, recoverAction: { label, run } };
          }
        } catch {
          // Leave the original refusal as is when recovery probing fails.
        }
      }
      setDashboardNotice(message);
      return { ok: false, message };
    } finally {
      window.clearInterval(slowTimer);
      if (openClaim) releaseStoredWriteClaim(openClaim.id, openClaim.rev, openClaim.ok);
    }
  }, [claimStoredWriteRevision, clearUnsavedProject, openFolderId, openRecoveredFromBytes, refreshSharedProjects, releaseStoredWriteClaim]);

  // A .lyl opened from the file manager with the installed app (#605), or an .stl or .3mf (#1287), which
  // becomes a new design as with Import on the start page. Only the first file: a design opens the editor,
  // so a second one could not be shown anyway.
  const openLaunchedFileRef = useRef<(file: File, handle: LylFileHandle) => Promise<unknown>>((file, handle) => openLylProjectFromFile(file, undefined, handle));
  useEffect(() => {
    if (!mounted) return;
    let taken = false;
    onLylFilesLaunched((file, handle) => {
      if (taken) return;
      taken = true;
      void openLaunchedFileRef.current(file, handle).finally(() => { taken = false; });
    });
  }, [mounted]);

  const openSharedProject = useCallback(async (sharedProject: SharedProject, heldByCaller = false, openIf?: () => boolean) => {
    if (!heldByCaller) {
      if (openingSharedRef.current) return;
      openingSharedRef.current = true;
      openingSharedPathRef.current = joinStorePath(sharedProject.path ?? "", sharedProject.fileName);
    }
    const key = sharedProjectKey(sharedProject);
    setOpeningSharedKey(key);
    setDashboardNotice(t("notice.openingShared", { name: sharedProject.name }));
    // After an upload of its working copy still on its way: the newest file, not the older one over that copy.
    const read = async (live: SharedProject) => {
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(live.path ?? "", live.fileName)}`, { cache: "no-store" });
      if (!response.ok) {
        if (response.status === 404 && isServerFavorite(designFavoritesRef.current, live)) {
          const notice = t("favorites.missingNotice", { name: sharedProject.name });
          setDashboardNotice(notice);
          setDashboardNoticeAction({
            notice,
            label: t("favorites.remove"),
            run: () => updateDesignFavorites((current) => removeServerFavorite(current, live)),
          });
          return;
        }
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error ?? t("error.sharedFailDownload"));
      }
      const named = response.headers.get("etag")?.replace(/^W\//, "").replace(/^"|"$/g, "");
      const revision = named || live.revision;
      const file = new File([await response.blob()], live.fileName, { type: LYL_MEDIA_TYPE });
      if (inStudentsFolder(live.path)) {
        // A student's design is read, never written (Discussion #2536): it opens as a copy of the teacher's, in their
        // own top folder (or this browser), named after the student, and the student's file stays as it was.
        const student = (live.path ?? "").split("/")[1] ?? "";
        const opened = await openLylProjectFromFile(file, undefined, undefined, { name: student ? `${live.name} (${student})` : live.name, openIf });
        if (opened.ok) setDashboardNotice(t("notice.openedStudentCopy", { name: live.name, student }));
        return;
      }
      await openLylProjectFromFile(file, { ...live, revision }, undefined, { fileRevision: named || undefined, openIf });
    };
    try {
      await readSharedInTurn(sharedProject, read);
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.openSharedFailed"));
    } finally {
      setOpeningSharedKey(null);
      if (!heldByCaller) {
        openingSharedRef.current = false;
        const next = pendingEmbedOpenRef.current;
        if (next) {
          pendingEmbedOpenRef.current = null;
          openForEmbedHostRef.current(next);
        }
      }
    }
  }, [openLylProjectFromFile]);

  /**
   * A design an app that frames layerling asks for (`layerling:open`, Discussion #2536). It goes the way of a click on
   * its card in the server tab: the folder is listed, so the server decides what this user may read, the editor is
   * left for the start page first, and a student's design opens as the teacher's read-only copy.
   */
  openForEmbedHostRef.current = (request) => {
    if (openingSharedRef.current) {
      pendingEmbedOpenRef.current = request.path === openingSharedPathRef.current ? null : request;
      return;
    }
    openingSharedRef.current = true;
    openingSharedPathRef.current = request.path;
    void (async () => {
      try {
        const query = request.folder ? `?path=${encodeURIComponent(request.folder)}` : "";
        const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}${query}`, { cache: "no-store" });
        const payload = await response.json().catch(() => ({})) as { projects?: SharedProject[]; error?: string };
        const found = response.ok && Array.isArray(payload.projects)
          ? payload.projects.find((candidate) => candidate.fileName === request.fileName)
          : undefined;
        if (!found) {
          setDashboardNotice(payload.error ? localizedError(payload.error) : t("notice.openSharedFailed"));
          return;
        }
        if (viewRef.current === "editor") openDashboard();
        await openSharedProject({ ...found, path: found.path ?? request.folder }, true);
      } catch {
        setDashboardNotice(t("notice.openSharedFailed"));
      } finally {
        openingSharedRef.current = false;
        const next = pendingEmbedOpenRef.current;
        if (next) {
          pendingEmbedOpenRef.current = null;
          openForEmbedHostRef.current(next);
        }
      }
    })();
  };

  /**
   * A design that is gone has nothing left unsaved: a save of it that failed would otherwise keep the browser asking
   * before every close or reload of the tab, and its note on the screen, for a design nobody can open any more.
   */
  const forgetUnsavedDesigns = useCallback((projectIds: Iterable<string>) => {
    const ids = new Set(projectIds);
    // Before the list without them: a tab that reads that one finds the mark.
    markDesignsDeleted(ids).forEach((projectId) => unmarkedDeletionsRef.current.add(projectId));
    ids.forEach((projectId) => {
      // Also for a save still on its way: failing after this, it does not mark the design unsaved again.
      deletedProjectIdsRef.current.add(projectId);
      unsavedProjectsRef.current.delete(projectId);
      overtakenUnsavedRef.current.delete(projectId);
      lastStoredRevisionRef.current.delete(projectId);
      lastWrittenRevisionRef.current.delete(projectId);
      otherTabSavedRevisionRef.current.delete(projectId);
      unsavedRescueTracker.forget(projectId);
      claimSupersededRef.current.delete(projectId);
      pendingSketchDraftClearRef.current.delete(projectId);
      trimmedHistoryToldRef.current.delete(projectId);
      wakeWaitingProjectSaves(projectId);
    });
    setUnsavedDesignsById((current) => {
      let changed = false;
      const next = { ...current };
      ids.forEach((projectId) => {
        if (projectId in next) {
          delete next[projectId];
          changed = true;
        }
      });
      return changed ? next : current;
    });
  }, []);

  /** Takes designs out of this browser for good: the card, the shapes and the thumbnail. */
  const removeWorkingCopies = useCallback(async (projectIds: string[]) => {
    if (!projectIds.length) return;
    // A save on its way out may still be writing; removing first would let it bring the design back.
    forgetUnsavedDesigns(projectIds);
    // Every save in the queue, not only the one there now: a save queued behind it would write the design back.
    await Promise.all(projectIds.map((projectId) => settledProjectSaves(projectShapeSaveQueuesRef.current, projectId)));
    updateProjectsNow((current) => current.filter((project) => !projectIds.includes(project.id)));
    setProjectShapesById((current) => {
      const next = { ...current };
      projectIds.forEach((projectId) => delete next[projectId]);
      return next;
    });
    if (activeProjectIdRef.current && projectIds.includes(activeProjectIdRef.current)) {
      setActiveProjectId(null);
      // Opened while the server was deleting its file: an editor without a design would store nothing of what is made in it.
      if (viewRef.current === "editor") {
        setView("dashboard");
        showStartAddress();
      }
    }
    projectIds.forEach((projectId) => {
      if (!STATIC_EXPORT_BUILD) void fetch(`/api/project-thumbnail?projectId=${encodeURIComponent(projectId)}`, { method: "DELETE" }).catch(() => undefined);
      knownDesignThumbnails.delete(projectId);
      void deleteDesignThumbnail(projectId);
      void deleteProjectShapes(projectId).catch(() => setDashboardNotice(t("notice.projectShapesDeleteFailed")));
      // A sketch left half drawn, and the files on disk the design was linked to in this tab.
      void deleteSketchDraft(projectId).catch(() => undefined);
      forgetLylFile(projectId);
      (["stl", "3mf"] as const).forEach((format) => forgetExportFile(projectId, format));
    });
    // What the browser kept beside the designs (views, named selections, measurements) goes with them.
    removeDesignStorage(projectIds);
    updateDesignFavorites((current) => removeBrowserFavorites(current, projectIds));
  }, [updateDesignFavorites]);

  /** Null when the design was deleted, otherwise the notice that says why not. */
  const deleteSharedProject = useCallback(async (sharedProject: SharedProject): Promise<string | null> => {
    setDashboardNotice(t("notice.deletingShared", { name: sharedProject.name }));
    try {
      // With the name and revision a save or rename of its working copy left (Antigravity round 35).
      const { live } = await settledSharedCard(sharedProject);
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(live.path ?? "", live.fileName)}`, {
        method: "DELETE",
        headers: { "If-Match": `"${live.revision}"` },
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error ?? "Could not delete shared project");
      }
      const where = live.path ?? "";
      const cardWhere = sharedProject.path ?? "";
      const gone = (project: SharedProject) => (project.fileName === live.fileName && (project.path ?? "") === where)
        || (project.fileName === sharedProject.fileName && (project.path ?? "") === cardWhere);
      setSharedProjects((current) => current.filter((project) => !gone(project)));
      updateDesignFavorites((current) => removeServerFavorite(removeServerFavorite(current, live), sharedProject));
      // A search's hits are not a folder's listing: the deleted design leaves them too, or its card stayed there.
      setSharedSearch((current) => current && { ...current, projects: current.projects.filter((project) => !gone(project)) });
      // The tab counts the whole server store from the listing; without this it kept the deleted design until the
      // next listing, a reload (Jürgen Keller, 07.11.2026: "Entwürfe (2)" over one design).
      setSharedTotal((total) => (total === null ? null : Math.max(0, total - 1)));
      // The working copy in this browser is only a mirror of the server file, and the file was
      // deleted on purpose: the copy goes too, or it would turn up again among the browser designs
      // without a thumbnail (#265).
      await removeWorkingCopies(projectsRef.current
        .filter((project) => project.sharedProject?.fileName === live.fileName && (project.sharedProject?.path ?? "") === where)
        .map((project) => project.id));
      setDashboardNotice(t("notice.deletedShared", { name: sharedProject.name }));
      return null;
    } catch (error) {
      const notice = error instanceof Error ? localizedError(error.message) : t("notice.deleteSharedFailed");
      setDashboardNotice(notice);
      await refreshSharedProjects();
      return notice;
    }
  }, [projects, refreshSharedProjects, removeWorkingCopies]);

  /** The description of a design on the server, read from its file for the card's dialog (Discussion #2278). */
  const loadSharedDescription = useCallback(async (sharedProject: SharedProject) => {
    try {
      // A save of a working copy still on its way goes first, so the file read is the newest, under the name and
      // revision it left (Antigravity round 35: after a queued rename the card's name was gone).
      const { live } = await settledSharedCard(sharedProject);
      return await loadServerDescription(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(live.path ?? "", live.fileName)}`, live.revision);
    } catch (error) {
      setDashboardNotice(error instanceof Error && error.message ? localizedError(error.message) : t("notice.openSharedFailed"));
      return null;
    }
  }, [projects]);

  /** Writes it into the file on the server. False when the server did not take it; the dialog then stays open. */
  const saveSharedDescription = useCallback(async (sharedProject: SharedProject, loaded: ServerDescription, text: string) => {
    try {
      // In turn with the saves and renames of its working copy, under the name they left, and the copy's new
      // revision written at once for the save queued next (Antigravity round 35).
      const { live, workingId } = await settledSharedCard(sharedProject);
      const where = live.path ?? "";
      // The picture of the file at the revision that was read and is saved over: the card's address (or the working
      // copy's) can name another one, which the server answers with 404, and the save without it took the picture away.
      const picture = await projectThumbnailBlob(sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName: live.fileName, path: where, revision: loaded.revision })).catch(() => null);
      const step = async () => {
        const saved = await saveServerDescription(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(where, live.fileName)}`, live.fileName, loaded, text, picture);
        // A working copy of exactly the file that was read follows it, text and revision, so that its next
        // save neither runs into a conflict nor writes the old description back. An older copy stays as it is.
        const follows = (project: DashboardProject) => project.sharedProject?.fileName === live.fileName
          && (project.sharedProject?.path ?? "") === where && project.sharedProject.revision === loaded.revision;
        projectsRef.current.filter(follows).forEach((project) => {
          writeDesignDescription(project.id, text);
          describedSinceSaveRef.current.add(project.id);
          if (saved.fileName && saved.fileName !== live.fileName) {
            (renamedAwayRef.current[project.id] ??= new Set()).add(live.fileName);
            renamedAwayRef.current[project.id]?.delete(saved.fileName);
          }
        });
        updateProjectsNow((current) => current.map((project) => project.sharedProject && follows(project)
          ? { ...project, sharedProject: { ...project.sharedProject, fileName: saved.fileName || project.sharedProject.fileName, revision: saved.revision } }
          : project));
        const nextFileName = saved.fileName || live.fileName;
        updateDesignFavorites((current) => updateServerFavorite(current, { path: where, fileName: live.fileName }, {
          ...toServerFavorite(live),
          path: where,
          fileName: nextFileName,
          revision: saved.revision,
          updatedAt: Date.now(),
          thumbnailUrl: sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName: nextFileName, path: where, revision: saved.revision }),
          description: text || undefined,
        }));
        return undefined;
      };
      await (workingId ? queueSharedStep(workingId, step) : step());
      await refreshSharedProjects();
      return true;
    } catch (error) {
      setDashboardNotice(error instanceof Error && error.message ? localizedError(error.message) : t("notice.saveSharedFailed"), true);
      await refreshSharedProjects();
      return false;
    }
  }, [projects, refreshSharedProjects]);

  /** Several designs of the server folder, chosen together on the start page (#886): one after the other, as each asks for its own revision. */
  const deleteSharedProjectsInTurn = useCallback(async (sharedList: SharedProject[]) => {
    let firstFailure: string | null = null;
    for (const sharedProject of sharedList) {
      const failure = await deleteSharedProject(sharedProject);
      firstFailure ??= failure;
    }
    // "N designs deleted" only when all of them were; otherwise the first refusal stays in view instead of a
    // later design's "deleted" (Antigravity round 38, M12).
    if (firstFailure !== null) setDashboardNotice(firstFailure);
    else if (sharedList.length > 1) setDashboardNotice(tPlural(sharedList.length, "notice.deletedDesigns", "notice.deletedDesigns"));
  }, [deleteSharedProject]);

  /** Dropping a project on a folder: the file changes place, nothing else. */
  const moveSharedProject = useCallback(async (sharedProject: SharedProject, targetPath: string) => {
    if (targetPath === (sharedProject.path ?? "")) return;
    setDashboardNotice(t("notice.movingShared", { name: sharedProject.name }));
    try {
      // In turn with the saves and renames of its working copy, with the name and revision they left; the new
      // place is written at once for the save queued next (Antigravity round 35).
      const { live, workingId } = await settledSharedCard(sharedProject);
      const from = live.path ?? "";
      let alreadyThere = false;
      const step = async (): Promise<SharedProject | undefined> => {
        const currentBinding = workingId ? projectsRef.current.find((project) => project.id === workingId)?.sharedProject : undefined;
        const activeFileName = currentBinding?.fileName ?? live.fileName;
        const activeFrom = currentBinding ? (currentBinding.path ?? "") : from;
        const activeRevision = currentBinding?.revision ?? live.revision;
        if (activeFrom === targetPath) {
          alreadyThere = true;
          return undefined;
        }
        const query = new URLSearchParams({ fileName: activeFileName, moveTo: targetPath });
        if (activeFrom) query.set("path", activeFrom);
        const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, {
          method: "POST",
          headers: { "If-Match": `"${activeRevision}"` },
        });
        const payload = await response.json().catch(() => ({})) as { error?: string; project?: SharedProject; currentRevision?: string };
        if (!response.ok || !payload.project) {
          // Both refusals are a 409; only the one about a changed file names the
          // revision it found, which is what tells the two apart.
          const nameTaken = response.status === 409 && payload.currentRevision === undefined;
          throw new Error(nameTaken ? t("notice.moveNameTaken", { name: sharedProject.name }) : payload.error ?? t("notice.moveSharedFailed"));
        }
        const done = payload.project;
        // A working copy in this browser follows its file, so the next automatic
        // save still writes where the project now lives.
        updateProjectsNow((current) => current.map((project) => {
          const binding = project.sharedProject;
          if (!binding || (binding.fileName !== done.fileName && binding.fileName !== activeFileName) || (binding.path ?? "") !== activeFrom) return project;
          return { ...project, sharedProject: { ...binding, fileName: done.fileName, path: done.path ?? targetPath, revision: done.revision } };
        }));
        const movedFavorite = toServerFavorite({ ...done, path: done.path ?? targetPath });
        updateDesignFavorites((current) => updateServerFavorite(
          updateServerFavorite(current, { path: activeFrom, fileName: activeFileName }, movedFavorite),
          { path: live.path ?? "", fileName: live.fileName },
          movedFavorite,
        ));
        return done;
      };
      if (from === targetPath) return;
      const moved = await (workingId ? queueSharedStep(workingId, step) : step());
      if (alreadyThere) return;
      if (!moved) throw new Error(t("notice.moveSharedFailed"));
      await refreshSharedProjects();
      // "in Server" reads like a folder nobody named that way, so the top of
      // the store gets a sentence of its own.
      setDashboardNotice(targetPath
        ? t("notice.movedShared", { name: moved.name, folder: targetPath.split("/").slice(-1)[0] })
        : t("notice.movedSharedRoot", { name: moved.name }));
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.moveSharedFailed"));
      await refreshSharedProjects();
    }
  }, [refreshSharedProjects]);

  /**
   * Eine Kopie eines Serverentwurfs, im selben Ordner.
   *
   * Der Server kopiert die Datei, es wird nichts neu gepackt - die Kopie traegt
   * also genau die Geometrie des Originals. Den freien Namen sucht der Browser
   * aus der Liste, die er ohnehin vor sich hat; ist er in der Zwischenzeit
   * vergeben, weist der Server ihn ab, statt etwas zu ueberschreiben.
   */
  /** With `open`, the copy opens in the editor right away and the original stays as it is ("Open a copy"). */
  const duplicateSharedProject = useCallback(async (sharedProject: SharedProject, open = false) => {
    const name = duplicateName(
      sharedProject.name,
      sharedProjects.map((project) => project.name),
      duplicateNamePatterns(),
      SHARED_PROJECT_NAME_LIMIT,
    );
    setDashboardNotice(t("notice.duplicating", { name: sharedProject.name }));
    try {
      // The newest state, after an upload of its working copy still on its way (Antigravity round 35).
      const { live } = await settledSharedCard(sharedProject);
      const query = new URLSearchParams({ fileName: live.fileName, copyTo: name });
      if (live.path) query.set("path", live.path);
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, {
        method: "POST",
        headers: { "If-Match": `"${live.revision}"` },
      });
      const payload = await response.json().catch(() => ({})) as { error?: string; project?: SharedProject; currentRevision?: string };
      if (!response.ok || !payload.project) {
        // Wie beim Verschieben: nur die Abweisung wegen eines geaenderten
        // Standes nennt eine Revision, daran sind die beiden 409 zu trennen.
        const nameTaken = response.status === 409 && payload.currentRevision === undefined;
        throw new Error(nameTaken ? t("notice.moveNameTaken", { name }) : payload.error ?? t("notice.duplicateFailed"));
      }
      const copy = payload.project;
      await refreshSharedProjects();
      setDashboardNotice(t("notice.duplicated", { name: copy.name }));
      if (open) await openSharedProject(copy);
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.duplicateFailed"));
      await refreshSharedProjects();
    }
  }, [openSharedProject, refreshSharedProjects, sharedProjects]);

  /**
   * A design of the server folder, taken into this browser: the way back from "Put on the server" (#1572).
   * The file is fetched as it is on the server now and becomes a design of this browser, at its top level; a
   * working copy that is already here becomes that design, so its view and picture stay. Only once it is stored
   * here is the file deleted on the server. If that fails - somebody changed the file meanwhile, or the server
   * went away - the design is in both places, and the notice says so.
   */
  const takeSharedProjectIntoBrowser = useCallback(async (sharedProject: SharedProject) => {
    setDashboardNotice(t("notice.takingIntoBrowser", { name: sharedProject.name }));
    let putBack: (() => Promise<void>) | null = null;
    // A save or rename of the working copy still on its way to the server goes first, so the file fetched is the
    // newest, under the name it left (Antigravity round 35).
    // `held`: what was read of a file that is gone from the server by now.
    const read = async (live: SharedProject, workingId: string | null, held?: { bytes: ArrayBuffer; named?: string; picture: string | null }): Promise<void> => {
      const where = live.path ?? "";
      const fileName = live.fileName;
      const existing = workingId ? projectsRef.current.find((project) => project.id === workingId) : undefined;
      const response = held ? null : await fetch(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(where, fileName)}`, { cache: "no-store" });
      if (response && !response.ok) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error ?? t("notice.openSharedFailed"));
      }
      const named = held ? held.named : response?.headers.get("etag")?.replace(/^W\//, "").replace(/^"|"$/g, "");
      const revision = named || live.revision;
      const { importLylProject } = await loadLylProject();
      const bytes = held?.bytes ?? await response!.arrayBuffer();
      const restored = (await relieveOverFineCadMeshes(await importLylProject(bytes), remeshCadBrepLater)).project;
      // The picture lives beside the file on the server and goes with it, so this browser keeps a copy of its own.
      const kept = existing?.thumbnailUrl;
      // Asked for at the revision just fetched: the card's address or the working copy's can name another one (a 404).
      const picture = held ? held.picture : isInlineThumbnail(kept) ? kept : await projectThumbnailDataUrl(sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName, path: where, revision })).catch(() => null);
      const now = Date.now();
      // The file on the server goes afterwards: what does not fit beside the files and notes of here would be gone.
      const { limit, ownVersion, ownVersionTrimmed, theirs, state, merged, sides, sidesJoined, file: opened } = await joinedWithHere(existing, restored, named || undefined);
      putBack = () => dropOwnVersion(existing, ownVersion);
      if (limit) throw new Error(serverPartsLimitText(limit));
      // Deleted in this tab, or marked as deleted by another one.
      const deleted = isDesignDeleted(deletedProjectIdsRef.current);
      const claimedId = existing && !deleted(existing.id) ? existing.id : null;
      const writeRevision = claimedId ? await claimStoredWriteRevision(claimedId, now) : now;
      let claimStored = false;
      // If the working copy was deleted while fetching/reading the server file, bind to a fresh local id so localStorage does not drop it before DELETE.
      let activeExisting: DashboardProject | undefined;
      let project!: DashboardProject;
      let entry!: ProjectShapeCacheEntry;
      let undoSides: (() => void) | null = null;
      // Before the save, which packs these values with the design.
      let saved: ProjectShapesSaveResult;
      try {
        activeExisting = existing && !deleted(existing.id) ? existing : undefined;
        project = {
          ...(activeExisting ?? newProject(sharedProject.name, projectsRef.current.length, restored.shapes.length, null)),
          createdAt: restored.createdAt,
          updatedAt: writeRevision,
          revision: writeRevision,
          shapes: state.shapes.length,
          workspace: sides.workspace,
          snapGrid: sides.snapGrid,
          placementElevation: sides.placementElevation,
          placementWorkplane: sides.workplane,
          sketchPlacementWorkplane: restored.sketchPlacementWorkplane,
          thumbnailUrl: picture,
          folderId: null,
          sharedProject: undefined,
        };
        entry = { ...state, revision: writeRevision };
        if (!activeExisting) {
          putBack = () => { takeBackDesignStorage(project.id); return dropOwnVersion(existing, ownVersion); };
          if (restored.view) writeDesignView(project.id, restored.view);
          if (restored.savedViews) writeSavedViews(project.id, restored.savedViews);
          if (restored.selectionSets) writeSelectionSets(project.id, restored.selectionSets);
          if (restored.drawingInfo) writeDesignDrawingInfo(project.id, restored.drawingInfo);
          if (restored.presentationText) writePresentationText(project.id, restored.presentationText);
          if (restored.description) writeDesignDescription(project.id, restored.description);
          if (restored.cornerRulers) writeCornerRulers(project.id, restored.cornerRulers);
          if (restored.tapeMeasurements) writeTape(project.id, restored.tapeMeasurements);
          if (sidesJoined) {
            writeTape(project.id, sides.tape);
            writeCornerRulers(project.id, sides.rulers);
            writeDesignDrawingInfo(project.id, sides.drawing);
            writePresentationText(project.id, sides.presentation);
          }
        } else {
          // The view stays the copy's own.
          const { undo } = writeJoinedSides(project.id, restored, activeExisting.sharedProject?.revision !== revision, sides, sidesJoined);
          undoSides = undo;
          putBack = () => { undo(); return dropOwnVersion(existing, ownVersion); };
        }
        saved = await saveProjectShapes(project.id, entry, projectShapeSaveContext(project));
        claimStored = true;
      } finally {
        if (claimedId) releaseStoredWriteClaim(claimedId, writeRevision, claimStored);
      }
      // A tab of an older version deletes without a mark: what is stored tells.
      const copyGone = async () => !(await storedProjectShapeIds().then((ids) => ids.includes(project.id), () => true)) || deleted(project.id);
      // Marked here as well: the list would bring back its card, with nothing behind it.
      const dropCopy = async () => {
        deletedProjectIdsRef.current.add(project.id);
        markDesignsDeleted([project.id]).forEach((id) => unmarkedDeletionsRef.current.add(id));
        await deleteProjectShapes(project.id).catch(() => undefined);
        removeDesignStorage([project.id]);
        updateProjectsNow((current) => current.filter((candidate) => candidate.id !== project.id), false);
      };
      if (activeExisting && await copyGone()) {
        // Deleted while it was being stored: nothing of it stays, and the server file is taken anew without a working copy.
        putBack = null;
        beforeOpeningRef.current.delete(project.id);
        await dropCopy();
        return await read(live, null, held);
      }
      markEntryStored(entry, saved);
      // From here on the working copy holds the file's bodies: the version of here is only in its own copy, which stays.
      putBack = async () => { undoSides?.(); };
      const trimmedNotice = historyTrimmedText(saved.historyTrimmed ?? ownVersionTrimmed);
      updateProjectsNow((current) => current.some((candidate) => candidate.id === project.id)
        ? current.map((candidate) => (candidate.id === project.id ? project : candidate))
        : [project, ...current], false);
      // Persist the card list before unbinding or deleting the server file: if localStorage is full, keep the server copy untouched.
      if (!storeProjectListNow()) {
        if (activeExisting) {
          updateProjectsNow((current) => current.map((candidate) => (candidate.id === activeExisting.id ? activeExisting : candidate)), false);
        } else {
          updateProjectsNow((current) => current.filter((candidate) => candidate.id !== project.id), false);
          await deleteProjectShapes(project.id).catch(() => undefined);
          removeDesignStorage([project.id]);
        }
        throw new Error(t("notice.projectListSaveFailed") + (ownVersion ? ` ${ownVersionText(project, ownVersion)}` : ""));
      }
      putBack = null;
      clearUnsavedProject(project.id, writeRevision);
      if (project.id === activeProjectIdRef.current) serverPartsOf(project.id).came(merged ? theirs : entry, { ...opened, revision, storedAt: writeRevision, shownHistory: entry.history });
      showJoinedSides(project.id);
      // It has no server file any more; where the editor has yet to take the state, as soon as it did.
      const parts = serverPartsOf(project.id);
      const show = parts.onTaken;
      if (parts.waiting()) parts.onTaken = () => { show?.(); parts.untied(); };
      else parts.untied();
      setProjectShapesById((current) => ({ ...current, [project.id]: entry }));
      warnOfNewerDesign(project.name, restored.savedWithNewerVersion);
      // Do not remove the server copy when this browser could only store the design with fewer history steps.
      if (saved.historyTrimmed) {
        updateDesignFavorites((current) => migrateServerFavoriteToBrowser(current, { path: where, fileName }, project.id, true));
        setDashboardNotice(
          appendNoticeSentence(t("notice.takenIntoBrowserKept", { name: sharedProject.name }), historyTrimmedText(saved.historyTrimmed))
            + (ownVersion ? ` ${ownVersionText(project, ownVersion)}` : ""),
          true,
        );
        await refreshSharedProjects();
        return;
      }
      // Stored here: now the file on the server can go, but only the one that was fetched.
      const removal = held ? null : await fetch(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(where, fileName)}`, {
        method: "DELETE",
        headers: { "If-Match": `"${revision}"` },
      }).catch(() => null);
      if (!held && !removal?.ok) {
        const payload = removal ? await removal.json().catch(() => ({})) as { error?: string } : {};
        const reason = payload.error ? localizedError(payload.error) : t("notice.deleteSharedFailed");
        updateDesignFavorites((current) => migrateServerFavoriteToBrowser(current, { path: where, fileName }, project.id, true));
        setDashboardNotice(appendNoticeSentence(`${t("notice.takenIntoBrowserKept", { name: sharedProject.name })} ${reason}${ownVersion ? ` ${ownVersionText(project, ownVersion)}` : ""}`, trimmedNotice), true);
        await refreshSharedProjects();
        return;
      }
      // Another tab deleted the copy while the file was being removed: what was read is all there is of the design.
      if (!held && await copyGone()) {
        await dropCopy();
        return await read(live, null, { bytes, named: named || undefined, picture });
      }
      updateDesignFavorites((current) => migrateServerFavoriteToBrowser(current, { path: where, fileName }, project.id, false));
      setSharedProjects((current) => current.filter((candidate) => !(candidate.fileName === fileName && (candidate.path ?? "") === where)));
      setSharedSearch((current) => current && { ...current, projects: current.projects.filter((candidate) => !(candidate.fileName === fileName && (candidate.path ?? "") === where)) });
      setSharedTotal((total) => (total === null ? null : Math.max(0, total - 1)));
      setDashboardNotice(appendNoticeSentence(t("notice.takenIntoBrowser", { name: sharedProject.name }) + (ownVersion ? ` ${ownVersionText(project, ownVersion)}` : ""), trimmedNotice), Boolean(ownVersion || trimmedNotice));
    };
    try {
      await readSharedInTurn(sharedProject, read);
    } catch (error) {
      await (putBack as (() => Promise<void>) | null)?.();
      setDashboardNotice(localizedThrownError(error, t("notice.takeIntoBrowserFailed")), true);
    }
  }, [claimStoredWriteRevision, clearUnsavedProject, refreshSharedProjects, releaseStoredWriteClaim]);

  const saveActiveProjectToShared = useCallback(async ({ exportName, bytes, thumbnailDataUrl, targetFileName, detached, packed: packedParts }: { exportName: string; bytes: Uint8Array; thumbnailDataUrl: string; targetFileName?: string; detached?: boolean; packed?: PackedDesignParts }) => {
    const projectId = activeProjectId;
    // Deleted for good it is only with the mark: a list another tab wrote can lack a design for a moment (#3049).
    const isDeleted = () => projectId !== null && isDesignDeleted(deletedProjectIdsRef.current)(projectId);
    if (!projectId || !projects.some((project) => project.id === projectId)) throw Object.assign(new Error(t("status.sharedNoProject")), { deleted: isDeleted() });
    const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const thumbnailResponse = await fetch(thumbnailDataUrl);
    const thumbnail = await thumbnailResponse.blob();
    if (thumbnail.type !== "image/png" || thumbnail.size === 0) throw new Error("Could not prepare the shared project thumbnail");
    let failure: (Error & { conflict?: boolean; outdated?: boolean; deleted?: boolean }) | null = null;
    // Queued behind a rename or an earlier save still on its way: the name and revision are read when it is this one's turn.
    const savedProject = await queueSharedStep(projectId, async () => {
      const activeProject = projectsRef.current.find((project) => project.id === projectId);
      if (!activeProject) {
        failure = new Error(t("status.sharedNoProject"));
        failure.deleted = isDeleted();
        return undefined;
      }
      // An earlier state from the History view goes into a new file only: never over the design's own server file, and
      // the design stays tied to that one (Antigravity round 30).
      // Packed before a rename that has run since: the file it meant now has the new name (Antigravity round 35).
      const own = activeProject.sharedProject;
      // An automatic save meant for a server file after "Take into browser" unbound it must not recreate the deleted
      // file with If-None-Match: "*" and re-bind the local design back to the server.
      const outdated = Boolean(packedParts && serverPartsOf(projectId).outdated(packedParts));
      if (targetFileName && !detached && !own) {
        failure = new Error(t("status.sharedNoProject"));
        failure.conflict = true;
        // Packed before that: nobody else changed anything, and the design is not stopped by it.
        if (outdated) Object.assign(failure, { conflict: false, outdated: true });
        return undefined;
      }
      const meantFile = !detached && own && targetFileName && renamedAwayRef.current[projectId]?.has(targetFileName) ? own.fileName : targetFileName;
      const { fileName, saveBackToSource } = sharedProjectSaveTarget({
        projectName: activeProject.name,
        exportName,
        binding: detached ? undefined : activeProject.sharedProject,
        targetFileName: meantFile,
      });
      // Opened from the server again since this was packed: sent now, it would take from the file what came in then.
      if (saveBackToSource && outdated) {
        failure = new Error(t(serverPartsOf(projectId).full ? "status.serverSaveStopped" : "status.serverSaveRetry"));
        failure.outdated = true;
        return undefined;
      }
      // Back into its own folder, or into the one currently open in the store.
      const targetPath = saveBackToSource ? (activeProject.sharedProject?.path ?? "") : writableStorePath(sharedPathRef.current);
      const headers: Record<string, string> = {};
      if (saveBackToSource && activeProject.sharedProject) headers["If-Match"] = `"${serverPartsOf(projectId).savesOver(activeProject.sharedProject.revision, packedParts)}"`;
      else headers["If-None-Match"] = "*";
      const description = readDesignDescription(activeProject.id);
      let packed: BlobPart = body;
      if (!detached && describedSinceSaveRef.current.has(projectId)) {
        // The name stays the packed one: a save under another name carries that name. A package that cannot be packed
        // anew goes as it is, the server decides about it as always (Antigravity round 3).
        const repacked = await (await loadLylProject()).withLylDescription(bytes, description).catch(() => null);
        if (repacked && repacked !== bytes) packed = repacked.slice().buffer as ArrayBuffer;
        // Packed after the description was written, and so is every save after this one, unless it changed just now.
        else if (repacked && readDesignDescription(projectId) === description) describedSinceSaveRef.current.delete(projectId);
      }
      const formData = new FormData();
      formData.append("project", new Blob([packed], { type: LYL_MEDIA_TYPE }), fileName);
      formData.append("thumbnail", thumbnail, `${fileName}.png`);
      if (description) formData.append("description", description);
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(targetPath, fileName)}`, { method: "POST", headers, body: formData });
      const payload = await response.json().catch(() => ({})) as { error?: string; project?: SharedProject };
      if (!response.ok || !payload.project) {
        failure = new Error(payload.error ?? t("notice.saveSharedFailed"));
        // 409 and 412 mean somebody else changed the file; retrying would either
        // overwrite their work or fail again. Everything else may be temporary.
        failure.conflict = response.status === 409 || response.status === 412;
        return undefined;
      }
      const saved = payload.project;
      if (!detached && saveBackToSource && own && saved.fileName !== own.fileName) {
        (renamedAwayRef.current[projectId] ??= new Set()).add(own.fileName);
        renamedAwayRef.current[projectId]?.delete(saved.fileName);
      }
      if (!detached) {
        setSharedBindingNow(projectId, { fileName: saved.fileName, revision: saved.revision, path: saved.path ?? targetPath }, false);
        if (packedParts) serverPartsOf(projectId).sent(packedParts, saved.revision);
        // After what is known of the file: the list tells the other tabs that it is another one.
        storeProjectListNow();
      }
      if (!detached && saveBackToSource && own) {
        updateDesignFavorites((current) => updateServerFavorite(
          current,
          { path: own.path ?? "", fileName: own.fileName },
          toServerFavorite({ ...saved, path: saved.path ?? targetPath }),
        ));
      }
      // An app that frames layerling and may hear it (Discussion #2536) learns which file changed, not what is in it.
      embedHostLinkRef.current?.saved([saved.path ?? targetPath, saved.fileName].filter(Boolean).join("/"));
      return saved;
    });
    if (failure || !savedProject) throw failure ?? new Error(t("notice.saveSharedFailed"));
    await refreshSharedProjects();
    return t("notice.savedToServer", { name: savedProject.name });
  }, [activeProjectId, projects, refreshSharedProjects]);

  /**
   * An export file - STL, 3MF, STEP, SVG ... - into the folder of the open design, or the open folder of the
   * store for one that is not on the server (#779). A name that is taken is refused unless `overwrite` is set,
   * and the refusal carries `exists` so the editor can ask for a second press.
   */
  const saveExportFileToShared = useCallback(async ({ fileName, blob, overwrite }: { fileName: string; blob: Blob; overwrite?: boolean }) => {
    const activeProject = projects.find((project) => project.id === activeProjectId);
    const targetPath = activeProject?.sharedProject?.path ?? writableStorePath(sharedPathRef.current);
    const query = new URLSearchParams({ exportFile: fileName });
    if (targetPath) query.set("path", targetPath);
    if (overwrite) query.set("overwrite", "1");
    const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "POST", body: blob });
    const payload = await response.json().catch(() => ({})) as { error?: string; exists?: boolean; file?: { fileName: string; path: string } };
    if (!response.ok || !payload.file) {
      const failure = new Error(payload.error ?? t("notice.saveSharedFailed"));
      (failure as Error & { exists?: boolean }).exists = response.status === 409 && payload.exists === true;
      throw failure;
    }
    return t("notice.exportSavedToServer", { name: payload.file.fileName, folder: payload.file.path || "/" });
  }, [activeProjectId, projects]);

  /** Puts a project into a folder of the store as a file that is not there yet. */
  const putProjectOnServer = useCallback(async (project: DashboardProject, targetPath: string) => {
    await settledProjectSaves(projectShapeSaveQueuesRef.current, project.id);
    // The file carries the card's picture, for other programs to show (#1226).
    const unsaved = await unsavedEntryOf(project.id);
    const packed = await projectPackageBytes(project, unsaved);
    // A design whose content the browser lost goes up empty and its card is bound to that empty file (#2411).
    if (packed.missing && project.shapes > 0) throw new Error(t("notice.designContentMissing", { name: project.name }));
    const { packagedDesignParts, withLylThumbnail } = await loadLylProject();
    const holds = await packagedDesignParts(packed.bytes);
    const bytes = await withLylThumbnail(packed.bytes, await projectThumbnailPngBytes(project.thumbnailUrl).catch(() => null));
    const { fileName } = sharedProjectSaveTarget({ projectName: project.name, exportName: project.name, binding: undefined });
    // A package that fills its buffer goes as it is: copying it cost another whole package in memory (Antigravity round 40).
    const body = (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) as ArrayBuffer;
    const projectBlob = new Blob([body], { type: LYL_MEDIA_TYPE });
    // The card keeps its picture when it has one. Without a picture the upload
    // is the bare package, which both endpoints accept.
    const thumbnail = await projectThumbnailBlob(project.thumbnailUrl);
    const description = readDesignDescription(project.id);
    let payload: BodyInit = projectBlob;
    if (thumbnail || description) {
      const formData = new FormData();
      formData.append("project", projectBlob, fileName);
      if (thumbnail) formData.append("thumbnail", thumbnail, `${fileName}.png`);
      if (description) formData.append("description", description);
      payload = formData;
    }
    const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${storeQuery(targetPath, fileName)}`, {
      method: "POST",
      headers: { "If-None-Match": "*" },
      body: payload,
    });
    const answer = await response.json().catch(() => ({})) as { error?: string; project?: SharedProject };
    if (!response.ok || !answer.project) {
      throw new Error(response.status === 409 ? t("notice.serverNameTaken", { name: project.name }) : answer.error ?? t("notice.saveSharedFailed"));
    }
    const cached = unsaved ?? projectShapesByIdRef.current[project.id];
    const bodies = cached && (unsaved || storedShapeEntriesRef.current.has(cached)) && editorHistoryLoaded ? bodiesFingerprint(cached.shapes) : undefined;
    if (holds) serverPartsOf(project.id).sent({ parts: holds, sides: holds.sides, bodies, copy: cached && bodies ? cached.revision : project.revision }, answer.project.revision);
    else serverPartsOf(project.id).untied();
    embedHostLinkRef.current?.saved([answer.project.path ?? targetPath, answer.project.fileName].filter(Boolean).join("/"));
    return answer.project;
  }, [unsavedEntryOf]);

  /** Names already known in one server folder: the listing on screen (if it shows that folder) plus working copies bound there. */
  const knownServerNamesIn = useCallback((path: string): string[] => [
    ...(path === sharedPathRef.current ? sharedProjectsRef.current.map((entry) => entry.name) : []),
    ...projectsRef.current
      .filter((entry) => entry.sharedProject && (entry.sharedProject.path ?? "") === path)
      .flatMap((entry) => [entry.name, entry.sharedProject!.fileName.replace(/\.(lyl|skf)$/i, "")]),
  ], []);

  /** Live design names in one server folder, asked only when an upload meets a name already taken there. */
  const listServerFolderNames = useCallback(async (path: string): Promise<string[]> => {
    const query = path ? `?path=${encodeURIComponent(path)}` : "";
    const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}${query}`, { cache: "no-store" }).catch(() => null);
    if (!response?.ok) return [];
    const payload = await response.json().catch(() => null) as { projects?: Array<{ name?: unknown; fileName?: unknown }> } | null;
    if (!Array.isArray(payload?.projects)) return [];
    return payload.projects.flatMap((entry) => [
      ...(typeof entry.name === "string" && entry.name ? [entry.name] : []),
      ...(typeof entry.fileName === "string" && entry.fileName ? [entry.fileName.replace(/\.(lyl|skf)$/i, "")] : []),
    ]);
  }, []);

  /**
   * A design just made here - opened from a file, imported, restored from a backup, duplicated or taken from the
   * history - goes into the server folder when new designs start there, not only one from "Create new 3D design".
   * Otherwise exactly these stayed behind in the browser, where Safari clears them after seven days without a visit.
   * The design has to be stored here already. A name that is taken in the folder becomes a copy's name; without the
   * server, or if the upload fails, the design stays in this browser and `problem` says why, for the caller's message.
   */
  const placeNewDesign = useCallback(async (
    project: DashboardProject,
    wanted = sharedPathRef.current,
    options: { forceServer?: boolean } = {},
  ): Promise<{ project: DashboardProject; problem?: string }> => {
    // Never into the students' folder a teacher reads (Discussion #2536), whichever way the path came.
    const path = writableStorePath(wanted);
    await serverAnswer.wait();
    if (!(options.forceServer ? sharedEnabledRef.current : newDesignsGoToServer())) return { project };
    // The names of the folder on screen are known; a name taken in another folder shows when the server refuses it. Not
    // those of the cards bound there: a file deleted on another computer leaves its card, and its name is free again.
    const taken = path === sharedPathRef.current ? sharedProjectsRef.current.map((entry) => entry.name) : [];
    const nameFor = (name: string) => duplicateName(name, taken, duplicateNamePatterns(), PROJECT_NAME_LIMIT);
    let named = taken.some((name) => name.trim().toLowerCase() === project.name.trim().toLowerCase()) ? { ...project, name: nameFor(project.name) } : project;
    let queriedServer = false;
    for (let attempt = 0; ; attempt += 1) {
      try {
        const saved = await putProjectOnServer(named, path);
        return { project: { ...named, folderId: null, sharedProject: { fileName: saved.fileName, revision: saved.revision, path: saved.path ?? path } } };
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (message === t("notice.serverNameTaken", { name: named.name }) && attempt < 10) {
          taken.push(named.name);
          if (!queriedServer) {
            queriedServer = true;
            taken.push(...await listServerFolderNames(path));
          }
          named = { ...project, name: nameFor(project.name) };
          continue;
        }
        return { project, problem: message ? localizedError(message) : t("notice.saveSharedFailed") };
      }
    }
  }, [listServerFolderNames, newDesignsGoToServer, putProjectOnServer, serverAnswer]);
  // For the ways in that are set up above this point.
  const placeNewDesignRef = useRef(placeNewDesign);
  placeNewDesignRef.current = placeNewDesign;

  /** A folder path below `base` on the server, made where it is missing; where a name is not allowed, the folder above. */
  const storeFolderPath = useCallback(async (base: string, names: string[]) => {
    let path = base;
    for (const name of names) {
      const query = new URLSearchParams({ folder: name });
      if (path) query.set("path", path);
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "POST" }).catch(() => null);
      if (!response || (!response.ok && response.status !== 409)) return path;
      // The server names the folder it made or has: "Box" may be there as "box". An older one names only what it made.
      const answer = await response.json().catch(() => null) as { path?: unknown } | null;
      path = typeof answer?.path === "string" && answer.path ? answer.path : path ? `${path}/${name}` : name;
    }
    return path;
  }, []);

  /**
   * A project from this browser, dropped on the server folder. It is a move,
   * not a copy: once the file is on the server the local card is bound to it
   * and the project is shown in the folder instead of beside it.
   */
  const sendProjectToServer = useCallback(async (projectId: string) => {
    const project = projects.find((candidate) => candidate.id === projectId);
    if (!project || project.sharedProject) return;
    setDashboardNotice(t("notice.sendingToServer", { name: project.name }));
    try {
      const target = writableStorePath(sharedPathRef.current);
      const saved = await putProjectOnServer(project, target);
      setProjects((current) => stampChangedFiles(current, current.map((candidate) => candidate.id === projectId
        ? { ...candidate, sharedProject: { fileName: saved.fileName, revision: saved.revision, path: saved.path ?? target } }
        : candidate)));
      updateDesignFavorites((current) => migrateBrowserFavoriteToServer(current, projectId, toServerFavorite({ ...saved, path: saved.path ?? target })));
      await refreshSharedProjects();
      setDashboardNotice(t("notice.savedToServer", { name: saved.name }));
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.saveSharedFailed"), true);
    }
  }, [projects, refreshSharedProjects]);

  /**
   * Designs of this browser that are not on the server yet, put there one after the other (#316): all of them
   * (`rootFolderId` null, "Put all on the server") or a folder with everything in it. A move like the single one: each
   * card is bound to its file, and the editor's automatic save writes there from then on. They keep their folders
   * (Discussion #1572): each folder is made below the server folder that is open, empty ones too, and the design goes
   * into its own; a folder put on the server becomes a folder there. The folders left empty in the browser go. One that
   * cannot go - the name is taken, or the server hiccups - stays in the browser, in its folder, and the notice says how many.
   */
  const sendDesignsToServer = useCallback(async (rootFolderId: string | null) => {
    const folders = designFolders;
    const scope = rootFolderId ? folderAndDescendants(folders, rootFolderId) : new Set(folders.map((folder) => folder.id));
    const inScope = (project: DashboardProject) => {
      if (!rootFolderId) return true;
      const folderId = folderOfDesign(folders, project.folderId);
      return folderId !== null && scope.has(folderId);
    };
    const targets = projects.filter((project) => !project.sharedProject && inScope(project));
    if (targets.length === 0 && !rootFolderId) return;
    const base = writableStorePath(sharedPathRef.current);
    // Each folder once, its parent first; where a name is not allowed there, the folder above (`storeFolderPath`).
    const made = new Map<string, Promise<string>>();
    const serverFolder = (names: string[]): Promise<string> => {
      if (names.length === 0) return Promise.resolve(base);
      const key = names.join("/");
      let path = made.get(key);
      if (!path) {
        path = serverFolder(names.slice(0, -1)).then((parent) => storeFolderPath(parent, names.slice(-1)));
        made.set(key, path);
      }
      return path;
    };
    for (const folder of folders) {
      if (scope.has(folder.id)) await serverFolder(folderPathFrom(folders, folder.id, rootFolderId));
    }
    let done = 0;
    let failed = 0;
    let firstFailure = "";
    const moved = new Set<string>();
    for (const project of targets) {
      setDashboardNotice(t("notice.sendingAllToServer", { done: done + failed + 1, count: targets.length }));
      try {
        const path = await serverFolder(folderPathFrom(folders, folderOfDesign(folders, project.folderId), rootFolderId));
        const saved = await putProjectOnServer(project, path);
        setProjects((current) => stampChangedFiles(current, current.map((candidate) => candidate.id === project.id
          ? { ...candidate, folderId: null, sharedProject: { fileName: saved.fileName, revision: saved.revision, path: saved.path ?? path } }
          : candidate)));
        updateDesignFavorites((current) => migrateBrowserFavoriteToServer(current, project.id, toServerFavorite({ ...saved, path: saved.path ?? path })));
        moved.add(project.id);
        done += 1;
      } catch (error) {
        failed += 1;
        if (!firstFailure) firstFailure = error instanceof Error ? localizedError(error.message) : t("notice.saveSharedFailed");
      }
    }
    // As they are after the uploads: here or in another tab, a design or a folder may have come into one of them (#3049).
    const nowFolders = foldersNow();
    const stayingDeleted = isDesignDeleted(deletedProjectIdsRef.current, readDeletedDesignMarks());
    const staying = joinDesignLists(readStoredProjects(undefined, stayingDeleted).projects, projectsRef.current, stayingDeleted)
      .filter((project) => !project.sharedProject && !moved.has(project.id));
    const emptied = foldersEmptiedByMove(nowFolders, staying, scope);
    if (emptied.size > 0) {
      markFoldersDeleted(emptied);
      setDesignFolders((current) => current.filter((folder) => !emptied.has(folder.id)));
      // The folder that was open goes too: the nearest one on its way that stays, as when a folder is deleted.
      setOpenFolderId((current) => {
        if (!current || !emptied.has(current)) return current;
        const kept = folderTrail(folders, current).filter((folder) => !emptied.has(folder.id));
        return kept.length ? kept[kept.length - 1].id : null;
      });
    }
    await refreshSharedProjects();
    const rootFolder = rootFolderId ? folders.find((folder) => folder.id === rootFolderId) : undefined;
    if (failed > 0) setDashboardNotice(`${t("notice.sentAllPartial", { done, failed })} ${firstFailure}`, true);
    else if (targets.length === 0 && rootFolder) setDashboardNotice(t("notice.folderMadeOnServer", { name: rootFolder.name }));
    else setDashboardNotice(tPlural(done, "notice.sentAllOne", "notice.sentAllMany"));
  }, [designFolders, projects, putProjectOnServer, refreshSharedProjects, storeFolderPath]);
  const sendAllProjectsToServer = useCallback(() => sendDesignsToServer(null), [sendDesignsToServer]);

  /**
   * A new design started inside a folder of the store. It is put there right
   * away - an empty file, but a real one - so the editor's automatic save has
   * somewhere to write from the first change on.
   */
  const createProjectInStoreFolder = useCallback(async (shouldOpen?: () => boolean) => {
    const targetPath = writableStorePath(sharedPathRef.current);
    const currentProjects = projectsRef.current;
    // The name has to be free in both places, or the upload would collide with
    // a file this browser cannot see in its own list.
    const taken = new Set([
      ...currentProjects.map((project) => project.name.toLowerCase()),
      ...knownServerNamesIn(targetPath).map((entry) => entry.toLowerCase()),
    ]);
    let number = currentProjects.length + 1;
    let name = t("dashboard.untitledDesign", { number });
    while (taken.has(name.toLowerCase())) {
      number += 1;
      name = t("dashboard.untitledDesign", { number });
    }

    const project = newProject(name, currentProjects.length);
    // Before the first upload, so the file on the server carries the square from the start (#1386).
    seedStartCornerRuler(project.id, project.workspace);
    const entry = projectShapeCacheEntry(project.revision ?? project.updatedAt, []);
    setProjectShapesById((current) => ({ ...current, [project.id]: entry }));
    let prepareNotice = "";
    await saveProjectShapes(project.id, entry, projectShapeSaveContext(project)).then((saved) => markEntryStored(entry, saved)).catch(() => {
      prepareNotice = t("notice.projectShapesPrepareFailed");
      setDashboardNotice(prepareNotice, true);
    });
    if (shouldOpen && !shouldOpen()) {
      // Gone elsewhere meanwhile: nothing lists this design, so what was stored for it goes too.
      setProjectShapesById((current) => {
        const { [project.id]: _dropped, ...rest } = current;
        return rest;
      });
      await deleteProjectShapes(project.id).catch(() => undefined);
      removeDesignStorage([project.id]);
      return;
    }

    let named = project;
    let binding: DashboardProject["sharedProject"];
    let queriedServer = false;
    for (let attempt = 0; ; attempt += 1) {
      try {
        const saved = await putProjectOnServer(named, targetPath);
        binding = { fileName: saved.fileName, revision: saved.revision, path: saved.path ?? targetPath };
        break;
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (message === t("notice.serverNameTaken", { name: named.name }) && attempt < 10 && (!shouldOpen || shouldOpen())) {
          taken.add(named.name.toLowerCase());
          if (!queriedServer) {
            queriedServer = true;
            for (const existing of await listServerFolderNames(targetPath)) taken.add(existing.toLowerCase());
          }
          do {
            number += 1;
            name = t("dashboard.untitledDesign", { number });
          } while (taken.has(name.toLowerCase()));
          named = { ...named, name };
          continue;
        }
        // The design still exists, it just stays in this browser for now - unless the user already moved elsewhere.
        if (shouldOpen && !shouldOpen()) break;
        const reason = message ? localizedError(message) : t("notice.saveSharedFailed");
        const stayed = appendNoticeSentence(prepareNotice, `${t("notice.sentAllPartial", { done: 0, failed: 1 })} ${reason}`);
        setDashboardNotice(stayed, true);
        setOpenedMessage({ projectId: named.id, text: stayed, wrong: true });
        prepareNotice = "";
        break;
      }
    }
    // Once it is on the server it stays, as an empty design: someone may have opened it from there meanwhile, and
    // deleting the file under their work would hide that work.
    if (!binding && shouldOpen && !shouldOpen()) {
      setProjectShapesById((current) => {
        const { [project.id]: _dropped, ...rest } = current;
        return rest;
      });
      await deleteProjectShapes(project.id).catch(() => undefined);
      removeDesignStorage([project.id]);
      return;
    }
    if (prepareNotice) setOpenedMessage({ projectId: named.id, text: prepareNotice, wrong: true });
    updateProjectsNow((current) => [{ ...named, sharedProject: binding }, ...current], false);
    if (binding) void refreshSharedProjects();
    if (!shouldOpen || shouldOpen()) openEditor(named.id, { allowMissingFromStorage: true });
  }, [knownServerNamesIn, listServerFolderNames, putProjectOnServer, refreshSharedProjects]);

  const creatingDesignRef = useRef(false);
  /** "Create new 3D design": in the server folder when new designs start there, decided once the server has answered. */
  const createNewDesign = async () => {
    // A second click while the server is still asked would make a second file there.
    if (creatingDesignRef.current) return;
    creatingDesignRef.current = true;
    const navRun = navigationRunRef.current;
    const folderId = openFolderIdRef.current;
    try {
      await serverAnswer.wait();
      if (navigationRunRef.current !== navRun) return;
      // On the server's tab a new design goes into the server folder that is open.
      if ((dashboardSectionRef.current === "shared" && sharedEnabledRef.current) || newDesignsGoToServer()) {
        await createProjectInStoreFolder(() => navigationRunRef.current === navRun);
      } else {
        createAndOpenProject(undefined, { folderId });
      }
    } finally {
      creatingDesignRef.current = false;
    }
  };

  const openStoreFolder = useCallback((path: string) => {
    void refreshSharedProjects(path);
  }, [refreshSharedProjects]);

  const createStoreFolder = useCallback(async (name: string) => {
    if (!name.trim()) return false;
    try {
      const query = new URLSearchParams({ folder: name.trim() });
      // From the browser tab while the students' folder is open on the server tab: into the teacher's own top folder.
      const where = writableStorePath(sharedPathRef.current);
      if (where) query.set("path", where);
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? t("notice.folderCreateFailed"));
      await refreshSharedProjects();
      return true;
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.folderCreateFailed"));
      return false;
    }
  }, [refreshSharedProjects]);
  // For "New folder" on the start page, set up above this point.
  const createStoreFolderRef = useRef(createStoreFolder);
  createStoreFolderRef.current = createStoreFolder;

  // The same for a design on the server; a folder the server refuses leaves the design where it is.
  const moveSharedProjectToNewFolder = useCallback(async (sharedProject: SharedProject, name: string) => {
    const target = joinStorePath(writableStorePath(sharedPathRef.current), name.trim());
    if (await createStoreFolder(name)) await moveSharedProject(sharedProject, target);
  }, [createStoreFolder, moveSharedProject]);

  /**
   * Renaming a folder on the server. Everything inside travels with it, so the
   * working copies in this browser have to be told where their file went - a
   * binding that still points at the old folder would save into thin air.
   */
  const renameStoreFolder = useCallback(async (folderPath: string, name: string) => {
    const wanted = name.trim();
    if (!wanted || !folderPath) return;
    setDashboardNotice(t("notice.renamingFolder", { name: folderPath.split("/").slice(-1)[0] }));
    try {
      // A save into the folder still on its way would otherwise land under the old path (Antigravity round 35).
      await settledSavesUnder(folderPath);
      const query = new URLSearchParams({ path: folderPath, renameTo: wanted });
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string; path?: string };
      if (!response.ok || typeof payload.path !== "string") throw new Error(payload.error ?? t("notice.folderRenameFailed"));
      const renamedTo = payload.path;
      updateProjectsNow((current) => current.map((project) => {
        const binding = project.sharedProject;
        const where = binding?.path ?? "";
        if (!binding || (where !== folderPath && !where.startsWith(`${folderPath}/`))) return project;
        return { ...project, sharedProject: { ...binding, path: renamedTo + where.slice(folderPath.length) } };
      }));
      updateDesignFavorites((current) => rewriteServerFavoritesFolder(
        current,
        folderPath,
        renamedTo,
        (design) => sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, design),
      ));
      // Standing inside the folder that was renamed means following it.
      if (sharedPathRef.current === folderPath || sharedPathRef.current.startsWith(`${folderPath}/`)) {
        await refreshSharedProjects(renamedTo + sharedPathRef.current.slice(folderPath.length));
      } else {
        await refreshSharedProjects();
      }
      setDashboardNotice(t("notice.renamedFolder", { name: renamedTo.split("/").slice(-1)[0] }));
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.folderRenameFailed"));
      await refreshSharedProjects();
    }
  }, [refreshSharedProjects]);

  /**
   * Moving a folder into another folder on the server (Discussion #2641).
   * Everything inside travels with it, so working copies and an open folder
   * path follow it to the new location.
   */
  const moveStoreFolder = useCallback(async (folderPath: string, targetPath: string) => {
    if (!folderPath) return;
    const problem = storeFolderMoveProblem(folderPath, targetPath);
    if (problem === "same") return;
    const folderName = folderPath.split("/").slice(-1)[0];
    setDashboardNotice(t("notice.movingFolder", { name: folderName }));
    try {
      await settledSavesUnder(folderPath);
      const query = new URLSearchParams({ path: folderPath, moveFolderTo: targetPath });
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "POST" });
      const payload = await response.json().catch(() => ({})) as { error?: string; path?: string };
      if (!response.ok || typeof payload.path !== "string") throw new Error(payload.error ?? t("notice.folderMoveFailed"));
      const movedTo = payload.path;
      updateProjectsNow((current) => current.map((project) => {
        const binding = project.sharedProject;
        const where = binding?.path ?? "";
        if (!binding || (where !== folderPath && !where.startsWith(`${folderPath}/`))) return project;
        return { ...project, sharedProject: { ...binding, path: movedTo + where.slice(folderPath.length) } };
      }));
      updateDesignFavorites((current) => rewriteServerFavoritesFolder(
        current,
        folderPath,
        movedTo,
        (design) => sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, design),
      ));
      // Standing inside the folder that was moved means following it.
      if (sharedPathRef.current === folderPath || sharedPathRef.current.startsWith(`${folderPath}/`)) {
        await refreshSharedProjects(movedTo + sharedPathRef.current.slice(folderPath.length));
      } else {
        await refreshSharedProjects();
      }
      setDashboardNotice(targetPath
        ? t("notice.movedFolder", { name: folderName, folder: targetPath.split("/").slice(-1)[0] })
        : t("notice.movedFolderRoot", { name: folderName }));
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.folderMoveFailed"));
      await refreshSharedProjects();
    }
  }, [refreshSharedProjects]);

  const moveStoreFolderToNewFolder = useCallback(async (folderPath: string, name: string) => {
    const target = joinStorePath(writableStorePath(sharedPathRef.current), name.trim());
    if (await createStoreFolder(name)) await moveStoreFolder(folderPath, target);
  }, [createStoreFolder, moveStoreFolder]);

  /**
   * Removing a folder from the server. What was inside is gone from there, and
   * so is every working copy that pointed into it.
   */
  const deleteStoreFolder = useCallback(async (folderPath: string, recursive: boolean) => {
    if (!folderPath) return;
    const folderName = folderPath.split("/").slice(-1)[0];
    setDashboardNotice(t("notice.deletingFolder", { name: folderName }));
    try {
      // A save into the folder still on its way would otherwise bring a design back into it (Antigravity round 35).
      await settledSavesUnder(folderPath);
      const query = new URLSearchParams({ path: folderPath, deleteFolder: "1" });
      if (recursive) query.set("recursive", "1");
      const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({})) as { error?: string; deleted?: boolean };
      if (!response.ok || !payload.deleted) throw new Error(payload.error ?? t("notice.folderDeleteFailed"));
      // What was inside is gone from the server, and so are the working copies of it here (#265).
      updateDesignFavorites((current) => removeServerFavoritesUnderFolder(current, folderPath));
      await removeWorkingCopies(projectsRef.current
        .filter((project) => {
          const where = project.sharedProject?.path ?? "";
          return Boolean(project.sharedProject) && (where === folderPath || where.startsWith(`${folderPath}/`));
        })
        .map((project) => project.id));
      await refreshSharedProjects();
      setDashboardNotice(t("notice.deletedFolder", { name: folderName }));
    } catch (error) {
      setDashboardNotice(error instanceof Error ? localizedError(error.message) : t("notice.folderDeleteFailed"));
      await refreshSharedProjects();
    }
  }, [projects, refreshSharedProjects, removeWorkingCopies]);

  // The designs of a backup in one ZIP: each design goes into the file as it comes and is let go, instead of all of them
  // and then the whole ZIP once more in memory, where large designs made Safari reload the page without a word (#887).
  // Used for "Back up all" and for the full backup that goes into the backup folder by itself.
  const packBackup = useCallback(async (
    designs: DashboardProject[],
    scope: { designIds: string[] } | { folderId: string } | null,
    shapeEntries: Array<{ name: string; bytes: Uint8Array }>,
    onDesign?: (index: number, total: number, name: string) => void,
  ) => {
    const inFolder = (folderId: string, id: string | null | undefined) => folderTrail(designFolders, folderOfDesign(designFolders, id)).some((folder) => folder.id === folderId);
    // A design in a folder goes into the ZIP in that folder, so a restore puts it back there (#496).
    const names = backupEntryPaths(designs.map((project) => ({ name: project.name, folder: folderPathNames(designFolders, project.folderId) })), t("dashboard.backupFallbackName"));
    const { createBackupWriter } = await loadBackupZip();
    const writer = createBackupWriter();
    const skipped: string[] = [];
    // The designs that are in it with their content.
    const packedIds: string[] = [];
    // Designs the browser holds nothing for: in the backup as empty designs, and named in the notice (#1638).
    const empty: string[] = [];
    // Of these, the ones whose card counts shapes: their content was lost, not never made (#2411).
    const lost: string[] = [];
    for (let index = 0; index < designs.length; index += 1) {
      onDesign?.(index + 1, designs.length, designs[index].name);
      try {
        await settledProjectSaves(projectShapeSaveQueuesRef.current, designs[index].id);
        const live = projectsRef.current.find((candidate) => candidate.id === designs[index].id) ?? designs[index];
        const unsaved = await unsavedEntryOf(live.id);
        let older = false;
        const { bytes, missing } = await projectPackageBytes(live, unsaved).catch(async (error) => {
          // The newest state, which the browser did not store, cannot be packed either: the stored one goes in, and the
          // design is named and does not count as backed up.
          const stored = unsaved && await projectPackageBytes(live).catch(() => null);
          if (!stored || stored.missing) throw error;
          skipped.push(`${live.name} (${localizedThrownError(error)})`);
          older = true;
          return stored;
        });
        writer.add(names[index], bytes);
        if (missing) empty.push(live.name);
        if (missing && live.shapes > 0) lost.push(live.name);
        else if (!older) packedIds.push(live.id);
      } catch (error) {
        // One design that cannot be read does not cost the backup of the others; the message names it.
        skipped.push(`${designs[index].name} (${localizedThrownError(error)})`);
        continue;
      }
      // The card picture goes along, so a restore shows it at once.
      const thumbnail = await projectThumbnailPngBytes(designs[index].thumbnailUrl).catch(() => null);
      if (thumbnail) writer.add(backupThumbnailPath(names[index]), thumbnail);
    }
    // Designs packed anew, for another name or from an old record, left up to some 150 MB of that. Also with a design open,
    // which stays so behind the start page: its next save packs it whole once. And with one being saved: it only looks up there.
    lylProjectModuleLoaded?.forgetProjectPackingCaches();
    shapeEntries.forEach((entry) => writer.add(entry.name, entry.bytes));
    // A backup of everything takes this browser's settings along (Discussion #1678); a restore asks whether to take
    // them over. Settings that cannot be read do not cost the backup.
    if (!scope) {
      try {
        writer.add(SETTINGS_BACKUP_FILE, new TextEncoder().encode(settingsFileText(browserSettingsFile())));
      } catch {
        // Without them, as before.
      }
    }
    // Folders with no design anywhere inside them go along as empty folders.
    const holding = new Set(designs.flatMap((project) => folderTrail(designFolders, folderOfDesign(designFolders, project.folderId)).map((folder) => folder.id)));
    const foldersAlong = !scope ? designFolders : "folderId" in scope ? designFolders.filter((folder) => inFolder(scope.folderId, folder.id)) : [];
    const emptyFolders = foldersAlong.filter((folder) => !holding.has(folder.id) && !designFolders.some((other) => other.parentId === folder.id));
    backupFolderPaths(emptyFolders.map((folder) => folderPathNames(designFolders, folder.id))).forEach((name) => writer.add(name, new Uint8Array()));
    return { zip: writer.finish(), skipped, empty, lost, packedIds };
  }, [designFolders, unsavedEntryOf]);

  // Designs of this browser, each as its own .lyl, together in one ZIP. "Back up all" takes every design
  // and the custom shapes of this browser in a folder beside them; the chosen designs or one folder (#991)
  // go without the shapes. Empty folders go along when all or a folder is backed up.
  const backupProjects = useCallback(async (scope: { designIds: string[] } | { folderId: string } | null, asDownload = false): Promise<void> => {
    // The browser's own designs: a design of the server kept here while open is the server's to back up.
    const inFolder = (folderId: string, id: string | null | undefined) => folderTrail(designFolders, folderOfDesign(designFolders, id)).some((folder) => folder.id === folderId);
    const designs = !scope
      ? localDesigns
      : "designIds" in scope
        ? localDesigns.filter((project) => scope.designIds.includes(project.id))
        : localDesigns.filter((project) => inFolder(scope.folderId, project.folderId));
    // A folder's backup is named after it, and so is the backup of one chosen design (Discussion #1317), so several of
    // them stay apart in the downloads.
    const folder = scope && "folderId" in scope ? designFolders.find((entry) => entry.id === scope.folderId) : undefined;
    const single = scope && "designIds" in scope && designs.length === 1 ? designs[0] : undefined;
    const named = folder?.name ?? single?.name;
    const suggestedName = named ? backupFileName(new Date(), backupNamePrefix(named)) : manualBackupFileName(new Date());
    // A design changed while the backup runs may not be in it, so the backup counts from when it began.
    const startedAt = Date.now();
    if (scope && designs.length === 0) {
      setDashboardNotice(t("notice.backupEmpty"));
      return;
    }
    // Designs whose content this browser lost would go in empty: asked before the save dialog, because saved over an
    // older backup this one would take the last copy of them away (#2411). The answer is a click of its own, so the
    // save dialog may still open after it.
    const lostDesigns = await designsWithoutContent(designs.filter((project) => !unsavedProjectsRef.current.has(project.id)));
    if (lostDesigns.length > 0) {
      const backUp = await new Promise<boolean>((resolve) => setBackupLostAsk({ names: lostDesigns.map((project) => project.name), resolve }));
      if (!backUp) return;
    }
    // Where the backup goes is asked first, while the click still counts for the browser: reading the designs can
    // take a while. Chrome and Edge show a save dialog that remembers its folder; elsewhere it is a download.
    let target = designs.length > 0 ? await pickBackupTarget(suggestedName, asDownload) : null;
    if (designs.length > 0 && !target) {
      noticeNoBackupChosen(() => void oneBackupAtATime(() => backupProjects(scope, true)));
      return;
    }
    const unreadableShapes: string[] = [];
    const shapeEntries = scope ? [] : await customShapesBackupEntries(unreadableShapes).catch(() => {
      unreadableShapes.push(unreadableLibraryName());
      return [];
    });
    const shapeCount = Math.max(0, shapeEntries.length - 1);
    if (designs.length === 0 && shapeCount === 0) {
      setDashboardNotice(emptyBackupNotice(unreadableShapes), unreadableShapes.length > 0);
      return;
    }
    // Only custom shapes: asked once they are read, which is quick.
    target ??= await pickBackupTarget(suggestedName, asDownload);
    if (!target) {
      noticeNoBackupChosen(() => void oneBackupAtATime(() => backupProjects(scope, true)));
      return;
    }
    try {
      const { zip, skipped, empty, packedIds } = await packBackup(designs, scope, shapeEntries, (index, total, name) => {
        setDashboardNotice(t("notice.backingUp", { index, total }));
        // Noted before the design is read, so a page that is gone in the middle can say afterwards where it stopped.
        writeBackupProgress({ index, total, name });
      });
      writeBackupProgress(null);
      const fileName = target.fileName;
      const saved = designs.length - skipped.length;
      // Only a backup that is really out counts as the last one; on an iPad that can be after a tap on the message.
      const finished = () => {
        if (!scope && skipped.length === 0 && designs.length > 0) {
          rememberZipBackup(designs, startedAt, true);
          setLastFullBackup(startedAt);
        } else {
          // Chosen designs, a folder, or all but one that could not be read: these are backed up all the same (#3148).
          rememberZipBackup(designs.filter((design) => packedIds.includes(design.id)), startedAt, false);
        }
        setDesignBackups(readDesignBackups());
        const missing = [...skipped, ...unreadableShapes];
        const notes = [
          backupDoneNotice(saved, shapeCount, fileName),
          ...(missing.length ? [t("notice.backupSkipped", { count: missing.length, names: missing.join("; ") })] : []),
          ...(empty.length ? [t("notice.backupEmptyDesigns", { count: empty.length, names: empty.join("; ") })] : []),
        ];
        setDashboardNotice(joinNotices(notes), missing.length > 0 || empty.length > 0);
      };
      if (await writeBackupTarget(target, zip, (name, packed) => handOverBackup(name, packed, finished))) finished();
    } catch (error) {
      writeBackupProgress(null);
      // The file picked first is empty yet: it goes again, so no ZIP of nothing stays behind (round 23).
      await dropBackupTarget(target);
      setDashboardNotice(t("notice.backupFailed", { reason: localizedThrownError(error) }), true);
    }
  }, [designFolders, localDesigns, noticeNoBackupChosen, handOverBackup, oneBackupAtATime, packBackup]);
  const backupAllProjects = useCallback(() => oneBackupAtATime(() => backupProjects(null)), [backupProjects, oneBackupAtATime]);

  // The designs of this browser as a table for a spreadsheet (Discussion #2763), from what the start page holds
  // anyway: no design has to be opened for it.
  const saveDesignList = useCallback(async () => {
    const rows = localDesigns.map((project) => {
      return {
        name: project.name,
        folder: folderPathNames(designFolders, project.folderId).join(" / "),
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        shapes: project.shapes,
        plates: Math.max(1, project.workspace?.plates?.length ?? 1),
        plateNames: project.workspace?.plates ?? [],
        description: readDesignDescription(project.id),
      };
    });
    const csv = designListCsv(rows, {
      name: t("dashboard.sortName"),
      folder: t("myShapes.folderLabel"),
      createdAt: t("dashboard.sortCreated"),
      updatedAt: t("designList.changed"),
      shapes: t("editor.group.shapes"),
      plates: t("editor.tool.buildPlates"),
      plateNames: t("designList.plateNames"),
      description: t("dashboard.description"),
    }, csvSeparator(navigator.language));
    const day = new Date();
    const stamp = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const fileName = `layerling-designs-${stamp}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    // On an iPhone or iPad through the share sheet, as a backup goes; closing the sheet saves nothing.
    const file = backupShareFile(blob, fileName);
    const shared = file ? await shareBackupFile(file) : "failed";
    if (shared === "cancelled") return;
    if (shared !== "saved") downloadBackup(blob, fileName);
    setDashboardNotice(t("notice.designList", { count: rows.length }));
  }, [designFolders, localDesigns]);

  // All designs together go into the backup folder by themselves, once an hour and only when one changed since the
  // last time; the last three stay, and the last complete one when those lack custom shapes. It asks nothing and says
  // only which custom shapes it had to leave out: a folder the browser wants to be asked about again waits for
  // the button on the start page, because only a click may ask. A manual backup is never interrupted.
  const autoBackupDesignsRef = useRef(localDesigns);
  autoBackupDesignsRef.current = localDesigns;
  const autoBackupTriedRef = useRef(0);
  // The timer's call is under way (it may still be waiting for a pause in the input); autoBackupRunningRef is true only from
  // when it packs, so a backup by hand is held back only while the two could really hold every design twice (#887).
  const autoBackupEnteredRef = useRef(false);
  const tellShapesLeftOut = useShapesLeftOut(view === "dashboard" && !dashboardNoticeAction, setDashboardNotice);
  const backupAllIntoFolder = useCallback(async () => {
    if (autoBackupEnteredRef.current || backupBusyRef.current || restoreBusyRef.current) return;
    const designs = autoBackupDesignsRef.current;
    // A try that wrote nothing waits an hour before the next, but what changed is counted from the last ZIP written:
    // a try held back for a design without content (#2411) must not hide the changes made before it (Antigravity).
    const now = Date.now();
    // A design deleted while the backup was held back for one: tried again at once, changed or not.
    const heldDesignGone = folderBackupHeldIdsRef.current.some((id) => !designs.some((design) => design.id === id));
    if (heldDesignGone && designs.length === 0) {
      folderBackupHeldIdsRef.current = [];
      setFolderBackupHeld("");
    }
    if (!heldDesignGone && autoBackupTriedRef.current && now >= autoBackupTriedRef.current && now - autoBackupTriedRef.current < FULL_BACKUP_INTERVAL_MS) return;
    if (!heldDesignGone && !fullBackupDue({ lastFullBackup: readLastFolderBackup(), designs, now })) return;
    autoBackupEnteredRef.current = true;
    try {
      if (!(await backupFolderWritable())) {
        // The permission may have been taken back meanwhile: the shield then says so.
        const state = await backupFolderState().catch(() => null);
        setBackupFolder((before) => (before?.name === state?.name && before?.permission === state?.permission ? before : state));
        return;
      }
      // Packing every design takes a while on the main thread: not in the middle of a drag or while typing.
      watchUserInput();
      await waitForInputPause();
      // A backup or restore started by hand meanwhile goes first; this one tries again in a minute.
      if (backupBusyRef.current || restoreBusyRef.current) return;
      // The designs as they are now, after the wait: one made, imported or deleted meanwhile counts as it is.
      const current = autoBackupDesignsRef.current;
      if (current.length === 0) return;
      autoBackupRunningRef.current = true;
      // Counted from when it began, and tried once an hour even when a design could not be read.
      const startedAt = Date.now();
      autoBackupTriedRef.current = startedAt;
      // A design whose first save is still waiting for an idle moment would count as one without content.
      await Promise.all(current.map((project) => settledProjectSaves(projectShapeSaveQueuesRef.current, project.id)));
      const { entries: shapeEntries, leftOut } = await shapesForHourlyBackup();
      const { zip, skipped, lost } = await packBackup(current, null, shapeEntries);
      // Only whole backups go into the folder: the folder keeps the last three, and a backup that left a design out
      // would push a whole one out each hour, until none had that design any more. A design whose content this browser
      // lost would go in empty, and the same way push out the backups that still hold it (#2411): the folder is left as
      // it is, and the start page says so in red.
      if (skipped.length > 0) {
        setFolderBackupFailed(true);
        return;
      }
      folderBackupHeldIdsRef.current = lost.length > 0 ? current.map((project) => project.id) : [];
      setFolderBackupHeld(lost.length > 0 ? t("notice.folderBackupHeldLost", { count: lost.length, names: lost.join("; ") }) : "");
      if (lost.length > 0) return;
      const outcome = await writeFullBackupIntoFolder(zip, new Date(startedAt), leftOut.length === 0);
      let failed = outcome === "failed";
      if (outcome === "noPermission") {
        // Permission was withdrawn while packing; switch the shield back to "Allow folder" and allow an immediate retry once re-granted.
        const state = await backupFolderState().catch(() => null);
        // Refused although the browser still calls it granted: a failure as any other, or it would pack all designs again every minute.
        if (state?.permission === "granted") failed = true;
        else autoBackupTriedRef.current = 0;
        setBackupFolder((before) => (before?.name === state?.name && before?.permission === state?.permission ? before : state));
      }
      setFolderBackupFailed(failed);
      if (outcome === "written") {
        rememberFolderBackup(startedAt);
        setLastFolderBackup(startedAt);
        // It is a full backup too, so the reminders for "Back up all" stay quiet.
        rememberZipBackup(current, startedAt, true);
        setLastFullBackup(startedAt);
        setDesignBackups(readDesignBackups());
        tellShapesLeftOut(leftOut);
      }
    } catch {
      // The next hour tries again; the designs stay where they are.
      setFolderBackupFailed(true);
    } finally {
      autoBackupRunningRef.current = false;
      autoBackupEnteredRef.current = false;
    }
  }, [packBackup, tellShapesLeftOut]);
  useEffect(() => {
    const first = window.setTimeout(() => void backupAllIntoFolder(), 5_000);
    const timer = window.setInterval(() => void backupAllIntoFolder(), 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [backupAllIntoFolder, backupFolder?.permission]);
  // The two buttons of the start page's notice: choose the folder, or allow it again after a reload. Both are clicks,
  // so the browser may ask; the first backup into the folder follows at once.
  const chooseBackupFolderNow = useCallback(async () => {
    try {
      // A new folder holds nothing yet: the first copy goes there at once.
      if (await chooseBackupFolder()) {
        setLastFolderBackup(null);
        setFolderBackupFailed(false);
        setFolderBackupHeld("");
        folderBackupHeldIdsRef.current = [];
        autoBackupTriedRef.current = 0;
      }
    } catch (error) {
      setDashboardNotice(t("notice.backupFailed", { reason: error instanceof Error ? localizedError(error.message) : String(error) }), true);
    }
    void backupAllIntoFolder();
  }, [backupAllIntoFolder]);
  const allowBackupFolderNow = useCallback(async () => {
    await allowBackupFolder().catch(() => false);
    window.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT));
    void backupAllIntoFolder();
  }, [backupAllIntoFolder]);

  // Every design of the server, in its folders, and its custom shapes, as the same kind of ZIP:
  // "Restore backup" brings it back, on this computer or another.
  const backupAllServerDesigns = useCallback(async (asDownload = false): Promise<void> => {
    // Asked before the designs are fetched, while the click still counts (see backupProjects).
    const target = await pickBackupTarget(backupFileName(new Date(), "layerling server backup"), asDownload);
    if (!target) {
      noticeNoBackupChosen(() => void oneBackupAtATime(() => backupAllServerDesigns(true)));
      return;
    }
    try {
      const { createBackupWriter } = await loadBackupZip();
      const writer = createBackupWriter();
      const { count, skipped, truncated } = await writeServerBackup(writer, t("dashboard.backupFallbackName"), (index, total, name) => {
        setDashboardNotice(t("notice.backingUp", { index, total }));
        writeBackupProgress({ index, total, name });
      });
      // As in the browser's backup, a shape that cannot be read does not cost the designs, nor does the library as a whole.
      const shapes = await serverCustomShapesBackupEntries().catch(() => ({ entries: [], count: 0, skipped: [unreadableLibraryName()] }));
      shapes.entries.forEach((entry) => writer.add(entry.name, entry.bytes));
      // The settings are this browser's, as in the browser's backup (Discussion #1678).
      try {
        writer.add(SETTINGS_BACKUP_FILE, new TextEncoder().encode(settingsFileText(browserSettingsFile())));
      } catch {
        // Without them, as before.
      }
      writeBackupProgress(null);
      if (count === 0 && skipped.length === 0 && shapes.count === 0) {
        await dropBackupTarget(target);
        setDashboardNotice(emptyBackupNotice(shapes.skipped, truncated), shapes.skipped.length > 0 || truncated);
        return;
      }
      const finished = () => {
        const done = backupDoneNotice(count, shapes.count, target.fileName);
        // Shapes that could not be read are named too, as in the browser's backup (Antigravity round 34).
        const left = [...skipped, ...shapes.skipped];
        const parts = [done];
        if (left.length) parts.push(t("notice.backupSkipped", { count: left.length, names: left.join("; ") }));
        if (truncated) parts.push(t("notice.backupTruncated"));
        setDashboardNotice(joinNotices(parts), left.length > 0 || truncated);
      };
      if (await writeBackupTarget(target, writer.finish(), (name, zip) => handOverBackup(name, zip, finished))) finished();
    } catch (error) {
      writeBackupProgress(null);
      await dropBackupTarget(target);
      setDashboardNotice(t("notice.backupFailed", { reason: error instanceof Error ? localizedError(error.message) : String(error) }), true);
    }
  }, [noticeNoBackupChosen, handOverBackup, oneBackupAtATime]);

  // A backup brings every design back as a new design of this browser; the
  // editor stays closed, so the whole set lands on the start page at once.
  const restoreBackup = useCallback(async (file: File) => {
    if (restoreBusyRef.current) {
      setDashboardNotice(t("notice.restoreBackupRunning"));
      return;
    }
    restoreBusyRef.current = true;
    setRestoreRunning(true);
    let fontsRead: (() => void) | undefined;
    try {
    setDashboardNotice(t("notice.validatingFile", { name: file.name }));
    let entries;
    let emptyFolderPaths: string[][] = [];
    let shapes = { added: 0, skipped: 0, unreadable: [] as string[] };
    let bytes: Uint8Array;
    let backupZip: Awaited<ReturnType<typeof loadBackupZip>>;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
      // The ZIP code may fail to load (offline, a newer release on the server): the backup is then not read either.
      backupZip = await loadBackupZip();
    } catch (error) {
      reportIfProgramLoadError(error);
      setDashboardNotice(isProgramLoadError(error) ? localizedThrownError(error) : t("notice.backupNotReadable", { name: file.name }));
      return;
    }
    // The settings the backup brings (Discussion #1678): asked before anything is restored. The box is ticked when this
    // browser has no default of its own yet, as after a new computer or lost browser data.
    const { BackupTooLargeError, listBackupDesigns, readBackupDesign, unpackBackupFolders, unpackBackupSettingsText } = backupZip;
    let backupSettingsText: string | null = null;
    try {
      backupSettingsText = unpackBackupSettingsText(bytes);
    } catch (error) {
      setDashboardNotice(error instanceof BackupTooLargeError ? error.message : t("notice.backupNotReadable", { name: file.name }));
      return;
    }
    const backupSettings = backupSettingsText ? parseSettingsFile(backupSettingsText) : null;
    let settingsNote = "";
    if (backupSettings) {
      const take = await new Promise<boolean | null>((resolve) => setBackupSettingsAsk({ fileName: file.name, take: readWorkspaceDefault() === null, resolve }));
      if (take === null) {
        setDashboardNotice("");
        return;
      }
      if (take) {
        applySettingsFile(backupSettings);
        settingsNote = ` ${t("notice.backupSettingsTaken")}`;
      }
    }
    try {
      // Only their names: each design is unpacked when its turn comes, so the backup is not in memory twice.
      entries = listBackupDesigns(bytes);
      emptyFolderPaths = unpackBackupFolders(bytes);
      const restoredShapes = await restoreCustomShapesFromBackup(bytes).catch((error) => {
        if (error instanceof BackupTooLargeError) throw error;
        return null;
      });
      // One the backup's list does not name has no picture and no folder: "My shapes" in the editor takes it, here it is named.
      if (restoredShapes) shapes = { ...restoredShapes, unreadable: [...restoredShapes.unreadable, ...restoredShapes.unlisted.map((entry) => entry.name)] };
    } catch (error) {
      setDashboardNotice(error instanceof BackupTooLargeError ? error.message : t("notice.backupNotReadable", { name: file.name }));
      return;
    }
    const shapesText = restoredShapesNotice(shapes);
    const shapesNote = [shapesText, settingsNote.trim()].filter(Boolean).reduce(appendNoticeSentence, "");
    if (entries.length === 0 && shapesNote) {
      setDashboardNotice(shapesNote);
      return;
    }
    if (entries.length === 0) {
      setDashboardNotice(t("notice.backupNoDesigns", { name: file.name }));
      return;
    }
    const restoredProjects: DashboardProject[] = [];
    // Cards that were here but empty and got their content back from the backup; they keep their place and folder.
    const refilledProjects: DashboardProject[] = [];
    // On the server's tab, or with new designs on the server, the backup goes there, into the open folder, its folders made below it.
    await serverAnswer.wait();
    const toServer = (dashboardSectionRef.current === "shared" && sharedEnabledRef.current) || newDesignsGoToServer();
    const serverBase = writableStorePath(sharedPathRef.current);
    const initialFolders = designFoldersRef.current;
    let restoredFolders = initialFolders;
    // Only the folders a restored design is in are made, and the empty folders the backup holds;
    // a folder of designs that were already here is not.
    const usedFolders = new Set<string>();
    const keptFolders = () => restoredFolders.filter((folder) => initialFolders.some((existing) => existing.id === folder.id)
      || [...usedFolders].some((used) => folderTrail(restoredFolders, used).some((onTheWay) => onTheWay.id === folder.id)));
    const commitBrowserFolders = (folders: DesignFolder[]) => {
      if (!folders.some((folder) => !initialFolders.some((existing) => existing.id === folder.id))) return;
      setDesignFolders((current) => {
        const next = joinDesignFolders(current, folders, isDesignDeleted(deletedProjectIdsRef.current));
        designFoldersRef.current = next;
        return next;
      });
    };
    let failed = 0;
    let alreadyThere = 0;
    // Here already, but another version: the backup's is newer (asked about at the end), or the one here is.
    const differing: Array<{ index: number; card: DashboardProject; name: string }> = [];
    let newerHere = 0;
    let replaced = 0;
    let copied = 0;
    let notKept = 0;
    // Of those, the ones whose card here is bound to a file on the server: the notice says where they are (#1572).
    let onServer = 0;
    let placedOnServer = 0;
    let stayedInBrowser = 0;
    let foldersStayedInBrowser = 0;
    let serverProblem = "";
    const createdServerFolders: string[] = [];
    const usedServerFolders = new Set<string>();
    const keptEmptyServerFolders = new Set<string>();
    let matchedSameServerBase = false;
    const noteMatchedServerPlace = (matched: readonly DashboardProject[], folder: readonly string[]) => {
      const expectedPath = [serverBase, ...folder].filter(Boolean).join("/").toLowerCase();
      if (matched.some((card) => card.sharedProject && (card.sharedProject.path ?? "").toLowerCase() === expectedPath)) {
        matchedSameServerBase = true;
      }
    };
    const markServerAncestors = (set: Set<string>, path: string) => {
      for (let cur = path; cur; cur = parentStorePath(cur)) set.add(cur);
    };
    const ensureBackupServerFolder = async (base: string, names: string[]): Promise<{ path: string; ok: boolean; error?: string }> => {
      let path = base;
      for (const name of names) {
        const query = new URLSearchParams({ folder: name });
        if (path) query.set("path", path);
        const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "POST" }).catch(() => null);
        if (!response) return { path, ok: false, error: t("notice.folderCreateFailed") };
        const answer = await response.json().catch(() => null) as { path?: unknown; error?: unknown; created?: unknown } | null;
        if (!response.ok && response.status !== 409) {
          const reason = typeof answer?.error === "string" && answer.error ? localizedError(answer.error) : t("notice.folderCreateFailed");
          return { path, ok: false, error: reason };
        }
        path = typeof answer?.path === "string" && answer.path ? answer.path : path ? `${path}/${name}` : name;
        if ((response.status === 201 || answer?.created === true) && !createdServerFolders.includes(path)) {
          createdServerFolders.push(path);
        }
      }
      return { path, ok: true };
    };
    const placeInBrowserFolder = (project: DashboardProject, folderNames: readonly string[], now: number): DashboardProject => {
      if (folderNames.length === 0) return project;
      const fallback = ensureFolderPath(foldersNow(restoredFolders), folderNames, () => createLocalId("folder"), now);
      restoredFolders = fallback.folders;
      return { ...project, folderId: fallback.folderId };
    };
    // Each design goes on its card as soon as it is stored, with its picture, and is not kept in memory beyond its
    // turn (#1945): an iPad's Safari ends a page that holds a whole backup's designs at once, and a restore cut off
    // there left the designs stored but none of them on the list. A design is read from storage when it is opened.
    // Designs the backup itself holds empty (#2411): named at the end, and their cards get no picture, which would show
    // shapes the design does not have.
    const emptyInBackup: string[] = [];
    // The files the server really holds, asked for once and only when a design of the backup is here as working copies
    // of server files alone. Not known (server off, an older server, a list cut short): taken as there, as before.
    // `unchanged`: only as this browser knows it, not saved from another computer since.
    let serverFiles: Promise<Map<string, string | undefined> | null> | null = null;
    const serverStillHasAny = async (cards: DashboardProject[], unchanged = false) => {
      if (!sharedEnabledRef.current) return true;
      serverFiles ??= fetch(`${SHARED_PROJECTS_ENDPOINT}?all=1`, { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) return null;
          const payload = await response.json() as { projects?: Array<{ fileName: string; path?: string; revision?: string }>; emptyFolders?: unknown; truncated?: boolean };
          // An older server answers with the top folder only, which says nothing about the files in folders.
          if (!Array.isArray(payload.projects) || !Array.isArray(payload.emptyFolders) || payload.truncated) return null;
          return new Map(payload.projects.map((entry) => [`${entry.path ?? ""}\n${entry.fileName}`, entry.revision]));
        })
        .catch(() => null);
      const files = await serverFiles;
      return files === null || cards.some((card) => {
        const key = `${card.sharedProject?.path ?? ""}\n${card.sharedProject?.fileName}`;
        return Boolean(card.sharedProject) && files.has(key) && (!unchanged || files.get(key) === card.sharedProject!.revision);
      });
    };
    const addedHere = new Set<string>();
    const showRestored = async (project: DashboardProject, refilled: boolean, thumbnail: Uint8Array | null | undefined, shapes: number) => {
      if (shapes === 0) {
        emptyInBackup.push(project.name);
        thumbnail = null;
      }
      if (refilled) {
        const existing = projectsRef.current.find((candidate) => candidate.id === project.id);
        if (existing) rememberRestoredDesignBackup({ ...project, sharedProject: existing.sharedProject, shapes }, "restored");
        refilledProjects.push(project);
        // Its name, its folder and the file it saves into are as they are by now, another tab may have changed them.
        updateProjectsNow((current) => current.map((existing) => (existing.id === project.id
          ? { ...project, name: existing.name, folderId: existing.folderId, cardAt: existing.cardAt, sharedProject: existing.sharedProject, sharedAt: existing.sharedAt }
          : existing)), false);
      } else {
        rememberRestoredDesignBackup({ ...project, shapes }, "restored");
        addedHere.add(project.id);
        restoredProjects.push(project);
        if (project.folderId) usedFolders.add(project.folderId);
        const mine = new Set(restoredProjects.map((restored) => restored.id));
        updateProjectsNow((current) => [
          ...current.filter((existing) => mine.has(existing.id) && existing.id !== project.id),
          project,
          ...current.filter((existing) => !mine.has(existing.id)),
        ], false);
        commitBrowserFolders(keptFolders());
      }
      if (thumbnail) await updateProjectSnapshot({ projectId: project.id, image: pngDataUrl(thumbnail), shapes }).catch(() => undefined);
    };
    // Of the designs that cannot be read, why the first one saved by a newer layerling cannot: there is a way out of that.
    let newerNote = "";
    const noteNewer = (error: unknown) => {
      if (!newerNote && error instanceof Error && /newer than this layerling|requires a newer layerling/.test(error.message)) newerNote = ` ${localizedError(error.message)}`;
    };
    /** The designs that were here before this restore began, as they are by now: renamed, moved or deleted meanwhile, in another tab too. */
    const cardsNow = () => {
      const deleted = isDesignDeleted(deletedProjectIdsRef.current, readDeletedDesignMarks());
      return projectsRef.current.filter((project) => !addedHere.has(project.id) && !deleted(project.id));
    };
    /**
     * The editor stays mounted behind the start page: it must not keep the version that is replaced and save it back. What
     * it still holds back is stored first, so that the version kept is the last one. The design can also be open in it by now.
     */
    const takeOutOfEditor = (projectId: string) => {
      if (activeProjectIdRef.current !== projectId) return;
      window.dispatchEvent(new Event(SAVE_NOW_EVENT));
      setActiveProjectId(null);
      if (viewRef.current !== "editor") return;
      setView("dashboard");
      showStartAddress();
    };
    /** Deleted while its version from the backup was being stored: it stays deleted, and nothing of it is left. */
    const deletedMeanwhile = async (projectId: string) => {
      if (!isDesignDeleted(deletedProjectIdsRef.current)(projectId)) return false;
      await deleteProjectShapes(projectId).catch(() => undefined);
      removeDesignStorage([projectId]);
      return true;
    };
    // Retry a transient QuotaExceededError once in a batch restore; once a retry still fails, stop waiting 350 ms on
    // every further design that hits full or refused storage.
    let allowQuotaRetry = true;
    const restoredHistoryTrimmed: Array<{ name: string; kept: number; total: number }> = [];
    const restoreSaveOptions = () => ({
      retryQuota: allowQuotaRetry,
      onQuotaRetryFailed: () => {
        allowQuotaRetry = false;
      },
    });
    for (let index = 0; index < entries.length; index += 1) {
      setDashboardNotice(t("notice.restoringBackup", { index: index + 1, total: entries.length }));
      let restoreSidecars: (() => void) | null = null;
      try {
        const design = readBackupDesign(bytes, entries[index]);
        const { importLylProject, readingPassingFonts } = await loadLylProject();
        fontsRead ??= readingPassingFonts();
        const restored = await importLylProject(design.bytes, { inPassing: true });
        // A restore keeps the creation time of a design, so the same name and creation time means it is already here (#407).
        const restoredName = restored.projectName || projectNameFromFileName(entries[index].name);
        // Here only as working copies of server files that are gone from the server (deleted from another computer):
        // nothing of it is kept anywhere, so the backup brings it back (Antigravity round 35).
        const cards = cardsNow();
        const namesakes = cards.filter((project) => project.createdAt === restored.createdAt && project.name === restoredName);
        const goneFromServer = namesakes.length > 0 && namesakes.every((project) => project.sharedProject)
          && !(await serverStillHasAny(namesakes));
        if (!goneFromServer && backupDesignAlreadyThere(cards, { name: restoredName, createdAt: restored.createdAt })) {
          // A card of this browser whose content is gone (a crash can leave the list with names and counts but empty
          // designs, forum RalphD05) is filled from the backup in place instead of blocking it.
          const emptyCard = cards.find((project) => !project.sharedProject && project.createdAt === restored.createdAt && project.name === restoredName);
          const unsavedEmpty = emptyCard && restored.shapes.length > 0 ? await unsavedEntryOf(emptyCard.id) : undefined;
          const storedHere = emptyCard && restored.shapes.length > 0
            ? unsavedEmpty
              ? { shapes: unsavedEmpty.shapes, notes: designPartsOf(unsavedEmpty).notes, attachments: unsavedEmpty.attachments }
              : await loadProjectShapes(emptyCard.id, { inPassing: true }).then(
                  (record) => record ? { shapes: record.shapes, notes: designPartsOf(record).notes, attachments: record.attachments } : null,
                  () => "unreadable" as const,
                )
            : undefined;
          if (emptyCard && storedHere !== undefined && backupRefillsDesign(storedHere, restored.shapes.length)) {
            takeOutOfEditor(emptyCard.id);
            const now = await claimStoredWriteRevision(emptyCard.id, Date.now() + index);
            let refillStored = false;
            try {
              const refilled: DashboardProject = {
                ...emptyCard,
                updatedAt: now,
                revision: now,
                shapes: restored.shapes.length,
                workspace: restored.workspace,
                snapGrid: restored.snapGrid,
                placementElevation: restored.placementElevation,
                placementWorkplane: restored.placementWorkplane,
                sketchPlacementWorkplane: restored.sketchPlacementWorkplane,
              };
              await loadEditorHistory();
              const entry = projectShapeCacheEntry(now, restored.shapes, restored.history, restored.historyIndex, restored.assets, restored.attachments);
              // Before the save, which packs these values with the design. The card's own are replaced, none kept: what an
              // emptied card still had beside it is not the backup's (Antigravity round 28), as for a version taken below.
              const beforeSides = designStorageValues(refilled.id);
              writeDesignView(refilled.id, restored.view ?? null);
              writeReplacedSidecars(refilled.id, restored);
              const writtenSides = designStorageValues(refilled.id);
              restoreSidecars = () => writeDesignStorageValues(beforeSides, { written: writtenSides });
              serverPartsOf(refilled.id).replaced();
              const saved = await saveProjectShapes(refilled.id, entry, projectShapeSaveContext(refilled), restoreSaveOptions());
              if (await deletedMeanwhile(refilled.id)) {
                restoreSidecars = null;
                notKept += 1;
                continue;
              }
              setProjectShapesById((current) => {
                const next = { ...current };
                delete next[refilled.id];
                return next;
              });
              refillStored = true;
              restoreSidecars = null;
              if (saved.historyTrimmed) restoredHistoryTrimmed.push({ name: refilled.name, ...saved.historyTrimmed });
              clearUnsavedProject(refilled.id, now);
              warnOfNewerDesign(refilled.name, restored.savedWithNewerVersion);
              await showRestored(refilled, true, design.thumbnail, restored.shapes.length);
              continue;
            } finally {
              releaseStoredWriteClaim(emptyCard.id, now, refillStored);
            }
          }
          const mine = cards.filter((project) => !project.sharedProject && project.createdAt === restored.createdAt && project.name === restoredName);
          if (!mine.length) {
            noteMatchedServerPlace(namesakes, entries[index].folder ?? []);
            onServer += 1;
            continue;
          }
          // A copy added by an earlier restore counts too: the same backup again then asks nothing.
          const copyName = t("backupDiffers.copyName", { name: restoredName });
          const versions = [...mine];
          for (const copy of backupCopiesHere(cards, { name: copyName, createdAt: restored.createdAt }, duplicateNamePatterns(), PROJECT_NAME_LIMIT)) {
            // With new designs on the server the copy went there; it counts as long as its file is still there as it is here.
            if (!copy.sharedProject || await serverStillHasAny([copy], true)) versions.push(copy);
          }
          await loadEditorHistory();
          const fromBackup = { content: designContentFingerprint(restored), modifiedAt: restored.modifiedAt };
          let difference: ReturnType<typeof backupDifference> = "same";
          let matchedVersion: DashboardProject | null = null;
          for (const [position, version] of versions.entries()) {
            const unsaved = await unsavedEntryOf(version.id);
            const stored = unsaved ?? await loadProjectShapes(version.id, { inPassing: true }).catch(() => null);
            // One that cannot be read is left as it is, and does not count as backed up.
            if (!stored) {
              difference = "same";
              break;
            }
            const found = backupDifference({ content: designContentFingerprint(stored), revision: unsaved?.revision ?? version.revision ?? version.updatedAt }, fromBackup);
            if (found === "same") {
              difference = "same";
              matchedVersion = version;
              break;
            }
            if (position === 0) difference = found;
          }
          if (difference === "newerInBackup") {
            differing.push({ index, card: mine[0], name: restoredName });
          } else {
            if (matchedVersion) rememberRestoredDesignBackup({ ...matchedVersion, shapes: restored.shapes.length }, "same");
            alreadyThere += 1;
            if (difference === "newerHere") newerHere += 1;
          }
          continue;
        }
        // Restored onto the server earlier under a copy's name, because its own was taken there. A copy made on the server
        // has the time of its original and such a name too: only one that holds the same is this design, all others are not it.
        await loadEditorHistory();
        let renamedOnServer: DashboardProject | null = null;
        for (const card of backupRenamedOnServer(cards, { name: restoredName, createdAt: restored.createdAt }, duplicateNamePatterns(), PROJECT_NAME_LIMIT)) {
          if (!(await serverStillHasAny([card], true))) continue;
          const stored = await loadProjectShapes(card.id, { inPassing: true }).catch(() => null);
          if (!stored || designContentFingerprint(stored) !== designContentFingerprint(restored)) continue;
          renamedOnServer = card;
          break;
        }
        if (renamedOnServer) {
          noteMatchedServerPlace([renamedOnServer], entries[index].folder ?? []);
          onServer += 1;
          continue;
        }
        const now = Date.now() + index;
        const placed = toServer ? { folders: restoredFolders, folderId: null } : ensureFolderPath(foldersNow(restoredFolders), entries[index].folder, () => createLocalId("folder"), now);
        restoredFolders = placed.folders;
        const local: DashboardProject = {
          ...newProject(restored.projectName || projectNameFromFileName(entries[index].name), projectsRef.current.length + index, restored.shapes.length, placed.folderId),
          createdAt: restored.createdAt,
          updatedAt: now,
          revision: now,
          workspace: restored.workspace,
          snapGrid: restored.snapGrid,
          placementElevation: restored.placementElevation,
          placementWorkplane: restored.placementWorkplane,
          sketchPlacementWorkplane: restored.sketchPlacementWorkplane,
        };
        const entry = projectShapeCacheEntry(now, restored.shapes, restored.history, restored.historyIndex, restored.assets, restored.attachments);
        // Before the save and the upload, which pack these values with the design; the design keeps this id on a server.
        restoreSidecars = () => takeBackDesignStorage(local.id);
        if (restored.view) writeDesignView(local.id, restored.view);
        if (restored.savedViews) writeSavedViews(local.id, restored.savedViews);
        if (restored.selectionSets) writeSelectionSets(local.id, restored.selectionSets);
        if (restored.drawingInfo) writeDesignDrawingInfo(local.id, restored.drawingInfo);
        if (restored.presentationText) writePresentationText(local.id, restored.presentationText);
        if (restored.description) writeDesignDescription(local.id, restored.description);
        if (restored.cornerRulers) writeCornerRulers(local.id, restored.cornerRulers);
        if (restored.tapeMeasurements) writeTape(local.id, restored.tapeMeasurements);
        const saved = await saveProjectShapes(local.id, entry, projectShapeSaveContext(local), restoreSaveOptions());
        restoreSidecars = null;
        let project = local;
        // A design the backup holds empty goes up without the picture of the shapes it lost (#2411).
        const thumbnail = restored.shapes.length > 0 ? design.thumbnail : null;
        if (toServer) {
          const folderOutcome = await ensureBackupServerFolder(serverBase, entries[index].folder ?? []);
          if (folderOutcome.ok) {
            // The picture from the backup goes up with the design: the server's card showed none until the design was
            // next saved from the editor (Jürgen Keller, a browser backup restored into the Docker version).
            const outcome = await placeNewDesign(thumbnail ? { ...local, thumbnailUrl: pngDataUrl(thumbnail) } : local, folderOutcome.path, { forceServer: true });
            project = outcome.project;
            if (project.sharedProject) {
              placedOnServer += 1;
              markServerAncestors(usedServerFolders, project.sharedProject.path ?? folderOutcome.path);
            } else {
              stayedInBrowser += 1;
              if (outcome.problem && !serverProblem) serverProblem = outcome.problem;
              project = placeInBrowserFolder(project, entries[index].folder ?? [], now);
            }
          } else {
            stayedInBrowser += 1;
            if (folderOutcome.error && !serverProblem) serverProblem = folderOutcome.error;
            project = placeInBrowserFolder(project, entries[index].folder ?? [], now);
          }
        }
        if (saved.historyTrimmed) restoredHistoryTrimmed.push({ name: project.name, ...saved.historyTrimmed });
        warnOfNewerDesign(project.name, restored.savedWithNewerVersion);
        await showRestored(project, false, thumbnail, restored.shapes.length);
      } catch (error) {
        restoreSidecars?.();
        if (error instanceof BackupTooLargeError) {
          if (toServer) void refreshSharedProjects();
          setDashboardNotice(error.message, true);
          return;
        }
        failed += 1;
        noteNewer(error);
      }
    }
    if (differing.length) {
      const choice = await new Promise<BackupDiffersChoice>((resolve) => setBackupDiffersAsk({ names: differing.map((one) => one.name), resolve }));
      if (choice === "skip") alreadyThere += differing.length;
      for (const { index, card: asked, name } of choice === "skip" ? [] : differing) {
        let restoreSidecars: (() => void) | null = null;
        let replaceClaim: { projectId: string; revision: number; stored: boolean } | null = null;
        try {
          // As it is after the question, which can stand open for long. One deleted meanwhile is not brought back.
          const found = cardsNow().find((project) => project.id === asked.id);
          if (!found && choice === "replace") {
            notKept += 1;
            continue;
          }
          const card = found ?? asked;
          const design = readBackupDesign(bytes, entries[index]);
          const { importLylProject } = await loadLylProject();
          const restored = await importLylProject(design.bytes, { inPassing: true });
          if (choice === "replace") {
            takeOutOfEditor(card.id);
            await settledProjectSaves(projectShapeSaveQueuesRef.current, card.id);
            if (!(await keepBeforeReplacing(card, await unsavedEntryOf(card.id)))) {
              notKept += 1;
              continue;
            }
          }
          const now = choice === "replace" ? await claimStoredWriteRevision(card.id, Math.max(Date.now(), (card.revision ?? 0) + 1)) : Math.max(Date.now(), (card.revision ?? 0) + 1);
          if (choice === "replace") replaceClaim = { projectId: card.id, revision: now, stored: false };
          // Replacing keeps the card, its folder and the file it saves into; a copy is a card of its own beside it.
          const base: DashboardProject = choice === "replace"
            ? card
            : { ...newProject(t("backupDiffers.copyName", { name }), projectsRef.current.length + index, restored.shapes.length, card.folderId ?? null), createdAt: restored.createdAt };
          let taken: DashboardProject = {
            ...base,
            // A version the backup holds empty does not keep the picture of the shapes it replaces (#2411).
            ...(restored.shapes.length === 0 ? { thumbnailUrl: null, thumbnailVersion: undefined } : {}),
            updatedAt: now,
            revision: now,
            shapes: restored.shapes.length,
            workspace: restored.workspace,
            snapGrid: restored.snapGrid,
            placementElevation: restored.placementElevation,
            placementWorkplane: restored.placementWorkplane,
            sketchPlacementWorkplane: restored.sketchPlacementWorkplane,
          };
          await loadEditorHistory();
          const entry = projectShapeCacheEntry(now, restored.shapes, restored.history, restored.historyIndex, restored.assets, restored.attachments);
          // The version from the backup with what it kept beside it, and nothing of the replaced one's: what was added
          // after the backup (a saved view, a named selection, a measurement) goes with the version it belonged to.
          const beforeSides = designStorageValues(taken.id);
          writeDesignView(taken.id, restored.view ?? null);
          writeReplacedSidecars(taken.id, restored);
          const writtenSides = designStorageValues(taken.id);
          restoreSidecars = () => writeDesignStorageValues(beforeSides, { written: writtenSides });
          serverPartsOf(taken.id).replaced();
          const saved = await saveProjectShapes(taken.id, entry, projectShapeSaveContext(taken), restoreSaveOptions());
          if (replaceClaim) replaceClaim.stored = true;
          restoreSidecars = null;
          if (choice === "replace" && await deletedMeanwhile(taken.id)) {
            notKept += 1;
            continue;
          }
          if (saved.historyTrimmed) restoredHistoryTrimmed.push({ name: taken.name, ...saved.historyTrimmed });
          if (choice === "replace" && restored.shapes.length === 0) {
            knownDesignThumbnails.delete(taken.id);
            void deleteDesignThumbnail(taken.id);
          }
          if (choice === "replace") {
            setProjectShapesById((current) => {
              const next = { ...current };
              delete next[taken.id];
              return next;
            });
            clearUnsavedProject(taken.id, now);
            replaced += 1;
          } else {
            if (toServer) {
              const folderOutcome = await ensureBackupServerFolder(serverBase, entries[index].folder ?? []);
              if (folderOutcome.ok) {
                const thumb = restored.shapes.length > 0 ? design.thumbnail : null;
                const outcome = await placeNewDesign(thumb ? { ...taken, thumbnailUrl: pngDataUrl(thumb) } : taken, folderOutcome.path, { forceServer: true });
                taken = outcome.project;
                if (taken.sharedProject) {
                  placedOnServer += 1;
                  markServerAncestors(usedServerFolders, taken.sharedProject.path ?? folderOutcome.path);
                } else {
                  stayedInBrowser += 1;
                  if (outcome.problem && !serverProblem) serverProblem = outcome.problem;
                }
              } else {
                stayedInBrowser += 1;
                if (folderOutcome.error && !serverProblem) serverProblem = folderOutcome.error;
              }
            }
            copied += 1;
          }
          warnOfNewerDesign(taken.name, restored.savedWithNewerVersion);
          await showRestored(taken, choice === "replace", design.thumbnail, restored.shapes.length);
        } catch (error) {
          restoreSidecars?.();
          if (error instanceof BackupTooLargeError) {
            if (toServer) void refreshSharedProjects();
            setDashboardNotice(error.message, true);
            return;
          }
          failed += 1;
          noteNewer(error);
        } finally {
          if (replaceClaim) releaseStoredWriteClaim(replaceClaim.projectId, replaceClaim.revision, replaceClaim.stored);
        }
      }
    }
    const restoredCount = restoredProjects.length + refilledProjects.length;
    const restoreEmptyFolders = restoredCount > 0
      || (alreadyThere + onServer === 0)
      || (toServer ? onServer > 0 && matchedSameServerBase : alreadyThere > 0);
    if (restoreEmptyFolders) {
      for (const path of emptyFolderPaths) {
        if (toServer && !(placedOnServer === 0 && stayedInBrowser > 0)) {
          const folderOutcome = await ensureBackupServerFolder(serverBase, path);
          if (folderOutcome.ok) {
            markServerAncestors(keptEmptyServerFolders, folderOutcome.path);
            continue;
          }
          foldersStayedInBrowser += 1;
          if (folderOutcome.error && !serverProblem) serverProblem = folderOutcome.error;
        }
        const placed = ensureFolderPath(foldersNow(restoredFolders), path, () => createLocalId("folder"), Date.now());
        restoredFolders = placed.folders;
        if (placed.folderId) usedFolders.add(placed.folderId);
      }
    }
    // Remove newly created empty server folders whose designs fell back to the browser.
    if (createdServerFolders.length > 0 && (stayedInBrowser > 0 || foldersStayedInBrowser > 0)) {
      const unused = [...createdServerFolders]
        .filter((folderPath) => !usedServerFolders.has(folderPath) && !keptEmptyServerFolders.has(folderPath))
        .sort((a, b) => b.split("/").length - a.split("/").length);
      for (const folderPath of unused) {
        const query = new URLSearchParams({ path: folderPath, deleteFolder: "1" });
        await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, { method: "DELETE" }).catch(() => null);
      }
    }
    if (toServer) void refreshSharedProjects();
    commitBrowserFolders(keptFolders());
    const onServerNote = onServer > 0 ? ` ${t("notice.backupOnServerToo", { count: onServer })}` : "";
    // The sentence counts designs: an empty folder that stayed here is named by the reason alone.
    const serverNote = [
      stayedInBrowser > 0 ? t("notice.sentAllPartial", { done: placedOnServer, failed: stayedInBrowser }) : "",
      serverProblem,
    ].filter(Boolean).join(" ");
    const versionsNote = [
      replaced > 0 ? t("notice.backupReplaced", { count: replaced }) : "",
      copied > 0 ? t("notice.backupCopied", { count: copied }) : "",
      notKept > 0 ? t("notice.backupNotKept", { count: notKept }) : "",
      newerHere > 0 ? t("notice.backupNewerHere", { count: newerHere }) : "",
    ].filter(Boolean).join(" ");
    // The notes are sentences of their own; the notice before them does not always end with a full stop.
    const withVersions = (text: string) => (versionsNote ? `${text}${/[.!?。]$/.test(text) ? "" : "."} ${versionsNote}` : text);
    if (restoredCount === 0 && failed === 0 && notKept === 0 && alreadyThere + onServer > 0) {
      const base = alreadyThere === 0
        ? tPlural(onServer, "notice.backupAllOnServerOne", "notice.backupAllOnServer", { name: file.name })
        : withVersions(appendNoticeSentence(tPlural(alreadyThere + onServer, "notice.backupAllThereOne", "notice.backupAllThere", { name: file.name }), onServerNote.trim()));
      setDashboardNotice([base, shapesNote, serverNote].filter(Boolean).reduce(appendNoticeSentence, ""), Boolean(serverNote));
      return;
    }
    const skippedNote = [
      alreadyThere > 0 ? t("notice.backupAlreadyThere", { count: alreadyThere }) : "",
      onServer > 0 ? t("notice.backupOnServerToo", { count: onServer }) : "",
    ].filter(Boolean).reduce(appendNoticeSentence, "");
    const restoredText = appendNoticeSentence(failed
      ? tPlural(restoredCount, "notice.backupRestoredPartlyOne", "notice.backupRestoredPartly", { failed, name: file.name })
      : tPlural(restoredCount, "notice.backupRestoredOne", "notice.backupRestored", { name: file.name }), skippedNote);
    const emptyText = emptyInBackup.length
      ? t("notice.backupEmptyInBackup", { count: emptyInBackup.length, names: emptyInBackup.join("; ") })
      : "";
    const restoredWithVersions = withVersions(appendNoticeSentence(restoredText, newerNote.trim()));
    const trimmedNote = restoredHistoryTrimmed
      .map((trimmed) => `${trimmed.name}: ${historyTrimmedText(trimmed)}`)
      .reduce((acc, part) => appendNoticeSentence(acc, part), "");
    setDashboardNotice(
      [restoredWithVersions, emptyText, shapesNote, serverNote, trimmedNote].filter(Boolean).reduce(appendNoticeSentence, ""),
      failed > 0 || notKept > 0 || emptyInBackup.length > 0 || restoredHistoryTrimmed.length > 0 || Boolean(serverNote),
    );
    } finally {
      fontsRead?.();
      setDesignBackups(readDesignBackups());
      restoreBusyRef.current = false;
      setRestoreRunning(false);
    }
  }, [claimStoredWriteRevision, clearUnsavedProject, newDesignsGoToServer, placeNewDesign, refreshSharedProjects, releaseStoredWriteClaim, serverAnswer, unsavedEntryOf, updateProjectSnapshot]);

  // A 3MF with colour changes by height asks whether to cut it into a body per colour (Discussion #2108), as in the editor.
  const { ask: askHeightColours, dialog: heightColoursDialog } = useHeightColoursQuestion();
  const importFilesFromDashboard = useCallback(
    async (files: File[], fileHandle?: LylFileHandle) => {
      if (!files.length) return;
      const zips = files.filter((file) => isBackupFileName(file.name));
      let zipContents: boolean[] = [];
      if (zips.length) {
        try {
          const { zipHoldsDesigns } = await loadBackupZip();
          zipContents = await Promise.all(zips.map(async (file) => zipHoldsDesigns(new Uint8Array(await file.arrayBuffer()))));
        } catch (error) {
          // The ZIP code did not load (offline, a newer release on the server), or a file could not be read (taken
          // away meanwhile): a ZIP cannot be told from a backup now.
          reportIfProgramLoadError(error);
          setDashboardNotice(isProgramLoadError(error) ? localizedThrownError(error) : t("notice.backupNotReadable", { name: zips[0].name }));
          return;
        }
      }
      const backups = zips.filter((_, index) => zipContents[index]);
      if (backups.length) {
        if (files.length !== 1) {
          setDashboardNotice(t("notice.oneBackupAtATime"));
          return;
        }
        await restoreBackup(backups[0]);
        return;
      }
      const projectFiles = files.filter((file) => /\.(lyl|skf)$/i.test(file.name));
      if (projectFiles.length) {
        if (files.length !== 1) {
          setDashboardNotice(t("notice.oneLylAtATime"));
          return;
        }
        await openLylProjectFromFile(projectFiles[0], undefined, fileHandle);
        return;
      }
      let modelImport: typeof import("@/lib/modelImport");
      try {
        modelImport = await loadRepairing(() => import("@/lib/modelImport"));
      } catch (error) {
        // The import code did not load (offline, a newer release on the server): a word instead of nothing at all.
        reportIfProgramLoadError(error);
        setDashboardNotice(isProgramLoadError(error) ? localizedThrownError(error) : t("notice.importProjectFailed"));
        return;
      }
      const { importFailureReason, importFailureSummary, importModelFiles } = modelImport;
      const result = await importModelFiles(files, {
        onProgress: (index, total, file) => setDashboardNotice(t("notice.importing", { index: index + 1, total, name: file.name })),
        askHeightColours,
        // A DXF becomes sketch bodies of its outlines and loose holes (#774); the kernel that builds it loads only then.
        sketchFromProfile: async (profile, height) => {
          const [{ cadShapeFromSketchProfile }, { canonicalizeShape }] = await Promise.all([loadRepairing(() => import("@/lib/editorSketchCad")), loadRepairing(() => import("@/lib/workplaneShapes"))]);
          return canonicalizeShape(await cadShapeFromSketchProfile(profile, height));
        },
      });
      if (!result) return;
      const { shapes: importedShapes, assets: importedAssets, importedFileNames, failures, notes } = result;
      const failureSummary = importFailureSummary(failures);

      if (!importedShapes.length) {
        setDashboardNotice(result.mtlOnly
          ? t("status.importMtlAlone")
          : failures.length === 1 && result.files.length <= 1
            ? importFailureReason(failures[0])
            : t("status.importNoneFailed", { total: Math.max(result.files.length, failures.length), summary: failureSummary }));
        return;
      }

      try {
        // Eine farbige Datei bringt mehrere Koerper, ist aber ein Entwurf mit ihrem Namen.
        const projectName = importedFileNames.length === 1
          ? projectNameFromFileName(importedFileNames[0])
          : t("notice.importedDesignName", { count: importedFileNames.length });
        const project = newProject(projectName, projects.length, importedShapes.length, openFolderId);
        const revision = project.revision ?? project.updatedAt;
        await loadEditorHistory();
        const entry = projectShapeCacheEntry(revision, importedShapes, undefined, undefined, dedupeProjectAssets(importedAssets));
        markEntryStored(entry, await saveProjectShapes(project.id, entry, projectShapeSaveContext(project)));
        setProjectShapesById((current) => ({
          ...current,
          [project.id]: entry,
        }));
        const successSummary = result.files.length === 1
          ? t("status.importedFile", { name: result.files[0].name })
          : t("status.importedFiles", { count: importedFileNames.length, total: result.files.length });
        const { project: placed, problem } = await placeNewDesign(project);
        if (placed.sharedProject) void refreshSharedProjects();
        const summary = [successSummary, ...notes, ...(problem ? [problem] : [])].join(" ") + failureSummary;
        setDashboardNotice(summary);
        setOpenedMessage(notes.length || problem || failureSummary ? { projectId: project.id, text: summary, wrong: Boolean(problem || failureSummary) } : null);
        setProjects((current) => [placed, ...current]);
        openEditor(project.id, { allowMissingFromStorage: true });
      } catch (error) {
        reportIfProgramLoadError(error);
        setDashboardNotice(localizedThrownError(error, t("notice.importProjectFailed")), true);
      }
    },
    [askHeightColours, openFolderId, openLylProjectFromFile, placeNewDesign, projects.length, refreshSharedProjects, restoreBackup],
  );
  // One import at a time, however it was asked for, and none into a restore: each would add to the designs and open the
  // editor on its own. How far the running one is stands in the notice.
  const importRunningRef = useRef(false);
  const importHeld = useCallback(() => {
    if (restoreBusyRef.current) setDashboardNotice(t("notice.restoreBackupRunning"));
    return restoreBusyRef.current || importRunningRef.current;
  }, []);
  const importOnStartPage = useCallback(async (files: File[], fileHandle?: LylFileHandle) => {
    if (importHeld()) return;
    importRunningRef.current = true;
    try {
      await importFilesFromDashboard(files, fileHandle);
    } catch {
      // A file that cannot be read before its own turn (taken away meanwhile, a folder named like one): a word instead of nothing at all.
      setDashboardNotice(t("notice.importProjectFailed"));
    } finally {
      importRunningRef.current = false;
    }
  }, [importFilesFromDashboard, importHeld]);
  openLaunchedFileRef.current = (file, handle) => importOnStartPage([file], handle);
  const fileOverStartPage = useStartPageFileDrop(mounted && view === "dashboard", (files, handle) => void importOnStartPage(files, handle));

  // "Restore backup" opens in the backup folder where the browser can (Discussion #2462); without a folder, or in
  // Firefox and Safari, the usual file choice opens, as before.
  const restoreBackupFromFolder = useCallback(async () => {
    if (importHeld()) return;
    const picked = await pickBackupFromFolder().catch(() => "unavailable" as const);
    if (picked === "unavailable") {
      backupRestoreInputRef.current?.click();
      return;
    }
    if (picked) await importOnStartPage([picked]);
  }, [importHeld, importOnStartPage]);

  /** Chrome and Edge: a file dialog that hands over the file's place, so Save can write back into it (#251). */
  const pickDashboardImport = async () => {
    if (importHeld()) return;
    if (lylFileAccessSupported()) {
      try {
        const picked = await pickFilesToImport([".lyl", ".skf", ".zip", ".stl", ".obj", ".mtl", ".3mf", ".step", ".stp", ".svg", ".dxf", ".png", ".jpg", ".jpeg"]);
        if (picked?.length) await importOnStartPage(picked.map((entry) => entry.file), picked.length === 1 ? picked[0].handle : undefined);
        return;
      } catch {
        // Fall through to the file field.
      }
    }
    dashboardImportInputRef.current?.click();
  };

  const openLatestProject = () => {
    const latest = [...projects].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (latest) {
      openEditor(latest.id);
      return;
    }
    void createNewDesign();
  };

  /** Updates the design we are leaving and switches the target tab so a new design lands where Home would put it. */
  const recordEditorLeft = (leaving?: { itemCount: number }, promptEmpty = false) => {
    setOpenedMessage(null);
    const leavingId = activeProjectIdRef.current ?? activeProjectId;
    const leavingProject = leavingId ? projectsRef.current.find((project) => project.id === leavingId) : undefined;
    if (promptEmpty && leavingProject && leaving?.itemCount === 0) {
      setEmptyProjectPromptId(leavingProject.id);
    }
    if (leavingId) {
      setProjects((current) => current.map((project) => (project.id === leavingId ? { ...project, updatedAt: Date.now() } : project)));
    }
    // Back where you came from: a project opened from the folder returns to it.
    tabChosenRef.current = true;
    const nextSection: DashboardSection = leavingProject?.sharedProject ? "shared" : "home";
    dashboardSectionRef.current = nextSection;
    setDashboardSection(nextSection);
  };

  const openDashboard = (leaving?: { itemCount: number }) => {
    navigationRunRef.current += 1;
    recordEditorLeft(leaving, true);
    setEditorLoading(false);
    setView("dashboard");
    if (typeof window !== "undefined") {
      showStartAddress();
    }
  };

  /** Starts a fresh 3D design straight from the editor (Discussion #3185), without showing the start page in between. */
  const createNewDesignFromEditor = () => {
    recordEditorLeft(undefined, false);
    void createNewDesign();
  };

  /**
   * Opens an already created design straight from the editor (Discussion #3191), using the same
   * non-prompting exit as the plus button so an emptied source design stays without a popup.
   */
  const openCreatedDesignFromEditor = (projectId: string, notice?: { text: string; wrong: boolean }) => {
    recordEditorLeft(undefined, false);
    if (notice) setOpenedMessage({ projectId, text: notice.text, wrong: notice.wrong });
    openEditor(projectId, { allowMissingFromStorage: true });
  };

  /** The editor has left for the start page: its Home button, or the browser's Back. */
  const leftEditor = (leaving?: { itemCount: number; byBack?: boolean }) => {
    if (leaving?.byBack && designInAddress()) return;
    openDashboard(leaving);
  };

  /**
   * Back or Forward was pressed; the address is already the other one. Whatever keeps the page where it is goes the
   * same step the other way: an entry written anew instead would be passed over by the next Back.
   */
  historyMovedRef.current = () => {
    if (isFramed()) return;
    const wanted = designInAddress();
    if (viewRef.current === "editor") {
      // Forward while Back was still on its way, or an address that names the open design anyway.
      if (wanted) return;
      // The editor is not up: a design still being read, or the page shown after an error. Nothing of it waits for a save.
      if (!leaveEditorRef.current) {
        // A held-back Back waits for a design that is still loading too; the safe-mode screen can always be left.
        if ((backBlockedRef.current() && !document.querySelector(".safe-mode-screen"))
          || modalDialogsInFront().some((dialog) => !dialog.classList.contains("safe-mode-screen"))) {
          window.history.go(1);
          return;
        }
        setBareEditorStart(false);
        setEditorStarted(false);
        openDashboard();
        return;
      }
      // The middle button moving the view, or Back switched off for designs: the step is taken back at once.
      if (backBlockedRef.current()) {
        leaveEditorRef.current(false, true);
        window.history.go(1);
        return;
      }
      // A window that waits for an answer covers the Home button too.
      if (modalDialogsInFront().length > 0) {
        window.history.go(1);
        return;
      }
      const outcome = leaveEditorRef.current();
      if (outcome === "left") return;
      if (outcome === "stay") {
        window.history.go(1);
        return;
      }
      window.setTimeout(() => {
        if (viewRef.current !== "editor" || designInAddress()) return;
        if (!leaveEditorRef.current) {
          if (modalDialogsInFront().some((dialog) => !dialog.classList.contains("safe-mode-screen"))) {
            window.history.go(1);
            return;
          }
          setBareEditorStart(false);
          setEditorStarted(false);
          openDashboard();
          return;
        }
        if (modalDialogsInFront().length > 0 || leaveEditorRef.current(true) !== "left") {
          window.history.go(1);
        }
      }, 0);
      return;
    }
    if (!wanted) return;
    if (!wanted.projectId) {
      showStartAddress();
      return;
    }
    // "Keep empty design?" is answered by going back into it; any other window on the start page is answered first.
    if (modalDialogsInFront().some((dialog) => dialog.getAttribute("aria-labelledby") !== "empty-project-title")) {
      window.history.go(-1);
      return;
    }
    if (emptyProjectPromptId) setEmptyProjectPromptId(null);
    if (importRunningRef.current || openingSharedRef.current) {
      window.history.go(-1);
      return;
    }
    const project = projectsRef.current.find((candidate) => candidate.id === wanted.projectId);
    if (project?.sharedProject && sharedEnabledRef.current) {
      // As a click on its card: the file may have a newer version by now.
      const { fileName, path = "", revision } = project.sharedProject;
      const listed = sharedProjectsRef.current.find((candidate) => candidate.fileName === fileName && (candidate.path ?? "") === path);
      const before = editorsOpenedRef.current;
      void openSharedProject(listed ?? { fileName, path, revision, name: project.name, updatedAt: project.updatedAt, size: 0 }, false, () => Boolean(designInAddress())).finally(() => {
        // It did not open, and the start page says why.
        if (editorsOpenedRef.current === before && designInAddress()) window.history.go(-1);
      });
      return;
    }
    openEditor(wanted.projectId, { keepQuery: true });
  };

  /** Deleting designs of this browser: one, or several that were chosen together on the start page (#886). */
  const deleteProjects = (projectIds: string[]) => {
    const ids = new Set(projectIds);
    const deleted = projects.filter((project) => ids.has(project.id));
    setProjects((current) => current.filter((project) => !ids.has(project.id)));
    setProjectShapesById((current) => {
      const next = { ...current };
      ids.forEach((projectId) => delete next[projectId]);
      return next;
    });
    if (activeProjectId && ids.has(activeProjectId)) {
      setActiveProjectId(null);
    }
    forgetUnsavedDesigns(deleted.map((project) => project.id));
    const removals = deleted.map((project) => {
      const projectId = project.id;
      if (!STATIC_EXPORT_BUILD) {
        void fetch(`/api/project-thumbnail?projectId=${encodeURIComponent(projectId)}`, { method: "DELETE" }).catch(() => undefined);
      }
      knownDesignThumbnails.delete(projectId);
      void deleteDesignThumbnail(projectId);
      // A sketch left half drawn, and the files on disk the design was linked to in this tab, as removeWorkingCopies.
      void deleteSketchDraft(projectId).catch(() => undefined);
      forgetLylFile(projectId);
      (["stl", "3mf"] as const).forEach((format) => forgetExportFile(projectId, format));
      // The last save on the way out may still be writing; removing first would let it bring the design back, and
      // the next visit would find it as a design without a card and put it on the start page again.
      return settledProjectSaves(projectShapeSaveQueuesRef.current, projectId)
        .then(() => deleteProjectShapes(projectId))
        .catch(() => {
          setDashboardNotice(t("notice.projectShapesDeleteFailed"));
        });
    });
    // Listed in another tab counts too: this one may not have heard of it (#3049).
    void Promise.all(removals)
      .then(() => deleteHiddenCopies(deleted, [...projectsRef.current, ...readProjects()].map((project) => project.id)))
      .catch(() => undefined)
      .then(() => storeUnsavedAgain());
    // What the browser kept beside the designs (views, named selections, measurements) goes with them.
    removeDesignStorage(deleted.map((project) => project.id));
    updateDesignFavorites((current) => removeBrowserFavorites(current, deleted.map((project) => project.id)));
    if (deleted.length > 1) setDashboardNotice(tPlural(deleted.length, "notice.deletedDesigns", "notice.deletedDesigns"));
  };

  const deleteProject = (projectId: string) => deleteProjects([projectId]);

  const emptyProjectPrompt = view === "dashboard" && emptyProjectPromptId ? projects.find((project) => project.id === emptyProjectPromptId) ?? null : null;

  const removeEmptyProject = () => {
    if (!emptyProjectPrompt) return;
    const projectId = emptyProjectPrompt.id;
    setEmptyProjectPromptId(null);
    if (emptyProjectPrompt.sharedProject) {
      // Leaving the editor sends it to the server once more; the removal waits for that upload,
      // or it would ask for a revision the file no longer has.
      const pendingUpload = sharedSavesRef.current[projectId] ?? Promise.resolve(undefined);
      void pendingUpload.then((uploaded) => {
        const project = projectsRef.current.find((candidate) => candidate.id === projectId);
        const binding = project?.sharedProject;
        if (!project || !binding) return;
        void deleteSharedProject({
          fileName: binding.fileName,
          path: binding.path ?? "",
          name: project.name,
          revision: uploaded?.revision ?? binding.revision,
          updatedAt: project.updatedAt,
          size: 0,
        });
      });
      return;
    }
    // The last save on the way out may still be writing; removing first would let it bring the design back.
    void settledProjectSaves(projectShapeSaveQueuesRef.current, projectId).then(() => deleteProject(projectId));
  };

  /**
   * Eine Kopie eines Entwurfs in diesem Browser.
   *
   * Kopiert wird der ganze Stand samt Verlauf, Notizen und eingelesener
   * Geometrie - also das, was `loadProjectShapes` hergibt, unter einer neuen
   * Kennung neu gepackt. Zwei Dinge erbt die Kopie ausdruecklich **nicht**: die
   * Bindung an eine Serverdatei, denn die gehoert dem Original, und das
   * Kartenbild als blosse Adresse - das bekommt sie als eigenes Bild.
   */
  /**
   * Opens a design without its undo history (#1157). Only the current state is read from the
   * stored package, written back as the design with a history of one entry, and then opened.
   * A design whose history grew too large to open in the browser opens again this way.
   */
  const openProjectWithoutHistory = async (projectId: string) => {
    const project = projects.find((candidate) => candidate.id === projectId);
    if (!project) return;
    const isGone = () => deletedProjectIdsRef.current.has(projectId) || !projectsRef.current.some((candidate) => candidate.id === projectId);
    setDashboardNotice(t("notice.openingWithoutHistory", { name: project.name }));
    let claimedRevision: number | null = null;
    let claimStored = false;
    try {
      // A save still writing on the way out would bring the old history back over the cut one.
      await settledProjectSaves(projectShapeSaveQueuesRef.current, projectId);
      if (isGone()) {
        setDashboardNotice("");
        return;
      }
      const tabId = openingTabId();
      markDesignOpening(safeLocalStorage(), projectId, tabId);
      // As it is now: where the browser did not store the newest state, that one and not the older copy.
      const unsavedHere = await unsavedEntryOf(projectId);
      if (!unsavedHere && unsavedProjectsRef.current.has(projectId)) {
        const held = projectShapesByIdRef.current[projectId];
        if (held) {
          const [fullRecord] = await Promise.all([loadProjectShapes(projectId), loadEditorHistory()]);
          const baseRev = lastStoredRevisionRef.current.get(projectId) ?? held.revision;
          if (fullRecord && fullRecord.revision > baseRev) {
            const read = projectShapeCacheEntry(Math.max(fullRecord.revision, 1), fullRecord.shapes ?? [], fullRecord.history, fullRecord.historyIndex, fullRecord.assets, fullRecord.attachments);
            rescueUnsavedDesignRef.current(project, held, read);
          }
        }
      }
      const stored = unsavedHere ?? await loadProjectShapes(projectId, { currentStateOnly: true });
      if (isGone()) {
        clearDesignOpening(safeLocalStorage(), projectId, tabId);
        setDashboardNotice("");
        return;
      }
      if (!stored) throw new Error(t("notice.projectShapesLoadFailed"));
      // A package comes back with one entry already; an older record still carries its whole history.
      const history = stored.history ?? [];
      const current = history[Math.min(Math.max(0, stored.historyIndex ?? history.length - 1), history.length - 1)];
      const revision = await claimStoredWriteRevision(projectId, Math.max(Date.now(), (project.revision ?? 0) + 1));
      claimedRevision = revision;
      await loadEditorHistory();
      if (isGone()) {
        clearDesignOpening(safeLocalStorage(), projectId, tabId);
        setDashboardNotice("");
        return;
      }
      const entry = projectShapeCacheEntry(revision, current?.shapes ?? stored.shapes ?? [], current ? [current] : undefined, 0, stored.assets ?? [], stored.attachments);
      serverPartsOf(projectId).storedAgain(revision, stored.revision, designPartsOf(entry), bodiesFingerprint(entry.shapes));
      markEntryStored(entry, await saveProjectShapes(projectId, entry, projectShapeSaveContext(project)));
      claimStored = true;
      if (isGone()) {
        clearDesignOpening(safeLocalStorage(), projectId, tabId);
        setDashboardNotice("");
        return;
      }
      clearUnsavedProject(projectId, revision);
      // Keep the card's revision and shape count in sync with the stored cut design (before openEditor reads projectsRef).
      updateProjectsNow((current) =>
        current.map((candidate) =>
          candidate.id === projectId && (candidate.revision ?? 0) <= revision
            ? { ...candidate, shapes: entry.shapes.length, updatedAt: revision, revision }
            : candidate,
        ),
      );
      // The cut entry is newer than any stored revision, so the editor takes it instead of reading the package again.
      setProjectShapesById((existing) => ({ ...existing, [projectId]: entry }));
      setDashboardNotice("");
      openEditor(projectId);
      window.setTimeout(() => clearDesignOpening(safeLocalStorage(), projectId, tabId), DESIGN_OPENED_AFTER_MS);
    } catch (error) {
      clearDesignOpening(safeLocalStorage(), projectId, openingTabId());
      setDashboardNotice(localizedThrownError(error, t("notice.openWithoutHistoryFailed")), true);
    } finally {
      if (claimedRevision !== null) releaseStoredWriteClaim(projectId, claimedRevision, claimStored);
    }
  };

  /** With `open`, the copy opens in the editor right away and the original stays as it is ("Open a copy"). */
  const duplicateProject = async (projectId: string, open = false) => {
    const source = projects.find((project) => project.id === projectId);
    if (!source) return;
    setDashboardNotice(t("notice.duplicating", { name: source.name }));
    let copiedSidecarsId: string | null = null;
    try {
      await settledProjectSaves(projectShapeSaveQueuesRef.current, projectId);
      const unsaved = await unsavedEntryOf(projectId);
      const cached = unsaved ?? projectShapesByIdRef.current[projectId];
      const stored = cached && cached.revision >= (source.revision ?? 0) ? cached : await loadProjectShapes(projectId);
      if (!stored) throw new Error(t("notice.projectShapesLoadFailed"));
      const now = Date.now();
      const { sharedProject: _bound, ...carried } = source;
      const copy: DashboardProject = {
        ...carried,
        id: createLocalId("project"),
        name: duplicateName(source.name, projects.map((project) => project.name), duplicateNamePatterns(), PROJECT_NAME_LIMIT),
        shapes: (stored.shapes ?? []).length,
        createdAt: now,
        updatedAt: now,
        revision: now,
        thumbnailUrl: null,
        thumbnailVersion: undefined,
      };
      await loadEditorHistory();
      const entry = projectShapeCacheEntry(now, stored.shapes ?? [], stored.history, stored.historyIndex, stored.assets ?? [], stored.attachments);
      copyDesignSidecars(source.id, copy.id);
      copiedSidecarsId = copy.id;
      const saved = await saveProjectShapes(copy.id, entry, projectShapeSaveContext(copy));
      markEntryStored(entry, saved);
      const trimmedNotice = historyTrimmedText(saved.historyTrimmed);
      const picture = await projectThumbnailDataUrl(source.thumbnailUrl);
      // With new designs on the server, the copy goes there too, beside a server original or into the open folder. The
      // picture goes up with it, or the server's card stays without one (Antigravity round 34); the card here gets its
      // own below, as before.
      const placement = await placeNewDesign(picture ? { ...copy, thumbnailUrl: picture } : copy, source.sharedProject?.path ?? sharedPathRef.current);
      const placed: DashboardProject = { ...placement.project, thumbnailUrl: null };
      const { problem } = placement;
      copiedSidecarsId = null;
      setProjectShapesById((current) => ({ ...current, [placed.id]: entry }));
      setProjects((current) => [placed, ...current]);
      if (placed.sharedProject) void refreshSharedProjects();
      if (open) {
        if (trimmedNotice) {
          trimmedHistoryToldRef.current.add(placed.id);
          setOpenedMessage({ projectId: placed.id, text: trimmedNotice, wrong: true, historyTrimmed: true });
        }
        openEditor(placed.id, { allowMissingFromStorage: true });
      }
      // Das Bild ist Beiwerk: Bleibt es aus, steht die Kopie eben mit der
      // Ersatzflaeche da, statt dass das Duplizieren als gescheitert gilt.
      if (picture) {
        await updateProjectSnapshot({ image: picture, projectId: placed.id, shapes: placed.shapes }).catch(() => undefined);
      }
      setDashboardNotice(appendNoticeSentence(t("notice.duplicated", { name: placed.name }) + (problem ? ` ${problem}` : ""), trimmedNotice), Boolean(problem || trimmedNotice));
    } catch (error) {
      if (copiedSidecarsId) removeDesignStorage([copiedSidecarsId]);
      setDashboardNotice(localizedThrownError(error, t("notice.duplicateFailed")), true);
    }
  };

  /**
   * Ein neues Projekt aus einem frueheren Stand, den der Verlaufsblick zeigt.
   * Es entsteht wie ein Duplikat - in der Uebersicht, mit eigener Karte -, nur
   * dass Koerper und Verlauf aus diesem Stand kommen. Der Editor bleibt im
   * Projekt, in dem er ist; der Satz, der zurueckgeht, sagt, wo das neue liegt.
   */
  const createProjectFromHistoryState = useCallback(async (request: HistoryProjectRequest) => {
    if (!editorHistoryLoaded) await loadEditorHistory();
    const source = request.sourceProjectId ? projects.find((project) => project.id === request.sourceProjectId) : undefined;
    const taken = projects.map((project) => project.name);
    const isTaken = (name: string) => taken.some((candidate) => candidate.trim().toLowerCase() === name.trim().toLowerCase());
    const wished = sliceStartSafe(request.name?.trim() ?? "", PROJECT_NAME_LIMIT);
    // Der Wunschname traegt die Zeit des Standes oder den eingegebenen Namen. Steht er schon in der
    // Uebersicht, wird er zur Kopie.
    const name = wished && !isTaken(wished)
      ? wished
      : duplicateName(wished || source?.name || t("dashboard.untitledDesign", { number: projects.length + 1 }), taken, duplicateNamePatterns(), PROJECT_NAME_LIMIT);
    const now = Date.now();
    const { sharedProject: _bound, ...carried } = source ?? newProject(name, projects.length, request.shapes.length);
    const copy: DashboardProject = {
      ...carried,
      id: createLocalId("project"),
      name,
      createdAt: now,
      updatedAt: now,
      revision: now,
      shapes: request.shapes.length,
      thumbnailUrl: null,
      thumbnailVersion: undefined,
      workspace: request.workspace,
      snapGrid: request.snapGrid,
      placementElevation: request.placementElevation,
      placementWorkplane: request.placementWorkplane,
      sketchPlacementWorkplane: request.placementWorkplane,
    };
    const entry = projectShapeCacheEntryFromEditor(now, request.shapes, request.history, request.historyIndex, request.assets, request.attachments);
    const saved = await saveProjectShapes(copy.id, entry, projectShapeSaveContext(copy));
    markEntryStored(entry, saved);
    // Write the captured camera view before uploading to the server or opening the design (#3191),
    // so both a `.lyl` placed on the server and the opening viewport read it directly.
    if (request.designView) writeDesignView(copy.id, request.designView);
    // With new designs on the server, the state goes there too, beside a server original or into the open folder, with
    // its picture (Antigravity round 34); the card here gets the picture below, as before.
    const placement = await placeNewDesign(request.thumbnailDataUrl ? { ...copy, thumbnailUrl: request.thumbnailDataUrl } : copy, source?.sharedProject?.path ?? sharedPathRef.current);
    const placed: DashboardProject = { ...placement.project, thumbnailUrl: null };
    const { problem } = placement;
    if (request.designView && placed.id !== copy.id) writeDesignView(placed.id, request.designView);
    setProjectShapesById((current) => ({ ...current, [placed.id]: entry }));
    setProjects((current) => [placed, ...current]);
    if (placed.sharedProject) void refreshSharedProjects();
    if (request.thumbnailDataUrl) {
      // Das Bild ist Beiwerk, wie beim Duplizieren: ohne steht die Karte mit
      // der Ersatzflaeche da, das Projekt ist trotzdem angelegt.
      await updateProjectSnapshot({ image: request.thumbnailDataUrl, projectId: placed.id, shapes: placed.shapes }).catch(() => undefined);
    }
    request.onCreated?.({ id: placed.id, name: placed.name, ...(problem ? { problem } : {}) });
    return appendNoticeSentence(t(request.noticeKey ?? "notice.createdFromHistory", { name: placed.name }) + (problem ? ` ${problem}` : ""), historyTrimmedText(saved.historyTrimmed));
  }, [placeNewDesign, projects, refreshSharedProjects, updateProjectSnapshot]);

  /** The open editor takes the server file's bodies over changed ones of here that were not kept yet: they were changed until just now. */
  const keepOwnVersionOfOpen = (own: HeldDesignState) => {
    const now = projectsRef.current.find((project) => project.id === activeProjectIdRef.current);
    if (!now) return;
    // The page has put the file's state in place already; the version of here goes with what stood beside it before.
    const before = beforeOpeningRef.current.get(now.id);
    const source = before?.project ?? now;
    const into = projectsRef.current.find((project) => project.id === ownVersionsRef.current.get(source.id)?.id);
    let trimmed: { kept: number; total: number } | undefined;
    void keepOwnVersion(source, own, { into, beside: before?.beside, whatever: true, onTrimmed: (info) => { trimmed = info; } }).then((copy) => {
      setOpenedMessage({ projectId: source.id, text: appendNoticeSentence(ownVersionText(source, copy), historyTrimmedText(trimmed)), wrong: true });
    }).catch(() => {
      setOpenedMessage({ projectId: source.id, text: t("notice.projectShapesSaveFailed"), wrong: true });
    });
  };

  const renameProject = (projectId: string, name: string) => {
    const nextName = sliceStartSafe(name.trim(), PROJECT_NAME_LIMIT);
    if (!nextName) return;
    const existing = projectsRef.current.find((project) => project.id === projectId);
    if (!existing || existing.name === nextName) return;
    // At once into the list a queued save reads (Antigravity round 35), and straight to storage so an immediate reload keeps the name.
    updateProjectsNow((current) => stampChangedCards(
      current,
      current.map((project) => (project.id === projectId && project.name !== nextName ? { ...project, name: nextName, updatedAt: Date.now() } : project)),
    ));
    storeProjectListNow();
    if (projectsRef.current.find((project) => project.id === projectId)?.sharedProject) void renameSharedProjectFile(projectId, nextName);
  };

  /**
   * A design on the server is shown under its file name, so renaming it renames the file too, and
   * the working copy follows with the file's new name and revision (#265). A name that is taken
   * leaves the file as it is; the name inside the design still changes.
   */
  const renameSharedProjectFile = async (projectId: string, name: string) => {
    try {
      // After a save still on its way, with the file name and revision that save left (Antigravity round 34).
      await queueSharedStep(projectId, async () => {
        const binding = projectsRef.current.find((project) => project.id === projectId)?.sharedProject;
        if (!binding || name === binding.fileName.replace(/\.(lyl|skf)$/i, "")) return undefined;
        const query = new URLSearchParams(storeQuery(binding.path ?? "", binding.fileName));
        query.set("renameFileTo", name);
        const response = await fetch(`${SHARED_PROJECTS_ENDPOINT}?${query.toString()}`, {
          method: "POST",
          headers: { "If-Match": `"${binding.revision}"` },
        });
        const payload = await response.json().catch(() => ({})) as { project?: SharedProject; error?: string };
        if (!response.ok || !payload.project) throw new Error(payload.error ?? t("notice.renameSharedFailed"));
        const renamed = payload.project;
        if (renamed.fileName !== binding.fileName) (renamedAwayRef.current[projectId] ??= new Set()).add(binding.fileName);
        renamedAwayRef.current[projectId]?.delete(renamed.fileName);
        setSharedBindingNow(projectId, { ...binding, fileName: renamed.fileName, revision: renamed.revision });
        const wasRenamed = (project: SharedProject) => project.fileName === binding.fileName && (project.path ?? "") === (binding.path ?? "");
        setSharedProjects((current) => current.map((project) => (wasRenamed(project) ? { ...project, ...renamed } : project)));
        setSharedSearch((current) => current && { ...current, projects: current.projects.map((project) => (wasRenamed(project) ? { ...project, ...renamed } : project)) });
        updateDesignFavorites((current) => updateServerFavorite(
          current,
          { path: binding.path ?? "", fileName: binding.fileName },
          toServerFavorite({ ...renamed, path: renamed.path ?? binding.path ?? "" }),
        ));
        return renamed;
      });
    } catch (error) {
      sayServerFailure(projectId, error, t("notice.renameSharedFailed"));
    }
  };

  /** What the server refused, said where the design is seen: the start page's line is not there while the editor is open. */
  const sayServerFailure = (projectId: string, error: unknown, fallback: string) => {
    // A TypeError is fetch without a connection: its English words help nobody. A program chunk load error says so.
    const text = isProgramLoadError(error)
      ? localizedThrownError(error)
      : error instanceof Error && error.message && !(error instanceof TypeError)
        ? localizedError(error.message)
        : fallback;
    if (viewRef.current === "editor" && activeProjectIdRef.current === projectId) setOpenedMessage({ projectId, text, wrong: true });
    else setDashboardNotice(text, true);
  };

  /**
   * The description of a server design goes into its file on the server at once, as from its card: kept only here it was
   * gone when the design was opened from the server again without a save. Where that fails, the message says so and the
   * text goes along with the design's next save. Reading and writing are one step in turn with the design's saves and
   * renames, and the text is the newest when its turn comes: of two saved quickly the later one stands.
   */
  const sendDescriptionToServer = async (projectId: string) => {
    const boundTo = () => {
      const binding = projectsRef.current.find((project) => project.id === projectId)?.sharedProject;
      return binding && /\.lyl$/i.test(binding.fileName) ? binding : null;
    };
    if (!boundTo()) return;
    try {
      await queueSharedStep(projectId, async () => {
        const binding = boundTo();
        if (!binding) return undefined;
        const where = binding.path ?? "";
        const text = readDesignDescription(projectId);
        const saved = await sendServerDescription({
          url: `${SHARED_PROJECTS_ENDPOINT}?${storeQuery(where, binding.fileName)}`,
          fileName: binding.fileName,
          revision: binding.revision,
          description: text,
          picture: () => projectThumbnailBlob(sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName: binding.fileName, path: where, revision: binding.revision })).catch(() => null),
        });
        if (!saved) return undefined;
        const fileName = saved.fileName || binding.fileName;
        if (fileName !== binding.fileName) {
          (renamedAwayRef.current[projectId] ??= new Set()).add(binding.fileName);
          renamedAwayRef.current[projectId]?.delete(fileName);
        }
        setSharedBindingNow(projectId, { ...binding, fileName, revision: saved.revision });
        updateDesignFavorites((current) => updateServerFavorite(current, { path: where, fileName: binding.fileName }, {
          ...toServerFavorite({ ...(saved as SharedProject), path: where, fileName }),
          description: text || undefined,
        }));
        return undefined;
      });
    } catch (error) {
      sayServerFailure(projectId, error, t("notice.saveSharedFailed"));
    }
    await refreshSharedProjects();
  };

  const saveDesignDetails = (projectId: string, name: string, description: string) => {
    setDetailsDesignId(null);
    renameProject(projectId, name);
    const text = normalizeDesignDescription(description);
    if (text === readDesignDescription(projectId)) return;
    writeDesignDescription(projectId, text);
    describedSinceSaveRef.current.add(projectId);
    updateDescriptions([[projectId, text]]);
    void sendDescriptionToServer(projectId);
  };

  const projectDebugJson = useMemo(() => JSON.stringify(projects.map((project) => ({
    id: project.id,
    revision: project.revision,
    shapes: project.shapes,
    designShapes: projectShapesById[project.id]?.shapes.length ?? null,
    thumbnail: Boolean(project.thumbnailUrl),
    workspace: Boolean(project.workspace),
    snapGrid: project.snapGrid ?? null,
  }))), [projects, projectShapesById]);

  const latestThumbnailUrl = useMemo(() => {
    let latest: DashboardProject | null = null;
    for (const project of projects) {
      if (!latest || project.updatedAt > latest.updatedAt) latest = project;
    }
    return latest?.thumbnailUrl ?? null;
  }, [projects]);

  const unsavedSharedKeys = useMemo(() => {
    if (Object.keys(unsavedDesignsById).length === 0) return EMPTY_STRING_SET;
    const keys = new Set<string>();
    for (const project of projects) {
      if (project.sharedProject && project.id in unsavedDesignsById) keys.add(sharedProjectKey(project.sharedProject));
    }
    return keys;
  }, [projects, unsavedDesignsById]);

  // Designs with a picture-patterned vase wait for the on-demand pattern maps chunk before the editor mounts.
  const activeProjectShapeEntryForMaps = activeProjectId ? projectShapesById[activeProjectId] : null;
  const [vaseMapsLoaded, setVaseMapsLoaded] = useState(() => areVasePatternMapsReady());
  const activeDesignNeedsVaseMaps = useMemo(
    () => Boolean(activeProjectShapeEntryForMaps && (
      shapesNeedVasePatternMaps(activeProjectShapeEntryForMaps.shapes)
      || historyNeedsVasePatternMaps(activeProjectShapeEntryForMaps.history)
    )),
    [activeProjectShapeEntryForMaps],
  );
  useEffect(() => {
    if (!activeDesignNeedsVaseMaps || vaseMapsLoaded) return;
    if (areVasePatternMapsReady()) {
      setVaseMapsLoaded(true);
      return;
    }
    let cancelled = false;
    void ensureVasePatternMaps().then(
      () => {
        if (!cancelled) setVaseMapsLoaded(true);
      },
      (error) => {
        if (cancelled) return;
        setDashboardNotice(localizedThrownError(error), true);
        setActiveProjectId(null);
        setView("dashboard");
        showStartAddress();
      },
    );
    return () => {
      cancelled = true;
    };
  }, [activeDesignNeedsVaseMaps, vaseMapsLoaded]);

  if (!mounted) {
    return <StaticIntro />;
  }

  const detailsDesign = detailsDesignId ? projects.find((project) => project.id === detailsDesignId) ?? null : null;
  const activeProject = activeProjectId ? projects.find((project) => project.id === activeProjectId) ?? null : null;
  const activeProjectShapeEntry = activeProjectId ? projectShapesById[activeProjectId] : null;
  // Without a design only where one is on its way (a bare /?editor=1): behind the start page, once the open design was
  // deleted or replaced, an empty editor kept a canvas and a place in the AI bridge, and stored nothing.
  const canRenderEditor = (activeProjectId ? Boolean(activeProject && activeProjectShapeEntry) : view === "editor")
    // Asked of the loader too: a pattern picked in the open editor had them loaded there, and the state here learns of it
    // one draw later. Without that the first save after the pick took the running editor down for that one draw.
    && (!activeDesignNeedsVaseMaps || vaseMapsLoaded || areVasePatternMapsReady());

  return (
    <>
      <pre data-codex-projects hidden>
        {projectDebugJson}
      </pre>
      <input
        ref={dashboardImportInputRef}
        className="hidden-file-input"
        type="file"
        multiple
        accept={dashboardImportAccept}
        onChange={(event) => {
          const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
          if (files.length) {
            void importOnStartPage(files);
          }
          event.currentTarget.value = "";
        }}
      />
      {/* The backup button in the storage notice: the same restore as "Open a design or import geometry", but asks for a backup ZIP or a .lyl from a backup folder only. */}
      <input
        ref={backupRestoreInputRef}
        className="hidden-file-input"
        type="file"
        accept={backupRestoreAccept}
        aria-label={t("dashboard.restoreBackup")}
        onChange={(event) => {
          const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
          if (files.length) {
            void importOnStartPage(files);
          }
          event.currentTarget.value = "";
        }}
      />
      {view === "dashboard" ? (
        <Dashboard
          dashboardSection={dashboardSection}
          dashboardNotice={dashboardNotice}
          dashboardNoticeAction={dashboardNoticeAction?.notice === dashboardNotice ? dashboardNoticeAction : null}
          onDashboardNoticeAction={(run) => {
            setDashboardNoticeAction(null);
            setDashboardNotice("");
            run();
          }}
          hasProjects={projects.length > 0}
          projects={visibleProjects}
          designFolders={designFolders}
          designFavorites={designFavorites}
          onToggleBrowserFavorite={(projectId) => updateDesignFavorites((current) => toggleBrowserFavorite(current, projectId))}
          onToggleServerFavorite={(project) => updateDesignFavorites((current) => toggleServerFavorite(current, toServerFavorite(project)))}
          visibleFolders={visibleFolders}
          openFolderId={openFolderId}
          localDesigns={localDesigns}
          lastFullBackup={lastFullBackup}
          designBackups={designBackups}
          restoreRunning={restoreRunning}
          backupReminderDays={fileBackupSettings.reminderDays}
          backupFolder={backupFolder}
          lastFolderBackup={lastFolderBackup}
          folderBackupFailed={folderBackupFailed}
          folderBackupHeld={folderBackupHeld}
          onChooseBackupFolder={() => void chooseBackupFolderNow()}
          onAllowBackupFolder={() => void allowBackupFolderNow()}
          onShowBackups={setBackupsScope}
          onOpenFolder={(folderId) => {
            openFolderIdRef.current = folderId;
            setOpenFolderId(folderId);
            setDashboardNotice("");
          }}
          onCreateFolder={createFolder}
          onRenameFolder={renameFolder}
          onDeleteFolder={deleteFolder}
          onMoveDesign={moveDesign}
          onMoveDesigns={moveDesigns}
          onMoveDesignsToNewFolder={moveDesignsToNewFolder}
          onMoveFolder={moveFolder}
          query={query}
          sharedFolders={sharedFolders}
          sharedAllFolders={sharedAllFolders}
          sharedPath={sharedPath}
          sharedProjects={visibleSharedProjects}
          onCreateStoreFolder={(name) => void createStoreFolder(name)}
          onRenameStoreFolder={(folderPath, name) => void renameStoreFolder(folderPath, name)}
          onMoveStoreFolder={(folderPath, targetPath) => void moveStoreFolder(folderPath, targetPath)}
          onMoveStoreFolderToNewFolder={(folderPath, name) => void moveStoreFolderToNewFolder(folderPath, name)}
          onDeleteStoreFolder={(folderPath, recursive) => void deleteStoreFolder(folderPath, recursive)}
          onOpenStoreFolder={openStoreFolder}
          onMoveSharedProject={(project, targetPath) => void moveSharedProject(project, targetPath)}
          onMoveSharedProjectToNewFolder={(project, name) => void moveSharedProjectToNewFolder(project, name)}
          onSendProjectToServer={(projectId) => void sendProjectToServer(projectId)}
          onTakeSharedProjectIntoBrowser={(project) => void takeSharedProjectIntoBrowser(project)}
          sharedProjectsEnabled={sharedProjectsEnabled}
          sharedProjectsLoading={sharedProjectsLoading}
          sharedSearch={sharedSearch}
          sharedSearchLoading={sharedSearchLoading}
          sortMode={sortMode}
          viewMode={viewMode}
          onCreate={() => void createNewDesign()}
          newDesignsOnServer={newDesignsOnServer}
          newDesignsOnServerLocked={newDesignsOnServerLocked}
          onNewDesignsOnServerChange={changeNewDesignsOnServer}
          localOnlyProjects={projects.filter((project) => !project.sharedProject).length}
          onSendAllToServer={() => void sendAllProjectsToServer()}
          onSendFolderToServer={(folderId) => void sendDesignsToServer(folderId)}
          onDeleteProject={deleteProject}
          onDeleteProjects={deleteProjects}
          onDeleteSharedProject={(project) => void deleteSharedProject(project)}
          onDeleteSharedProjects={(sharedList) => void deleteSharedProjectsInTurn(sharedList)}
          onDuplicateProject={(projectId, open) => void duplicateProject(projectId, open)}
          onOpenProjectWithoutHistory={(projectId) => void openProjectWithoutHistory(projectId)}
          onDuplicateSharedProject={(project, open) => void duplicateSharedProject(project, open)}
          onLoadSharedDescription={loadSharedDescription}
          onSaveSharedDescription={saveSharedDescription}
          projectDescriptions={projectDescriptions}
          onEditDesignDetails={setDetailsDesignId}
          designDetailsOpen={detailsDesign !== null}
          onImportFile={() => void pickDashboardImport()}
          onBackupAll={() => void backupAllProjects()}
          onSaveDesignList={() => void saveDesignList()}
          onBackupProjects={(designIds) => void oneBackupAtATime(() => backupProjects({ designIds }))}
          onBackupFolder={(folderId) => void oneBackupAtATime(() => backupProjects({ folderId }))}
          onBackupAllServer={() => void oneBackupAtATime(() => backupAllServerDesigns())}
          onRestoreBackup={() => void restoreBackupFromFolder()}
          openingSharedKey={openingSharedKey}
          onOpenSharedProject={(project) => void openSharedProject(project)}
          onOpenProject={openEditor}
          onQueryChange={setQuery}
          onRefreshSharedProjects={() => void refreshSharedProjects()}
          sharedTotal={sharedTotal}
          serverTabFirst={Boolean(serverTabFirst)}
          onSelectSection={(section) => {
            tabChosenRef.current = true;
            dashboardSectionRef.current = section;
            setDashboardSection(section);
            setDashboardNotice("");
            if (section === "shared") void refreshSharedProjects();
          }}
          onSortModeChange={changeSortMode}
          onViewModeChange={changeViewMode}
          onWorkspace={openLatestProject}
          latestThumbnailUrl={latestThumbnailUrl}
          unsavedDesignsById={unsavedDesignsById}
          unsavedSharedKeys={unsavedSharedKeys}
        />
      ) : null}
      {fileOverStartPage ? (
        <div className="dashboard-confirm-overlay dashboard-drop-overlay" aria-hidden="true">
          <div className="dashboard-confirm-dialog">
            <ToolbarImportIcon width={48} height={48} />
            <strong>{t("dashboard.importGeometry")}</strong>
          </div>
        </div>
      ) : null}
      {backupsScope !== undefined ? (
        <FileBackupsDialog
          scope={backupsScope}
          onOpen={(file, name) => openLylProjectFromFile(file, undefined, undefined, { name })}
          onClose={() => setBackupsScope(undefined)}
        />
      ) : null}
      {emptyProjectPrompt ? (
        <DashboardConfirmDialog
          labelledBy="empty-project-title"
          className="dashboard-confirm-dialog empty-project-dialog"
          onEscape={() => setEmptyProjectPromptId(null)}
        >
          {(handleProps) => (
            <>
              {/* Its own look (Discussion #1669): the question larger and centred, Keep in green beside the red Delete,
                  so the two answers tell themselves apart at a glance. */}
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="empty-project-title">{t("confirm.emptyProjectTitle")}</strong>
              </header>
              <p>{t("confirm.emptyProjectBody", { name: emptyProjectPrompt.name })}</p>
              <div className="dashboard-confirm-actions">
                {/* The buttons say what they do: "No" to "Keep empty design?" was read in a hurry as "No, don't delete it"
                    and took the design away (Discussion #1669). Delete in red, as the other deletes on the start page. */}
                <button className="dashboard-confirm-delete" type="button" onClick={removeEmptyProject}>
                  {t("confirm.delete")}
                </button>
                {/* Focused, so Enter keeps the design. */}
                <button className="dashboard-confirm-save" type="button" autoFocus onClick={() => setEmptyProjectPromptId(null)}>
                  {t("confirm.keep")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}
      {editorStarted && canRenderEditor ? (
        <SafeModeErrorBoundary
          // One per design: opening another starts clean.
          key={activeProjectId ?? "none"}
          projectId={activeProjectId}
          projectName={activeProject?.name}
          onGoToDashboard={() => {
            // The editor normally stays mounted behind the overview; a broken one is taken down,
            // or it would draw the same design and stop again.
            setEditorStarted(false);
            openDashboard();
          }}
          onNewEmptyProject={() => void createNewDesign()}
        >
          <div className={view === "editor" ? "editor-stage active" : "editor-stage"} aria-hidden={view !== "editor"}>
            <LayerlingEditor
              initialAssets={activeProjectShapeEntry?.assets ?? []}
              initialAttachments={activeProjectShapeEntry?.attachments}
              initialShapes={activeProjectShapeEntry?.shapes ?? []}
              initialHistory={activeProjectShapeEntry?.history}
              initialHistoryIndex={activeProjectShapeEntry?.historyIndex}
              initialSnap={activeProject?.snapGrid ?? DEFAULT_SNAP_GRID}
              initialWorkspace={activeProject?.workspace ?? DEFAULT_WORKPLANE_WORKSPACE}
              initialPlacementElevation={activeProject?.placementElevation ?? 0}
              initialPlacementWorkplane={activeProject?.placementWorkplane}
              onHome={leftEditor}
              onNewDesign={!embedHost && !isFramed() ? createNewDesignFromEditor : undefined}
              onOpenCreatedDesign={!embedHost && !isFramed() ? openCreatedDesignFromEditor : undefined}
              leaveRef={leaveEditorRef}
              unsavedSyncGuardRef={unsavedSyncGuardRef}
              onUnsavedSyncReady={onUnsavedSyncReady}
              onOpenLylProjectFile={openLylProjectFromFile}
              contentRevision={() => (activeProjectId ? Math.max(newestRequestedRevision.get(activeProjectId) ?? 0, activeProject?.revision ?? 0) : 0)}
              backupState={() => backupNoteState(localDesigns, readLastFullBackup(), readDesignBackups())}
              onBackUpAllDesigns={() => {
                // The save dialog comes first, while the click still counts; the start page then shows how it goes.
                void backupAllProjects();
                openDashboard();
              }}
              onSaveSharedProject={saveActiveProjectToShared}
              onSaveExportFile={saveExportFileToShared}
              embedHost={embedHost}
              onSendToEmbedHost={sendToEmbedHost}
              serverFileName={activeProject?.sharedProject?.fileName ?? null}
              serverParts={activeProjectId ? serverPartsOf(activeProjectId) : null}
              onProjectShapesChange={updateProjectShapes}
              onProjectSnapshot={updateProjectSnapshot}
              isProjectThumbnailMissing={isProjectThumbnailMissing}
              openedMessage={openedMessage}
              projectSaveFailure={projectSaveFailure && (projectSaveFailure.saidIn ?? projectSaveFailure.projectId) === activeProjectId ? projectSaveFailure : null}
              projectUnsaved={activeProjectId ? unsavedDesignsById[activeProjectId] ?? null : null}
              onProjectWorkspaceChange={updateProjectWorkspace}
              onProjectNameChange={(name) => {
                if (activeProjectId) renameProject(activeProjectId, name);
              }}
              onEditProjectDetails={() => setDetailsDesignId(activeProjectId)}
              onCreateProjectFromState={createProjectFromHistoryState}
              onKeepOwnVersion={keepOwnVersionOfOpen}
              projectId={activeProjectId}
              projectName={activeProject?.name}
              projectCreatedAt={activeProject?.createdAt}
              projectModifiedAt={activeProject?.updatedAt}
              projectRevision={activeProjectShapeEntry?.revision ?? activeProject?.revision ?? 0}
              editorOpen={view === "editor"}
              sharedProjectsEnabled={sharedProjectsEnabled}
              themePreference={themePreference}
              resolvedTheme={resolvedTheme}
              onThemePreferenceChange={setAppTheme}
            />
          </div>
        </SafeModeErrorBoundary>
      ) : null}
      {view === "editor" && (editorLoading || !canRenderEditor) ? <EditorLoadingSkeleton /> : null}
      {detailsDesign ? (
        <DesignDetailsDialog
          key={`details-${detailsDesign.id}`}
          name={detailsDesign.name}
          nameLimit={PROJECT_NAME_LIMIT}
          description={readDesignDescription(detailsDesign.id)}
          onSave={(name, description) => saveDesignDetails(detailsDesign.id, name, description)}
          onClose={() => setDetailsDesignId(null)}
        />
      ) : null}
      {heightColoursDialog}
      {backupDiffersAsk ? <BackupDiffersDialog names={backupDiffersAsk.names} onAnswer={answerBackupDiffers} /> : null}
      {newerDesigns.length ? <NewerDesignDialog designs={newerDesigns} current={LYL_CREATED_WITH_VERSION} onClose={closeNewerDesignWarning} /> : null}
      {backupLostAsk ? <BackupLostDialog names={backupLostAsk.names} onAnswer={answerBackupLost} /> : null}
      {backupSettingsAsk ? (
        <DashboardConfirmDialog
          labelledBy="backup-settings-title"
          className="dashboard-confirm-dialog backup-settings-dialog"
          onEscape={() => answerBackupSettings(null)}
        >
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="backup-settings-title">{t("dashboard.restoreBackup")}</strong>
                <button type="button" aria-label={t("confirm.cancel")} onClick={() => answerBackupSettings(null)}>
                  <X size={18} />
                </button>
              </header>
              <p>{t("backupSettings.body", { name: backupSettingsAsk.fileName })}</p>
              <label className="backup-settings-take">
                <input
                  type="checkbox"
                  checked={backupSettingsAsk.take}
                  onChange={(event) => {
                    const take = event.currentTarget.checked;
                    setBackupSettingsAsk((current) => (current ? { ...current, take } : current));
                  }}
                />
                <span>{t("backupSettings.take")}</span>
              </label>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => answerBackupSettings(null)}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-save" type="button" autoFocus onClick={() => answerBackupSettings(backupSettingsAsk.take)}>
                  {t("backupSettings.restore")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}
      <TabPresenceNotice version={LYL_CREATED_WITH_VERSION} projectId={view === "editor" ? activeProjectId : null} onCloseOffered={tellCloseOffered} />
    </>
  );
}

/** Shared movable modal frame for start-page confirmation and rename/move dialogs: keeps Tab inside, handles Escape, and drags by its header. */
function DashboardConfirmDialog({
  labelledBy,
  className = "dashboard-confirm-dialog",
  onEscape,
  onSubmit,
  children,
}: {
  labelledBy: string;
  className?: string;
  onEscape: () => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  children: (handleProps: ReturnType<typeof useMovablePanel>["handleProps"]) => ReactNode;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const movable = useMovablePanel<HTMLElement>(`layerling.dashboard.${labelledBy}Position`, {
    floatingStyle: { position: "absolute", margin: 0 },
  });
  useModalDialog(dialogRef, { onEscape, focusOnOpen: movable.panelRef });
  const cardClass = `${className} ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`.trim();
  return (
    <section ref={dialogRef} className="dashboard-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      {onSubmit ? (
        <form
          ref={movable.panelRef as RefObject<HTMLFormElement | null>}
          className={cardClass}
          style={movable.style}
          tabIndex={-1}
          onSubmit={onSubmit}
        >
          {children(movable.handleProps)}
        </form>
      ) : (
        <div
          ref={movable.panelRef as RefObject<HTMLDivElement | null>}
          className={cardClass}
          style={movable.style}
          tabIndex={-1}
        >
          {children(movable.handleProps)}
        </div>
      )}
    </section>
  );
}

function EditorLoadingSkeleton() {
  const leftToolbarSections = [
    { className: "home", controls: 1 },
    { className: "clipboard", controls: 4 },
    { className: "history", controls: 3 },
    { className: "shapes", controls: 1 },
  ];
  const rightToolbarSections = [
    { className: "visibility", controls: 2 },
    { className: "combine", controls: 3 },
    { className: "modify", controls: 5 },
    { className: "arrange", controls: 2 },
    { className: "manage", controls: 3 },
  ];

  const renderToolbarSection = ({ className, controls }: { className: string; controls: number }) => (
    <div className={`editor-loading-tool-section ${className}`} key={className}>
      <span className="editor-loading-section-label editor-skeleton-shimmer" />
      <div className="editor-loading-section-controls">
        {Array.from({ length: controls }, (_, index) => (
          <span className="editor-loading-tool editor-skeleton-shimmer" key={index} />
        ))}
      </div>
    </div>
  );

  return (
    <div className="editor-loading-screen" role="status" aria-label={t("editor.loading")} aria-live="polite">
      <div className="editor-loading-toolbar">
        <div className="editor-loading-tabs">
          <span className="editor-skeleton-shimmer" />
          <span className="editor-skeleton-shimmer" />
        </div>
        <div className="editor-loading-tool-groups">
          <div className="editor-loading-tool-cluster">
            {leftToolbarSections.map(renderToolbarSection)}
          </div>
          <span className="editor-loading-toolbar-spacer" />
          <div className="editor-loading-tool-cluster">
            {rightToolbarSections.map(renderToolbarSection)}
          </div>
        </div>
      </div>

      <div className="editor-loading-body">
        <div className="editor-loading-viewport">
          <div className="editor-loading-view-cube">
            <span className="editor-loading-cube-top editor-skeleton-shimmer" />
            <span className="editor-loading-cube-left editor-skeleton-shimmer" />
            <span className="editor-loading-cube-right editor-skeleton-shimmer" />
          </div>
          <div className="editor-loading-model" aria-hidden="true">
            <span className="editor-loading-model-top editor-skeleton-shimmer" />
            <span className="editor-loading-model-front editor-skeleton-shimmer" />
            <span className="editor-loading-model-side editor-skeleton-shimmer" />
          </div>
          <div className="editor-loading-viewport-controls">
            {Array.from({ length: 5 }, (_, index) => (
              <span className="editor-skeleton-shimmer" key={index} />
            ))}
          </div>
          <span className="editor-loading-status editor-skeleton-shimmer" />
          <span className="editor-loading-snap editor-skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}

function Dashboard({
  dashboardSection,
  dashboardNotice,
  dashboardNoticeAction,
  onDashboardNoticeAction,
  hasProjects,
  projects,
  designFolders,
  designFavorites,
  onToggleBrowserFavorite,
  onToggleServerFavorite,
  visibleFolders,
  openFolderId,
  localDesigns,
  lastFullBackup,
  designBackups,
  restoreRunning,
  backupReminderDays,
  backupFolder,
  lastFolderBackup,
  folderBackupFailed,
  folderBackupHeld,
  onChooseBackupFolder,
  onAllowBackupFolder,
  onShowBackups,
  onOpenFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onMoveDesign,
  onMoveDesigns,
  onMoveDesignsToNewFolder,
  onMoveFolder,
  query,
  sharedFolders,
  sharedAllFolders,
  sharedPath,
  sharedProjects,
  onCreateStoreFolder,
  onRenameStoreFolder,
  onMoveStoreFolder,
  onMoveStoreFolderToNewFolder,
  onDeleteStoreFolder,
  onOpenStoreFolder,
  onMoveSharedProject,
  onMoveSharedProjectToNewFolder,
  onSendProjectToServer,
  onTakeSharedProjectIntoBrowser,
  sharedProjectsEnabled,
  sharedProjectsLoading,
  sharedSearch,
  sharedSearchLoading,
  sortMode,
  viewMode,
  onCreate,
  onDeleteProject,
  onDeleteProjects,
  onDeleteSharedProject,
  onDeleteSharedProjects,
  onDuplicateProject,
  onOpenProjectWithoutHistory,
  onDuplicateSharedProject,
  onLoadSharedDescription,
  onSaveSharedDescription,
  projectDescriptions,
  onEditDesignDetails,
  designDetailsOpen,
  onImportFile,
  onBackupAll,
  onBackupProjects,
  onBackupFolder,
  onBackupAllServer,
  onSaveDesignList,
  onRestoreBackup,
  openingSharedKey = null,
  newDesignsOnServer,
  newDesignsOnServerLocked,
  onNewDesignsOnServerChange,
  localOnlyProjects,
  onSendAllToServer,
  onSendFolderToServer,
  onOpenSharedProject,
  onOpenProject,
  onQueryChange,
  onRefreshSharedProjects,
  sharedTotal,
  serverTabFirst,
  onSelectSection,
  onSortModeChange,
  onViewModeChange,
  onWorkspace,
  latestThumbnailUrl,
  unsavedDesignsById,
  unsavedSharedKeys,
}: {
  dashboardSection: DashboardSection;
  dashboardNotice: string;
  /** The button of the notice, when it has one. */
  dashboardNoticeAction: { label: string; run: () => void } | null;
  onDashboardNoticeAction: (run: () => void) => void;
  hasProjects: boolean;
  projects: DashboardProject[];
  /** Every folder of this browser, the ones to show here, and the folder that is open (null: the top level). */
  designFolders: DesignFolder[];
  designFavorites: DesignFavorites;
  onToggleBrowserFavorite: (projectId: string) => void;
  onToggleServerFavorite: (project: SharedProject) => void;
  visibleFolders: DesignFolder[];
  openFolderId: string | null;
  /** The designs a folder counts. */
  localDesigns: DashboardProject[];
  /** When "Back up all" last took all of them, or null. */
  lastFullBackup: number | null;
  /** When single designs last went into a file (#3148). */
  designBackups: DesignBackups;
  /** While a backup restore runs: backup warnings stay quiet until it finishes (Discussion #3188). */
  restoreRunning: boolean;
  /** Days without "Back up all" before the notice grows louder; 0 never. */
  backupReminderDays: number;
  /** The backup folder, or null without one (Chrome and Edge only; elsewhere none can be chosen). */
  backupFolder: BackupFolderState;
  /** When all designs last went into the backup folder by themselves, or null. */
  lastFolderBackup: number | null;
  folderBackupFailed: boolean;
  folderBackupHeld: string;
  onChooseBackupFolder: () => void;
  onAllowBackupFolder: () => void;
  /** Opens "Earlier versions" of one design, or of every design with null. */
  onShowBackups: (scope: FileBackupsScope) => void;
  onOpenFolder: (folderId: string | null) => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onMoveDesign: (projectId: string, folderId: string | null) => void;
  onMoveDesigns: (projectIds: string[], folderId: string | null) => void;
  onMoveDesignsToNewFolder: (projectIds: string[], name: string, parentId: string | null) => void;
  onMoveFolder: (folderId: string, targetId: string | null) => void;
  query: string;
  sharedFolders: SharedFolder[];
  sharedAllFolders: string[];
  sharedPath: string;
  sharedProjects: SharedProject[];
  onCreateStoreFolder: (name: string) => void;
  onRenameStoreFolder: (folderPath: string, name: string) => void;
  onMoveStoreFolder: (folderPath: string, targetPath: string) => void;
  onMoveStoreFolderToNewFolder: (folderPath: string, name: string) => void;
  onDeleteStoreFolder: (folderPath: string, recursive: boolean) => void;
  onOpenStoreFolder: (path: string) => void;
  onMoveSharedProject: (project: SharedProject, targetPath: string) => void;
  onMoveSharedProjectToNewFolder: (project: SharedProject, name: string) => void;
  onSendProjectToServer: (projectId: string) => void;
  onTakeSharedProjectIntoBrowser: (project: SharedProject) => void;
  sharedProjectsEnabled: boolean;
  sharedProjectsLoading: boolean;
  sharedSearch: SharedSearchResult | null;
  sharedSearchLoading: boolean;
  sortMode: string;
  viewMode: ViewMode;
  onCreate: () => void;
  onDeleteProject: (projectId: string) => void;
  onDeleteProjects: (projectIds: string[]) => void;
  onDeleteSharedProject: (project: SharedProject) => void;
  onDeleteSharedProjects: (projects: SharedProject[]) => void;
  /** With `open`, the copy opens right away ("Open a copy", the original stays as it is). */
  onDuplicateProject: (projectId: string, open?: boolean) => void;
  /** Opens a design with only its current state, without the undo history (#1157). */
  onOpenProjectWithoutHistory: (projectId: string) => void;
  onDuplicateSharedProject: (project: SharedProject, open?: boolean) => void;
  onLoadSharedDescription: (project: SharedProject) => Promise<ServerDescription | null>;
  onSaveSharedDescription: (project: SharedProject, loaded: ServerDescription, text: string) => Promise<boolean>;
  projectDescriptions: ReadonlyMap<string, string>;
  /** Opens the window with a design's name and description (Discussion #2998). */
  onEditDesignDetails: (projectId: string) => void;
  /** That window is open: no card shows its description beside it. */
  designDetailsOpen: boolean;
  onImportFile: () => void;
  onBackupAll: () => void;
  onBackupProjects: (designIds: string[]) => void;
  onBackupFolder: (folderId: string) => void;
  onBackupAllServer: () => void;
  onSaveDesignList: () => void;
  onRestoreBackup: () => void;
  openingSharedKey?: string | null;
  newDesignsOnServer: boolean;
  newDesignsOnServerLocked: boolean;
  onNewDesignsOnServerChange: (on: boolean) => void;
  localOnlyProjects: number;
  onSendAllToServer: () => void;
  onSendFolderToServer: (folderId: string) => void;
  onOpenSharedProject: (project: SharedProject) => void;
  onOpenProject: (projectId: string) => void;
  onQueryChange: (value: string) => void;
  onRefreshSharedProjects: (path?: string) => void;
  /** Designs in the whole server store, for its tab; null until the server has answered. */
  sharedTotal: number | null;
  /** The server tab comes first when the server held more designs than the browser. */
  serverTabFirst: boolean;
  onSelectSection: (section: DashboardSection) => void;
  onSortModeChange: (value: string) => void;
  onViewModeChange: (value: ViewMode) => void;
  onWorkspace: () => void;
  /** The card picture of the design "Continue workplane" opens. */
  latestThumbnailUrl: string | null;
  /** Local designs whose newest state could not be stored and lives only in this tab. */
  unsavedDesignsById: Readonly<Record<string, UnsavedDesign>>;
  /** Server designs whose local working copy in this tab has an unsaved state. */
  unsavedSharedKeys: ReadonlySet<string>;
}) {
  const language = useLanguage();
  const brandLogoSrc = useBrandLogoSrc();
  // The settings window from the start page (Discussion #2450).
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Without a server there are only the browser's designs. When every new design must go to the server and this
  // browser holds none of its own, there are only the server's.
  const backupNote = useMemo(() => backupNoteState(localDesigns, lastFullBackup, designBackups), [localDesigns, lastFullBackup, designBackups]);
  const backupLevel = useMemo(
    () => backupUrgency({ state: backupNote, designCount: localDesigns.length, now: Date.now(), reminderDays: backupReminderDays }),
    [backupNote, localDesigns.length, backupReminderDays],
  );
  const backupMissing = useMemo(() => {
    if (backupNote.kind !== "changed") return "";
    const now = Date.now();
    const loud = backupLevel === "overdue" || backupLevel === "urgent";
    return backupMissingNames(backupNote.missing, loud ? (since) => daysBetween(since, now) === daysBetween(backupNote.since, now) : undefined);
  }, [backupNote, backupLevel]);
  // The folder is set but nothing went into it for a day although designs changed (Discussion #2376).
  const folderStale = useMemo(() => folderBackupStale({ lastFolderBackup, failed: folderBackupFailed, designs: localDesigns, now: Date.now() }), [lastFolderBackup, folderBackupFailed, localDesigns]);
  const backupFolderShown = backupFolderSupported() ? (backupFolder ?? "none") : "unsupported";
  const folderBackupWhen = lastFolderBackup === null ? "" : formatBackupTime(lastFolderBackup, language);
  const shieldStatus = localDesigns.length > 0 ? backupStatus({ folder: backupFolderShown, automaticWhen: folderBackupWhen, folderStale, held: folderBackupHeld, urgency: backupLevel, restoring: restoreRunning }) : null;
  const showBrowserTab = !sharedProjectsEnabled || !newDesignsOnServerLocked || localDesigns.length > 0;
  const activeSection: DashboardSection = !sharedProjectsEnabled ? "home" : showBrowserTab ? dashboardSection : "shared";
  const { update, isDismissed, dismiss: dismissUpdate } = useAppUpdate(LYL_CREATED_WITH_VERSION);
  // Known only in the browser, so the first render matches the server's.
  const [updateRunsLocally, setUpdateRunsLocally] = useState(false);
  useEffect(() => setUpdateRunsLocally(runsOnThisComputer()), []);
  const whatsNew = useWhatsNew(LYL_CREATED_WITH_VERSION);
  const announcements = useAnnouncements();
  const simpleMode = useSimpleMode();
  const [openProjectMenuId, setOpenProjectMenuId] = useState<string | null>(null);
  const [openSharedProjectMenuKey, setOpenSharedProjectMenuKey] = useState<string | null>(null);
  const [projectPendingDeleteId, setProjectPendingDeleteId] = useState<string | null>(null);
  const [projectPendingHistoryCutId, setProjectPendingHistoryCutId] = useState<string | null>(null);
  const [sharedProjectPendingDeleteKey, setSharedProjectPendingDeleteKey] = useState<string | null>(null);
  // A design of the server about to come into this browser (#1572): it leaves the server for everybody, so it asks first.
  const [sharedProjectPendingTake, setSharedProjectPendingTake] = useState<SharedProject | null>(null);
  // Choosing several designs to delete them together (#886): the keys of what is chosen (designSelection.ts).
  const [selecting, setSelecting] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [selectionDeletePending, setSelectionDeletePending] = useState(false);
  // Which project is being dragged, and which drop target it is hovering over.
  // The target is a store path, and "" is the store's own root - so null, not
  // the empty string, means "nothing under the pointer".
  const [draggedSharedKey, setDraggedSharedKey] = useState<string | null>(null);
  const [draggedStoreFolderPath, setDraggedStoreFolderPath] = useState<string | null>(null);
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dropFolderPath, setDropFolderPath] = useState<string | null>(null);
  // The description of a design on the server (Discussion #2278), once its file has been read, and the text in the box.
  // A design of this browser has its name and description in one window (DesignDetailsDialog, Discussion #2998).
  const [projectDescriptionDraft, setProjectDescriptionDraft] = useState("");
  const [sharedDescriptionEdit, setSharedDescriptionEdit] = useState<{ project: SharedProject; loaded: ServerDescription } | null>(null);
  const [sharedDescriptionSaving, setSharedDescriptionSaving] = useState(false);
  // One dialog for both jobs: a new folder and a folder being renamed differ
  // in their heading and their button, not in what has to be typed.
  const [folderDialog, setFolderDialog] = useState<{ mode: "create" } | { mode: "rename"; path: string; current: string } | null>(null);
  const [folderNameDraft, setFolderNameDraft] = useState("");
  const [openFolderMenuName, setOpenFolderMenuName] = useState<string | null>(null);
  const [folderPendingDeleteName, setFolderPendingDeleteName] = useState<string | null>(null);
  const [projectPendingMoveKey, setProjectPendingMoveKey] = useState<string | null>(null);
  const [folderPendingMovePath, setFolderPendingMovePath] = useState<string | null>(null);
  // The folders of this browser (#496): their dialog, menu, deletion, moving and dragging.
  const [localFolderDialog, setLocalFolderDialog] = useState<{ mode: "create" } | { mode: "rename"; id: string; current: string } | null>(null);
  const [localFolderNameDraft, setLocalFolderNameDraft] = useState("");
  const [openLocalFolderMenuId, setOpenLocalFolderMenuId] = useState<string | null>(null);
  const [openFavoriteMenuKey, setOpenFavoriteMenuKey] = useState<string | null>(null);
  // A card menu at the foot of the window opens upwards, so Delete is not hidden under the taskbar (Discussion #2318).
  const [cardMenuOpensUp, setCardMenuOpensUp] = useState(false);
  useLayoutEffect(() => {
    const menu = document.querySelector<HTMLElement>(".project-card-menu");
    const card = menu?.offsetParent;
    const view = menu && cardMenuView(menu);
    if (!menu || !card || !view) return;
    const cardTop = card.getBoundingClientRect().top - view.top;
    setCardMenuOpensUp(cardMenuShouldOpenUp(cardTop, menu.offsetHeight, view.bottom - view.top, view.scroller ? view.scroller.scrollTop : window.scrollY));
  }, [openProjectMenuId, openSharedProjectMenuKey, openFolderMenuName, openLocalFolderMenuId, openFavoriteMenuKey]);
  // What still stands out of the view, under the title bar or below, is scrolled into it.
  useLayoutEffect(() => {
    const menu = document.querySelector<HTMLElement>(".project-card-menu");
    const view = menu && cardMenuView(menu);
    if (!menu || !view) return;
    const rect = menu.getBoundingClientRect();
    const shift = rect.top < view.top + 8 ? rect.top - view.top - 8 : rect.bottom > view.bottom - 8 ? Math.min(rect.bottom - view.bottom + 8, rect.top - view.top - 8) : 0;
    if (shift === 0) return;
    if (view.scroller) view.scroller.scrollTop += shift;
    else window.scrollBy(0, shift);
  }, [cardMenuOpensUp, openProjectMenuId, openSharedProjectMenuKey, openFolderMenuName, openLocalFolderMenuId, openFavoriteMenuKey]);
  const cardMenuClass = cardMenuOpensUp ? "project-card-menu opens-up" : "project-card-menu";
  // The second click of a double click on a folder is not meant for what that folder shows (Discussion #2915).
  const folderChangedAtRef = useRef(Number.NEGATIVE_INFINITY);
  const searching = query.trim() !== "";
  const prevFolderViewRef = useRef({ openFolderId, sharedPath, searching });
  useLayoutEffect(() => {
    const prev = prevFolderViewRef.current;
    const next = { openFolderId, sharedPath, searching };
    prevFolderViewRef.current = next;
    if (didFolderViewChange(prev, next)) folderChangedAtRef.current = performance.now();
  }, [openFolderId, sharedPath, searching]);
  const anyCardMenuOpen = Boolean(openProjectMenuId || openSharedProjectMenuKey || openFolderMenuName || openLocalFolderMenuId || openFavoriteMenuKey);
  useEffect(() => {
    if (!anyCardMenuOpen) return;
    const closeAllMenus = () => {
      setOpenProjectMenuId(null);
      setOpenSharedProjectMenuKey(null);
      setOpenFolderMenuName(null);
      setOpenLocalFolderMenuId(null);
      setOpenFavoriteMenuKey(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest(".project-card-menu, .project-menu-trigger")) return;
      closeAllMenus();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || modalHoldsKeys()) return;
      if (event.key === "Escape") {
        if (escapeWasHandled(event)) return;
        event.preventDefault();
        markEscapeHandled(event);
        const menu = document.querySelector<HTMLElement>(".project-card-menu");
        const trigger = menu?.closest(".project-card")?.querySelector<HTMLButtonElement>(".project-menu-trigger");
        const returnFocus = Boolean(menu && document.activeElement && menu.contains(document.activeElement));
        closeAllMenus();
        if (returnFocus) trigger?.focus({ preventScroll: true });
        return;
      }
      if (event.target instanceof Element && event.target.closest(".project-card-menu, .project-menu-trigger")) {
        const menu = event.target.closest(".project-card")?.querySelector<HTMLElement>(".project-card-menu") ?? null;
        if (moveMenuFocus(menu, event)) event.stopPropagation();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [anyCardMenuOpen]);
  const [localFolderPendingDeleteId, setLocalFolderPendingDeleteId] = useState<string | null>(null);
  const [designPendingMoveId, setDesignPendingMoveId] = useState<string | null>(null);
  /** The move dialog is open for the designs chosen in the list (Discussion #2562). */
  const [selectionMoveOpen, setSelectionMoveOpen] = useState(false);
  const [draggedFolderId, setDraggedFolderId] = useState<string | null>(null);
  // The folder a design or folder is dragged over; "" is the top level, null nothing.
  const [localDropTarget, setLocalDropTarget] = useState<string | null>(null);
  // Solange etwas im Suchfeld steht, tritt die Trefferliste an die Stelle der
  // Ordneransicht. Sie kommt vom Server und umfasst den ganzen Speicher, nicht
  // nur den Ordner, der gerade offen steht.
  const searchTerm = query.trim();
  const searchResults = sharedProjectsEnabled && searchTerm ? sharedSearch : null;
  const searchHits = searchResults ? searchResults.projects.length + searchResults.folders.length : 0;
  const shownSharedProjects = useMemo(
    () => (searchResults ? sortDesigns(searchResults.projects, sortMode) : sharedProjects),
    [searchResults, sharedProjects, sortMode, language],
  );
  const localCardBatch = useIncrementalCardCount(projects.length, `local|${openFolderId ?? ""}|${sortMode}|${query}`);
  const sharedCardBatch = useIncrementalCardCount(shownSharedProjects.length, `shared|${sharedPath}|${sortMode}|${query}`);
  const renderedProjects = localCardBatch.hasMore ? projects.slice(0, localCardBatch.visibleCount) : projects;
  const renderedSharedProjects = sharedCardBatch.hasMore ? shownSharedProjects.slice(0, sharedCardBatch.visibleCount) : shownSharedProjects;
  // The store's own folder for custom shapes, at its top level: drawn apart, and always first.
  const isShapesFolder = (folder: SharedFolder) => folder.name === CUSTOM_SHAPES_FOLDER && !(folder.path ?? sharedPath);
  const isStudentsFolder = (folder: SharedFolder) => joinStorePath(folder.path ?? sharedPath, folder.name) === STUDENTS_STORE_FOLDER;
  const shownSharedFolders = sortSharedFolders(
    searchResults ? searchResults.folders : sharedFolders,
    sortMode,
    (folder) => (isShapesFolder(folder) ? 0 : isStudentsFolder(folder) ? 1 : 2),
  );

  /**
   * Einem Treffer in seinen Ordner folgen.
   *
   * Dazu gehoert, das Suchfeld zu leeren: Sonst bliebe die Trefferliste
   * stehen, waehrend der Ordner darunter still wechselt - der Klick saehe
   * wirkungslos aus.
   */
  const openFolderFromSearch = (folderPath: string) => {
    onQueryChange("");
    onOpenStoreFolder(folderPath);
  };
  const favoriteBrowserProjects = useMemo(
    () => sortDesigns(localDesigns.filter((project) => isBrowserFavorite(designFavorites, project.id)), sortMode),
    [localDesigns, designFavorites, sortMode, language],
  );
  const favoriteSharedProjects = useMemo(
    () => sortDesigns(designFavorites.server.map((entry): SharedProject => ({ ...entry })), sortMode),
    [designFavorites.server, sortMode, language],
  );
  const projectPendingDelete = localDesigns.find((project) => project.id === projectPendingDeleteId) ?? null;
  const projectPendingHistoryCut = localDesigns.find((project) => project.id === projectPendingHistoryCutId) ?? null;
  const sharedProjectPendingDelete = shownSharedProjects.find((project) => sharedProjectKey(project) === sharedProjectPendingDeleteKey)
    ?? favoriteSharedProjects.find((project) => sharedProjectKey(project) === sharedProjectPendingDeleteKey)
    ?? null;

  // What can be chosen is what the open list shows: the designs of this browser, or those of the server folder.
  // In the students' folder a teacher only reads (Discussion #2536): nothing there is moved, renamed or chosen.
  const studentsHere = activeSection === "shared" && inStudentsFolder(sharedPath) && !searchResults;
  const selectableKeys = studentsHere ? [] : activeSection === "shared"
    ? shownSharedProjects.map((project) => serverDesignKey(sharedProjectKey(project)))
    : projects.map((project) => localDesignKey(project.id));
  const selectableSignature = selectableKeys.join("\n");
  const selectedLocal = projects.filter((project) => selectedKeys.has(localDesignKey(project.id)));
  const selectedShared = shownSharedProjects.filter((project) => selectedKeys.has(serverDesignKey(sharedProjectKey(project))));
  const selectedCount = activeSection === "shared" ? selectedShared.length : selectedLocal.length;
  const toggleSelected = (key: string) => setSelectedKeys((current) => toggleDesignSelection(current, key));
  const endSelecting = () => {
    setSelecting(false);
    setSelectedKeys(new Set());
    setSelectionDeletePending(false);
    setSelectionMoveOpen(false);
  };
  const startSelecting = () => {
    setOpenProjectMenuId(null);
    setOpenSharedProjectMenuKey(null);
    setOpenFavoriteMenuKey(null);
    setSelecting(true);
  };
  const confirmSelectionDelete = () => {
    if (activeSection === "shared") onDeleteSharedProjects(selectedShared);
    else onDeleteProjects(selectedLocal.map((project) => project.id));
    endSelecting();
  };

  // A design that was deleted, moved away or filtered out leaves the selection; a change of list ends it.
  useEffect(() => {
    const shown = selectableSignature ? selectableSignature.split("\n") : [];
    setSelectedKeys((current) => (selectionHasStale(current, shown) ? keepShownSelection(current, shown) : current));
  }, [selectableSignature]);
  useEffect(() => {
    setSelecting(false);
    setSelectedKeys(new Set());
    setSelectionDeletePending(false);
    setSelectionMoveOpen(false);
  }, [activeSection, openFolderId, sharedPath]);
  useEffect(() => {
    if (!selecting || selectionDeletePending || selectionMoveOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || escapeWasHandled(event)) return;
      // An Escape that closed a dialog or a menu opened while selecting (a new folder, a card's menu) leaves the selection
      // as it is: the dialog's own handler closed it on the way here (Antigravity, round 21). The target stays inside the
      // dialog even when the dialog is already gone from the page.
      if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="menu"], [aria-modal="true"]')) return;
      endSelecting();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting, selectionDeletePending, selectionMoveOpen]);

  // The chosen designs went away while the move dialog was open (another tab): it must not come back with the next click.
  useEffect(() => {
    if (selectionMoveOpen && selectedLocal.length === 0) setSelectionMoveOpen(false);
  }, [selectionMoveOpen, selectedLocal.length]);

  const selectionBar = selecting ? (
    <div className="dashboard-select-bar" role="toolbar" aria-label={t("dashboard.select")}>
      <strong role="status">{t("dashboard.selectedCount", { count: selectedCount })}</strong>
      <button type="button" onClick={() => setSelectedKeys(new Set(selectableKeys))}>{t("dashboard.selectAll")}</button>
      <button type="button" disabled={selectedCount === 0} onClick={() => setSelectedKeys(new Set())}>{t("dashboard.selectNone")}</button>
      {activeSection === "shared" ? null : (
        <button type="button" disabled={selectedCount === 0} onClick={() => setSelectionMoveOpen(true)}>{t("shared.moveTo")}</button>
      )}
      {activeSection === "shared" ? null : (
        <button
          type="button"
          disabled={selectedCount === 0}
          title={t("dashboard.backupSelectedTitle")}
          onClick={() => onBackupProjects(selectedLocal.map((project) => project.id))}
        >
          {t("dashboard.backupSelected")}
        </button>
      )}
      <button className="delete" type="button" disabled={selectedCount === 0} onClick={() => setSelectionDeletePending(true)}>{t("common.delete")}</button>
      <button type="button" onClick={endSelecting}>{t("dashboard.selectDone")}</button>
    </div>
  ) : null;

  useEffect(() => {
    if (!projectPendingDeleteId) return;
    if (localDesigns.some((project) => project.id === projectPendingDeleteId)) return;
    setProjectPendingDeleteId(null);
  }, [projectPendingDeleteId, localDesigns]);

  useEffect(() => {
    if (!sharedProjectPendingDeleteKey) return;
    if (shownSharedProjects.some((project) => sharedProjectKey(project) === sharedProjectPendingDeleteKey)
      || favoriteSharedProjects.some((project) => sharedProjectKey(project) === sharedProjectPendingDeleteKey)) return;
    setSharedProjectPendingDeleteKey(null);
  }, [sharedProjectPendingDeleteKey, shownSharedProjects, favoriteSharedProjects]);

  const confirmOpenWithoutHistory = () => {
    if (!projectPendingHistoryCut) return;
    onOpenProjectWithoutHistory(projectPendingHistoryCut.id);
    setProjectPendingHistoryCutId(null);
  };

  const confirmProjectDelete = () => {
    if (!projectPendingDelete) return;
    onDeleteProject(projectPendingDelete.id);
    setProjectPendingDeleteId(null);
  };

  const confirmSharedProjectTake = () => {
    if (!sharedProjectPendingTake) return;
    onTakeSharedProjectIntoBrowser(sharedProjectPendingTake);
    setSharedProjectPendingTake(null);
  };

  const confirmSharedProjectDelete = () => {
    if (!sharedProjectPendingDelete) return;
    onDeleteSharedProject(sharedProjectPendingDelete);
    setSharedProjectPendingDeleteKey(null);
  };

  const descriptionSeqRef = useRef(0);
  useEffect(() => () => {
    descriptionSeqRef.current += 1;
  }, []);

  const startSharedDescription = async (project: SharedProject) => {
    const seq = ++descriptionSeqRef.current;
    setOpenSharedProjectMenuKey(null);
    setOpenFavoriteMenuKey(null);
    const loaded = await onLoadSharedDescription(project);
    if (!loaded || descriptionSeqRef.current !== seq) return;
    setProjectDescriptionDraft(loaded.description);
    setSharedDescriptionEdit({ project, loaded });
  };

  const closeProjectDescription = () => {
    descriptionSeqRef.current += 1;
    setSharedDescriptionSaving(false);
    setSharedDescriptionEdit(null);
    setProjectDescriptionDraft("");
  };

  const confirmProjectDescription = () => {
    if (!sharedDescriptionEdit || sharedDescriptionSaving) return;
    const seq = descriptionSeqRef.current;
    setSharedDescriptionSaving(true);
    void onSaveSharedDescription(sharedDescriptionEdit.project, sharedDescriptionEdit.loaded, projectDescriptionDraft)
      .then((saved) => { if (saved && descriptionSeqRef.current === seq) closeProjectDescription(); })
      .finally(() => { if (descriptionSeqRef.current === seq) setSharedDescriptionSaving(false); });
  };

  const startDesignDetails = (project: DashboardProject) => {
    // A server design's description still being read does not open over this window.
    descriptionSeqRef.current += 1;
    setOpenProjectMenuId(null);
    setOpenFavoriteMenuKey(null);
    onEditDesignDetails(project.id);
  };

  // Folder cards and the steps of the trail are the same kind of target: they
  // only stand for different folders, so they share one set of handlers.
  const storeDropTarget = (targetPath: string) => {
    // Nothing is dropped into the students' folder a teacher reads (Discussion #2536).
    if (inStudentsFolder(targetPath)) return {};
    const accepts = () => {
      if (draggedSharedKey) return true;
      if (!draggedStoreFolderPath) return false;
      return storeFolderMoveProblem(draggedStoreFolderPath, targetPath) === null;
    };
    return {
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (!accepts()) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setDropFolderPath(targetPath);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        if (!dragLeftForInside(event)) setDropFolderPath((current) => (current === targetPath ? null : current));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        // Files dropped here are for the page (#2971).
        if (!accepts()) return;
        event.preventDefault();
        const dragged = draggedSharedKey
          ? sharedProjects.find((project) => sharedProjectKey(project) === draggedSharedKey)
          : undefined;
        const draggedFolder = draggedStoreFolderPath;
        setDraggedSharedKey(null);
        setDraggedStoreFolderPath(null);
        setDropFolderPath(null);
        if (dragged) onMoveSharedProject(dragged, targetPath);
        else if (draggedFolder && storeFolderMoveProblem(draggedFolder, targetPath) === null) {
          onMoveStoreFolder(draggedFolder, targetPath);
        }
      },
    };
  };

  // A folder keeps its own name while it is being renamed, so that name is not
  // one of the names that are taken.
  const folderNames = sharedFolders
    .map((folder) => folder.name)
    .filter((name) => !(folderDialog?.mode === "rename" && name === folderDialog.current));
  const folderProblem = folderDialog ? storeFolderNameProblem(folderNameDraft, folderNames) : null;
  const folderProblemMessage = folderProblem === "start"
    ? t("shared.folderNameBadStart")
    : folderProblem === "chars"
      ? t("shared.folderNameBadChars")
      : folderProblem === "reserved"
        ? t("error.folderNameNotAllowed")
        : folderProblem === "taken"
          ? t("shared.folderNameTaken")
          : "";

  const projectPendingMove = sharedProjects.find((project) => sharedProjectKey(project) === projectPendingMoveKey)
    ?? favoriteSharedProjects.find((project) => sharedProjectKey(project) === projectPendingMoveKey)
    ?? null;
  // The students' folder takes nothing (Discussion #2536), so it is no place to move a design to.
  const moveTargetFolders = sharedFolders.filter((folder) => !inStudentsFolder(joinStorePath(sharedPath, folder.name)))
    .sort((a, b) => compareNames(a.name, b.name));
  const folderPendingDelete = sharedFolders.find((folder) => folder.name === folderPendingDeleteName) ?? null;
  const folderPendingDeleteProjects = folderPendingDelete?.projects ?? 0;
  const folderPendingDeleteFolders = folderPendingDelete?.folders ?? 0;

  const closeFolderDialog = () => {
    setFolderDialog(null);
    setFolderNameDraft("");
  };

  const confirmFolderDialog = () => {
    if (!folderDialog || folderProblem) return;
    const name = folderNameDraft.trim();
    if (folderDialog.mode === "create") onCreateStoreFolder(name);
    // Confirming an unchanged name is the same as closing the dialog.
    else if (name !== folderDialog.current) onRenameStoreFolder(folderDialog.path, name);
    closeFolderDialog();
  };

  const localSearch = query.trim().length > 0;
  // A search shows designs of every folder and not the one that was open, so a folder made from it goes to the top.
  const moveFolderParentId = localSearch ? null : openFolderId;
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const openTrail = folderTrail(designFolders, openFolderId);
  const openParentId = openTrail.length ? openTrail[openTrail.length - 1].parentId : null;
  const folderName = (folderId: string | null) => designFolders.find((folder) => folder.id === folderId)?.name ?? "";
  const folderProblemText = (problem: ReturnType<typeof storeFolderNameProblem>) => (problem === "start"
    ? t("shared.folderNameBadStart")
    : problem === "chars"
      ? t("shared.folderNameBadChars")
      : problem === "reserved"
        ? t("error.folderNameNotAllowed")
        : problem === "taken"
          ? t("shared.folderNameTaken")
          : "");
  const localFolderProblem = localFolderDialog
    ? designFolderNameProblem(
      designFolders,
      localFolderNameDraft,
      localFolderDialog.mode === "create" ? openFolderId : designFolders.find((folder) => folder.id === localFolderDialog.id)?.parentId ?? null,
      localFolderDialog.mode === "rename" ? localFolderDialog.id : undefined,
    )
    : null;
  const localFolderProblemMessage = folderProblemText(localFolderProblem);
  const localFolderPendingDelete = designFolders.find((folder) => folder.id === localFolderPendingDeleteId) ?? null;
  const designSingleMove = localDesigns.find((project) => project.id === designPendingMoveId) ?? null;
  // The move dialog serves one design (its card's menu) or the designs chosen in the list (Discussion #2562).
  const designsToMove = designSingleMove ? [designSingleMove] : selectionMoveOpen && selecting && activeSection !== "shared" ? selectedLocal : [];
  const designPendingMove = designsToMove.length > 0 ? designsToMove : null;
  const closeDesignMove = () => {
    setDesignPendingMoveId(null);
    setSelectionMoveOpen(false);
  };
  // Every folder once, each under the folder it is in, for the move dialog.
  const folderTree = (() => {
    const rows: { folder: DesignFolder; depth: number }[] = [];
    const walk = (parentId: string | null, depth: number) => {
      childFolders(designFolders, parentId).forEach((folder) => {
        rows.push({ folder, depth });
        walk(folder.id, depth + 1);
      });
    };
    walk(null, 0);
    return rows;
  })();

  const closeLocalFolderDialog = () => {
    setLocalFolderDialog(null);
    setLocalFolderNameDraft("");
  };
  const confirmLocalFolderDialog = () => {
    if (!localFolderDialog || localFolderProblem) return;
    const name = localFolderNameDraft.trim();
    if (localFolderDialog.mode === "create") onCreateFolder(name);
    else if (name !== localFolderDialog.current) onRenameFolder(localFolderDialog.id, name);
    closeLocalFolderDialog();
  };
  const clearLocalDrag = () => {
    setDraggedProjectId(null);
    setDraggedFolderId(null);
    setLocalDropTarget(null);
    setDropFolderPath(null);
  };
  // A folder card, the way back and the steps of the trail all take a dropped design or folder.
  const localDropTargetProps = (targetId: string | null) => {
    const key = targetId ?? "";
    const accepts = () => {
      if (draggedProjectId) return true;
      if (!draggedFolderId || draggedFolderId === targetId) return false;
      return !(targetId && folderAndDescendants(designFolders, draggedFolderId).has(targetId));
    };
    return {
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (!accepts()) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setLocalDropTarget(key);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        if (!dragLeftForInside(event)) setLocalDropTarget((current) => (current === key ? null : current));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        // Files dropped here are for the page (#2971).
        if (!accepts()) return;
        event.preventDefault();
        const projectId = draggedProjectId;
        const folderId = draggedFolderId;
        clearLocalDrag();
        if (projectId) onMoveDesign(projectId, targetId);
        else if (folderId) onMoveFolder(folderId, targetId);
      },
    };
  };

  const closeAllCardMenus = () => {
    setOpenProjectMenuId(null);
    setOpenSharedProjectMenuKey(null);
    setOpenFolderMenuName(null);
    setOpenLocalFolderMenuId(null);
    setOpenFavoriteMenuKey(null);
  };

  // A design of the server can come back into this browser (#1572), unless the server wants every design kept there.
  const canTakeIntoBrowser = sharedProjectsEnabled && !newDesignsOnServerLocked;

  const renderSharedCardMenu = (project: SharedProject, closeMenu: () => void, allowMove: boolean) => {
    const key = sharedProjectKey(project);
    const studentDesign = inStudentsFolder(project.path);
    const favorited = isServerFavorite(designFavorites, project);
    return (
      <>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            closeMenu();
            onToggleServerFavorite(project);
          }}
        >
          <Star size={16} fill={favorited ? "currentColor" : "none"} />
          <span>{t(favorited ? "favorites.remove" : "favorites.add")}</span>
        </button>
        {studentDesign ? null : (
          <>
            {allowMove ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  setProjectPendingMoveKey(key);
                }}
              >
                <FolderInput size={16} />
                <span>{t("shared.moveTo")}</span>
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeMenu();
                onDuplicateSharedProject(project);
              }}
            >
              <Copy size={16} />
              <span>{t("common.duplicate")}</span>
            </button>
            {/\.lyl$/i.test(project.fileName) ? (
              <button type="button" role="menuitem" title={t("dashboard.descriptionTitle")} onClick={() => void startSharedDescription(project)}>
                <FileText size={16} />
                <span>{t("dashboard.description")}</span>
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              title={t("dashboard.openCopyTitle")}
              onClick={() => {
                closeMenu();
                onDuplicateSharedProject(project, true);
              }}
            >
              <CopyPlus size={16} />
              <span>{t("dashboard.openCopy")}</span>
            </button>
            {canTakeIntoBrowser ? (
              <button
                type="button"
                role="menuitem"
                title={t("dashboard.takeIntoBrowserTitle")}
                onClick={() => {
                  closeMenu();
                  setSharedProjectPendingTake(project);
                }}
              >
                <MonitorDown size={16} />
                <span>{t("dashboard.takeIntoBrowser")}</span>
              </button>
            ) : null}
            <button
              className="delete"
              type="button"
              role="menuitem"
              onClick={() => {
                closeMenu();
                setSharedProjectPendingDeleteKey(key);
              }}
            >
              <Trash2 size={16} />
              <span>{t("common.delete")}</span>
            </button>
          </>
        )}
      </>
    );
  };

  const renderLocalCardMenu = (project: DashboardProject, closeMenu: () => void) => {
    const favorited = isBrowserFavorite(designFavorites, project.id);
    return (
      <>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            closeMenu();
            onToggleBrowserFavorite(project.id);
          }}
        >
          <Star size={16} fill={favorited ? "currentColor" : "none"} />
          <span>{t(favorited ? "favorites.remove" : "favorites.add")}</span>
        </button>
        <button type="button" role="menuitem" onClick={() => startDesignDetails(project)}>
          <Pencil size={16} />
          <span>{t("dashboard.nameAndDescription")}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            closeMenu();
            onDuplicateProject(project.id);
          }}
        >
          <Copy size={16} />
          <span>{t("common.duplicate")}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          title={t("dashboard.openCopyTitle")}
          onClick={() => {
            closeMenu();
            onDuplicateProject(project.id, true);
          }}
        >
          <CopyPlus size={16} />
          <span>{t("dashboard.openCopy")}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          title={t("dashboard.openWithoutHistoryTitle")}
          onClick={() => {
            closeMenu();
            setProjectPendingHistoryCutId(project.id);
          }}
        >
          <ToolbarHistoryIcon width={16} height={16} />
          <span>{t("dashboard.openWithoutHistory")}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          title={t("backups.openTitle")}
          onClick={() => {
            closeMenu();
            onShowBackups({ projectId: project.id, fileHandle: linkedLylFile(project.id), name: project.name });
          }}
        >
          <History size={16} />
          <span>{t("backups.title")}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            closeMenu();
            setDesignPendingMoveId(project.id);
          }}
        >
          <FolderInput size={16} />
          <span>{t("shared.moveTo")}</span>
        </button>
        {sharedProjectsEnabled ? (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeMenu();
              onSendProjectToServer(project.id);
            }}
          >
            <Server size={16} />
            <span>{t("dashboard.sendToServer")}</span>
          </button>
        ) : null}
        <button
          className="delete"
          type="button"
          role="menuitem"
          onClick={() => {
            closeMenu();
            setProjectPendingDeleteId(project.id);
          }}
        >
          <Trash2 size={16} />
          <span>{t("common.delete")}</span>
        </button>
      </>
    );
  };

  const showServerFavorites = shouldShowFavoritesSection({
    count: favoriteSharedProjects.length,
    inFolder: Boolean(sharedPath),
    searching: Boolean(searchResults || searchTerm),
    selecting,
  });
  const showBrowserFavorites = shouldShowFavoritesSection({
    count: favoriteBrowserProjects.length,
    inFolder: Boolean(openFolderId),
    searching: localSearch,
    selecting,
  });

  const favoriteServerItems: FavoriteDesignCardItem[] = showServerFavorites
    ? favoriteSharedProjects.map((project, index) => {
      const key = sharedProjectKey(project);
      const menuKey = `fav-shared:${key}`;
      const isOpening = openingSharedKey === key;
      const studentDesign = inStudentsFolder(project.path);
      return {
        key: menuKey,
        name: project.name,
        shared: true,
        unsaved: unsavedSharedKeys.has(key),
        opening: isOpening,
        disabled: Boolean(openingSharedKey),
        description: project.description,
        title: project.description ? (studentDesign ? t("shared.studentDesignHint") : undefined) : cardTooltip(project.name, studentDesign ? t("shared.studentDesignHint") : undefined),
        preview: <ProjectPreview accent={PROJECT_ACCENTS[index % PROJECT_ACCENTS.length]} thumbnailUrl={project.thumbnailUrl} loading={isOpening} />,
        meta: isOpening ? (
          <span className="project-card-meta-loading">
            <LoaderCircle size={13} className="project-preview-spinner" />
            <span>{t("notice.openingShared", { name: project.name })}</span>
          </span>
        ) : (
          <>
            {project.description ? (
              <span className="project-card-description-mark" aria-hidden="true"><FileText size={12} /></span>
            ) : null}
            {`${formatUpdated(project.updatedAt, language)} - ${formatFileSize(project.size)}`}
          </>
        ),
        popover: project.description ? (
          <DesignDescriptionPopover
            name={project.name}
            text={project.description}
            disabled={openFavoriteMenuKey === menuKey || sharedDescriptionEdit !== null || isOpening}
          />
        ) : undefined,
        optionsLabel: t("shared.optionsFor", { name: project.name }),
        optionsTitle: t("shared.options"),
        menuLabel: t("shared.menuFor", { name: project.name }),
        menuOpen: openFavoriteMenuKey === menuKey,
        onOpen: () => {
          if (openingSharedKey) return;
          onOpenSharedProject(project);
        },
        onToggleMenu: () => {
          setOpenProjectMenuId(null);
          setOpenSharedProjectMenuKey(null);
          setOpenFolderMenuName(null);
          setOpenLocalFolderMenuId(null);
          setOpenFavoriteMenuKey((current) => (current === menuKey ? null : menuKey));
        },
        onContextMenu: (event) => {
          event.preventDefault();
          closeAllCardMenus();
          setOpenFavoriteMenuKey(menuKey);
        },
        menu: renderSharedCardMenu(project, () => setOpenFavoriteMenuKey(null), true),
      };
    })
    : [];

  const favoriteBrowserItems: FavoriteDesignCardItem[] = showBrowserFavorites
    ? favoriteBrowserProjects.map((project) => {
      const menuKey = `fav-local:${project.id}`;
      const description = projectDescriptions.get(project.id);
      return {
        key: menuKey,
        name: project.name,
        unsaved: project.id in unsavedDesignsById,
        description: description || undefined,
        title: description ? undefined : cardTooltip(project.name),
        preview: <ProjectPreview accent={project.accent} thumbnailUrl={project.thumbnailUrl} />,
        meta: (
          <>
            {description ? (
              <span className="project-card-description-mark" aria-hidden="true"><FileText size={12} /></span>
            ) : null}
            {formatUpdated(project.updatedAt, language)} - {tPlural(project.shapes, "dashboard.shapeCountOne", "dashboard.shapeCount")}
          </>
        ),
        popover: description ? (
          <DesignDescriptionPopover
            name={project.name}
            text={description}
            disabled={openFavoriteMenuKey === menuKey || designDetailsOpen}
          />
        ) : undefined,
        optionsLabel: t("dashboard.projectOptionsFor", { name: project.name }),
        optionsTitle: t("dashboard.projectOptions"),
        menuLabel: t("dashboard.optionsFor", { name: project.name }),
        menuOpen: openFavoriteMenuKey === menuKey,
        onOpen: () => onOpenProject(project.id),
        onToggleMenu: () => {
          setOpenProjectMenuId(null);
          setOpenSharedProjectMenuKey(null);
          setOpenFolderMenuName(null);
          setOpenLocalFolderMenuId(null);
          setOpenFavoriteMenuKey((current) => (current === menuKey ? null : menuKey));
        },
        onContextMenu: (event) => {
          event.preventDefault();
          closeAllCardMenus();
          setOpenFavoriteMenuKey(menuKey);
        },
        menu: renderLocalCardMenu(project, () => setOpenFavoriteMenuKey(null)),
      };
    })
    : [];

  const welcome = useWelcomeHidden();
  // Brought back from the footer: open, and scrolled into view.
  const [welcomeReopened, setWelcomeReopened] = useState(false);
  const showWelcome = () => {
    welcome.show();
    setWelcomeReopened(true);
    window.requestAnimationFrame(() => scrollIntoViewSmooth(document.getElementById("welcome"), { block: "start" }));
  };

  // The counts are of the whole place, or of what the search found there.
  const browserCount = localSearch ? projects.length : localDesigns.length;
  const serverCount = searchResults ? searchResults.projects.length : sharedTotal ?? sharedProjects.length;
  const browserTab: DesignTab<DashboardSection> = {
    id: "home",
    label: t("dashboard.tabBrowser", { count: browserCount }),
    count: browserCount,
    // A design of the server dropped on the browser's tab comes into this browser. ":" is not allowed in a folder's name.
    dropTarget: dropFolderPath === ":browser",
    dropProps: {
      onDragOver: (event) => {
        if (!draggedSharedKey || !canTakeIntoBrowser) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setDropFolderPath(":browser");
      },
      onDragLeave: (event) => {
        if (!dragLeftForInside(event)) setDropFolderPath((current) => (current === ":browser" ? null : current));
      },
      onDrop: (event) => {
        if (!draggedSharedKey || !canTakeIntoBrowser) return;
        event.preventDefault();
        const dragged = sharedProjects.find((project) => sharedProjectKey(project) === draggedSharedKey);
        setDraggedSharedKey(null);
        setDropFolderPath(null);
        if (dragged) setSharedProjectPendingTake(dragged);
      },
    },
  };
  const serverTab: DesignTab<DashboardSection> = {
    id: "shared",
    label: t("dashboard.tabServer", { count: serverCount }),
    count: serverCount,
    // A design or a folder of this browser dropped on the server's tab goes onto the server, a folder with all in it (#1572).
    dropTarget: dropFolderPath === "server",
    dropProps: {
      onDragOver: (event) => {
        if (!draggedProjectId && !draggedFolderId) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setDropFolderPath("server");
      },
      onDragLeave: (event) => {
        if (!dragLeftForInside(event)) setDropFolderPath((current) => (current === "server" ? null : current));
      },
      onDrop: (event) => {
        if (!draggedProjectId && !draggedFolderId) return;
        event.preventDefault();
        const projectId = draggedProjectId;
        const folderId = draggedFolderId;
        clearLocalDrag();
        if (projectId) onSendProjectToServer(projectId);
        else if (folderId) onSendFolderToServer(folderId);
      },
    },
  };
  const designTabs = !sharedProjectsEnabled ? [browserTab] : !showBrowserTab ? [serverTab] : serverTabFirst ? [serverTab, browserTab] : [browserTab, serverTab];

  return (
    <main
      className="dashboard-shell"
      onClickCapture={(event) => {
        if (isFolderDoubleClickExemptTarget(event.target)) return;
        if (!isFolderDoubleClickTail(event.detail, performance.now(), folderChangedAtRef.current)) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <header className="dashboard-topbar">
        <a className="dashboard-brand" href="./" aria-label={t("brand.home")}>
          <img src={brandLogoSrc} alt="" />
          <span className="dashboard-brand-text">
            <span className="dashboard-brand-name">layerling<span className="brand-tld">.com</span></span>
            <span className="dashboard-tagline">{t("brand.tagline")}</span>
          </span>
        </a>
        <div className="dashboard-search">
          <Search size={18} strokeWidth={2.4} />
          <input
            ref={searchInputRef}
            value={query}
            onChange={(event) => onQueryChange(event.currentTarget.value)}
            onKeyDown={(event) => {
              // Escape empties the field (Discussion #2300); while an input method composes, it belongs to that.
              if (event.key !== "Escape" || !query || event.nativeEvent.isComposing) return;
              event.preventDefault();
              markEscapeHandled(event.nativeEvent);
              onQueryChange("");
            }}
            placeholder={t("dashboard.searchPlaceholder")}
            aria-label={t("dashboard.searchLabel")}
          />
          {query ? (
            <button
              className="dashboard-search-clear"
              type="button"
              aria-label={t("library.clearSearch")}
              title={t("library.clearSearch")}
              onClick={() => {
                onQueryChange("");
                searchInputRef.current?.focus();
              }}
            >
              <X size={16} strokeWidth={2.4} />
            </button>
          ) : null}
        </div>
        <div className="dashboard-topbar-actions">
          {/* The backup's state, quiet while all is well (Discussion #2376). */}
          <BackupStatusShield
            status={shieldStatus}
            when={folderBackupWhen}
            onProblem={() => {
              // The warning stands over this browser's designs: their tab first, then into view.
              if (activeSection === "shared") onSelectSection("home");
              window.setTimeout(() => scrollIntoViewSmooth(document.querySelector(".browser-backup-note"), { block: "center" }), 50);
            }}
          />
          {/* The settings without a design open (Discussion #2450): the default for new designs and this browser's own. */}
          <button
            type="button"
            className={`theme-switch-button dashboard-settings-button${settingsOpen ? " active" : ""}`}
            aria-label={t("dashboard.settings")}
            title={t("dashboard.settingsHint")}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={14} aria-hidden="true" />
            <span className="theme-switch-label">{t("dashboard.settings")}</span>
          </button>
          <ThemeSwitch />
          <LanguageSwitch />
        </div>
      </header>
      {settingsOpen ? <StartPageSettings onClose={() => setSettingsOpen(false)} /> : null}

      <div className="dashboard-layout">
        <section className={`dashboard-main${hasProjects ? " has-projects" : ""}`} aria-label={activeSection === "shared" ? t("shared.title") : t("dashboard.projects")}>
          {update && !isDismissed && !simpleMode ? (
            <aside
              className="dashboard-update-notice"
              role="status"
              aria-label={t("dashboard.updateAvailable", { version: shownVersion(update.latestVersion) })}
            >
              <div className="dashboard-update-notice-content">
                <Sparkles size={18} className="dashboard-update-icon" aria-hidden="true" />
                <span>
                  {t("dashboard.updateBannerText", { current: shownVersion(LYL_CREATED_WITH_VERSION), latest: shownVersion(update.latestVersion) })}
                  {/* A copy on this computer updates itself when started again: no zip from the release notes there. */}
                  {updateRunsLocally ? <> {t("dashboard.updateBannerLocal")}</> : null}
                </span>
                <a
                  href={updateRunsLocally ? guideHref(language, undefined, "faqOwnCopyUpdates") : update.releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="dashboard-update-link"
                >
                  {t(updateRunsLocally ? "dashboard.updateBannerLocalLink" : "dashboard.updateBannerLink")}
                </a>
              </div>
              <button
                type="button"
                className="dashboard-update-dismiss"
                onClick={dismissUpdate}
                aria-label={t("dashboard.updateDismiss")}
                title={t("dashboard.updateDismiss")}
              >
                <X size={16} />
              </button>
              <UpdatePreview update={update} currentVersion={LYL_CREATED_WITH_VERSION} />
            </aside>
          ) : null}
          {simpleMode ? null : announcements.extras.map((extra) => <AnnouncementCard key={extra.announcement.id} announcement={extra.announcement} dismissible={extra.dismissible} reveal={extra.reopened} onClose={extra.close} />)}
          {announcements.shown && !simpleMode ? <AnnouncementCard announcement={announcements.shown} dismissible={announcements.dismissible} reveal={announcements.reopened} onClose={announcements.close} /> : null}
          {welcome.hidden === false && !simpleMode ? (
            <DashboardWelcome open={(!hasProjects && !sharedTotal) || welcomeReopened} onHide={welcome.hide} />
          ) : null}
          {/* Order follows what someone actually does: start something new,
              pick up where they left off, open something that exists. The
              same three on both tabs: they do not depend on where designs live. */}
          <div className="dashboard-actions-band">
            <button className="dashboard-action-tile create" type="button" onClick={onCreate}>
              <span className="dashboard-action-icon">
                <Plus size={25} strokeWidth={2.8} />
              </span>
              <span>{t("dashboard.createDesign")}</span>
            </button>
            <button className="dashboard-action-tile" type="button" onClick={onWorkspace}>
              <span className="dashboard-action-icon">
                <Clock3 size={24} strokeWidth={2.4} />
              </span>
              <span>{t("dashboard.continueWorkplane")}</span>
              {latestThumbnailUrl ? <img className="dashboard-action-thumb" src={latestThumbnailUrl} alt="" /> : null}
            </button>
            <button className="dashboard-action-tile" type="button" onClick={onImportFile}>
              <span className="dashboard-action-icon">
                {/* The same picture as the import button in the editor. */}
                <ToolbarImportIcon width={30} height={30} />
              </span>
              <span>{t("dashboard.importGeometry")}</span>
            </button>
          </div>
          {dashboardNotice ? (
            <div className="dashboard-import-notice" role="status">
              {dashboardNotice}
              {dashboardNoticeAction ? null : <NoticeHelpLink message={dashboardNotice} />}
              {dashboardNoticeAction ? (
                <button className="dashboard-notice-action" type="button" onClick={() => onDashboardNoticeAction(dashboardNoticeAction.run)}>
                  {dashboardNoticeAction.label}
                </button>
              ) : null}
            </div>
          ) : null}
          {whatsNew.view && !simpleMode ? <WhatsNewCard view={whatsNew.view} current={LYL_CREATED_WITH_VERSION} onClose={whatsNew.dismiss} /> : null}
          {simpleMode ? null : <InstallAppHint />}
          {simpleMode ? null : <TabletHint />}
          <DesignTabs tabs={designTabs} active={activeSection} onSelect={onSelectSection}>
            {activeSection === "shared" ? (
              <button className="dashboard-select dashboard-backup-button" type="button" onClick={() => onRefreshSharedProjects()} disabled={sharedProjectsLoading}>
                <RefreshCw size={17} className={sharedProjectsLoading ? "spinning" : undefined} />
                <span>{t("shared.refresh")}</span>
              </button>
            ) : (
              <>
                {sharedProjectsEnabled ? (
                  <label className="dashboard-select dashboard-new-on-server" title={t(newDesignsOnServerLocked ? "dashboard.newOnServerLockedTitle" : "dashboard.newOnServerTitle")}>
                    <Server size={17} />
                    <input type="checkbox" checked={newDesignsOnServer} disabled={newDesignsOnServerLocked} onChange={(event) => onNewDesignsOnServerChange(event.currentTarget.checked)} />
                    <span>{t("dashboard.newOnServer")}</span>
                  </label>
                ) : null}
                {sharedProjectsEnabled && localOnlyProjects > 0 ? (
                  <button className="dashboard-select dashboard-backup-button" type="button" title={t("dashboard.sendAllToServerTitle")} onClick={onSendAllToServer}>
                    <FolderUp size={17} />
                    <span>{t("dashboard.sendAllToServer")}</span>
                  </button>
                ) : null}
              </>
            )}
            {/* From here on the same on both tabs. A new folder goes into the open one; while
                searching, the way back to the folder stands there instead. */}
            {localSearch ? (
              <button className="dashboard-select dashboard-backup-button" type="button" onClick={() => onQueryChange("")}>
                <X size={17} />
                <span>{t("shared.searchClear")}</span>
              </button>
            ) : studentsHere ? null : (
              <button
                className="dashboard-select dashboard-backup-button"
                type="button"
                title={t(activeSection === "shared" || newDesignsOnServer ? "dashboard.newFolderOnServerTitle" : "dashboard.newFolderTitle")}
                onClick={() => {
                  if (activeSection === "shared") {
                    setFolderNameDraft(suggestStoreFolderName(t("shared.newFolderSuggestion"), sharedFolders.map((folder) => folder.name)));
                    setFolderDialog({ mode: "create" });
                    return;
                  }
                  setLocalFolderNameDraft(suggestDesignFolderName(designFolders, t("shared.newFolderSuggestion"), openFolderId));
                  setLocalFolderDialog({ mode: "create" });
                }}
              >
                <FolderPlus size={17} />
                <span>{t("shared.newFolder")}</span>
              </button>
            )}
            {selectableKeys.length > 0 ? (
              <button
                className={`dashboard-select dashboard-backup-button${selecting ? " active" : ""}`}
                type="button"
                aria-pressed={selecting}
                title={t("dashboard.selectTitle")}
                onClick={() => (selecting ? endSelecting() : startSelecting())}
              >
                <CheckSquare size={17} />
                <span>{t("dashboard.select")}</span>
              </button>
            ) : null}
            <button
              className="dashboard-select dashboard-backup-button"
              type="button"
              title={t(activeSection === "shared" ? "dashboard.downloadAllServerTitle" : "dashboard.backupAllTitle")}
              onClick={activeSection === "shared" ? onBackupAllServer : onBackupAll}
            >
              <Archive size={17} />
              <span>{t("dashboard.backupAll")}</span>
            </button>
            {activeSection !== "shared" && localDesigns.length > 0 ? (
              <button className="dashboard-select dashboard-backup-button" type="button" title={t("dashboard.designListTitle")} onClick={onSaveDesignList}>
                <FileSpreadsheet size={17} />
                <span>{t("dashboard.designList")}</span>
              </button>
            ) : null}
            {/* Also there with no designs yet: a new computer is where a backup is restored. */}
            <button className="dashboard-select dashboard-backup-button" type="button" title={t("dashboard.restoreBackupTitle")} onClick={onRestoreBackup}>
              <ArchiveRestore size={17} />
              <span>{t("dashboard.restoreBackup")}</span>
            </button>
            <button className="dashboard-select dashboard-backup-button" type="button" title={t("backups.allTitle")} onClick={() => onShowBackups(null)}>
              <History size={17} />
              <span>{t("backups.title")}</span>
            </button>
            <label className="dashboard-select">
              <SlidersHorizontal size={17} />
              {/* Named on screen too (Forum, Lofo): a bare icon and the current value did not say this is where the list is sorted. */}
              <span>{t("dashboard.sortLabel")}</span>
              <select value={sortMode} onChange={(event) => onSortModeChange(event.currentTarget.value)} aria-label={t("dashboard.sortLabel")}>
                <option value="recent">{t("dashboard.sortRecent")}</option>
                <option value="created">{t("dashboard.sortCreated")}</option>
                <option value="name">{t("dashboard.sortName")}</option>
              </select>
            </label>
            <div className="dashboard-segmented" role="group" aria-label={t("dashboard.viewLabel")}>
              <button className={viewMode === "grid" ? "active" : ""} type="button" aria-label={t("dashboard.viewGrid")} aria-pressed={viewMode === "grid"} onClick={() => onViewModeChange("grid")}>
                <Grid3X3 size={17} />
              </button>
              <button className={viewMode === "list" ? "active" : ""} type="button" aria-label={t("dashboard.viewList")} aria-pressed={viewMode === "list"} onClick={() => onViewModeChange("list")}>
                <List size={18} />
              </button>
            </div>
          </DesignTabs>
          {activeSection === "shared" ? (
            <>
              <div className="design-tab-trail">
                {/* Beim Suchen sagt diese Zeile, was gefunden wurde; sonst
                    ist sie die Adresse: Jeder Schritt zurueck ist ein
                    Schritt, den man gehen kann, und der letzte nennt den
                    Ordner, in dem man steht. Ganz oben sagt das der Reiter. */}
                {searchResults && searchHits > 0 ? (
                  <p className="dashboard-section-subtitle store-search-line" role="status">
                    {tPlural(searchHits, "shared.searchCountOne", "shared.searchCountMany", { query: searchResults.query })}
                    {searchResults.truncated ? ` ${t("shared.searchTruncated")}` : ""}
                  </p>
                ) : searchResults || !sharedPath ? null : (
                <nav className="store-trail" aria-label={t("shared.trailLabel")}>
                  <button
                    type="button"
                    onClick={() => onOpenStoreFolder("")}
                    className={dropFolderPath === "" ? "drop-target" : undefined}
                    {...storeDropTarget("")}
                  >
                    {t("shared.trailRoot")}
                  </button>
                  {sharedPath.split("/").filter(Boolean).map((segment, index, all) => {
                    const upTo = all.slice(0, index + 1).join("/");
                    const here = index === all.length - 1;
                    return (
                      <Fragment key={upTo}>
                        <span className="store-trail-separator" aria-hidden="true">/</span>
                        <button
                          type="button"
                          onClick={() => onOpenStoreFolder(upTo)}
                          disabled={here}
                          className={dropFolderPath === upTo ? "drop-target" : undefined}
                          {...storeDropTarget(upTo)}
                        >
                          {upTo === STUDENTS_STORE_FOLDER ? t("shared.studentsFolder") : segment}
                        </button>
                      </Fragment>
                    );
                  })}
                </nav>
                )}
              </div>
              {studentsHere ? <p className="dashboard-section-subtitle" role="note">{t("shared.studentsReadOnly")}</p> : null}
              {selectionBar}
              {showServerFavorites ? (
                <FavoriteDesignsSection items={favoriteServerItems} viewMode={viewMode} cardMenuClass={cardMenuClass} />
              ) : null}
              {/* Inside a folder the grid is drawn even when there is nothing in
                  it, because the way back is one of its tiles. */}
              {shownSharedProjects.length > 0 || shownSharedFolders.length > 0 || (sharedPath && !searchResults) ? (
                <div className={viewMode === "grid" ? "project-grid" : "project-list"}>
                  {/* The way back, where the file managers have always put it:
                      first in the row, called after the two dots. It takes a
                      dropped project too, which is how one moves a project up
                      a level. */}
                  {sharedPath && !searchResults ? (
                    <article
                      className={`project-card server-folder-card store-parent-card${dropFolderPath === parentStorePath(sharedPath) ? " drop-target" : ""}`}
                      {...storeDropTarget(parentStorePath(sharedPath))}
                    >
                      <button className="project-card-open" type="button" onClick={() => onOpenStoreFolder(parentStorePath(sharedPath))}>
                        <span className="project-preview server-folder-preview">
                          <FolderUp aria-hidden="true" />
                        </span>
                        <span className="project-card-title" translate="no">..</span>
                        <span className="project-card-meta">
                          {parentStorePath(sharedPath)
                            ? t("shared.parentFolderIn", { name: storeFolderLabel(parentStorePath(sharedPath)) })
                            : t("shared.parentFolderRoot")}
                        </span>
                      </button>
                    </article>
                  ) : null}
                  {shownSharedFolders.map((folder) => {
                    const folderPath = joinStorePath(folder.path ?? sharedPath, folder.name);
                    const studentsFolder = folderPath === STUDENTS_STORE_FOLDER;
                    const nameParts = studentsFolder ? { emoji: null, label: t("shared.studentsFolder") } : folderNameParts(folder.name);
                    // The students' folder and the folders in it are read only (Discussion #2536): none of them moves.
                    const canMoveFolder = !searchResults && !selecting && !isShapesFolder(folder) && !inStudentsFolder(folderPath);
                    return (
                    <article
                      className={`project-card server-folder-card${draggedStoreFolderPath === folderPath ? " dragging" : ""}${dropFolderPath === folderPath ? " drop-target" : ""}`}
                      key={`folder-${folderPath}`}
                      draggable={canMoveFolder}
                      title={cardTooltip(studentsFolder ? nameParts.label : folder.name, canMoveFolder && t("dashboard.folderDragHint"))}
                      onDragStart={(event) => {
                        if (!canMoveFolder) return;
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", folder.name);
                        setDraggedStoreFolderPath(folderPath);
                      }}
                      onDragEnd={() => {
                        setDraggedStoreFolderPath(null);
                        setDropFolderPath(null);
                      }}
                      {...storeDropTarget(folderPath)}
                    >
                      <button
                        className="project-card-open"
                        type="button"
                        onClick={() => (searchResults ? openFolderFromSearch(folderPath) : onOpenStoreFolder(folderPath))}
                      >
                        <span className={`project-preview server-folder-preview${nameParts.emoji ? " folder-emoji-preview" : ""}`}>
                          {studentsFolder
                            ? <GraduationCap aria-hidden="true" />
                            : isShapesFolder(folder)
                            ? <Shapes aria-hidden="true" />
                            : nameParts.emoji
                              ? <span className="folder-emoji" aria-hidden="true">{nameParts.emoji}</span>
                              : <FolderKanban aria-hidden="true" />}
                        </span>
                        <span className="project-card-title" translate="no" dir="auto">{nameParts.label}</span>
                        <span className="project-card-meta">{searchResults
                          ? (folder.path ? t("shared.searchFolderIn", { name: folder.path }) : t("shared.searchFolderRoot"))
                          : studentsFolder ? t("shared.studentsFolderMeta") : t("shared.folderMeta")}</span>
                      </button>
                      {/* Umbenennen und Loeschen eines Ordners gehoeren dorthin,
                          wo er steht - in der Trefferliste fuehrt die Kachel
                          erst einmal hin. */}
                      {/* The custom shapes folder is found by its name: it is not renamed or deleted. */}
                      {/* Nor are the students' folder and the folders in it (Discussion #2536). */}
                      {searchResults || isShapesFolder(folder) || inStudentsFolder(folderPath) ? null : (
                      <>
                      <button
                        className="project-menu-trigger"
                        type="button"
                        aria-label={t("shared.folderOptionsFor", { name: folder.name })}
                        aria-haspopup="menu"
                        aria-expanded={openFolderMenuName === folder.name}
                        title={t("shared.folderOptions")}
                        onClick={() => {
                          setOpenProjectMenuId(null);
                          setOpenSharedProjectMenuKey(null);
                          setOpenFavoriteMenuKey(null);
                          setOpenFolderMenuName((current) => (current === folder.name ? null : folder.name));
                        }}
                      >
                        <EllipsisVertical size={19} strokeWidth={2.5} />
                      </button>
                      {openFolderMenuName === folder.name ? (
                        <div className={cardMenuClass} role="menu" aria-label={t("shared.folderMenuFor", { name: folder.name })}>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenFolderMenuName(null);
                              setFolderPendingMovePath(folderPath);
                            }}
                          >
                            <FolderInput size={16} />
                            <span>{t("shared.moveTo")}</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenFolderMenuName(null);
                              setFolderNameDraft(folder.name);
                              setFolderDialog({ mode: "rename", path: folderPath, current: folder.name });
                            }}
                          >
                            <Pencil size={16} />
                            <span>{t("common.rename")}</span>
                          </button>
                          <button
                            className="delete"
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenFolderMenuName(null);
                              setFolderPendingDeleteName(folder.name);
                            }}
                          >
                            <Trash2 size={16} />
                            <span>{t("common.delete")}</span>
                          </button>
                        </div>
                      ) : null}
                      </>
                      )}
                    </article>
                    );
                  })}
                  {renderedSharedProjects.map((project, index) => {
                    const key = sharedProjectKey(project);
                    const where = project.path ?? "";
                    const isOpening = openingSharedKey === key;
                    const studentDesign = inStudentsFolder(where);
                    const nearBatchEnd = sharedCardBatch.hasMore && index >= renderedSharedProjects.length - 8;
                    return (
                    <article
                      className={`project-card shared-project-card${isOpening ? " is-opening" : ""}${draggedSharedKey === key ? " dragging" : ""}${selecting ? " selectable" : ""}${selecting && selectedKeys.has(serverDesignKey(key)) ? " selected" : ""}`}
                      key={key}
                      onFocusCapture={nearBatchEnd ? sharedCardBatch.revealMore : undefined}
                      draggable={!searchResults && !selecting && !isOpening && !studentDesign}
                      // With a description the box beside the card takes the place of the browser's own tooltip, and names the design too.
                      title={project.description ? (studentDesign ? t("shared.studentDesignHint") : undefined) : cardTooltip(project.name, studentDesign ? t("shared.studentDesignHint") : !searchResults && !selecting && t(canTakeIntoBrowser ? "shared.dragHintBrowserTab" : "shared.dragHint"))}
                      onContextMenu={(event) => {
                        // A right click opens the card's menu, as on a design of this browser (Discussion #2278).
                        if (selecting) return;
                        event.preventDefault();
                        closeAllCardMenus();
                        setOpenSharedProjectMenuKey(key);
                      }}
                      onDragStart={(event) => {
                        if (isOpening) return;
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", project.fileName);
                        setDraggedSharedKey(key);
                      }}
                      onDragEnd={() => {
                        setDraggedSharedKey(null);
                        setDropFolderPath(null);
                      }}
                    >
                      <button
                        className="project-card-open"
                        type="button"
                        disabled={Boolean(openingSharedKey)}
                        aria-busy={isOpening ? "true" : undefined}
                        aria-pressed={selecting ? selectedKeys.has(serverDesignKey(key)) : undefined}
                        aria-label={selecting ? t("dashboard.selectDesign", { name: project.name }) : undefined}
                        aria-description={project.description || undefined}
                        onClick={() => {
                          if (openingSharedKey) return;
                          if (selecting) {
                            toggleSelected(serverDesignKey(key));
                          } else {
                            onOpenSharedProject(project);
                          }
                        }}
                      >
                        <ProjectPreview accent={PROJECT_ACCENTS[index % PROJECT_ACCENTS.length]} thumbnailUrl={project.thumbnailUrl} loading={isOpening} />
                        <span className="project-card-title" translate="no" dir="auto">{project.name}</span>
                        <span className="project-card-meta">
                          {isOpening ? (
                            <span className="project-card-meta-loading">
                              <LoaderCircle size={13} className="project-preview-spinner" />
                              <span>{t("notice.openingShared", { name: project.name })}</span>
                            </span>
                          ) : (
                            <>
                              {project.description ? (
                                <span className="project-card-description-mark" aria-hidden="true"><FileText size={12} /></span>
                              ) : null}
                              {`${formatUpdated(project.updatedAt, language)} - ${formatFileSize(project.size)}`}
                            </>
                          )}
                        </span>
                      </button>
                      {unsavedSharedKeys.has(key) ? <UnsavedCardBadge /> : null}
                      {isServerFavorite(designFavorites, project) ? <FavoriteStarMark /> : null}
                      {project.description ? (
                        <DesignDescriptionPopover
                          name={project.name}
                          text={project.description}
                          disabled={openSharedProjectMenuKey === key || sharedDescriptionEdit !== null || draggedSharedKey !== null || isOpening}
                        />
                      ) : null}
                      {/* Ein Treffer sagt, wo er liegt - und der Ordner ist ein
                          Knopf, der genau dorthin fuehrt. Ohne das waere die
                          Trefferliste eine Sackgasse. */}
                      {searchResults ? (
                        <button
                          className="project-card-folder"
                          type="button"
                          aria-label={t("shared.openFolderOf", { name: where || t("shared.trailRoot") })}
                          onClick={() => openFolderFromSearch(where)}
                        >
                          <FolderKanban size={14} />
                          <span>{where || t("shared.trailRoot")}</span>
                        </button>
                      ) : null}
                      {selecting ? (
                        <span className="project-card-check" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
                      ) : (
                      <button
                        className="project-menu-trigger"
                        type="button"
                        aria-label={t("shared.optionsFor", { name: project.name })}
                        aria-haspopup="menu"
                        aria-expanded={openSharedProjectMenuKey === key}
                        title={t("shared.options")}
                        onClick={() => {
                          setOpenProjectMenuId(null);
                          setOpenFolderMenuName(null);
                          setOpenFavoriteMenuKey(null);
                          setOpenSharedProjectMenuKey((current) => (current === key ? null : key));
                        }}
                      >
                        <EllipsisVertical size={19} strokeWidth={2.5} />
                      </button>
                      )}
                      {!selecting && openSharedProjectMenuKey === key ? (
                        <div className={cardMenuClass} role="menu" aria-label={t("shared.menuFor", { name: project.name })}>
                          {renderSharedCardMenu(project, () => setOpenSharedProjectMenuKey(null), !searchResults)}
                        </div>
                      ) : null}
                    </article>
                    );
                  })}
                </div>
              ) : null}
              {sharedCardBatch.hasMore ? <div className="project-grid-sentinel" aria-hidden="true" ref={sharedCardBatch.sentinelRef} /> : null}
              {shownSharedProjects.length === 0 && shownSharedFolders.length === 0 ? (
                <div className="project-empty">
                  <strong>{searchTerm
                    ? (sharedSearchLoading || !searchResults ? t("shared.loadingTitle") : t("shared.searchEmptyTitle"))
                    : (sharedProjectsLoading ? t("shared.loadingTitle") : t("shared.emptyTitle"))}</strong>
                  <span>{searchTerm && searchResults ? t("shared.searchEmptyHint") : t("shared.emptyHint")}</span>
                </div>
              ) : null}
            </>
          ) : (
            <>
              {/* Not while a restore runs, or while the designs are backed up into a folder by themselves: the notice below says so, calmly. */}
              {!restoreRunning && localDesigns.length > 0 && !(backupFolderSupported() && backupFolder?.permission === "granted" && lastFolderBackup !== null) ? <YourBackupCard onBackUpNow={onBackupAll} /> : null}
              {!restoreRunning && localDesigns.length > 0 ? (
                <BrowserBackupNote
                  folder={backupFolderShown}
                  automaticWhen={folderBackupWhen}
                  folderStale={folderStale}
                  held={folderBackupHeld}
                  onChooseFolder={onChooseBackupFolder}
                  onAllowFolder={onAllowBackupFolder}
                  state={backupNote}
                  when={backupNote.kind === "never" ? "" : formatBackupTime(backupNote.at, language)}
                  urgency={backupLevel}
                  days={backupNote.kind === "changed" ? daysBetween(backupNote.since, Date.now()) : 0}
                  names={backupMissing}
                  count={localDesigns.length}
                  onBackUpNow={onBackupAll}
                />
              ) : null}
              <div className="design-tab-trail">
                {/* Inside a folder the line under the tabs is the way back: every step a
                    button, and a place to drop a design or a folder on (#496). */}
                {openFolderId && !localSearch ? (
                  <nav className="store-trail" aria-label={t("dashboard.folderTrailLabel")}>
                    <button
                      type="button"
                      onClick={() => onOpenFolder(null)}
                      className={localDropTarget === "" ? "drop-target" : undefined}
                      {...localDropTargetProps(null)}
                    >
                      {t(sharedProjectsEnabled ? "dashboard.trailBrowserRoot" : "dashboard.projects")}
                    </button>
                    {openTrail.map((folder, index) => {
                      const here = index === openTrail.length - 1;
                      return (
                        <Fragment key={folder.id}>
                          <span className="store-trail-separator" aria-hidden="true">/</span>
                          <button
                            type="button"
                            onClick={() => onOpenFolder(folder.id)}
                            disabled={here}
                            className={localDropTarget === folder.id ? "drop-target" : undefined}
                            {...localDropTargetProps(folder.id)}
                          >
                            <span translate="no">{folder.name}</span>
                          </button>
                        </Fragment>
                      );
                    })}
                  </nav>
                ) : null}
              </div>
              {selectionBar}
              {showBrowserFavorites ? (
                <FavoriteDesignsSection items={favoriteBrowserItems} viewMode={viewMode} cardMenuClass={cardMenuClass} />
              ) : null}
              {projects.length > 0 || visibleFolders.length > 0 || (openFolderId && !localSearch) ? (
                <div className={viewMode === "grid" ? "project-grid" : "project-list"}>
                  {/* The way back out of a folder, first in the row like in the server folder. */}
                  {openFolderId && !localSearch ? (
                    <article
                      className={`project-card server-folder-card store-parent-card${localDropTarget === (openParentId ?? "") ? " drop-target" : ""}`}
                      {...localDropTargetProps(openParentId)}
                    >
                      <button className="project-card-open" type="button" onClick={() => onOpenFolder(openParentId)}>
                        <span className="project-preview server-folder-preview">
                          <FolderUp aria-hidden="true" />
                        </span>
                        <span className="project-card-title" translate="no">..</span>
                        <span className="project-card-meta">
                          {openParentId ? t("shared.parentFolderIn", { name: folderName(openParentId) }) : t("dashboard.parentFolderRoot")}
                        </span>
                      </button>
                    </article>
                  ) : null}
                  {visibleFolders.map((folder) => {
                    const contents = folderContents(designFolders, localDesigns, folder.id);
                    const where = folderPathNames(designFolders, folder.parentId);
                    const nameParts = folderNameParts(folder.name);
                    return (
                      <article
                        className={`project-card server-folder-card local-folder-card${localDropTarget === folder.id ? " drop-target" : ""}${draggedFolderId === folder.id ? " dragging" : ""}`}
                        key={`local-folder-${folder.id}`}
                        draggable={!localSearch}
                        title={cardTooltip(folder.name, !localSearch && t(sharedProjectsEnabled ? "dashboard.folderDragHintServerTab" : "dashboard.folderDragHint"))}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", folder.name);
                          setDraggedFolderId(folder.id);
                        }}
                        onDragEnd={clearLocalDrag}
                        {...localDropTargetProps(folder.id)}
                      >
                        <button
                          className="project-card-open"
                          type="button"
                          onClick={() => {
                            if (localSearch) onQueryChange("");
                            onOpenFolder(folder.id);
                          }}
                        >
                          <span className={`project-preview server-folder-preview${nameParts.emoji ? " folder-emoji-preview" : ""}`}>
                            {nameParts.emoji
                              ? <span className="folder-emoji" aria-hidden="true">{nameParts.emoji}</span>
                              : <Folder aria-hidden="true" />}
                          </span>
                          <span className="project-card-title" translate="no" dir="auto">{nameParts.label}</span>
                          <span className="project-card-meta">{localSearch && where.length
                            ? t("shared.searchFolderIn", { name: where.join(" / ") })
                            : contents.designs === 0 && contents.folders === 0
                              ? t("dashboard.folderEmpty")
                              : tPlural(contents.designs, "dashboard.folderDesignsOne", "dashboard.folderDesignsMany")}</span>
                        </button>
                        {localSearch ? null : (
                          <>
                            <button
                              className="project-menu-trigger"
                              type="button"
                              aria-label={t("shared.folderOptionsFor", { name: folder.name })}
                              aria-haspopup="menu"
                              aria-expanded={openLocalFolderMenuId === folder.id}
                              title={t("shared.folderOptions")}
                              onClick={() => {
                                setOpenProjectMenuId(null);
                                setOpenSharedProjectMenuKey(null);
                                setOpenFolderMenuName(null);
                                setOpenFavoriteMenuKey(null);
                                setOpenLocalFolderMenuId((current) => (current === folder.id ? null : folder.id));
                              }}
                            >
                              <EllipsisVertical size={19} strokeWidth={2.5} />
                            </button>
                            {openLocalFolderMenuId === folder.id ? (
                              <div className={cardMenuClass} role="menu" aria-label={t("shared.folderMenuFor", { name: folder.name })}>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenLocalFolderMenuId(null);
                                    setLocalFolderNameDraft(folder.name);
                                    setLocalFolderDialog({ mode: "rename", id: folder.id, current: folder.name });
                                  }}
                                >
                                  <Pencil size={16} />
                                  <span>{t("common.rename")}</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  title={t("dashboard.backupFolderTitle")}
                                  onClick={() => {
                                    setOpenLocalFolderMenuId(null);
                                    onBackupFolder(folder.id);
                                  }}
                                >
                                  <Archive size={16} />
                                  <span>{t("dashboard.backupSelected")}</span>
                                </button>
                                {sharedProjectsEnabled ? (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    title={t("dashboard.sendFolderToServerTitle")}
                                    onClick={() => {
                                      setOpenLocalFolderMenuId(null);
                                      onSendFolderToServer(folder.id);
                                    }}
                                  >
                                    <Server size={16} />
                                    <span>{t("dashboard.sendToServer")}</span>
                                  </button>
                                ) : null}
                                <button
                                  className="delete"
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenLocalFolderMenuId(null);
                                    setLocalFolderPendingDeleteId(folder.id);
                                  }}
                                >
                                  <Trash2 size={16} />
                                  <span>{t("common.delete")}</span>
                                </button>
                              </div>
                            ) : null}
                          </>
                        )}
                      </article>
                    );
                  })}
                  {renderedProjects.map((project, index) => (
                    <article
                      className={`project-card${draggedProjectId === project.id ? " dragging" : ""}${selecting ? " selectable" : ""}${selecting && selectedKeys.has(localDesignKey(project.id)) ? " selected" : ""}`}
                      key={project.id}
                      onFocusCapture={localCardBatch.hasMore && index >= renderedProjects.length - 8 ? localCardBatch.revealMore : undefined}
                      draggable={!selecting}
                      // With a description the box beside the card takes the place of the browser's own tooltip, and names the design too.
                      title={projectDescriptions.get(project.id) ? undefined : cardTooltip(project.name, !selecting && t(sharedProjectsEnabled ? "dashboard.dragHintServerTab" : "shared.dragHint"))}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", project.name);
                        setDraggedProjectId(project.id);
                      }}
                      onDragEnd={clearLocalDrag}
                      onContextMenu={(event) => {
                        // A right click opens the card's menu, where its description is too (Discussion #2278).
                        if (selecting) return;
                        event.preventDefault();
                        closeAllCardMenus();
                        setOpenProjectMenuId(project.id);
                      }}
                    >
                      <button
                        className="project-card-open"
                        type="button"
                        aria-pressed={selecting ? selectedKeys.has(localDesignKey(project.id)) : undefined}
                        aria-label={selecting ? t("dashboard.selectDesign", { name: project.name }) : undefined}
                        aria-description={projectDescriptions.get(project.id) || undefined}
                        onClick={() => (selecting ? toggleSelected(localDesignKey(project.id)) : onOpenProject(project.id))}
                      >
                        <ProjectPreview accent={project.accent} thumbnailUrl={project.thumbnailUrl} />
                        <span className="project-card-title" translate="no" dir="auto">{project.name}</span>
                        <span className="project-card-meta">
                          {projectDescriptions.get(project.id) ? (
                            <span className="project-card-description-mark" aria-hidden="true"><FileText size={12} /></span>
                          ) : null}
                          {formatUpdated(project.updatedAt, language)} - {tPlural(project.shapes, "dashboard.shapeCountOne", "dashboard.shapeCount")}
                        </span>
                      </button>
                      {project.id in unsavedDesignsById ? <UnsavedCardBadge /> : null}
                      {isBrowserFavorite(designFavorites, project.id) ? <FavoriteStarMark /> : null}
                      {projectDescriptions.get(project.id) ? (
                        <DesignDescriptionPopover
                          name={project.name}
                          text={projectDescriptions.get(project.id) ?? ""}
                          disabled={openProjectMenuId === project.id || designDetailsOpen || draggedProjectId !== null}
                        />
                      ) : null}
                      {/* A design found by the search says which folder it is in, and takes you there. */}
                      {localSearch && folderOfDesign(designFolders, project.folderId) ? (
                        <button
                          className="project-card-folder"
                          type="button"
                          aria-label={t("shared.openFolderOf", { name: folderPathNames(designFolders, project.folderId).join(" / ") })}
                          onClick={() => {
                            onQueryChange("");
                            onOpenFolder(folderOfDesign(designFolders, project.folderId));
                          }}
                        >
                          <Folder size={14} />
                          <span>{folderPathNames(designFolders, project.folderId).join(" / ")}</span>
                        </button>
                      ) : null}
                      {selecting ? (
                        <span className="project-card-check" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
                      ) : (
                      <button
                        className="project-menu-trigger"
                        type="button"
                        aria-label={t("dashboard.projectOptionsFor", { name: project.name })}
                        aria-haspopup="menu"
                        aria-expanded={openProjectMenuId === project.id}
                        title={t("dashboard.projectOptions")}
                        onClick={() => {
                          setOpenSharedProjectMenuKey(null);
                          setOpenFolderMenuName(null);
                          setOpenLocalFolderMenuId(null);
                          setOpenFavoriteMenuKey(null);
                          setOpenProjectMenuId((current) => (current === project.id ? null : project.id));
                        }}
                      >
                        <EllipsisVertical size={19} strokeWidth={2.5} />
                      </button>
                      )}
                      {!selecting && openProjectMenuId === project.id ? (
                        <div className={cardMenuClass} role="menu" aria-label={t("dashboard.optionsFor", { name: project.name })}>
                          {renderLocalCardMenu(project, () => setOpenProjectMenuId(null))}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="project-empty">
                  {/* A search that finds nothing must not read as if the designs were gone (Discussion #2300). */}
                  <strong>{t(localSearch ? "shared.searchEmptyTitle" : "dashboard.emptyTitle")}</strong>
                  <span>{t(localSearch ? "dashboard.searchEmptyHint" : "dashboard.emptyHint")}</span>
                </div>
              )}
              {localCardBatch.hasMore ? <div className="project-grid-sentinel" aria-hidden="true" ref={localCardBatch.sentinelRef} /> : null}
              {openFolderId && !localSearch && projects.length === 0 && visibleFolders.length === 0 ? (
                <div className="project-empty">
                  <strong>{t("dashboard.folderEmptyTitle")}</strong>
                  <span>{t("dashboard.folderEmptyHint")}</span>
                </div>
              ) : null}
            </>
          )}
        </section>
        {/* Below the designs, at the bottom of the window while they leave room (Discussion #2376). */}
        <AppFooter version={LYL_CREATED_WITH_VERSION} updateInfo={update} onShowWelcome={welcome.hidden && !simpleMode ? showWelcome : undefined} onShowAnnouncement={announcements.closedButActive && !simpleMode ? announcements.reopen : undefined} />
      </div>

      {selectionDeletePending && selectedCount > 0 ? (
        <DashboardConfirmDialog labelledBy="delete-designs-title" onEscape={() => setSelectionDeletePending(false)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="delete-designs-title">{selectedCount === 1 ? t("confirm.deleteProjectTitle") : t("confirm.deleteDesignsTitle")}</strong>
                <button type="button" aria-label={t("confirm.deleteProjectCancel")} onClick={() => setSelectionDeletePending(false)}>
                  <X size={18} />
                </button>
              </header>
              <p>{selectedCount === 1
                ? t("confirm.deleteProjectBody", { name: (activeSection === "shared" ? selectedShared[0] : selectedLocal[0]).name })
                : tPlural(selectedCount, "confirm.deleteDesignsBody", "confirm.deleteDesignsBody")}</p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => setSelectionDeletePending(false)}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-delete" type="button" onClick={confirmSelectionDelete}>
                  {t("confirm.delete")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {projectPendingHistoryCut ? (
        <DashboardConfirmDialog labelledBy="history-cut-project-title" onEscape={() => setProjectPendingHistoryCutId(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="history-cut-project-title">{t("confirm.openWithoutHistoryTitle")}</strong>
                <button type="button" aria-label={t("confirm.cancel")} onClick={() => setProjectPendingHistoryCutId(null)}>
                  <X size={18} />
                </button>
              </header>
              <p>{t("confirm.openWithoutHistoryBody", { name: projectPendingHistoryCut.name })}</p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => setProjectPendingHistoryCutId(null)}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-delete" type="button" onClick={confirmOpenWithoutHistory}>
                  {t("confirm.openWithoutHistory")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {projectPendingDelete ? (
        <DashboardConfirmDialog labelledBy="delete-project-title" onEscape={() => setProjectPendingDeleteId(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="delete-project-title">{t("confirm.deleteProjectTitle")}</strong>
                <button type="button" aria-label={t("confirm.deleteProjectCancel")} onClick={() => setProjectPendingDeleteId(null)}>
                  <X size={18} />
                </button>
              </header>
              <p>{t("confirm.deleteProjectBody", { name: projectPendingDelete.name })}</p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => setProjectPendingDeleteId(null)}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-delete" type="button" onClick={confirmProjectDelete}>
                  {t("confirm.delete")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {sharedProjectPendingTake ? (
        <DashboardConfirmDialog labelledBy="take-shared-project-title" onEscape={() => setSharedProjectPendingTake(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="take-shared-project-title">{t("confirm.takeIntoBrowserTitle")}</strong>
                <button type="button" aria-label={t("confirm.takeIntoBrowserCancel")} onClick={() => setSharedProjectPendingTake(null)}>
                  <X size={18} />
                </button>
              </header>
              <p>{t("confirm.takeIntoBrowserBody", { name: sharedProjectPendingTake.name })}</p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => setSharedProjectPendingTake(null)}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-save" type="button" autoFocus onClick={confirmSharedProjectTake}>
                  {t("dashboard.takeIntoBrowser")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {sharedProjectPendingDelete ? (
        <DashboardConfirmDialog labelledBy="delete-shared-project-title" onEscape={() => setSharedProjectPendingDeleteKey(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="delete-shared-project-title">{t("confirm.deleteSharedTitle")}</strong>
                <button type="button" aria-label={t("confirm.deleteSharedCancel")} onClick={() => setSharedProjectPendingDeleteKey(null)}>
                  <X size={18} />
                </button>
              </header>
              <p>{t("confirm.deleteSharedBody", { name: sharedProjectPendingDelete.name })}</p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => setSharedProjectPendingDeleteKey(null)}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-delete" type="button" onClick={confirmSharedProjectDelete}>
                  {t("confirm.delete")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {sharedDescriptionEdit ? (
        <DashboardConfirmDialog
          labelledBy="describe-project-title"
          className="dashboard-confirm-dialog dashboard-rename-dialog dashboard-description-dialog"
          onEscape={closeProjectDescription}
          onSubmit={(event) => {
            event.preventDefault();
            confirmProjectDescription();
          }}
        >
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="describe-project-title">{t("dashboard.descriptionDialogTitle", { name: sharedDescriptionEdit.project.name })}</strong>
                <button type="button" aria-label={t("confirm.cancel")} onClick={closeProjectDescription}>
                  <X size={18} />
                </button>
              </header>
              <label>
                <span>{t("dashboard.descriptionLabel")}</span>
                <textarea
                  autoFocus
                  rows={8}
                  maxLength={DESIGN_DESCRIPTION_MAX_LENGTH}
                  value={projectDescriptionDraft}
                  placeholder={t("dashboard.descriptionPlaceholder")}
                  onChange={(event) => setProjectDescriptionDraft(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    // Enter starts a new line; Ctrl+Enter saves.
                    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault();
                      confirmProjectDescription();
                    }
                  }}
                />
              </label>
              <p className="dashboard-description-hint">{t("dashboard.descriptionMarkdownHint")}</p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={closeProjectDescription}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-save" type="submit">
                  {t("common.save")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {/* What can be reached by dragging, reachable without a mouse: the folder
          above and the folders in this one. Anything further away is two moves,
          exactly as it would be with the mouse. */}
      {projectPendingMove ? (
        <DashboardConfirmDialog labelledBy="move-project-title" onEscape={() => setProjectPendingMoveKey(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="move-project-title">{t("shared.moveToTitle", { name: projectPendingMove.name })}</strong>
                <GuideHelpLink chapter="files" section="designFolders" iconSize={16} />
                <button type="button" aria-label={t("shared.moveToCancel")} onClick={() => setProjectPendingMoveKey(null)}>
                  <X size={18} />
                </button>
              </header>
              {sharedPath || projectPendingMove.path || moveTargetFolders.length > 0 ? (
                <div className="store-move-targets">
                  {sharedPath ? (
                    <button
                      type="button"
                      onClick={() => {
                        onMoveSharedProject(projectPendingMove, parentStorePath(sharedPath));
                        setProjectPendingMoveKey(null);
                      }}
                    >
                      <FolderUp size={18} />
                      <span>{parentStorePath(sharedPath)
                        ? t("shared.parentFolderIn", { name: parentStorePath(sharedPath).split("/").slice(-1)[0] })
                        : t("shared.parentFolderRoot")}</span>
                    </button>
                  ) : projectPendingMove.path ? (
                    <button
                      type="button"
                      onClick={() => {
                        onMoveSharedProject(projectPendingMove, "");
                        setProjectPendingMoveKey(null);
                      }}
                    >
                      <FolderUp size={18} />
                      <span>{t("shared.parentFolderRoot")}</span>
                    </button>
                  ) : null}
                  {moveTargetFolders
                    .filter((folder) => joinStorePath(sharedPath, folder.name) !== (projectPendingMove.path ?? ""))
                    .map((folder) => (
                    <button
                      key={`move-${folder.name}`}
                      type="button"
                      onClick={() => {
                        onMoveSharedProject(projectPendingMove, joinStorePath(sharedPath, folder.name));
                        setProjectPendingMoveKey(null);
                      }}
                    >
                      <FolderKanban size={18} />
                      <span translate="no">{folder.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p>{t("shared.moveNoTargets")}</p>
              )}
              <MoveDialogFoot
                suggestName={() => suggestStoreFolderName(t("shared.newFolderSuggestion"), sharedFolders.map((folder) => folder.name))}
                problemOf={(name) => storeFolderNameProblem(name, sharedFolders.map((folder) => folder.name))}
                messageOf={folderProblemText}
                onCreate={(name) => {
                  onMoveSharedProjectToNewFolder(projectPendingMove, name);
                  setProjectPendingMoveKey(null);
                }}
                onCancel={() => setProjectPendingMoveKey(null)}
              />
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {folderPendingMovePath ? (
        <DashboardConfirmDialog labelledBy="move-store-folder-title" onEscape={() => setFolderPendingMovePath(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="move-store-folder-title">{t("shared.moveToTitle", { name: folderPendingMovePath.split("/").slice(-1)[0] })}</strong>
                <GuideHelpLink chapter="files" section="designFolders" iconSize={16} />
                <button type="button" aria-label={t("shared.moveToCancel")} onClick={() => setFolderPendingMovePath(null)}>
                  <X size={18} />
                </button>
              </header>
              <div className="store-move-targets">
                {storeFolderMoveTargets(folderPendingMovePath, [...sharedAllFolders].sort(comparePaths)).map((target) => (
                  <button
                    key={`move-folder-${target.path || "root"}`}
                    type="button"
                    disabled={target.current}
                    aria-current={target.current ? "location" : undefined}
                    style={{ paddingInlineStart: `${12 + target.depth * 18}px` }}
                    onClick={() => {
                      onMoveStoreFolder(folderPendingMovePath, target.path);
                      setFolderPendingMovePath(null);
                    }}
                  >
                    {target.path ? <FolderKanban size={18} /> : <FolderUp size={18} />}
                    <span translate={target.path ? "no" : undefined}>{target.path ? target.name : t("shared.trailRoot")}</span>
                  </button>
                ))}
              </div>
              <MoveDialogFoot
                suggestName={() => suggestStoreFolderName(t("shared.newFolderSuggestion"), sharedFolders.map((folder) => folder.name))}
                problemOf={(name) => storeFolderNameProblem(name, sharedFolders.map((folder) => folder.name))}
                messageOf={folderProblemText}
                onCreate={(name) => {
                  onMoveStoreFolderToNewFolder(folderPendingMovePath, name);
                  setFolderPendingMovePath(null);
                }}
                onCancel={() => setFolderPendingMovePath(null)}
              />
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {folderPendingDelete ? (
        <DashboardConfirmDialog labelledBy="delete-folder-title" onEscape={() => setFolderPendingDeleteName(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="delete-folder-title">{t("shared.deleteFolderTitle")}</strong>
                <button type="button" aria-label={t("shared.deleteFolderCancel")} onClick={() => setFolderPendingDeleteName(null)}>
                  <X size={18} />
                </button>
              </header>
              <p>
                {t("confirm.deleteFolderBody", { name: folderPendingDelete.name })}
                {/* What is inside is named before it goes, not afterwards. */}
                {folderPendingDeleteProjects > 0 ? ` ${tPlural(folderPendingDeleteProjects, "confirm.deleteFolderProjectOne", "confirm.deleteFolderProjectMany")}` : ""}
                {folderPendingDeleteFolders > 0 ? ` ${t("confirm.deleteFolderSubfolders")}` : ""}
              </p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => setFolderPendingDeleteName(null)}>
                  {t("confirm.cancel")}
                </button>
                <button
                  className="dashboard-confirm-delete"
                  type="button"
                  onClick={() => {
                    const recursive = folderPendingDeleteProjects > 0 || folderPendingDeleteFolders > 0;
                    onDeleteStoreFolder(joinStorePath(sharedPath, folderPendingDelete.name), recursive);
                    setFolderPendingDeleteName(null);
                  }}
                >
                  {t("confirm.delete")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {/* The folders of this browser (#496): the same dialogs as the server folders. Deleting a
          folder deletes no design; the dialog says where its contents go. */}
      {localFolderDialog ? (
        <DashboardConfirmDialog
          labelledBy="local-folder-title"
          className="dashboard-confirm-dialog dashboard-rename-dialog"
          onEscape={closeLocalFolderDialog}
          onSubmit={(event) => {
            event.preventDefault();
            confirmLocalFolderDialog();
          }}
        >
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="local-folder-title">{localFolderDialog.mode === "create" ? t("shared.newFolderTitle") : t("shared.renameFolderTitle")}</strong>
                <GuideHelpLink chapter="files" section="designFolders" iconSize={16} />
                <button type="button" aria-label={localFolderDialog.mode === "create" ? t("shared.newFolderCancel") : t("shared.renameFolderCancel")} onClick={closeLocalFolderDialog}>
                  <X size={18} />
                </button>
              </header>
              <label>
                <span>{t("shared.folderName")}</span>
                <input
                  autoFocus
                  maxLength={80}
                  value={localFolderNameDraft}
                  onChange={(event) => setLocalFolderNameDraft(event.currentTarget.value)}
                  onFocus={(event) => event.currentTarget.select()}
                  onKeyDown={(event) => {
                    if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    markEscapeHandled(event.nativeEvent);
                    closeLocalFolderDialog();
                  }}
                  aria-label={t("shared.folderName")}
                  aria-invalid={localFolderProblem && localFolderProblem !== "empty" ? true : undefined}
                  aria-describedby={localFolderProblemMessage ? "local-folder-problem" : undefined}
                />
                {localFolderProblemMessage ? (
                  <span className="dashboard-dialog-problem" id="local-folder-problem" role="status">{localFolderProblemMessage}</span>
                ) : null}
              </label>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={closeLocalFolderDialog}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-save" type="submit" disabled={Boolean(localFolderProblem)}>
                  {localFolderDialog.mode === "create" ? t("shared.createFolder") : t("common.save")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {localFolderPendingDelete ? (
        <DashboardConfirmDialog labelledBy="delete-local-folder-title" onEscape={() => setLocalFolderPendingDeleteId(null)}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="delete-local-folder-title">{t("shared.deleteFolderTitle")}</strong>
                <button type="button" aria-label={t("shared.deleteFolderCancel")} onClick={() => setLocalFolderPendingDeleteId(null)}>
                  <X size={18} />
                </button>
              </header>
              <p>{localFolderPendingDelete.parentId
                ? t("dashboard.deleteFolderBodyIn", { name: localFolderPendingDelete.name, parent: folderName(localFolderPendingDelete.parentId) })
                : t("dashboard.deleteFolderBodyRoot", { name: localFolderPendingDelete.name })}</p>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={() => setLocalFolderPendingDeleteId(null)}>
                  {t("confirm.cancel")}
                </button>
                <button
                  className="dashboard-confirm-delete"
                  type="button"
                  onClick={() => {
                    onDeleteFolder(localFolderPendingDelete.id);
                    setLocalFolderPendingDeleteId(null);
                  }}
                >
                  {t("confirm.delete")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {/* Every folder of this browser in one list, each under its own: one step, wherever it is. */}
      {designPendingMove ? (
        <DashboardConfirmDialog labelledBy="move-design-title" onEscape={closeDesignMove}>
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="move-design-title">
                  {designPendingMove.length === 1
                    ? t("shared.moveToTitle", { name: designPendingMove[0].name })
                    : tPlural(designPendingMove.length, "dashboard.moveSelectedTitle", "dashboard.moveSelectedTitle")}
                </strong>
                <GuideHelpLink chapter="files" section="designFolders" iconSize={16} />
                <button type="button" aria-label={t("shared.moveToCancel")} onClick={closeDesignMove}>
                  <X size={18} />
                </button>
              </header>
              {folderTree.length > 0 ? (
                <div className="store-move-targets">
                  {[{ folder: null as DesignFolder | null, depth: 0 }, ...folderTree].map(({ folder, depth }) => {
                    const targetId = folder?.id ?? null;
                    const here = designPendingMove.every((design) => folderOfDesign(designFolders, design.folderId) === targetId);
                    return (
                      <button
                        key={`move-local-${targetId ?? "top"}`}
                        type="button"
                        disabled={here}
                        aria-current={here ? "location" : undefined}
                        style={{ paddingInlineStart: `${12 + depth * 18}px` }}
                        onClick={() => {
                          const wasSelecting = !designSingleMove;
                          onMoveDesigns(designPendingMove.map((design) => design.id), targetId);
                          closeDesignMove();
                          if (wasSelecting) endSelecting();
                        }}
                      >
                        {folder ? <Folder size={18} /> : <FolderUp size={18} />}
                        <span>{folder ? folder.name : t("dashboard.moveToRoot")}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p>{t("dashboard.moveNoFolders")}</p>
              )}
              <MoveDialogFoot
                suggestName={() => suggestDesignFolderName(designFolders, t("shared.newFolderSuggestion"), moveFolderParentId)}
                problemOf={(name) => designFolderNameProblem(designFolders, name, moveFolderParentId)}
                messageOf={folderProblemText}
                onCreate={(name) => {
                  const wasSelecting = !designSingleMove;
                  onMoveDesignsToNewFolder(designPendingMove.map((design) => design.id), name, moveFolderParentId);
                  closeDesignMove();
                  if (wasSelecting) endSelecting();
                }}
                onCancel={closeDesignMove}
              />
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

      {/* The folder dialog is the rename dialog's twin on purpose: same frame,
          same pair of buttons. It only adds the line that says why a name will
          not do, because the server refuses the same names a second later. */}
      {folderDialog ? (
        <DashboardConfirmDialog
          labelledBy="new-folder-title"
          className="dashboard-confirm-dialog dashboard-rename-dialog"
          onEscape={closeFolderDialog}
          onSubmit={(event) => {
            event.preventDefault();
            confirmFolderDialog();
          }}
        >
          {(handleProps) => (
            <>
              <header className="movable" title={t("panel.moveHint")} {...handleProps}>
                <strong id="new-folder-title">{folderDialog.mode === "create" ? t("shared.newFolderTitle") : t("shared.renameFolderTitle")}</strong>
                <GuideHelpLink chapter="files" section="designFolders" iconSize={16} />
                <button type="button" aria-label={folderDialog.mode === "create" ? t("shared.newFolderCancel") : t("shared.renameFolderCancel")} onClick={closeFolderDialog}>
                  <X size={18} />
                </button>
              </header>
              <label>
                <span>{t("shared.folderName")}</span>
                <input
                  autoFocus
                  maxLength={80}
                  value={folderNameDraft}
                  onChange={(event) => setFolderNameDraft(event.currentTarget.value)}
                  onFocus={(event) => event.currentTarget.select()}
                  onKeyDown={(event) => {
                    if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    markEscapeHandled(event.nativeEvent);
                    closeFolderDialog();
                  }}
                  aria-label={t("shared.folderName")}
                  aria-invalid={folderProblem && folderProblem !== "empty" ? true : undefined}
                  aria-describedby={folderProblemMessage ? "new-folder-problem" : undefined}
                />
                {/* Inside the label, so it stands right under the field it is
                    about instead of a dialog's worth of padding below it. */}
                {folderProblemMessage ? (
                  <span className="dashboard-dialog-problem" id="new-folder-problem" role="status">{folderProblemMessage}</span>
                ) : null}
              </label>
              <div className="dashboard-confirm-actions">
                <button className="dashboard-confirm-cancel" type="button" onClick={closeFolderDialog}>
                  {t("confirm.cancel")}
                </button>
                <button className="dashboard-confirm-save" type="submit" disabled={Boolean(folderProblem)}>
                  {folderDialog.mode === "create" ? t("shared.createFolder") : t("common.save")}
                </button>
              </div>
            </>
          )}
        </DashboardConfirmDialog>
      ) : null}

    </main>
  );
}

/** The foot of a move dialog (Discussion #2502): a folder that is not there yet is made here, and the design goes straight into it. */
function MoveDialogFoot({ suggestName, problemOf, messageOf, onCreate, onCancel }: {
  suggestName: () => string;
  problemOf: (name: string) => ReturnType<typeof storeFolderNameProblem>;
  messageOf: (problem: ReturnType<typeof storeFolderNameProblem>) => string;
  onCreate: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const cancel = (
    <button className="dashboard-confirm-cancel" type="button" onClick={onCancel}>
      {t("confirm.cancel")}
    </button>
  );
  if (name === null) {
    return (
      <div className="dashboard-confirm-actions">
        <button className="dashboard-confirm-cancel dashboard-move-new-folder" type="button" onClick={() => setName(suggestName())}>
          <FolderPlus size={17} />
          <span>{t("shared.newFolder")}</span>
        </button>
        {cancel}
      </div>
    );
  }
  const problem = problemOf(name);
  const message = messageOf(problem);
  return (
    <form
      className="dashboard-rename-dialog"
      onSubmit={(event) => {
        event.preventDefault();
        if (!problem) onCreate(name.trim());
      }}
    >
      <label>
        <span>{t("shared.folderName")}</span>
        <input
          autoFocus
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          onFocus={(event) => event.currentTarget.select()}
          aria-invalid={problem && problem !== "empty" ? true : undefined}
          aria-describedby={message ? "move-folder-problem" : undefined}
        />
        {message ? <span className="dashboard-dialog-problem" id="move-folder-problem" role="status">{message}</span> : null}
      </label>
      <div className="dashboard-confirm-actions">
        {cancel}
        <button className="dashboard-confirm-save" type="submit" disabled={Boolean(problem)}>
          {t("shared.createAndMove")}
        </button>
      </div>
    </form>
  );
}

function ProjectPreview({ accent, thumbnailUrl, loading = false }: { accent: DashboardProject["accent"]; thumbnailUrl?: string | null; loading?: boolean }) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null);
  const showThumbnail = Boolean(thumbnailUrl && thumbnailUrl !== failedThumbnailUrl);
  const nearViewport = useNearViewport(containerRef, showThumbnail);

  useEffect(() => {
    setFailedThumbnailUrl(null);
  }, [thumbnailUrl]);

  return (
    <span ref={containerRef} className={`project-preview accent-${accent}${loading ? " is-loading" : ""}`} aria-hidden="true">
      {showThumbnail && nearViewport ? (
        <img
          className="project-thumbnail-image"
          src={thumbnailUrl ?? ""}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedThumbnailUrl(thumbnailUrl ?? null)}
        />
      ) : showThumbnail ? (
        <span className="preview-grid" />
      ) : (
        <>
          <span className="preview-grid" />
          <span className="preview-empty-mark">{t("dashboard.noSnapshot")}</span>
        </>
      )}
      {loading ? (
        <span className="project-preview-loading">
          <LoaderCircle size={28} className="project-preview-spinner" />
        </span>
      ) : null}
    </span>
  );
}

/**
 * What the exported HTML holds before the app starts: the welcome guide in
 * both languages. The start page draws nothing until it has read the browser's
 * storage, so without this a search engine or link preview that does not run
 * JavaScript found nothing but the title. It is the same text a first-time
 * visitor sees open on the page, kept out of sight only for the moment until
 * the app replaces it.
 */
/** The longest the start page waits for the visitor's language before it shows itself in English. */
const LANGUAGE_WAIT_MS = 3000;

function StaticIntro() {
  return (
    // Hidden text for search engines and link previews, in both languages. Chrome read the German
    // half as a page to translate and offered it on every load, even in English (#191). Kept out
    // of translation, it still counted when Chrome guessed the page's language - so the German
    // half sits in <noscript>: crawlers and link previews without JavaScript read it as text, a
    // browser never draws it and Chrome's guess no longer sees it.
    <main className="visually-hidden notranslate" translate="no">
      <h1>layerling - Free 3D CAD for 3D printing in your browser</h1>
      <section lang="en">
        <h2>{translate("en", "welcome.teaserTitle")}</h2>
        <WelcomeGuideBody tr={(key) => translate("en", key)} pictures={false} />
      </section>
      {/* The German half is written by the layout (GermanStaticIntro): it reads the German sentences on the server,
          which this page no longer carries (Antigravity round 31). */}
    </main>
  );
}
