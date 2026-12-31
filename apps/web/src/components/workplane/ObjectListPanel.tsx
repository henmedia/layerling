"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { blurActiveTextField } from "@/lib/blurActiveTextField";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import { SelectionSetsSection } from "@/components/workplane/SelectionSetsSection";
import type { SelectionSet } from "@/lib/selectionSets";
import { memo, useMemo, useState, useRef, useEffect, useLayoutEffect, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactElement } from "react";
import { ArrowDownAZ, ChevronDown, ChevronRight, ChevronUp, Eye, EyeOff, FilePlus2, Folder, FolderOpen, FolderPlus, FolderX, GripVertical, LayoutGrid, ListTree, Lock, Pencil, Search, Shield, ShieldCheck, Unlock, X } from "lucide-react";
import { ToolbarBundleIcon, ToolbarGroupIcon } from "@/components/toolbarIcons";
import { useLanguage } from "@/lib/useLanguage";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import { getLanguage, t, tPlural, type MessageKey } from "@/lib/i18n";
import { displayShapeName, hasOwnShapeName } from "@/lib/shapeCatalog";
import { stepSourceForShape } from "@/lib/stepSource";
import { withoutWaitingPart } from "@/lib/ungroupAllLevels";
import {
  hasMatchingPart as partMatchesSearch,
  isObjectListOrder,
  normalizeObjectListQuery,
  shapeMatchesSearch,
  showInObjectList,
  sortObjectList,
  type ObjectListOrder,
} from "@/lib/objectListSearch";
import { afterListFolder, listEntries, listFolderNames, MAX_LIST_FOLDER_NAME, normalizeListFolderName, type ListEntry } from "@/lib/listFolders";
import { objectListAnchor, objectListClickSelection } from "@/lib/objectListSelection";
import { isRowFullyVisible, nextScrollTopForRow, targetRowIdForSelection } from "@/lib/objectListScroll";
import { shapesOnPlate, type PlateWorkspace } from "@/lib/buildPlates";
import { firstInnerShapeLocked, groupHeld, holdsShapeLock } from "@/lib/shapeLock";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Whether a body row says "exact body": worked out once per body, not on every render of the list. A body is never
 * changed in place, so the answer for one object stays (Antigravity, round 31: the profile was built for every mesh
 * row on every render).
 */
const exactBodyAnswers = new WeakMap<WorkplaneShape, boolean>();
function meshWritesExactly(shape: WorkplaneShape) {
  let answer = exactBodyAnswers.get(shape);
  if (answer === undefined) {
    answer = stepSourceForShape(shape) !== "unsupported";
    exactBodyAnswers.set(shape, answer);
  }
  return answer;
}

export interface ObjectListPanelProps {
  /** Schlaeft: nichts darin laesst sich anklicken oder per Tastatur erreichen (Verlaufsblick). */
  inert?: boolean;
  shapes: WorkplaneShape[];
  selectedIds: string[];
  onSelectShape: (id: string | string[], mode?: "replace" | "toggle") => void;
  /** Select multiple is on (the menu item or the round button of a touch screen): a tap on a row adds it or takes it out, as Ctrl-click does. */
  multiSelect?: boolean;
  /** A long press on a row with a finger or pen turns Select multiple on; the row is added to the selection. */
  onStartMultiSelect?: () => void;
  /** A click on a row's colour swatch selects every visible shape of that colour; `add` keeps the selection (Discussion #1839). */
  onSelectSameColor?: (id: string, add: boolean) => void;
  onToggleLock: (id: string) => void;
  /** Puts the shape lock on a part or takes it off with the shield in its row (#1277). */
  onToggleShapeLock?: (id: string) => void;
  onToggleHidden: (id: string) => void;
  onRenameShape?: (id: string, name: string) => void;
  /** Starts editing a group, so its parts can be changed one by one. */
  onOpenGroup?: (id: string) => void;
  /** Opens the group and selects this one of its parts (Discussion #1316): a click on a part in the expanded list. */
  onOpenGroupPart?: (groupId: string, partId: string) => void;
  /** Moves a shape in front of another one, or to the end when `beforeId` is null (#1233). */
  onMoveShape?: (id: string, beforeId: string | null) => void;
  /** The folders of the list (Discussion #2311). */
  folders?: {
    /** A new folder with the selected objects in it. */
    onCreate: () => void;
    /** Shapes moved in front of `beforeId` (null: last) and into `folder` (none: out of any). */
    onArrange: (ids: string[], beforeId: string | null, folder: string | undefined, joinPreviousStep?: boolean) => void;
    onRename: (folder: string, next: string) => void;
    onRemove: (folder: string) => void;
    onToggleHidden: (folder: string) => void;
    onToggleLock: (folder: string) => void;
  };
  /** Puts loose shapes into a group, dropped on it while it is expanded (Discussion #1338). */
  onAddToGroup?: (shapeIds: string[], groupId: string, joinPreviousStep?: boolean) => Promise<unknown> | void;
  /** Takes a part out of an expanded group, in front of `beforeId` (null: last); `partIds` names it loose (#1338). */
  onTakeOutOfGroup?: (groupId: string, partId: string, beforeId: string | null) => Promise<{ ok: boolean; partIds?: string[] }>;
  /** The loose parts of the innermost group being edited; only groups among them can be edited next. */
  openGroupPartIds?: string[];
  /** The build plates of a design with several: the list can show only what stands on the active one. */
  plates?: { workspace: PlateWorkspace; active: number };
  /** The named selections of the design (Discussion #1472). */
  selectionSets?: {
    sets: SelectionSet[];
    renaming: string | null;
    onSave: () => void;
    onSelect: (name: string, add: boolean) => void;
    onRename: (name: string, next: string) => void;
    onRemove: (name: string) => void;
    onRenameStarted: () => void;
  };
  /** Opens the dialog to create a new design holding only the selected bodies (Discussion #2500). */
  onNewDesignFromSelection?: () => void;
  onClose: () => void;
}

/** Where a dragged row would land: in front of a shape (null: last), into an expanded group, or into a folder. */
/** `after` names the last object of a folder, below whose middle the dragged one goes to the folder's end. */
type DropTarget = { before: string | null; folder?: string; after?: string } | { into: string } | { intoFolder: string };

export function sameDropTarget(a: DropTarget, b: DropTarget): boolean {
  if ("before" in a) return "before" in b && a.before === b.before && a.folder === b.folder && a.after === b.after;
  if ("into" in a) return "into" in b && a.into === b.into;
  return "intoFolder" in b && a.intoFolder === b.intoFolder;
}

/** A row of the list as measured from the top of the list: the middle of its own line and the bottom of the whole row. */
interface RowBounds {
  id: string | null;
  middle: number;
  bottom: number;
  takesParts: boolean;
  /** The folder the row lies in. */
  folder?: string;
  /** A folder's own row: below its middle the dragged shape goes into the folder. */
  isFolder?: string;
  /** The bottom of the last object in a folder. */
  folderEnd?: number;
}

/** Measures the rows of shapes and folders once; the upper half of a row's own line (not of its expanded parts) counts as in front of it. */
export function measureRows(list: HTMLElement): RowBounds[] {
  const top = list.getBoundingClientRect().top;
  return Array.from(list.querySelectorAll<HTMLElement>("li[data-shape-id], li[data-folder]")).map((row) => {
    const line = (row.querySelector<HTMLElement>(":scope > .outliner-row-main") ?? row).getBoundingClientRect();
    const takesParts = Boolean(row.dataset.takesParts);
    const isFolder = row.dataset.folder;
    return {
      // In front of a folder is in front of its first object.
      id: (isFolder === undefined ? row.dataset.shapeId : row.dataset.firstId) ?? null,
      middle: line.top - top + line.height / 2,
      bottom: takesParts ? row.getBoundingClientRect().bottom - top : isFolder === undefined ? 0 : line.bottom - top,
      takesParts,
      folder: row.dataset.inFolder,
      isFolder,
      folderEnd: row.dataset.inFolder !== undefined && !row.nextElementSibling ? line.bottom - top : undefined,
    };
  });
}

const COLLAPSED_STORAGE_KEY = "layerling.editor.objectListCollapsed";
const ORDER_STORAGE_KEY = "layerling.editor.objectListOrder";
const PLATE_ONLY_STORAGE_KEY = "layerling.editor.objectListPlateOnly";
const CLOSED_FOLDERS_STORAGE_KEY = "layerling.editor.objectListClosedFolders";

const WIDTH_STORAGE_KEY = "layerling.editor.objectListWidth";
/** The width the panel can be dragged to at its lower right corner (Discussion #1636); min-width in globals.css. */
const MIN_PANEL_WIDTH = 240;
const MAX_PANEL_WIDTH = 600;
/** A finger held this long (ms) on a row without moving more than this (px) starts Select multiple, as in the view. */
const LONG_PRESS_MS = 550;
const LONG_PRESS_SLOP_PX = 8;

/**
 * Solid or hole as one letter, the first of the word, with the word as its tooltip (Discussion #1636): the
 * whole word took the room the name needed. The first letters differ in every language.
 */
function SolidHoleBadge({ hole, small = false }: { hole: boolean; small?: boolean }) {
  const word = hole ? t("outliner.hole") : t("outliner.solid");
  return (
    <span className={`outliner-badge ${small ? "small" : ""} ${hole ? "badge-hole" : "badge-solid"}`} title={word} aria-label={word}>
      {Array.from(word)[0]?.toLocaleUpperCase(getLanguage())}
    </span>
  );
}

/** Docked just right of the view cube - where .outliner-panel puts it in globals.css. */
const OBJECT_LIST_PANEL: MovablePanelOptions = {
  dockedAt: () => ({ left: 104, top: 64 }),
};

export const ObjectListPanel = memo(function ObjectListPanel({
  inert = false,
  shapes,
  selectedIds,
  onSelectShape,
  multiSelect = false,
  onStartMultiSelect,
  onSelectSameColor,
  onToggleLock,
  onToggleShapeLock,
  onToggleHidden,
  onRenameShape,
  onOpenGroup,
  onOpenGroupPart,
  onMoveShape,
  folders,
  onAddToGroup,
  onTakeOutOfGroup,
  openGroupPartIds,
  plates,
  selectionSets,
  onNewDesignFromSelection,
  onClose,
}: ObjectListPanelProps) {
  const openParts = useMemo(() => new Set(openGroupPartIds ?? []), [openGroupPartIds]);
  useLanguage();
  const [filterText, setFilterText] = useState("");
  const query = normalizeObjectListQuery(filterText);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  // Groups opened or closed by hand during a search; each new search starts from the groups its matches open.
  const [searchExpandedGroups, setSearchExpandedGroups] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const editingIdRef = useRef<string | null>(null);
  const editingDraftRef = useRef("");
  const editInputRef = useRef<HTMLInputElement>(null);
  const movable = useMovablePanel("layerling.editor.objectListPosition", OBJECT_LIST_PANEL);
  const [collapsed, setCollapsed] = useState(false);
  const collapsedRef = useRef(collapsed);
  collapsedRef.current = collapsed;
  const [order, setOrder] = useState<ObjectListOrder>("added");
  /** Only the objects on the active build plate; without several plates it has no effect. */
  const [plateOnly, setPlateOnly] = useState(false);
  /** The width dragged at the lower right corner (Discussion #1636); null keeps the 300 px of globals.css. */
  const [width, setWidth] = useState<number | null>(null);
  const widthRef = useRef(width);
  widthRef.current = width;
  /** The folders folded up; a new one starts open. */
  const [closedFolders, setClosedFolders] = useState<string[]>([]);
  const closedFoldersRef = useRef(closedFolders);
  closedFoldersRef.current = closedFolders;
  const [editingFolder, setEditingFolder] = useState<string | null>(null);
  const editingFolderRef = useRef<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Remembered in this browser, like the panel's position; read after mounting so the first render matches the server's.
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === "true");
      const storedOrder = window.localStorage.getItem(ORDER_STORAGE_KEY);
      if (isObjectListOrder(storedOrder)) setOrder(storedOrder);
      setPlateOnly(window.localStorage.getItem(PLATE_ONLY_STORAGE_KEY) === "true");
      const storedWidth = Number(window.localStorage.getItem(WIDTH_STORAGE_KEY));
      if (storedWidth >= MIN_PANEL_WIDTH && storedWidth <= MAX_PANEL_WIDTH) setWidth(Math.round(storedWidth));
      const storedFolders: unknown = JSON.parse(window.localStorage.getItem(CLOSED_FOLDERS_STORAGE_KEY) ?? "[]");
      if (Array.isArray(storedFolders)) setClosedFolders(storedFolders.filter((name): name is string => typeof name === "string"));
    } catch {
      // Blocked storage: the panel starts expanded, in the order the shapes were added.
    }
  }, []);

  // Keep a docked object list cleanly below any visible (especially multi-line) floating .editor-status notice.
  useLayoutEffect(() => {
    const panel = movable.panelRef.current;
    if (!panel) return;
    const editor = panel.closest<HTMLElement>(".layerling-editor") ?? document.body;
    let watchedStatus: HTMLElement | null = null;
    let statusResizeObserver: ResizeObserver | null = null;
    let statusMutationObserver: MutationObserver | null = null;
    let rafId: number | null = null;

    const clearWatchers = () => {
      statusResizeObserver?.disconnect();
      statusResizeObserver = null;
      statusMutationObserver?.disconnect();
      statusMutationObserver = null;
      watchedStatus = null;
    };

    const sync = () => {
      const status = editor.querySelector<HTMLElement>(":scope > .editor-status") ?? editor.querySelector<HTMLElement>(".editor-status");
      if (status !== watchedStatus) {
        clearWatchers();
        watchedStatus = status;
        if (status) {
          if (typeof ResizeObserver !== "undefined") {
            statusResizeObserver = new ResizeObserver(sync);
            statusResizeObserver.observe(status);
          }
          if (typeof MutationObserver !== "undefined") {
            statusMutationObserver = new MutationObserver(sync);
            statusMutationObserver.observe(status, { childList: true, subtree: true, characterData: true, attributes: true });
          }
        }
      }
      if (!status) {
        panel.style.removeProperty("--editor-status-clearance");
        return;
      }
      const statusRect = status.getBoundingClientRect();
      const parentEl = (panel.offsetParent as HTMLElement | null) ?? panel.parentElement;
      const parentRect = parentEl?.getBoundingClientRect();
      if (!parentRect || statusRect.height <= 0 || statusRect.width <= 0) {
        panel.style.removeProperty("--editor-status-clearance");
        return;
      }
      const panelRect = panel.getBoundingClientRect();
      const colLeft = panelRect.width > 0 ? panelRect.left : parentRect.left + 104;
      const colRight = panelRect.width > 0 ? panelRect.right : colLeft + 300;
      if (statusRect.right <= colLeft || statusRect.left >= colRight) {
        panel.style.removeProperty("--editor-status-clearance");
        return;
      }
      const rawClearance = Math.max(0, Math.ceil(statusRect.bottom - parentRect.top + 8));
      const clearance = parentRect.height > 160 ? Math.min(rawClearance, Math.max(64, Math.floor(parentRect.height - 96))) : rawClearance;
      if (clearance > 0) {
        panel.style.setProperty("--editor-status-clearance", `${clearance}px`);
      } else {
        panel.style.removeProperty("--editor-status-clearance");
      }
    };

    const scheduleSync = () => {
      sync();
      if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          sync();
        });
      }
    };

    sync();

    const editorObserver = typeof MutationObserver !== "undefined" ? new MutationObserver(scheduleSync) : null;
    editorObserver?.observe(editor, { childList: true });

    const rootObserver = typeof MutationObserver !== "undefined" ? new MutationObserver(scheduleSync) : null;
    rootObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-focus-bar", "data-focus-mode", "data-toolbar-size", "dir"],
    });

    const parentEl = (panel.offsetParent as HTMLElement | null) ?? panel.parentElement;
    const parentResizeObserver = parentEl && typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleSync) : null;
    if (parentEl && parentResizeObserver) parentResizeObserver.observe(parentEl);

    window.addEventListener("resize", scheduleSync);
    return () => {
      if (rafId !== null && typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(rafId);
      }
      clearWatchers();
      editorObserver?.disconnect();
      rootObserver?.disconnect();
      parentResizeObserver?.disconnect();
      window.removeEventListener("resize", scheduleSync);
      panel.style.removeProperty("--editor-status-clearance");
    };
  }, [movable.panelRef]);

  // The browser's own resize grip writes the new width into the panel's style; keep it from there. A window too
  // narrow for it only squeezes the panel (max-width) and leaves the wish as it was.
  useEffect(() => {
    const panel = movable.panelRef.current;
    if (!panel || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const dragged = Number.parseFloat(panel.style.width);
      if (!Number.isFinite(dragged)) return;
      const next = Math.round(Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, dragged)));
      if (next === widthRef.current) return;
      setWidth(next);
      try {
        window.localStorage.setItem(WIDTH_STORAGE_KEY, String(next));
      } catch {
        // Blocked storage: the width holds until the panel closes.
      }
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [movable.panelRef]);

  const toggleOrder = () => {
    const next: ObjectListOrder = order === "name" ? "added" : "name";
    setOrder(next);
    try {
      window.localStorage.setItem(ORDER_STORAGE_KEY, next);
    } catch {
      // Blocked storage: the choice holds until the panel closes.
    }
  };

  const togglePlateOnly = () => {
    const next = !plateOnly;
    setPlateOnly(next);
    try {
      window.localStorage.setItem(PLATE_ONLY_STORAGE_KEY, String(next));
    } catch {
      // Blocked storage: the choice holds until the panel closes.
    }
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem(COLLAPSED_STORAGE_KEY, String(next));
    } catch {
      // Blocked storage: the choice holds until the panel closes.
    }
  };

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const keepClosedFolders = (next: string[]) => {
    setClosedFolders(next);
    try {
      window.localStorage.setItem(CLOSED_FOLDERS_STORAGE_KEY, JSON.stringify(next.slice(-200)));
    } catch {
      // Blocked storage: the choice holds until the panel closes.
    }
  };

  useEffect(() => {
    if (editingFolder !== null && folderInputRef.current) {
      folderInputRef.current.focus();
      folderInputRef.current.select();
    }
  }, [editingFolder]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const toggleGroupExpand = (groupId: string, isExpanded: boolean, e: MouseEvent) => {
    e.stopPropagation();
    (query ? setSearchExpandedGroups : setExpandedGroups)((prev) => ({
      ...prev,
      [groupId]: !isExpanded,
    }));
  };

  const getShapeDisplayName = (shape: WorkplaneShape): string => {
    if (shape.name?.trim() || shape.defaultNameOf) return displayShapeName(shape);
    if (shape.groupedShapes?.length) return t("shape.group");
    if (shape.importedMesh) return t("shape.importedMesh");
    if (shape.kind === "archPart" || (shape.kind === "polygon" && shape.polygonRoof) || ((shape.kind === "tube" || shape.kind === "ring") && shape.washer)) {
      return displayShapeName(shape);
    }
    const key = `shape.${shape.kind}` as MessageKey;
    const translated = t(key);
    return translated || shape.kind;
  };

  const getShapeKindSubtitle = (shape: WorkplaneShape): string => {
    if (shape.groupedShapes?.length) {
      // Says which it is even after a rename: a group (merged) or a bundle (parts stay what they are).
      const kindName = t(shape.groupOperation === "bundle" ? "shape.bundle" : "shape.group");
      return `${kindName} · ${tPlural(withoutWaitingPart(shape).groupedShapes!.length, "outliner.childrenOne", "outliner.children")}`;
    }
    // A rounded, hollowed or imported body says whether the STEP export can write it exactly (#1237).
    if (shape.kind === "mesh") return t(meshWritesExactly(shape) ? "shape.exactBody" : "shape.mesh");
    const key = `shape.${shape.kind}` as MessageKey;
    const translated = t(key);
    return translated || shape.kind;
  };

  const startRename = (shape: WorkplaneShape, e: MouseEvent) => {
    e.stopPropagation();
    // Lock shape (#1836): the name is held with the shape, so no field opens that would refuse what is typed into it.
    if (shape.shapeLocked) return;
    const initial = getShapeDisplayName(shape);
    editingIdRef.current = shape.id;
    editingDraftRef.current = initial;
    setEditingId(shape.id);
    setEditingDraft(initial);
  };

  const commitRename = () => {
    const id = editingIdRef.current;
    if (!id) return;
    editingIdRef.current = null;
    const shape = shapes.find((candidate) => candidate.id === id);
    const trimmed = editingDraftRef.current.trim();
    if (shape && onRenameShape && trimmed !== getShapeDisplayName(shape)) {
      onRenameShape(shape.id, trimmed);
    }
    setEditingId(null);
  };

  const cancelRename = () => {
    editingIdRef.current = null;
    setEditingId(null);
  };

  const commitRenameRef = useRef(commitRename);
  commitRenameRef.current = commitRename;

  // Clicking the 3D viewport or a movable panel header calls preventDefault() on pointerdown, so the input never
  // blurs on its own (Discussion #2662). Commit on any pointerdown outside the input without double-committing on blur.
  useEffect(() => {
    if (!editingId) return;
    const onOutsidePointerDown = (event: globalThis.PointerEvent) => {
      const input = editInputRef.current;
      if (!input || (event.target instanceof Node && input.contains(event.target))) return;
      commitRenameRef.current();
    };
    document.addEventListener("pointerdown", onOutsidePointerDown, true);
    return () => document.removeEventListener("pointerdown", onOutsidePointerDown, true);
  }, [editingId]);

  const startFolderRename = (folder: string) => {
    editingFolderRef.current = folder;
    setEditingFolder(folder);
  };

  const commitFolderRename = (value?: string) => {
    const folder = editingFolderRef.current;
    if (folder === null) return;
    editingFolderRef.current = null;
    setEditingFolder(null);
    const next = normalizeListFolderName(value ?? folderInputRef.current?.value ?? "");
    if (!next || next === folder) return;
    if (closedFoldersRef.current.includes(folder)) {
      keepClosedFolders([...closedFoldersRef.current.filter((name) => name !== folder && name !== next), next]);
    }
    folders?.onRename(folder, next);
  };

  const cancelFolderRename = () => {
    editingFolderRef.current = null;
    setEditingFolder(null);
  };

  const commitFolderRenameRef = useRef(commitFolderRename);
  commitFolderRenameRef.current = commitFolderRename;

  useEffect(() => {
    if (editingFolder === null) return;
    const onOutsidePointerDown = (event: globalThis.PointerEvent) => {
      const input = folderInputRef.current;
      if (!input || (event.target instanceof Node && input.contains(event.target))) return;
      commitFolderRenameRef.current();
    };
    document.addEventListener("pointerdown", onOutsidePointerDown, true);
    return () => document.removeEventListener("pointerdown", onOutsidePointerDown, true);
  }, [editingFolder]);

  const handleEditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      commitRename();
    } else if (e.key === "Escape") {
      e.preventDefault();
      markEscapeHandled(e.nativeEvent);
      cancelRename();
    }
  };

  /** The entry clicked last, where a Shift-click starts its run (Discussion #1683). */
  const lastClickedRef = useRef<string | null>(null);

  // As in a file manager (Discussion #1683): Ctrl or Cmd adds or takes away one entry, Shift selects the run of
  // entries from the last clicked one, in the order the list shows them; Ctrl+Shift adds that run.
  const handleRowClick = (shapeId: string, e: MouseEvent) => {
    const listedIds = shownIds;
    const click = { toggle: e.ctrlKey || e.metaKey || multiSelect, range: e.shiftKey };
    const anchor = objectListAnchor(listedIds, selectedIds, lastClickedRef.current);
    const { ids, mode } = objectListClickSelection(listedIds, selectedIds, anchor, shapeId, click);
    // A run keeps its start, so the next Shift-click measures from the same entry.
    lastClickedRef.current = click.range && anchor ? anchor : shapeId;
    onSelectShape(ids, mode);
  };

  // A long press on a row: a tablet has no Ctrl, and a body inside another one can often only be reached in the list.
  const longPressRef = useRef<{ pointerId: number; x: number; y: number; timer: number } | null>(null);
  // The click that follows the release of a long press, which would take the row straight out again.
  const swallowClickRef = useRef(false);
  const cancelLongPress = () => {
    if (longPressRef.current) window.clearTimeout(longPressRef.current.timer);
    longPressRef.current = null;
  };
  useEffect(() => cancelLongPress, []);
  const longPressHandlers = (shapeId: string) => onStartMultiSelect ? {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      cancelLongPress();
      swallowClickRef.current = false;
      if (e.pointerType === "mouse" || !(e.target instanceof Element)) return;
      // Not on a control in the row, and not on a part of an expanded group, whose own row lies inside this one.
      if (e.target.closest("button, input, textarea, select, a") || e.target.closest("li") !== e.currentTarget) return;
      const timer = window.setTimeout(() => {
        longPressRef.current = null;
        swallowClickRef.current = true;
        onStartMultiSelect();
        if (!selectedIds.includes(shapeId)) onSelectShape(shapeId, "toggle");
      }, LONG_PRESS_MS);
      longPressRef.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, timer };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const press = longPressRef.current;
      if (press && e.pointerId === press.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= LONG_PRESS_SLOP_PX) cancelLongPress();
    },
    onPointerUp: cancelLongPress,
    onPointerCancel: cancelLongPress,
    onClickCapture: (e: MouseEvent) => {
      if (!swallowClickRef.current) return;
      swallowClickRef.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
    // The browser's own menu for a long press (Android) does not belong here.
    onContextMenu: (e: MouseEvent) => {
      if (longPressRef.current || swallowClickRef.current) e.preventDefault();
    },
  } : {};

  useEffect(() => setSearchExpandedGroups({}), [query]);

  const searchLabels = (shape: WorkplaneShape) => [getShapeDisplayName(shape), getShapeKindSubtitle(shape)];
  const shapeMatches = (shape: WorkplaneShape) => shapeMatchesSearch(shape, query, searchLabels);
  const hasMatchingPart = (shape: WorkplaneShape) => partMatchesSearch(shape, query, searchLabels);

  const plateFilter = plateOnly && plates ? plates : null;
  const plateWorkspace = plateFilter?.workspace ?? null;
  const plateIndex = plateFilter?.active ?? 0;
  const plateShapes = useMemo(
    () => (plateWorkspace ? shapesOnPlate(plateWorkspace, shapes, plateIndex) : shapes),
    [shapes, plateWorkspace, plateIndex],
  );
  // The shown names follow the interface language, so both search and sorting depend on it.
  const language = getLanguage();
  const filteredShapes = useMemo(() => {
    if (!query) return plateShapes;
    // A folder found by its name shows all it holds.
    return plateShapes.filter((shape) => showInObjectList(shape, query, searchLabels)
      || Boolean(shape.listFolder && normalizeObjectListQuery(shape.listFolder).includes(query)));
  }, [plateShapes, query, language]);

  const sortShapes = (list: WorkplaneShape[]) => sortObjectList(list, order, hasOwnShapeName, getShapeDisplayName, language);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- sortShapes reads only order and language besides the list
  const listedShapes = useMemo(() => sortShapes(filteredShapes), [filteredShapes, order, language]);

  // The rows: a folder where its first object stands; sorted by name, the folders come first, A to Z.
  // Only whether there are folders counts here: the editor hands a new `folders` object on every render, which must not
  // sort the list again each time (Antigravity, round 29).
  const foldersOn = Boolean(folders);
  const entries = useMemo(() => {
    const list = foldersOn ? listEntries(listedShapes) : listedShapes.map((shape): ListEntry<WorkplaneShape> => ({ shape }));
    if (order !== "name") return list;
    const collator = new Intl.Collator(language, { numeric: true, sensitivity: "base" });
    return [
      ...list.flatMap((entry) => (entry.folder === undefined ? [] : [entry])).sort((a, b) => collator.compare(a.folder, b.folder)),
      ...list.filter((entry) => entry.folder === undefined),
    ];
  }, [listedShapes, foldersOn, order, language]);
  const closedFolderSet = useMemo(() => new Set(closedFolders), [closedFolders]);
  const folderOpen = (folder: string) => Boolean(query) || !closedFolderSet.has(folder);
  const allByFolder = useMemo(() => {
    const map = new Map<string, WorkplaneShape[]>();
    for (const shape of shapes) {
      const folder = shape.listFolder;
      if (!folder) continue;
      const list = map.get(folder);
      if (list) list.push(shape);
      else map.set(folder, [shape]);
    }
    return map;
  }, [shapes]);
  /** The objects with a row of their own on screen, top to bottom: what a Shift-click runs over. */
  const shownIds = useMemo(
    () => entries.flatMap((entry) => (entry.folder === undefined ? [entry.shape.id] : Boolean(query) || !closedFolderSet.has(entry.folder) ? entry.shapes.map((shape) => shape.id) : [])),
    [entries, query, closedFolderSet],
  );

  // The handle on each row puts a shape elsewhere in the design's own order; a sorted or filtered list has no such order to change.
  const canReorder = Boolean(onMoveShape) && order === "added" && !query && !plateFilter
    && (listedShapes.length > 1 || Boolean(folders && listedShapes[0]?.listFolder));
  const [draggedId, setDraggedId] = useState<string | null>(null);
  // The group a dragged part comes from: dropped back on it, it stays where it is.
  const [draggedFrom, setDraggedFrom] = useState<string | undefined>(undefined);
  // Where the dragged one would go: in front of a shape (null is the end of the list) or into an expanded group.
  const [dropTarget, setDropTarget] = useState<DropTarget | undefined>(undefined);
  const dropIntoId = dropTarget && "into" in dropTarget ? dropTarget.into : undefined;
  // The same as a ref, so a quick press and release still finds it before the next render; `fromGroup` for a group's part.
  const draggedRef = useRef<{ id: string; pointerId: number; heldBy: Element | null; fromGroup?: string; folder?: string } | null>(null);
  const listWrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const shownIdsRef = useRef(shownIds);
  shownIdsRef.current = shownIds;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const selectionKey = selectedIds.join("\0");

  const prevSelectedIdsRef = useRef<readonly string[]>([]);

  // Follow the selection when it changes (Discussion #2662): scroll to the newly added visible row when offscreen,
  // leaving already-visible rows untouched and avoiding jumps on range/multi-add selections or deselections.
  useEffect(() => {
    const previousIds = prevSelectedIdsRef.current;
    const currentIds = selectedIdsRef.current;
    prevSelectedIdsRef.current = currentIds;

    const container = listWrapRef.current;
    const list = listRef.current;
    if (!container || !list) return;

    let containerRect: DOMRect | null = null;
    const getContainerRect = () => (containerRect ??= container.getBoundingClientRect());
    let rowsById: Map<string, HTMLElement> | null = null;
    const getRowLine = (id: string): HTMLElement | null => {
      if (!rowsById) {
        rowsById = new Map();
        for (const candidate of list.querySelectorAll<HTMLElement>("li[data-shape-id]")) {
          const shapeId = candidate.dataset.shapeId;
          if (shapeId) rowsById.set(shapeId, candidate);
        }
      }
      const row = rowsById.get(id);
      if (!row) return null;
      return row.querySelector<HTMLElement>(":scope > .outliner-row-main") ?? row;
    };

    const targetId = targetRowIdForSelection(previousIds, currentIds, shownIdsRef.current, {
      dragging: Boolean(draggedRef.current),
      collapsed: collapsedRef.current,
      isRowVisible: (id) => {
        const line = getRowLine(id);
        if (!line) return false;
        const rowRect = line.getBoundingClientRect();
        return isRowFullyVisible(getContainerRect(), rowRect);
      },
    });
    if (!targetId) return;

    const line = getRowLine(targetId);
    if (!line) return;
    const rect = getContainerRect();
    const rowRect = line.getBoundingClientRect();
    const nextTop = nextScrollTopForRow(
      { top: rect.top, bottom: rect.bottom, scrollTop: container.scrollTop },
      { top: rowRect.top, bottom: rowRect.bottom },
    );
    if (nextTop !== null) {
      container.scrollTop = nextTop;
    }
  }, [selectionKey]);
  /** The rows as last measured, in offsets from the top of the list; every render may change them, so it measures again. */
  const rowBoundsRef = useRef<RowBounds[] | null>(null);
  useLayoutEffect(() => {
    rowBoundsRef.current = null;
  });

  /**
   * The upper half of a row's own line puts the dragged shape in front of it; below that, an expanded group
   * takes it in, down to its last part (Discussion #1338).
   */
  const dropTargetAt = (clientY: number, dragged: { id: string; folder?: string }): DropTarget => {
    const list = listRef.current;
    if (!list) return { before: null };
    // The rows are measured once and kept as offsets from the top of the list, so a long list is not measured row by
    // row on every move of the pointer; scrolling or moving the panel shifts the list as a whole and is read anew.
    const rows = rowBoundsRef.current ?? (rowBoundsRef.current = measureRows(list));
    const y = clientY - list.getBoundingClientRect().top;
    for (const row of rows) {
      if (y < row.middle) return { before: row.id, folder: row.folder };
      // A whole folder goes in front of a row it is over, never into a folder or a group.
      if (dragged.folder !== undefined && (row.isFolder !== undefined || row.takesParts) && y < row.bottom) return { before: row.id, folder: row.folder };
      if (row.isFolder !== undefined && y < row.bottom) return { intoFolder: row.isFolder };
      if (row.takesParts && y < row.bottom) return { into: row.id ?? "" };
      if (row.folderEnd !== undefined && row.folder !== undefined && y < row.folderEnd) {
        // Let go on itself, the last one stays where it is.
        if (row.id === dragged.id) return { before: row.id, folder: row.folder };
        return { before: afterListFolder(shapes, row.folder, [dragged.id]), folder: row.folder, after: row.id ?? undefined };
      }
    }
    return { before: null };
  };

  /** `folder` instead of an id drags a whole folder. */
  const startDrag = (id: string, e: PointerEvent<HTMLElement>, fromGroup?: string, folder?: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (dragHeldByAnotherPointer(draggedRef.current, e.pointerId)) return;
    capturePointer(e.currentTarget, e.pointerId);
    draggedRef.current = { id, pointerId: e.pointerId, heldBy: e.currentTarget, fromGroup, folder };
    setDraggedId(id);
    setDraggedFrom(fromGroup);
    setDropTarget(undefined);
  };

  const moveDrag = (e: PointerEvent<HTMLElement>) => {
    if (!draggedRef.current || draggedRef.current.pointerId !== e.pointerId) return;
    const next = dropTargetAt(e.clientY, draggedRef.current);
    // The same place as before keeps the list as it is: no render on every move of the pointer.
    setDropTarget((previous) => (previous && sameDropTarget(previous, next) ? previous : next));
  };

  const endDrag = (e: PointerEvent<HTMLElement>, drop: boolean) => {
    const dragged = draggedRef.current;
    if (!dragged || dragged.pointerId !== e.pointerId) return;
    draggedRef.current = null;
    setDraggedId(null);
    setDraggedFrom(undefined);
    setDropTarget(undefined);
    if (!drop) return;
    const target = dropTargetAt(e.clientY, dragged);
    const { id, fromGroup, folder } = dragged;
    if (folder !== undefined) {
      moveFolder(folder, target);
      return;
    }
    if (!fromGroup) {
      if ("into" in target) {
        if (target.into !== id) void onAddToGroup?.([id], target.into);
        return;
      }
      const from = shapes.find((shape) => shape.id === id)?.listFolder;
      if ("intoFolder" in target) {
        if (from !== target.intoFolder) folders?.onArrange([id], afterListFolder(shapes, target.intoFolder, [id]), target.intoFolder);
      } else if (folders && (from || target.folder)) {
        folders.onArrange([id], target.before, target.folder);
      } else {
        onMoveShape?.(id, target.before);
      }
      return;
    }
    // A part dropped back on its own group stays in it.
    if ("into" in target && target.into === fromGroup) return;
    if (!onTakeOutOfGroup) return;
    if (!("into" in target)) {
      // Out of the group, then into the folder dropped on - or out of the group's folder.
      const folderTo = "intoFolder" in target ? target.intoFolder : target.folder;
      const before = "intoFolder" in target ? afterListFolder(shapes, target.intoFolder, [id]) : target.before;
      const group = shapes.find((shape) => shape.id === fromGroup);
      const groupFolder = group?.listFolder;
      // A group of objects from several folders remembers them; the part goes where it is dropped all the same.
      const partFolder = group?.groupedShapes?.find((part) => part.id === id)?.listFolder;
      void onTakeOutOfGroup(fromGroup, id, before).then((outcome) => {
        const loose = outcome.ok ? outcome.partIds?.[0] : undefined;
        // A group left with one part is that part now: in front of the group is in front of it.
        const place = before === fromGroup ? (outcome.ok ? outcome.partIds?.[1] : undefined) ?? before : before;
        if (loose && (folderTo || groupFolder || partFolder)) folders?.onArrange([loose], place, folderTo, true);
      });
      return;
    }
    // Onto another expanded group: out of the one, into the other.
    const into = target.into;
    void onTakeOutOfGroup(fromGroup, id, into).then((outcome) => {
      const loose = outcome.ok ? outcome.partIds?.[0] : undefined;
      // One step to undo for the whole move.
      if (loose) return onAddToGroup?.([loose], into, true);
    });
  };

  /** A whole folder moved: it goes between the other rows, never into a folder or a group. */
  const moveFolder = (folder: string, target: DropTarget) => {
    const members = shapes.filter((shape) => shape.listFolder === folder).map((shape) => shape.id);
    // Over a row a folder is only ever put in front of it (see dropTargetAt).
    if (!("before" in target) || target.folder === folder) return;
    // In front of an object in another folder is in front of that folder; behind its last one is behind it.
    const before = target.folder && !target.after
      ? (shapes.find((shape) => shape.listFolder === target.folder)?.id ?? null)
      : target.before;
    folders?.onArrange(members, before, folder);
  };

  /** One place up or down among its neighbours: the objects of its folder, or the rows beside the folders. */
  const stepInList = (index: number, up: boolean, ids: string[], neighbours: string[][], folder: string | undefined) => {
    if (up ? index <= 0 : index < 0 || index >= neighbours.length - 1) return;
    const before = up ? neighbours[index - 1][0] : (neighbours[index + 2]?.[0] ?? (folder ? afterListFolder(shapes, folder, ids) : null));
    folders?.onArrange(ids, before, folder);
  };
  const entryIds = () => entries.map((entry) => (entry.folder === undefined ? [entry.shape.id] : entry.shapes.map((shape) => shape.id)));

  /**
   * Arrow keys on a focused handle move the shape one place. They stay with the handle: the editor
   * would otherwise move the selected part or turn the view at the same time (#1277).
   */
  const handleKeyDown = (id: string, e: KeyboardEvent<HTMLElement>) => {
    if (e.key.startsWith("Arrow")) {
      e.stopPropagation();
      e.nativeEvent.stopPropagation();
    }
    if (listFolderNames(shapes).length && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const entry = entries.find((candidate) => candidate.folder !== undefined && candidate.shapes.some((shape) => shape.id === id));
      const neighbours = entry?.folder !== undefined ? entry.shapes.map((shape) => [shape.id]) : entryIds();
      stepInList(neighbours.findIndex((ids) => ids[0] === id), e.key === "ArrowUp", [id], neighbours, entry?.folder);
      return;
    }
    const index = listedShapes.findIndex((shape) => shape.id === id);
    if (e.key === "ArrowUp" && index > 0) {
      e.preventDefault();
      onMoveShape?.(id, listedShapes[index - 1].id);
    } else if (e.key === "ArrowDown" && index >= 0 && index < listedShapes.length - 1) {
      e.preventDefault();
      onMoveShape?.(id, listedShapes[index + 2]?.id ?? null);
    }
  };

  /**
   * A group's parts; while searching, only the matches and the groups that lead to them, nested as deep as needed.
   * A group found by its own name shows all its parts, or opening it would show nothing.
   */
  const renderGroupParts = (parts: WorkplaneShape[], depth: number, showAll: boolean, group?: WorkplaneShape): ReactElement[] =>
    sortShapes(parts).flatMap((child, index) => {
      const leadsToMatch = hasMatchingPart(child);
      if (!showAll && !shapeMatches(child) && !leadsToMatch) return [];
      const childDisplayName = getShapeDisplayName(child);
      const childHoldsLock = holdsShapeLock(child);
      const childInnerLocked = !child.shapeLocked ? firstInnerShapeLocked(child) : null;
      const childLockTitle = childInnerLocked
        ? t("status.shapeLockRefusedInner", { name: getShapeDisplayName(childInnerLocked) })
        : t("status.shapeLockHeld", { name: childDisplayName });
      // A part of a group in the list opens the group with that part selected (Discussion #1316); Done puts it back.
      const openPart = group && onOpenGroupPart && child.id ? () => onOpenGroupPart(group.id, child.id) : undefined;
      const openTitle = group ? t(group.groupOperation === "bundle" ? "group.editBundle" : "group.edit") : undefined;
      // A part of an editable group has a handle too: dragged out, it lies loose again (Discussion #1338).
      const canTakeOut = Boolean(group && order === "added" && !query && !plateFilter && onTakeOutOfGroup && child.id && !depth && !openParts.size && !group.shapeLocked);
      const row = (
        <li
          key={child.id || `${depth}-${index}`}
          className={`outliner-child-item ${openPart ? "opens-group" : ""} ${draggedId && draggedId === child.id ? "dragging" : ""}`}
          style={depth ? { paddingInlineStart: depth * 14 } : undefined}
          {...(openPart ? {
            role: "button",
            tabIndex: 0,
            title: openTitle,
            "data-testid": "outliner-group-part",
            onClick: (event: MouseEvent) => { event.stopPropagation(); openPart(); },
            onKeyDown: (event: KeyboardEvent) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              event.stopPropagation();
              openPart();
            },
          } : {})}
        >
          {canTakeOut && group ? (
            <button
              type="button"
              className="outliner-drag-handle"
              title={t("outliner.takeOutOfGroup")}
              aria-label={t("outliner.takeOutOfGroup")}
              data-testid="outliner-part-handle"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => startDrag(child.id, e, group.id)}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, true)}
              onPointerCancel={(e) => endDrag(e, false)}
              onLostPointerCapture={(e) => endDrag(e, false)}
            >
              <GripVertical size={12} />
            </button>
          ) : null}
          <span
            className={`outliner-swatch small ${child.hole ? "swatch-hole" : ""}`}
            style={{ backgroundColor: child.hole ? undefined : child.color }}
          />
          <span className="outliner-child-name" title={childDisplayName}>
            {childDisplayName}
          </span>
          {childHoldsLock ? (
            <span
              className="outliner-child-shape-lock"
              title={childLockTitle}
              aria-label={childLockTitle}
              data-testid="outliner-child-shape-lock"
            >
              <ShieldCheck size={12} aria-hidden="true" />
            </span>
          ) : null}
          <SolidHoleBadge hole={Boolean(child.hole)} small />
        </li>
      );
      return leadsToMatch && child.groupedShapes ? [row, ...renderGroupParts(child.groupedShapes, depth + 1, false)] : [row];
    });

  /** The mark showing where the dragged row would land, in front of this one or behind the last. */
  function dropMark(id: string, folder: string | undefined) {
    if (!draggedId || !dropTarget || !("before" in dropTarget)) return "";
    if (dropTarget.after !== undefined) return dropTarget.after === id ? "drop-after" : "";
    if (dropTarget.before === id && dropTarget.folder === folder) return "drop-before";
    const lastEntry = entries[entries.length - 1];
    const lastId = lastEntry?.folder === undefined ? lastEntry?.shape.id : lastEntry.shapes[lastEntry.shapes.length - 1].id;
    return dropTarget.before === null && id === lastId ? "drop-after" : "";
  }

  function renderFolderRow(folder: string, members: WorkplaneShape[]): ReactElement {
    const open = folderOpen(folder);
    // Everything in it, also what a search or the plate filter leaves out: the buttons act on the whole folder.
    // A click on the row selects only what is listed, so Delete takes nothing that is out of sight.
    const all = allByFolder.get(folder) ?? members;
    const allSelected = members.every((shape) => selectedSet.has(shape.id));
    const allHidden = all.every((shape) => shape.hidden);
    const allLocked = all.every((shape) => shape.locked);
    const before = draggedId && dropTarget && "before" in dropTarget && dropTarget.before === members[0].id && dropTarget.folder === undefined;
    const into = draggedId && dropTarget && "intoFolder" in dropTarget && dropTarget.intoFolder === folder;
    // Dropped at the end of the list under this folder, closed and last: its last row is not shown, so the folder shows the mark (round 23).
    const after = draggedId && dropTarget && "before" in dropTarget && dropTarget.before === null && dropTarget.after === undefined
      && !open && entries[entries.length - 1]?.folder === folder;
    return (
      <li
        key={`folder:${folder}`}
        data-folder={folder}
        data-first-id={members[0].id}
        data-testid="outliner-folder"
        className={`outliner-item outliner-folder ${allSelected ? "selected" : ""} ${allHidden ? "hidden-shape" : ""} ${allLocked ? "locked-shape" : ""} ${before ? "drop-before" : ""} ${after ? "drop-after" : ""} ${into ? "drop-into" : ""} ${draggedId === `folder:${folder}` ? "dragging" : ""}`}
        role="option"
        aria-selected={allSelected}
        onMouseDown={(e) => {
          if ((e.shiftKey || e.ctrlKey || e.metaKey) && !(e.target instanceof HTMLInputElement)) {
            blurActiveTextField(e.currentTarget);
            e.preventDefault();
          }
        }}
        onClick={(e) => {
          // The folder's row selects what it lists; Ctrl, Cmd, Shift or Select multiple adds them, or takes them out again.
          const ids = members.map((shape) => shape.id);
          const adding = e.ctrlKey || e.metaKey || e.shiftKey || multiSelect;
          const idSet = adding ? new Set(ids) : null;
          const next = !idSet ? ids : allSelected ? selectedIds.filter((id) => !idSet.has(id)) : [...selectedIds.filter((id) => !idSet.has(id)), ...ids];
          onSelectShape(next, "replace");
        }}
      >
        <div className="outliner-row-main">
          {canReorder ? (
            <button
              type="button"
              className="outliner-drag-handle"
              title={t("folders.move")}
              aria-label={t("folders.move")}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => startDrag(`folder:${folder}`, e, undefined, folder)}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, true)}
              onPointerCancel={(e) => endDrag(e, false)}
              onLostPointerCapture={(e) => endDrag(e, false)}
              onKeyDown={(e) => {
                if (e.key.startsWith("Arrow")) {
                  e.stopPropagation();
                  e.nativeEvent.stopPropagation();
                }
                if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                e.preventDefault();
                const neighbours = entryIds();
                const ids = members.map((shape) => shape.id);
                // The rows beside it are its neighbours, and its objects keep their folder.
                stepInList(neighbours.findIndex((row) => row[0] === ids[0]), e.key === "ArrowUp", ids, neighbours, folder);
              }}
            >
              <GripVertical size={14} />
            </button>
          ) : null}
          <button
            type="button"
            className="outliner-expand-toggle"
            aria-expanded={open}
            aria-label={open ? t("outliner.collapse") : t("outliner.expand")}
            onClick={(e) => {
              e.stopPropagation();
              keepClosedFolders(open ? [...closedFolders, folder] : closedFolders.filter((name) => name !== folder));
            }}
          >
            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          <Folder size={14} className="outliner-folder-icon" aria-hidden="true" />
          <div className="outliner-info">
            {editingFolder === folder ? (
              <input
                ref={folderInputRef}
                className="outliner-rename-input"
                defaultValue={folder}
                maxLength={MAX_LIST_FOLDER_NAME}
                aria-label={t("folders.rename")}
                onBlur={(e) => commitFolderRename(e.currentTarget.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitFolderRename(e.currentTarget.value);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    markEscapeHandled(e.nativeEvent);
                    cancelFolderRename();
                  }
                }}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <div className="outliner-label-group" onDoubleClick={() => startFolderRename(folder)}>
                <span className="outliner-shape-name" title={folder}>{folder}</span>
                <span className="outliner-shape-kind" title={`${t("folders.kind")} · ${all.length}`}>{`${t("folders.kind")} · ${all.length}`}</span>
              </div>
            )}
          </div>
          <div className="outliner-row-actions">
            <button
              type="button"
              className="outliner-action-btn rename-btn"
              title={t("folders.rename")}
              aria-label={t("folders.rename")}
              onClick={(e) => {
                e.stopPropagation();
                startFolderRename(folder);
              }}
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              className="outliner-action-btn rename-btn"
              title={t("folders.remove")}
              aria-label={t("folders.remove")}
              data-testid="outliner-folder-remove"
              onClick={(e) => {
                e.stopPropagation();
                folders?.onRemove(folder);
              }}
            >
              <FolderX size={14} />
            </button>
            <button
              type="button"
              className={`outliner-action-btn ${allLocked ? "active-locked" : ""}`}
              title={allLocked ? t("folders.unlock") : t("folders.lock")}
              aria-label={allLocked ? t("folders.unlock") : t("folders.lock")}
              onClick={(e) => {
                e.stopPropagation();
                folders?.onToggleLock(folder);
              }}
            >
              {allLocked ? <Lock size={14} /> : <Unlock size={14} />}
            </button>
            <button
              type="button"
              className={`outliner-action-btn ${allHidden ? "active-hidden" : ""}`}
              title={allHidden ? t("folders.show") : t("folders.hide")}
              aria-label={allHidden ? t("folders.show") : t("folders.hide")}
              onClick={(e) => {
                e.stopPropagation();
                folders?.onToggleHidden(folder);
              }}
            >
              {allHidden ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </div>
        {open ? (
          <ul className="outliner-folder-list" role="group" aria-label={folder}>
            {members.map((shape) => renderShapeRow(shape, folder))}
          </ul>
        ) : null}
      </li>
    );
  }

  function renderShapeRow(shape: WorkplaneShape, inFolder?: string): ReactElement {
    const isSelected = selectedSet.has(shape.id);
    const isGroup = Boolean(shape.groupedShapes && shape.groupedShapes.length > 0);
    // A search that finds parts inside a group opens it to show them.
    const isExpanded = query
      ? (searchExpandedGroups[shape.id] ?? hasMatchingPart(shape))
      : Boolean(expandedGroups[shape.id]);
    const displayName = getShapeDisplayName(shape);
    const subtitle = getShapeKindSubtitle(shape);
    // An expanded group takes in a shape dropped on its parts (Discussion #1338); a collapsed one is only a place in the order.
    const takesParts = isGroup && isExpanded && canReorder && Boolean(onAddToGroup) && !openParts.size && !shape.locked && !shape.shapeLocked;

    return (
      <li
        key={shape.id}
        data-shape-id={shape.id}
        data-in-folder={inFolder}
        data-takes-parts={takesParts ? "true" : undefined}
        className={`outliner-item ${draggedId === shape.id ? "dragging" : ""} ${draggedId && dropIntoId === shape.id && draggedId !== shape.id && draggedFrom !== shape.id ? "drop-into" : ""} ${dropMark(shape.id, inFolder)} ${isSelected ? "selected" : ""} ${shape.hidden ? "hidden-shape" : ""} ${shape.locked ? "locked-shape" : ""} ${openParts.has(shape.id) ? "open-group-part" : ""}`}
        role="option"
        aria-selected={isSelected}
        onMouseDown={(e) => {
          // Shift- and Ctrl-click would otherwise highlight text across the rows.
          if ((e.shiftKey || e.ctrlKey || e.metaKey) && !(e.target instanceof HTMLInputElement)) {
            blurActiveTextField(e.currentTarget);
            e.preventDefault();
          }
        }}
        onClick={(e) => {
          // Not on to the folder's row around it, which would select the whole folder.
          e.stopPropagation();
          handleRowClick(shape.id, e);
        }}
        {...longPressHandlers(shape.id)}
      >
        <div className="outliner-row-main">
          {canReorder ? (
            <button
              type="button"
              className="outliner-drag-handle"
              title={t("outliner.moveShape")}
              aria-label={t("outliner.moveShape")}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => startDrag(shape.id, e)}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, true)}
              onPointerCancel={(e) => endDrag(e, false)}
              onLostPointerCapture={(e) => endDrag(e, false)}
              onKeyDown={(e) => handleKeyDown(shape.id, e)}
            >
              <GripVertical size={14} />
            </button>
          ) : null}
          {isGroup ? (
            <button
              type="button"
              className="outliner-expand-toggle"
              aria-expanded={isExpanded}
              onClick={(e) => toggleGroupExpand(shape.id, isExpanded, e)}
              aria-label={isExpanded ? t("outliner.collapse") : t("outliner.expand")}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : (
            <span className="outliner-expand-spacer" />
          )}

          {onSelectSameColor ? (
            // The swatch selects every visible shape of its colour; Ctrl, Cmd or Shift adds them (Discussion #1839).
            <button
              type="button"
              className={`outliner-swatch ${shape.hole ? "swatch-hole" : ""}`}
              style={{ backgroundColor: shape.hole ? undefined : shape.color }}
              title={t("outliner.selectSameColor")}
              aria-label={t("outliner.selectSameColor")}
              data-testid="outliner-same-colour"
              onClick={(e) => {
                e.stopPropagation();
                onSelectSameColor(shape.id, e.ctrlKey || e.metaKey || e.shiftKey);
              }}
            />
          ) : (
            <span
              className={`outliner-swatch ${shape.hole ? "swatch-hole" : ""}`}
              style={{ backgroundColor: shape.hole ? undefined : shape.color }}
              title={shape.hole ? t("outliner.hole") : t("outliner.solid")}
            />
          )}

          <div className="outliner-info">
            {editingId === shape.id ? (
              <input
                ref={editInputRef}
                className="outliner-rename-input"
                aria-label={t("outliner.rename")}
                value={editingDraft}
                onChange={(e) => {
                  editingDraftRef.current = e.target.value;
                  setEditingDraft(e.target.value);
                }}
                onBlur={commitRename}
                onKeyDown={handleEditKeyDown}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <div className="outliner-label-group" onDoubleClick={(e) => startRename(shape, e)}>
                <span className="outliner-shape-name" title={displayName}>
                  {isGroup ? (
                    // The marks of the toolbar buttons that made it, so the list and the ribbon agree.
                    shape.groupOperation === "bundle"
                      ? <ToolbarBundleIcon className="outliner-kind-icon" />
                      : <ToolbarGroupIcon className="outliner-kind-icon" />
                  ) : null}
                  {displayName}
                </span>
                <span className="outliner-shape-kind" title={subtitle}>{subtitle}</span>
              </div>
            )}
          </div>

          <div className="outliner-badges">
            <SolidHoleBadge hole={Boolean(shape.hole)} />
          </div>

          <div className="outliner-row-actions">
            {isGroup && onOpenGroup && !groupHeld(shape) && (!openParts.size || openParts.has(shape.id)) ? (
              <button
                type="button"
                className="outliner-action-btn open-group-btn"
                title={t(shape.groupOperation === "bundle" ? "group.editBundle" : "group.edit")}
                aria-label={t(shape.groupOperation === "bundle" ? "group.editBundle" : "group.edit")}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenGroup(shape.id);
                }}
              >
                <FolderOpen size={13} />
              </button>
            ) : null}
            {onRenameShape && editingId !== shape.id && !shape.shapeLocked ? (
              <button
                type="button"
                className="outliner-action-btn rename-btn"
                title={t("outliner.rename")}
                aria-label={t("outliner.rename")}
                onClick={(e) => startRename(shape, e)}
              >
                <Pencil size={13} />
              </button>
            ) : null}
            {holdsShapeLock(shape) || onToggleShapeLock ? (
              // The shield locks the shape and unlocks it, as in the settings (#1277). A locked shape — or a group
              // holding one inside (#2517) — always shows it; the open one only on the selected row and under the mouse.
              <button
                type="button"
                className={`outliner-action-btn ${holdsShapeLock(shape) ? "active-locked" : "shape-lock-btn"}`}
                title={holdsShapeLock(shape) ? t("contextMenu.unlockShape") : t("contextMenu.lockShapeHint")}
                aria-label={holdsShapeLock(shape) ? t("contextMenu.unlockShape") : t("contextMenu.lockShape")}
                aria-pressed={holdsShapeLock(shape)}
                data-testid="outliner-shape-lock"
                disabled={!onToggleShapeLock}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleShapeLock?.(shape.id);
                }}
              >
                {holdsShapeLock(shape) ? <ShieldCheck size={14} /> : <Shield size={14} />}
              </button>
            ) : null}
            <button
              type="button"
              className={`outliner-action-btn ${shape.locked ? "active-locked" : ""}`}
              title={shape.locked ? t("outliner.unlock") : t("outliner.lock")}
              aria-label={shape.locked ? t("outliner.unlock") : t("outliner.lock")}
              onClick={(e) => {
                e.stopPropagation();
                onToggleLock(shape.id);
              }}
            >
              {shape.locked ? <Lock size={14} /> : <Unlock size={14} />}
            </button>
            <button
              type="button"
              className={`outliner-action-btn ${shape.hidden ? "active-hidden" : ""}`}
              title={shape.hidden ? t("outliner.show") : t("outliner.hide")}
              aria-label={shape.hidden ? t("outliner.show") : t("outliner.hide")}
              onClick={(e) => {
                e.stopPropagation();
                onToggleHidden(shape.id);
              }}
            >
              {shape.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </div>

        {isGroup && isExpanded && shape.groupedShapes ? (
          <ul className="outliner-children-list">
            {renderGroupParts(withoutWaitingPart(shape).groupedShapes!, 0, !query || shapeMatches(shape), (!openParts.size || openParts.has(shape.id)) && !groupHeld(shape) ? shape : undefined)}
          </ul>
        ) : null}
      </li>
    );
  }

  return (
    <div
      ref={movable.panelRef}
      className={`outliner-panel ${movable.dragging ? "moving" : ""} ${collapsed ? "collapsed" : ""}`}
      style={width === null ? movable.style : { ...movable.style, width }}
      inert={inert}
      role="region"
      aria-label={t("outliner.title")}
      data-help-section-all="objectList"
    >
      <header className="outliner-header" title={t("outliner.moveHint")} {...movable.handleProps}>
        <div className="outliner-title-wrap">
          <button
            className="outliner-close-button outliner-collapse-button"
            type="button"
            aria-label={collapsed ? t("outliner.expandPanel") : t("outliner.collapsePanel")}
            title={collapsed ? t("outliner.expandPanel") : t("outliner.collapsePanel")}
            aria-expanded={!collapsed}
            onClick={toggleCollapsed}
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
          <ListTree size={16} aria-hidden="true" className="outliner-header-icon" />
          <strong title={t("outliner.title")}>{t("outliner.title")}</strong>
          <span className="outliner-count-badge">{plateFilter ? `${plateShapes.length}/${shapes.length}` : shapes.length}</span>
        </div>
        <div className="outliner-header-actions">
          {collapsed || !onNewDesignFromSelection ? null : (
            <button
              className="outliner-close-button outliner-sort-button"
              type="button"
              aria-label={t("newFromSelection.command")}
              title={t("newFromSelection.hint")}
              data-testid="outliner-new-design-from-selection"
              disabled={selectedIds.length === 0}
              onClick={onNewDesignFromSelection}
            >
              <FilePlus2 size={16} />
            </button>
          )}
          {collapsed || !folders ? null : (
            <button
              className="outliner-close-button outliner-sort-button"
              type="button"
              aria-label={t("folders.fromSelection")}
              title={t("folders.fromSelectionHint")}
              data-testid="outliner-new-folder"
              disabled={selectedIds.length === 0}
              onClick={folders.onCreate}
            >
              <FolderPlus size={16} />
            </button>
          )}
          {collapsed || !plates ? null : (
            <button
              className={`outliner-close-button outliner-sort-button ${plateOnly ? "active" : ""}`}
              type="button"
              aria-pressed={plateOnly}
              aria-label={t(plateOnly ? "outliner.allPlates" : "outliner.plateOnly")}
              title={t(plateOnly ? "outliner.allPlates" : "outliner.plateOnly")}
              onClick={togglePlateOnly}
            >
              <LayoutGrid size={16} />
            </button>
          )}
          {collapsed ? null : (
            <button
              className={`outliner-close-button outliner-sort-button ${order === "name" ? "active" : ""}`}
              type="button"
              aria-pressed={order === "name"}
              aria-label={t(order === "name" ? "outliner.sortAsAdded" : "outliner.sortByName")}
              title={t(order === "name" ? "outliner.sortAsAdded" : "outliner.sortByName")}
              onClick={toggleOrder}
            >
              <ArrowDownAZ size={16} />
            </button>
          )}
          <GuideHelpLink section="objectList" className="outliner-help-link" />
          <button
            className="outliner-close-button"
            type="button"
            aria-label={t("panel.close", { title: t("outliner.title") })}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>
      </header>

      {!collapsed && selectionSets ? (
        <SelectionSetsSection
          sets={selectionSets.sets}
          shapes={shapes}
          selectedIds={selectedIds}
          renaming={selectionSets.renaming}
          onSave={selectionSets.onSave}
          onSelect={selectionSets.onSelect}
          onRename={selectionSets.onRename}
          onRemove={selectionSets.onRemove}
          onRenameStarted={selectionSets.onRenameStarted}
        />
      ) : null}
      {!collapsed && (shapes.length > 4 || Boolean(filterText)) ? (
        <div className="outliner-search-wrap">
          <Search size={14} className="outliner-search-icon" aria-hidden="true" />
          <input
            className="outliner-search-input"
            type="text"
            placeholder={t("outliner.search")}
            aria-label={t("outliner.search")}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.stopPropagation();
                markEscapeHandled(e.nativeEvent);
                if (filterText) setFilterText("");
                else e.currentTarget.blur();
              }
            }}
          />
          {filterText ? (
            <button
              className="outliner-search-clear"
              type="button"
              onClick={() => setFilterText("")}
              aria-label={t("outliner.clearSearch")}
            >
              <X size={12} />
            </button>
          ) : null}
        </div>
      ) : null}

      {collapsed ? null : (
        <div ref={listWrapRef} className="outliner-list-wrap">
          {listedShapes.length === 0 ? (
            <div className="outliner-empty-state">
              <span>{t(filterText ? "outliner.noMatches" : plateFilter && shapes.length > 0 ? "outliner.emptyPlate" : "outliner.empty")}</span>
            </div>
          ) : (
            <ul ref={listRef} className="outliner-list" role="listbox" aria-multiselectable="true">
              {entries.map((entry) => (entry.folder === undefined ? renderShapeRow(entry.shape) : renderFolderRow(entry.folder, entry.shapes)))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
});
