"use client";

import { VIEW_BAR_COMMAND_EVENT, VIEW_BAR_COMMANDS } from "@/lib/viewBarHidden";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { GridEyeIcon } from "@/components/GridEyeIcon";
import { FocusModeBar } from "@/components/workplane/FocusModeBar";
import { FavoriteContextMenu, FavoritesFloatingBar, FavoritesRibbonGroup, TOUCH_HOLD_MS, TOUCH_SLOP, type FavoriteItem, type FavoriteMenuState } from "@/components/workplane/FavoritesBar";
import { RibbonGroupMenu, ribbonGroupNeighbours, type RibbonGroupMenuState } from "@/components/workplane/RibbonGroupMenu";
import { setFavoriteToolLabels, useFavoriteTools } from "@/lib/favoriteTools";
import { ProjectNameField } from "@/components/workplane/ProjectNameField";
import { comboLabel } from "@/lib/keyNames";
import { pressedKey } from "@/lib/keyPressed";
import { copiedSurfaceTexture } from "@/lib/surfaceTextureMemory";
import { editorEditKeysHeld, editorKeysHeld } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { moveMenuFocus } from "@/lib/menuKeys";
import { parseMeasurementInput } from "@/lib/measurementUnits";
import { FOCUS_MODE_CHANGE_EVENT, FOCUS_MODE_SHORTCUT } from "@/lib/focusMode";
import type { ViewMode } from "@/lib/viewMode";
import { ShapeMenuPanel } from "@/components/workplane/ShapeMenuPanel";
import { MyShapeTileButton } from "@/components/workplane/MyShapesSection";
import { ShapeLibraryList } from "@/components/workplane/ShapeLibraryList";
import { LIBRARY_TOOL_IDS, storeRecentShape } from "@/lib/shapeLibrarySections";
import { AlertTriangle, ClipboardPaste, Copy, Eraser, PanelLeft, ArchiveRestore, ArrowDownToLine, ArrowLeftRight, Baseline, BookmarkPlus, ArrowUpFromLine, BookOpen, Check, CircleHelp, Percent, Circle as CircleIcon, Eye, Cylinder, Download, EyeOff, FilePlus2, FileText, Hexagon as HexagonIcon, FolderPlus, ListTree, Maximize2, Minimize2, Palette, Pentagon as PentagonIcon, Pin, PinOff, Presentation, Rotate3d, Route as RouteIcon, ScanEye, Search, Sparkles, Split, Square as SquareIcon, Star as StarIcon, Triangle as TriangleIcon, X } from "lucide-react";
import { OPEN_FILE_BACKUPS_EVENT } from "@/lib/fileBackups";
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { useWheelField } from "@/lib/useWheelField";
import { wheelNextValue } from "@/lib/wheelValueStep";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { getLanguage, t, type MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { useBrandLogoSrc } from "@/lib/useBrandLogoSrc";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { simpleModeKeepsShape, simpleModeKeepsTool } from "@/lib/simpleMode";
import { getEditorProfile, profileToolVisible } from "@/lib/editorProfile";
import { useRibbonMore } from "@/lib/ribbonMore";
import { ribbonGroupShown, setRibbonLayout, shownInRibbon, takenOutOfRibbon, useRibbonHidden } from "@/lib/ribbonHidden";
import { ribbonSectionOrders, sketchRibbonSectionOrders, useRibbonOrder } from "@/lib/ribbonOrder";
import { ribbonToolOrderFor, sortByRibbonToolOrder, useRibbonToolOrder } from "@/lib/ribbonToolOrder";
import { ribbonCollapsePriority, ribbonFoldOf, useRibbonFold } from "@/lib/ribbonFold";
import { ribbonLabel, withoutBreaks } from "@/lib/ribbonLabel";
import { normalizePolygonSides, normalizeStarInnerPercent, SKETCH_POLYGON_MAX_SIDES, SKETCH_POLYGON_MIN_SIDES, SKETCH_STAR_MAX_INNER_PERCENT, SKETCH_STAR_MIN_INNER_PERCENT } from "@/lib/sketchPrimitives";
import { SketchBoltCircleIcon, SketchEllipseIcon, SketchHalfCircleIcon, SketchPieSliceIcon, ToolbarAlignIcon, ToolbarMoldIcon, ToolbarAttachmentsIcon, ToolbarBuildPlatesIcon, ToolbarCenterOnWorkplaneIcon, ToolbarChamferIcon, ToolbarCaretDownIcon, ToolbarAdapterIcon, ToolbarCookieCutterIcon, ToolbarFlexiIcon, ToolbarJigsawIcon, ToolbarLidIcon,
  ToolbarCableChannelIcon, ToolbarMouldingIcon, ToolbarRuinIcon, ToolbarCopyIcon, ToolbarDuplicateIcon, ToolbarDropToWorkplaneIcon, ToolbarBundleIcon, ToolbarGroupIcon, ToolbarGuideIcon, ToolbarHideSelectedIcon, ToolbarHomeIcon, ToolbarNewDesignIcon, ToolbarImportIcon, ToolbarIntersectionIcon,ToolbarClearanceIcon, ToolbarPrintCheckIcon, ToolbarLayerCheckIcon, ToolbarBlendIcon, ToolbarHullIcon, ToolbarLoftSketchesIcon, ToolbarKeyboardIcon, ToolbarFilletIcon, ToolbarHistoryIcon, ToolbarHollowIcon, ToolbarOffsetIcon, ToolbarCutOutIcon, ToolbarPunchIcon, ToolbarDeleteFaceIcon, ToolbarSimplifyIcon, ToolbarMakeExactIcon, ToolbarSurfaceTextureIcon, ToolbarPaintIcon, ToolbarMirrorIcon, ToolbarRotationPivotIcon, ToolbarPatternIcon, ToolbarHolePatternIcon, ToolbarFaceToolIcon, ToolbarSupportRibIcon, ToolbarStencilBridgeIcon, ToolbarConstructionLineIcon, ToolbarMiddleLineIcon, ToolbarLayFlatIcon, ToolbarMateFacesIcon, ToolbarNoteIcon, ToolbarSplitIcon, ToolbarPasteIcon, ToolbarRedoIcon, ToolbarSnapGridIcon, ToolbarSettingsIcon, ToolbarShapeAddIcon, ToolbarTrashIcon, ToolbarUngroupIcon, ToolbarUndoIcon, ToolbarVectorExportIcon } from "../icons";
import { type SketchPrimitive, type SketchTool } from "../SketchWorkspace";
import { CommandPalette, type PaletteCommand } from "./CommandPalette";
import type { NavlibCategory } from "@/lib/navlib";
import { isNavlibViewCommand, NAVLIB_SET_EDITOR, NAVLIB_SET_SKETCH, navlibViewCommands, type NavlibViewCommand } from "@/lib/navlibCommands";
import { offerSpaceMouseDriverCommands, onSpaceMouseDriverCommand } from "@/lib/spaceMouseConnection";
import { customShapeCommands } from "@/lib/customShapeCommands";
import { COMMAND_KEYWORDS, COMMAND_SHORTCUTS, SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { guideHref, logosHref, pdfsHref } from "@/lib/guideLinks";
import { runViewStep, SELECTION_STEP_COMMANDS, VIEW_STEP_COMMANDS } from "@/lib/stepCommands";
import type { SelectionStep, StepCommand } from "@/lib/stepCommands";
import { readCustomShortcuts, runCustomShortcutKey, setCustomShortcutCommandSource } from "@/lib/customShortcuts";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { libraryShapeAssets, shapeAssetColor, shapeAssetLabel, shapeAssetMenuLabel, shapeAssetTileTitle, type ToolbarShapeAsset } from "@/lib/shapeCatalog";
import { archPartEntryPartCount } from "@/lib/archPartShape";
import type { CadModifierKind } from "@/lib/cadModifierTypes";
import type { ShapeAsset, SketchOperation, WorkplaneWorkspaceSettings } from "@/types/layerling";
import type { TopPanel } from "./TopActionPanel";
import { CLOSE_FOLDED_GROUPS_EVENT, useToolbarCollapse } from "./useToolbarCollapse";
import { createHoverOpener, type HoverOpener } from "@/lib/hoverOpen";
import { clickIfWiggle, noteDragStart } from "@/lib/wiggleClick";


/** Die Befehle der Suche, die im Verlaufsblick wach bleiben: sie aendern nichts am Entwurf. */
// Attachments open read-only in the history view (attachmentsLocked), as their File button does.
export const HISTORY_VIEW_COMMANDS = new Set(["history", "export", "attachments", "new-design", "guide", "shortcuts", ...VIEW_STEP_COMMANDS.map(({ id }) => id)]);
export type ToolbarMode = "geometry" | "sketch";

export const sketchReferenceIcons = {
  line: "sketch-tool-line.png",
  arc: "sketch-tool-arc.png",
  bezier: "sketch-tool-bezier-curve.png",
  smooth: "sketch-tool-smooth-curve.png",
  freehand: "sketch-tool-freehand.png",
  select: "sketch-tool-select.png",
  image: "sketch-tool-add-image.png",
  refine: "sketch-tool-add-or-remove-points.png",
  erase: "sketch-tool-erase.png",
  measure: "sketch-tool-measure.png",
  sketchTo3d: "sketch-tool-sketch-to-3d.png",
  editSketchTo3d: "sketch-tool-edit-sketch-to-3d.png",
} as const;

export type SketchReferenceIconName = keyof typeof sketchReferenceIcons;

export function SketchReferenceIcon({ name }: { name: SketchReferenceIconName }) {
  return (
    <img
      aria-hidden="true"
      className="sketch-reference-icon"
      data-sketch-icon={name}
      draggable={false}
      src={`/assets/editor/${sketchReferenceIcons[name]}`}
      alt=""
    />
  );
}

export type SketchShapeOptions = { sides: number; innerPercent: number };

/** A number in the sketch shapes menu: typed freely, tidied to its limits when it is left. */
export function SketchShapeNumberField({ label, value, min, max, suffix, normalize, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  normalize: (value: unknown) => number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const cancelledRef = useRef(false);
  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [focused, value]);
  const commit = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    const parsed = parseMeasurementInput(draft);
    const next = normalize(Number.isFinite(parsed) ? parsed : value);
    setDraft(String(next));
    onChange(next);
  };
  // The mouse wheel in the clicked field (#536): whole numbers, so one notch is one, Shift ten.
  const inputRef = useRef<HTMLInputElement>(null);
  useWheelField(inputRef, focused, ({ direction, keys }) => {
    const typed = parseMeasurementInput(draft);
    const next = normalize(wheelNextValue(Number.isFinite(typed) ? typed : value, direction, 1, { shift: keys.shift }));
    setDraft(String(next));
    onChange(next);
  });
  return (
    <label>
      <span>{label}</span>
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        aria-label={label}
        title={`${min} - ${max}`}
        value={draft}
        onFocus={(event) => { cancelledRef.current = false; setFocused(true); event.currentTarget.select(); }}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={() => { setFocused(false); commit(); }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            markEscapeHandled(event.nativeEvent);
            cancelledRef.current = true;
            setDraft(String(value));
            event.currentTarget.blur();
            cancelledRef.current = false;
          }
        }}
      />
      {suffix ? <span className="unit">{suffix}</span> : null}
    </label>
  );
}

export const sketchShapeMenuItems = [
  { primitive: "rectangle", label: "sketch.rectangle", icon: SquareIcon },
  { primitive: "circle", label: "sketch.circle", icon: CircleIcon },
  { primitive: "ellipse", label: "sketch.ellipse", icon: SketchEllipseIcon },
  { primitive: "halfCircle", label: "sketch.halfCircle", icon: SketchHalfCircleIcon },
  { primitive: "pieSlice", label: "sketch.pieSlice", icon: SketchPieSliceIcon },
  { primitive: "triangle", label: "sketch.triangle", icon: TriangleIcon },
  { primitive: "hexagon", label: "sketch.hexagon", icon: HexagonIcon },
  { primitive: "polygon", label: "sketch.polygon", icon: PentagonIcon },
  { primitive: "star", label: "sketch.star", icon: StarIcon },
  { primitive: "boltCircle", label: "sketch.boltCircle", icon: SketchBoltCircleIcon },
] satisfies Array<{ primitive: SketchPrimitive; label: MessageKey; icon: ComponentType<SVGProps<SVGSVGElement>> }>;

export type SketchIconName = Parameters<typeof SketchReferenceIcon>[0]["name"];

/** A sketch tool's picture as a component of its own, for the command search. */
export function sketchPaletteIcon(name: SketchIconName) {
  return function SketchPaletteIcon() {
    return <SketchReferenceIcon name={name} />;
  };
}

export const SKETCH_PALETTE_ICONS = {
  line: sketchPaletteIcon("line"),
  arc: sketchPaletteIcon("arc"),
  bezier: sketchPaletteIcon("bezier"),
  smooth: sketchPaletteIcon("smooth"),
  freehand: sketchPaletteIcon("freehand"),
  select: sketchPaletteIcon("select"),
  image: sketchPaletteIcon("image"),
  refine: sketchPaletteIcon("refine"),
  erase: sketchPaletteIcon("erase"),
};

/**
 * The four groups the tools that change a body stand in, in the order of their tools: once the named sections of one
 * group, "Modify" (Stefan 31.10.2026), groups of their own since Discussion #1551, so each moves, folds and can be taken
 * out by itself. Each with its section of the tools, its group in the ribbon, its name, the icon of its folded button
 * and its place in the folding order (lower folds first; Edges & walls, the one used most, last).
 */
export const MODIFY_SECTIONS = [
  ["pattern", "mirrorPattern", "editor.section.mirrorPattern", 9],
  ["shape", "splitShape", "editor.section.splitShape", 8],
  ["edges", "edgesWalls", "editor.section.edgesWalls", 10],
  ["surface", "surface", "editor.section.surface", 7],
] as const satisfies readonly (readonly [string, string, MessageKey, number])[];
type ModifySection = (typeof MODIFY_SECTIONS)[number][0];
/** Up to this many favourites in the ribbon, their group folds last; more fold first (Discussion #2327). */
export const FAVORITES_FOLD_LAST = 6;

const MODIFY_SECTION_ICONS: Record<ModifySection, ComponentType> = {
  pattern: ToolbarMirrorIcon,
  shape: ToolbarSplitIcon,
  edges: ToolbarFilletIcon,
  surface: ToolbarSurfaceTextureIcon,
};
const modifySectionLabel = (section: string) => MODIFY_SECTIONS.find(([key]) => key === section)?.[2] ?? "editor.group.modify";

/** What a greyed-out tool waits for; its tooltip says so. */
export type ToolNeed =
  | "selection" | "body" | "oneBody" | "oneSolid" | "solid" | "twoBodies" | "twoObjects" | "twoSolids" | "twoOrMoreSolids" | "looseBricks"
  | "intersect" | "group" | "visibleBodies" | "mesh" | "exactMesh" | "loft" | "adapter";
const need = (key: ToolNeed) => key;
const needText = (key: ToolNeed) => (key === "loft" ? t("status.loftNeedsSketches") : key === "adapter" ? t("adapter.error.needsTwo") : t(`editor.needs.${key}` as const));

/** What of a tool's need the selection has, whether locked or not. */
export type SelectionFacts = {
  count: number;
  locked: boolean;
  /** Something selected is a group, or was one before its edges were treated. */
  hasGroup: boolean;
  /** One extruded sketch body with several outlines that Ungroup can take apart (Discussion #3219). */
  hasSeparableSketch?: boolean;
  /** Something selected holds nested groups that Ungroup all levels would open. */
  hasNestedGroups?: boolean;
  /** One imported mesh with enough triangles to simplify. */
  isMesh: boolean;
  /** Two sketch or SVG bodies a loft can join. */
  loftable: boolean;
  /**
   * Something selected is of locked shape (Ctrl+Shift+L) or holds such a part: it can be moved and turned but not
   * changed, so a tool that would change it names that lock instead of asking for a body (round 35).
   */
  bodyLocked?: boolean;
};

/** Whether the selection has all a tool needs but being unlocked, so that the lock is what stops it. */
function onlyLockMissing(key: ToolNeed, facts: SelectionFacts) {
  switch (key) {
    case "oneBody": case "oneSolid": case "exactMesh": return facts.count === 1;
    case "mesh": return facts.isMesh;
    case "twoBodies": case "twoObjects": case "intersect": case "twoOrMoreSolids": return facts.count >= 2;
    case "twoSolids": case "looseBricks": return facts.count === 2;
    case "loft": return facts.loftable;
    // An adapter leaves its two bodies as they are: a lock is never in its way.
    case "adapter": return false;
    case "group": return facts.hasGroup || Boolean(facts.hasSeparableSketch);
    default: return facts.count >= 1;
  }
}

/** Read-only analysis tools that run on locked and shape-locked bodies alike. */
const LOCK_FREE_TOOLS = new Set(["clearance-check", "print-check", "layer-check"]);
/** Tools that do not refuse shape-locked bodies, so unlocking the shape would not enable them. */
const SHAPE_LOCK_FREE_TOOLS = new Set(["paint", "lid", "mold", "group", "bundle", "align", "pivot", "array", "snap", "drop", "layFlat", "mateFaces", "center", "copy", "duplicate", ...LOCK_FREE_TOOLS]);

/**
 * Why a greyed-out tool sleeps, for its tooltip ("Select one body"), as the sketch's corner tools say it,
 * so it need not be guessed why nothing happens (31.10.2026). The lock is named only where it is all that
 * is missing; one locked box does not make Group say "unlock it". Null for a tool that is on, or one with nothing to name.
 */
export function missingForTool(tool: { id: string; enabled: boolean; needs?: ToolNeed }, historyViewActive: boolean, facts: SelectionFacts) {
  if (tool.enabled) return null;
  if (historyViewActive && tool.id !== "history") return t("editor.needs.historyView");
  if (!tool.needs) return null;
  if (facts.locked && !LOCK_FREE_TOOLS.has(tool.id) && onlyLockMissing(tool.needs, facts)) return t("editor.needs.locked");
  // One group of separate parts is no "hole": Paint says it takes single bodies and where the parts are (Discussion #1198).
  if (tool.id === "paint" && facts.count === 1 && facts.hasGroup) return t("status.paintNeedsSolid");
  // Tools that accept shape-locked bodies: unlocking the shape would not enable them.
  if (facts.bodyLocked && !SHAPE_LOCK_FREE_TOOLS.has(tool.id) && onlyLockMissing(tool.needs, facts)) return t("status.shapeLockRefused");
  return needText(tool.needs);
}

/**
 * Where the Shapes panel hangs below its button, in window pixels: the stylesheet puts it the tool row's height
 * below the top of its section, and on a narrow window under the whole bar, 10 px from the left edge (#1283).
 */
function pinnedShapesPanelHome(section: HTMLElement) {
  if (window.matchMedia("(max-width: 1240px)").matches) {
    return { left: 10, top: section.closest(".secondary-toolbar")?.getBoundingClientRect().bottom ?? 0 };
  }
  const rect = section.getBoundingClientRect();
  const tools = Number.parseFloat(getComputedStyle(section).getPropertyValue("--editor-toolbar-tools-height")) || rect.height;
  return { left: rect.left, top: rect.top + tools };
}

export const SecondaryToolbar = memo(function SecondaryToolbar({
  toolbarMode,
  projectName,
  onProjectNameChange,
  onEditProjectDetails,
  onToolbarModeChange,
  outlinerOpen,
  onToggleOutliner,
  alignMode,
  canAlign,
  canMirror,
  canModifySelection,
  canEdgeModify,
  canOffset,
  edgeModifierKind,
  canGroup,
  canIntersect,
  canBlend,
  canHull,
  canAdapter,
  adapterActive,
  canCookieCutter,
  canFlexi,
  flexiActive,
  canJigsaw,
  jigsawActive,
  canLid,
  lidActive,
  moldActive,
  canCableChannel,
  cableChannelActive,
  canLoftSketches,
  canRedo,
  canUngroup,
  canUndo,
  undoHint,
  redoHint,
  onUndoRedoHover,
  canHistoryView,
  historyViewActive,
  onHistoryView,
  hasClipboard,
  hasSelection,
  selectionFacts,
  hiddenShapeCount,
  selectionHidden,
  mirrorMode,
  canSplit,
  splitMode,
  sketchActive,
  sketchOperation,
  sketchTool,
  sketchCanUndo,
  sketchCanRedo,
  sketchHasSelection,
  sketchHasClipboard,
  canEditSketch,
  canFilletSketchPoint,
  sketchCornerDialog,
  onSketchCornerDialog,
  sketchConstruction,
  onSketchConstruction,
  sketchFromMiddle,
  onSketchFromMiddle,
  sketchBezierSplit,
  onSketchBezierSplit,
  sketchStrokeActive,
  onSketchStroke,
  onStartSketch,
  onEditSketch,
  onSketchTool,
  onSketchPrimitive,
  sketchShapeOptions,
  onSketchShapeOptions,
  onSketchImage,
  onSketchImportSvg,
  onSketchCopy,
  onSketchPaste,
  onSketchDuplicate,
  onSketchDelete,
  onSketchUndo,
  onSketchRedo,
  onSketchFinish,
  onSketchCancel,
  onHome,
  onNewDesign,
  canNewDesignFromSelectionPlus = false,
  focusMode = false,
  onFocusModeChange,
  viewMode = null,
  onViewModeChange,
  onAlign,
  onChamfer,
  onCopy,
  onDelete,
  onDuplicate,
  onCenterOnWorkplane,
  onStepSelection,
  onBuildPlates,
  buildPlatesActive,
  onTogglePlateHidden,
  canTogglePlateHidden = false,
  activePlateHidden = false,
  onHideOtherPlates,
  canHideOtherPlates = false,
  onDropToWorkplane,
  onLayFlat,
  layFlatActive,
  onAlignFrame,
  canAlignFrame = false,
  alignFrameActive = false,
  onMateFaces,
  mateFacesActive,
  onHolePattern,
  holePatternActive,
  onThreadInsert,
  threadInsertActive,
  onMagnetPocket,
  onDrillJig,
  canHolePattern,
  onFaceTool,
  faceToolActive,
  onSupportRib,
  supportRibActive,
  onStencilBridges,
  stencilBridgesActive,
  canStencilBridges,
  canFaceTool,
  onGroup,
  onBundle,
  onIntersect,
  onBlend,
  onHull,
  onAdapter,
  onCookieCutter,
  onFlexi,
  onJigsaw,
  onLid,
  onMold,
  onCableChannel,
  onLoftSketches,
  intersectPreviewActive,
  onClearanceCheck,
  clearanceActive,
  canCheckClearance,
  onPrintCheck,
  printCheckActive,
  onLayerCheck,
  layerCheckActive,
  onFillet,
  onMoulding,
  onHollow,
  hollowActive,
  onOffset,
  offsetActive,
  onCutOut,
  canCutOut,
  cutOutActive,
  canPunch,
  onPunch,
  punchActive,
  canRuin,
  onRuin,
  ruinActive,
  onDeleteFace,
  deleteFaceActive,
  canSimplify,
  onSimplify,
  simplifyActive,
  canMakeExact,
  onMakeExact,
  makeExactBusy,
  canSurfaceTexture,
  onSurfaceTextureTool,
  surfaceTextureActive,
  canCopySurfaceTexture = false,
  onCopySurfaceTexture,
  onPasteSurfaceTexture,
  canRemoveSurfaceTexture = false,
  onRemoveSurfaceTexture,
  canPaint,
  onPaint,
  paintActive,
  onMirror,
  onRotationPivot,
  rotationPivotActive,
  onArray,
  arrayActive,
  onScalePercent,
  canAlignBaseline = false,
  onAlignBaseline,
  canMatchThreads = false,
  matchThreadsReason = null,
  onMatchThreads,
  onCarryOntoFace,
  scalePercentActive,
  onSplit,
  onPaste,
  onRedo,
  onSnap,
  onShowHidden,
  onHideOthers,
  onInvertSelection,
  onSelectSameColor,
  onKeepSelection,
  onNewListFolder,
  onNewDesignFromSelection,
  selectionSetNames,
  onSelectSet,
  onToggleHidden,
  onUngroup,
  onUngroupAll,
  canUngroupAll,
  onUndo,
  onTopPanel,
  onAddShape,
  onShortcuts,
  onWhatsNew,
  onInteractiveHelp,
  interactiveHelpActive,
  interactionActiveRef,
  onGuide,
  noteMode,
  notesVisible,
  noteCount,
  attachmentCount,
  onNoteTool,
  onToggleNotes,
  overhangsVisible,
  overhangAngle,
  onToggleOverhangs,
  renderMyShapes,
  countMyShapeMatches,
  shapeCustomizations,
  objects,
  onSelectObject,
  customShapeEntries,
  onInsertCustomShape,
  onNotice,
  splitActive,
}: {
  toolbarMode: ToolbarMode;
  projectName: string;
  onProjectNameChange?: (name: string) => void;
  /** Opens the window with the design's name and description (Discussion #2998). */
  onEditProjectDetails?: () => void;
  onToolbarModeChange: (mode: ToolbarMode) => void;
  outlinerOpen: boolean;
  onToggleOutliner: () => void;
  alignMode: boolean;
  canAlign: boolean;
  canMirror?: boolean;
  /** Something is selected and none of it is locked: the Modify and Arrange tools may act on it. */
  canModifySelection: boolean;
  canEdgeModify: boolean;
  /** One body or several that Offset can take, each on its own. */
  canOffset: boolean;
  edgeModifierKind: CadModifierKind | null;
  canGroup: boolean;
  canIntersect: boolean;
  canBlend: boolean;
  canHull: boolean;
  canAdapter: boolean;
  adapterActive: boolean;
  canCookieCutter: boolean;
  canFlexi: boolean;
  flexiActive: boolean;
  canJigsaw: boolean;
  jigsawActive: boolean;
  canLid: boolean;
  lidActive: boolean;
  moldActive: boolean;
  /** The cable channel (one solid selected) and whether its panel is open. */
  canCableChannel: boolean;
  cableChannelActive: boolean;
  canLoftSketches: boolean;
  canRedo: boolean;
  canUngroup: boolean;
  canUndo: boolean;
  /** What undo would take back, with its measure ("Rounded the edges of Box (5 mm)"), named on its button (#1023). */
  undoHint?: string | null;
  /** What redo would bring again. */
  redoHint?: string | null;
  /** The pointer or the focus came onto undo or redo: time to work out their hints. */
  onUndoRedoHover?: () => void;
  canHistoryView: boolean;
  historyViewActive: boolean;
  onHistoryView: () => void;
  hasClipboard: boolean;
  hasSelection: boolean;
  /** What the selection is, for the tooltip of a greyed-out tool to say what is missing. */
  selectionFacts: SelectionFacts;
  hiddenShapeCount: number;
  selectionHidden: boolean;
  mirrorMode: boolean;
  canSplit: boolean;
  splitMode: boolean;
  sketchActive: boolean;
  sketchOperation: SketchOperation;
  sketchTool: SketchTool;
  sketchCanUndo: boolean;
  sketchCanRedo: boolean;
  sketchHasSelection: boolean;
  sketchHasClipboard: boolean;
  canEditSketch: boolean;
  canFilletSketchPoint?: boolean;
  sketchCornerDialog?: "fillet" | "chamfer" | null;
  onSketchCornerDialog?: (dialog: "fillet" | "chamfer" | null) => void;
  sketchConstruction?: boolean;
  onSketchConstruction?: () => void;
  sketchFromMiddle?: boolean;
  onSketchFromMiddle?: () => void;
  sketchBezierSplit?: boolean;
  onSketchBezierSplit?: () => void;
  sketchStrokeActive?: boolean;
  onSketchStroke?: () => void;
  onStartSketch: (operation: SketchOperation) => void;
  onEditSketch: () => void;
  onSketchTool: (tool: SketchTool) => void;
  onSketchPrimitive: (primitive: SketchPrimitive) => void;
  sketchShapeOptions: SketchShapeOptions;
  onSketchShapeOptions: (options: SketchShapeOptions) => void;
  onSketchImage: () => void;
  onSketchImportSvg?: (construction: boolean) => void;
  onSketchCopy: () => void;
  onSketchPaste: () => void;
  onSketchDuplicate: () => void;
  onSketchDelete: () => void;
  onSketchUndo: () => void;
  onSketchRedo: () => void;
  onSketchFinish: () => void;
  onSketchCancel: () => void;
  onHome?: () => void;
  /** Starts a fresh 3D design straight from the editor (Discussion #3185), or from selection with Shift/Ctrl/Cmd (#3191). Omitted in embedded editors. */
  onNewDesign?: (event?: ReactMouseEvent<HTMLButtonElement>) => void;
  /** Whether Shift/Ctrl/Cmd+click on the plus button opens "New design from selection" (#3191). */
  canNewDesignFromSelectionPlus?: boolean;
  /** Focus mode (Discussion #1554): the title row gives way to a small bar over the view. */
  focusMode?: boolean;
  onFocusModeChange?: (on: boolean) => void;
  /** The preview or the presentation (Discussion #2858), null in the usual editor. */
  viewMode?: ViewMode | null;
  onViewModeChange?: (mode: ViewMode | null) => void;
  onAlign: () => void;
  onChamfer: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onCenterOnWorkplane: () => void;
  /** A small turn or move of the selection, from the step commands (stepCommands.ts). */
  onStepSelection?: (step: SelectionStep) => void;
  /** Shows or hides the bar of build plates (Discussion #456). */
  onBuildPlates?: () => void;
  buildPlatesActive?: boolean;
  /** Hides or shows all bodies on the active build plate (Discussion #3339). */
  onTogglePlateHidden?: () => void;
  canTogglePlateHidden?: boolean;
  activePlateHidden?: boolean;
  /** Hides all other build plates or brings them back (Discussion #3339). */
  onHideOtherPlates?: () => void;
  canHideOtherPlates?: boolean;
  onDropToWorkplane: () => void;
  onLayFlat: () => void;
  layFlatActive: boolean;
  onAlignFrame?: () => void;
  canAlignFrame?: boolean;
  alignFrameActive?: boolean;
  onMateFaces: () => void;
  mateFacesActive: boolean;
  onHolePattern: () => void;
  holePatternActive: boolean;
  onThreadInsert: () => void;
  threadInsertActive: boolean;
  /** The magnet pocket tool: the thread insert's spot and check, for a magnet's pocket (magnetPocketGeometry.ts). */
  onMagnetPocket: () => void;
  /** The drilling jig: a printed plate that guides the drill, from the same spots or a face's own holes (drillJig.ts). */
  onDrillJig: () => void;
  canHolePattern: boolean;
  onFaceTool: () => void;
  faceToolActive: boolean;
  /** "Support rib" (#1385): a rib under the lower face of a tilted part. */
  onSupportRib: () => void;
  supportRibActive: boolean;
  /** "Stencil bridges" (#1438): bridges for the parts of a plate with text cut through that would fall out. */
  onStencilBridges: () => void;
  stencilBridgesActive: boolean;
  canStencilBridges: boolean;
  canFaceTool: boolean;
  onGroup: () => void;
  onBundle: () => void;
  onIntersect: () => void;
  onBlend: () => void;
  onHull: () => void;
  onAdapter: () => void;
  onCookieCutter: () => void;
  onFlexi: () => void;
  onJigsaw: () => void;
  onLid: () => void;
  onMold: () => void;
  onCableChannel: () => void;
  onLoftSketches: () => void;
  /** Intersection shows the common part first and applies it on the second click (#372). */
  intersectPreviewActive: boolean;
  /** The clearance check (Spiel prüfen): opens its panel, or closes it. */
  onClearanceCheck: () => void;
  clearanceActive: boolean;
  /** A visible body to check: the selection's, or the design's when nothing is selected. */
  canCheckClearance: boolean;
  /** The print check (Druck prüfen): opens its panel, or closes it. It checks the same bodies, so canCheckClearance enables it too. */
  onPrintCheck: () => void;
  printCheckActive: boolean;
  onLayerCheck: () => void;
  layerCheckActive: boolean;
  onFillet: () => void;
  onMoulding: () => void;
  onHollow: () => void;
  hollowActive: boolean;
  onOffset: () => void;
  offsetActive: boolean;
  onCutOut: () => void;
  canCutOut: boolean;
  cutOutActive: boolean;
  /** Punch (#703): the first body's outline through the second; needs exactly two solids. */
  canPunch?: boolean;
  onPunch: () => void;
  punchActive: boolean;
  /** Ruin (Discussion #3107): loose bricks and their wall break off where a second body covers them. */
  canRuin: boolean;
  onRuin: () => void;
  ruinActive: boolean;
  onDeleteFace: () => void;
  deleteFaceActive: boolean;
  canSimplify: boolean;
  onSimplify: () => void;
  simplifyActive: boolean;
  /** Make exact: a mesh body rebuilt as an exact solid. Busy while the kernel works on it. */
  canMakeExact: boolean;
  onMakeExact: () => void;
  makeExactBusy: boolean;
  /** One body selected that can take a surface texture. */
  canSurfaceTexture: boolean;
  /** Opens or closes the selected body's surface texture card. */
  onSurfaceTextureTool: () => void;
  surfaceTextureActive: boolean;
  /** One textured body selected, whose texture can be copied (Discussion #2333). */
  canCopySurfaceTexture?: boolean;
  /** Copies the selected body's texture, as the card's "Copy texture" does. */
  onCopySurfaceTexture?: () => void;
  /** Pastes the texture copied last onto every selected body that can take it. */
  onPasteSurfaceTexture?: () => void;
  canRemoveSurfaceTexture?: boolean;
  onRemoveSurfaceTexture?: () => void;
  /** One solid body selected that can be painted (paint.ts). */
  canPaint: boolean;
  /** Opens or closes the paint tool for the selected body. */
  onPaint: () => void;
  paintActive: boolean;
  onMirror: () => void;
  onRotationPivot: () => void;
  rotationPivotActive: boolean;
  onArray: () => void;
  arrayActive: boolean;
  onScalePercent: () => void;
  /** Two or more texts selected: put them on one baseline (command search and keys of your own). */
  canAlignBaseline?: boolean;
  onAlignBaseline?: () => void;
  canMatchThreads?: boolean;
  matchThreadsReason?: string | null;
  onMatchThreads?: () => void;
  onCarryOntoFace: () => void;
  scalePercentActive: boolean;
  onSplit: () => void;
  onPaste: () => void;
  onRedo: () => void;
  onSnap: () => void;
  onShowHidden: () => void;
  /** Hide everything but the selection, and select what is not selected (Discussion #1472). */
  onHideOthers: () => void;
  onInvertSelection: () => void;
  /** Select every visible part in the colour of the selected ones (Discussion #1839). */
  onSelectSameColor: () => void;
  /** Named selections (Discussion #1472). */
  onKeepSelection: () => void;
  onNewListFolder: () => void;
  onNewDesignFromSelection?: () => void;
  selectionSetNames: string[];
  onSelectSet: (name: string) => void;
  onToggleHidden: () => void;
  onUngroup: () => void;
  /** Takes the groups inside the selected ones apart too; a command of the search, with no button of its own. */
  onUngroupAll: () => void;
  canUngroupAll: boolean;
  onUndo: () => void;
  onTopPanel: (panel: TopPanel) => void;
  onAddShape: (shape: ShapeAsset) => void;
  onShortcuts: () => void;
  /** Opens the list of updates over the design (#1530); without it the button and the command are left out. */
  onWhatsNew?: () => void;
  onInteractiveHelp: () => void;
  interactiveHelpActive: boolean;
  /** True while a drag of the mouse changes the design (the editor's projectInteractionActiveRef): no key of your own runs then. */
  interactionActiveRef?: { readonly current: boolean };
  onGuide: () => void;
  noteMode: boolean;
  notesVisible: boolean;
  noteCount: number;
  /** How many files are kept with the design; the clip shows a dot while there are any (#820). */
  attachmentCount: number;
  onNoteTool: () => void;
  onToggleNotes: () => void;
  overhangsVisible: boolean;
  overhangAngle: number;
  onToggleOverhangs: () => void;
  /** Custom shapes above the library; gets the way to close the menu. */
  renderMyShapes?: (close: () => void, query?: string) => ReactNode;
  /** How many custom shapes match a search in the shapes window (#1537). */
  countMyShapeMatches?: (query: string) => number;
  /** The shape defaults, so each library entry can show the colour it will be added in. */
  shapeCustomizations: WorkplaneWorkspaceSettings["shapeCustomizations"];
  /** The bodies of the design, so the command search can find them by name. */
  objects: ReadonlyArray<{ id: string; name: string; kind: string; hidden: boolean }>;
  onSelectObject: (id: string) => void;
  /** The shapes the person saved (Custom shapes), found by name in the command search like the library's. */
  customShapeEntries?: Array<{ id: string; name: string; thumbnail: string }>;
  onInsertCustomShape?: (id: string) => void;
  /** Shows a line in the status bar - here: that a command on a key of your own cannot run right now. */
  onNotice?: (text: string) => void;
  /** While a body is being split the editor keeps every key; keys of your own wait too. */
  splitActive?: boolean;
}) {
  const [shapesOpen, setShapesOpen] = useState(false);
  // The name of the clip button: with the number of files once there are some, so a screen reader hears what the dot shows.
  const attachmentsLabel = attachmentCount > 0 ? t("editor.attachmentsCount", { count: attachmentCount }) : t("editor.attachments");
  // The Shapes panel kept open while shapes are placed one after the other (#433); remembered in this browser.
  const [geometryShapesPinned, setGeometryShapesPinned] = useState(false);
  // The sketch's panel has its own pin, its own place and its own size (#577).
  const [sketchShapesPinned, setSketchShapesPinned] = useState(false);
  const shapesPinned = toolbarMode === "sketch" ? sketchShapesPinned : geometryShapesPinned;
  const shapesPinnedRef = useRef(false);
  shapesPinnedRef.current = shapesPinned;
  useEffect(() => {
    try {
      const pinned = window.localStorage.getItem("layerling.editor.shapeMenuPinned") === "true";
      setGeometryShapesPinned(pinned);
      setSketchShapesPinned(window.localStorage.getItem("layerling.sketch.shapeMenuPinned") === "true");
      // A pinned panel is there again at the next start, not only its pin (forum, prmod3d).
      if (pinned) setShapesOpen(true);
    } catch {
      // Blocked storage: the panel closes after each shape, as it always did.
    }
  }, []);
  const toggleShapesPinned = () => {
    const next = !shapesPinnedRef.current;
    const sketch = toolbarMode === "sketch";
    (sketch ? setSketchShapesPinned : setGeometryShapesPinned)(next);
    try {
      window.localStorage.setItem(sketch ? "layerling.sketch.shapeMenuPinned" : "layerling.editor.shapeMenuPinned", String(next));
    } catch {
      // The pin still works for this visit.
    }
  };
  // Resting the mouse on the chevron tab under the Shapes button opens the panel, as it opens a folded group (#1722).
  const shapesOpenRef = useRef(false);
  shapesOpenRef.current = shapesOpen;
  const shapesHoverRef = useRef<HoverOpener | null>(null);
  if (!shapesHoverRef.current) {
    shapesHoverRef.current = createHoverOpener({
      isOpen: () => shapesOpenRef.current,
      isPinned: () => shapesPinnedRef.current,
      open: () => {
        setVisibilityOpen(false);
        setShapesOpen(true);
      },
      close: () => setShapesOpen(false),
    });
  }
  const shapesHover = shapesHoverRef.current;
  useEffect(() => () => shapesHover.dispose(), [shapesHover]);
  // Closed some other way or pinned: the mouse leaving no longer closes it.
  useEffect(() => {
    if (!shapesOpen || shapesPinned) shapesHover.settle();
  }, [shapesOpen, shapesPinned, shapesHover]);
  /** The pointer handlers of the shapes section: the tab opens, leaving the button and panel closes what the mouse opened. */
  const shapesHoverProps = {
    onPointerEnter: (event: ReactPointerEvent) => shapesHover.enter(event.pointerType),
    onPointerLeave: (event: ReactPointerEvent) => shapesHover.leave(event.pointerType),
    // Working in the panel (a search typed, a tab chosen) keeps it, as a click on the button does.
    onPointerDown: (event: ReactPointerEvent) => {
      if (event.target instanceof Element && !event.target.closest(".shape-menu-trigger")) shapesHover.settle();
    },
  };
  const shapesTab = (
    <span className="shape-menu-tab" aria-hidden="true" onPointerEnter={(event) => shapesHover.enterTab(event.pointerType)} />
  );
  const toggleShapesFromButton = () => {
    if (!shapesHover.click()) return;
    setVisibilityOpen(false);
    setShapesOpen((open) => !open);
  };
  /** Picking a shape closes the panel, unless it is pinned open. */
  const closeShapesAfterPick = () => {
    if (!shapesPinnedRef.current) setShapesOpen(false);
  };
  // On a narrow window the tools wrap onto more rows. Their real height goes
  // into --editor-toolbar-height, which the workplane, the status and the menus
  // below the bar are placed by.
  const toolbarContentRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const content = toolbarContentRef.current;
    if (!content || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const apply = () => {
      const styles = getComputedStyle(root);
      // Focus mode sets the title row to 0, which is a height and no missing value (#1554).
      const titleValue = parseFloat(styles.getPropertyValue("--editor-toolbar-title-height"));
      const title = Number.isFinite(titleValue) ? titleValue : 44;
      const minimum = parseFloat(styles.getPropertyValue("--editor-toolbar-tools-height")) || 76;
      const tools = content.offsetHeight;
      // A hidden editor measures nothing; it keeps the one-row height.
      root.style.setProperty("--editor-toolbar-height", `${Math.round(title + Math.max(minimum, tools))}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(content);
    // The title row comes and goes with focus mode, and the tools keep their size meanwhile.
    window.addEventListener(FOCUS_MODE_CHANGE_EVENT, apply);
    return () => {
      observer.disconnect();
      window.removeEventListener(FOCUS_MODE_CHANGE_EVENT, apply);
      root.style.removeProperty("--editor-toolbar-height");
    };
  }, []);
  const [visibilityOpen, setVisibilityOpen] = useState(false);
  const [visibilityMenuPosition, setVisibilityMenuPosition] = useState({ top: 0, left: 0 });
  const [sketchSvgMenuOpen, setSketchSvgMenuOpen] = useState(false);
  const [sketchSvgMenuPosition, setSketchSvgMenuPosition] = useState({ top: 0, left: 0 });
  const sketchSvgMenuRef = useRef<HTMLSpanElement>(null);
  const shapesMenuRef = useRef<HTMLDivElement>(null);
  // A pinned Shapes panel stays open beside the work, so it lies under the inspector, not over it (#1283). The
  // toolbar's layer is above the inspector's; the pinned panel moves out of it into the workplane, where the
  // inspector is, and stands where it hung below its button.
  const [pinnedShapesHome, setPinnedShapesHome] = useState<{ stage: HTMLElement; left: number; top: number } | null>(null);
  const shapesUnderInspector = shapesOpen && geometryShapesPinned && toolbarMode !== "sketch";
  useLayoutEffect(() => {
    if (!shapesUnderInspector) {
      setPinnedShapesHome(null);
      return;
    }
    const measure = () => {
      const section = shapesMenuRef.current;
      const stage = section?.closest(".layerling-editor")?.querySelector<HTMLElement>(".workplane-stage") ?? null;
      if (!section || !stage) {
        setPinnedShapesHome(null);
        return;
      }
      const home = pinnedShapesPanelHome(section);
      setPinnedShapesHome((current) => current && current.stage === stage && current.left === home.left && current.top === home.top ? current : { stage, ...home });
    };
    measure();
    window.addEventListener("resize", measure);
    const toolbar = shapesMenuRef.current?.closest(".secondary-toolbar");
    const observer = typeof ResizeObserver === "undefined" || !toolbar ? null : new ResizeObserver(measure);
    if (toolbar) observer?.observe(toolbar);
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [shapesUnderInspector]);
  /** The Shapes panel where it hangs from the toolbar, or, pinned, in the workplane at the same spot. */
  const inPinnedShapesHome = (panel: ReactNode) => pinnedShapesHome
    ? createPortal(
        <div
          className="shape-menu-home"
          inert={historyViewActive}
          style={{ "--shape-menu-home-left": `${pinnedShapesHome.left}px`, "--shape-menu-home-top": `${pinnedShapesHome.top}px` } as CSSProperties}
        >
          {panel}
        </div>,
        pinnedShapesHome.stage,
      )
    : panel;
  const visibilityMenuRef = useRef<HTMLDivElement>(null);
  const touchShapeStartRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const suppressNextShapeClickRef = useRef(false);
  const selectToolbarMode = (mode: "geometry" | "sketch") => {
    setShapesOpen(false);
    setVisibilityOpen(false);
    setSketchSvgMenuOpen(false);
    onTopPanel(null);
    onToolbarModeChange(mode);
  };
  const addShapeFromMenu = (shape: ShapeAsset) => {
    if (LIBRARY_TOOL_IDS.has(shape.id)) {
      // Opened with nothing selected, the tool waits for the part to be clicked (Discussion #2479); it is kept under
      // "Recently used" as a shape put in is.
      if (canHolePattern || threadInsertActive || !hasSelection) {
        if (shape.id === "magnetPocket") onMagnetPocket();
        else if (shape.id === "drillJig") onDrillJig();
        else onThreadInsert();
        storeRecentShape(shape.id);
        closeShapesAfterPick();
      }
      return;
    }
    // A building part keeps the plain name: it is then called after the part it is, not after its style's tile.
    onAddShape({ ...shape, name: shape.kind === "archPart" ? shape.name : shapeAssetLabel(shape) });
    closeShapesAfterPick();
  };
  const addSketchShapeFromMenu = (primitive: SketchPrimitive) => {
    onSketchPrimitive(primitive);
    closeShapesAfterPick();
  };
  const startSketch = (operation: SketchOperation) => {
    onStartSketch(operation);
  };
  useEffect(() => {
    if (!historyViewActive) return;
    setShapesOpen(false);
    setVisibilityOpen(false);
    setSketchSvgMenuOpen(false);
  }, [historyViewActive]);
  const simpleMode = useSimpleMode();
  // Buttons and groups taken out of the ribbon in the settings (#1519); the command search and the keys still have them.
  const ribbonHidden = useRibbonHidden();
  const ribbonMore = useRibbonMore();
  // Favourites (Discussion #2327): tools of any group, gathered in a group of their own or in a bar over the view.
  const favorites = useFavoriteTools();
  // Taken out like any group (Discussion #2809), in the ribbon and as a floating bar; the shape library keeps its favourites.
  const favoritesGroupShown = ribbonGroupShown("favorites", ribbonHidden);
  const [favoriteMenu, setFavoriteMenu] = useState<FavoriteMenuState | null>(null);
  const closeFavoriteMenu = useCallback(() => setFavoriteMenu(null), []);
  const [groupMenu, setGroupMenu] = useState<RibbonGroupMenuState | null>(null);
  const closeGroupMenu = useCallback(() => setGroupMenu(null), []);
  // Preview and presentation hide the toolbar via CSS: close any open menus so hidden menus do not swallow Escape
  // and the portaled favourite context menu does not float over the view. A pinned shapes panel stays pinned for return.
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  useEffect(() => {
    if (!historyViewActive) return;
    setFavoriteMenu(null);
    setGroupMenu(null);
  }, [historyViewActive]);
  // The group's menu belongs to the 3D ribbon: left, it is gone, not shown again on the way back.
  useEffect(() => {
    if (toolbarMode !== "geometry") setGroupMenu(null);
  }, [toolbarMode]);
  useEffect(() => {
    if (!viewMode) return;
    if (!shapesPinnedRef.current) setShapesOpen(false);
    setVisibilityOpen(false);
    setSketchSvgMenuOpen(false);
    setFavoriteMenu(null);
    setGroupMenu(null);
  }, [viewMode]);
  /** A finger held on a button or a shape: let go without moving, it opens the favourites menu as a right click does. */
  const longPressRef = useRef<{ pointerId: number; x: number; y: number; timer: number; held: boolean; moved: boolean; target: HTMLElement } | null>(null);
  /** Set by a long press that opened the menu: the tap that ends it neither clicks the button nor puts the shape in. */
  const longPressFiredRef = useRef(false);
  // On a touch screen a shape is put in with a tap; draggable, an iPad's long press started its own drag and cancelled the
  // press that opens the favourites menu (as for the favourites' slots).
  const [coarsePointer] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  // The order of the groups set in the settings (#1519, #1502): every section carries its place as a CSS order, and the two
  // wrappers of the groups lay their sections out as if they were not there (globals.css), so a group can move anywhere.
  const ribbonOrder = useRibbonOrder();
  const sectionOrder = ribbonSectionOrders(ribbonOrder);
  // Clipboard and History stand in the sketch ribbon where they stand in the 3D ribbon: first, unless moved behind Shapes (#2233).
  const sketchSectionOrder = sketchRibbonSectionOrders(ribbonOrder);
  // The order of the buttons inside each group, set in the same place (#1519): a group's buttons are sorted by it before the
  // ribbon draws them and the settings list them.
  const toolOrder = useRibbonToolOrder();
  const ordered = <T extends { id: string }>(group: string, tools: readonly T[]) => sortByRibbonToolOrder(tools, ribbonToolOrderFor(toolOrder, group));
  // How each group folds (#1551): its place in the folding order, and whether it stays folded. The simple mode folds as it
  // always did, so a choice made for the full ribbon does not fold a group that is one or two buttons there.
  const ribbonFold = useRibbonFold();
  const foldProps = (group: string, priority: number) => {
    const fold = simpleMode ? "auto" : ribbonFoldOf(ribbonFold, group);
    return { "data-collapse": String(ribbonCollapsePriority(priority, fold)), "data-fold": fold === "always" ? "always" : undefined };
  };
  // Groups the window has no room for fold into one button that opens on hover or a tap (Stefan, 29.10.2026). The simple
  // mode keeps every tool in sight, as it always did, and so does the pin in the title row, for whoever wants it so.
  const [ribbonPinned, setRibbonPinned] = useState(false);
  useEffect(() => {
    try {
      setRibbonPinned(window.localStorage.getItem("layerling.editor.ribbonPinned") === "true");
    } catch {
      // Blocked storage: the groups fold as the window needs.
    }
  }, []);
  const toggleRibbonPinned = () => {
    const next = !ribbonPinned;
    setRibbonPinned(next);
    try {
      window.localStorage.setItem("layerling.editor.ribbonPinned", String(next));
    } catch {
      // The pin still holds for this visit.
    }
  };
  useToolbarCollapse(toolbarContentRef, !simpleMode && !ribbonPinned);
  /**
   * The one button a folded group shows under its name, with the icon of the tool it is known by; its hint says it opens.
   * Given that tool, the button is the tool itself - History's Undo undoes, as its icon says (#1148) - and only the tab
   * under it opens the group.
   */
  const collapseBox = (label: string, Icon: ComponentType, tool?: ToolbarTool) => (
    <div className="toolbar-section-tools toolbar-collapse-box">
      {tool ? (
        // The tab hangs from the button, not from the frame, so it lines up with the other groups' tabs at every
        // toolbar size (#1506).
        <span className="toolbar-collapse-anchor">
          {toolButton(tool, true)}
          <button className="toolbar-collapse-trigger toolbar-collapse-tab" type="button" aria-label={t("editor.group.foldedHint", { group: label })} title={t("editor.group.foldedHint", { group: label })} aria-expanded={false} data-collapse-trigger />
        </span>
      ) : (
        <button className="toolbar-icon toolbar-collapse-trigger" type="button" aria-label={t("editor.group.foldedHint", { group: label })} title={t("editor.group.foldedHint", { group: label })} aria-expanded={false} data-collapse-trigger>
          <Icon />
        </button>
      )}
    </div>
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openPalette = () => {
    // The command search lists everything, also what the simple mode keeps away (#695).
    if (simpleMode) return;
    setShapesOpen(false);
    setVisibilityOpen(false);
    setSketchSvgMenuOpen(false);
    setPaletteOpen(true);
  };
  const openPaletteRef = useRef(openPalette);
  openPaletteRef.current = openPalette;
  useEffect(() => {
    // Ctrl/Cmd+K opens the command search from anywhere in the editor, also
    // while a field has the focus - the browsers' own use of the key (a search
    // bar) is not worth keeping here.
    const openOnShortcut = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || pressedKey(event) !== "k") return;
      // Not over a dialog that holds the keys, nor behind the start page (Antigravity, round 20), nor in the presentation,
      // which keeps a hidden selection that a command could change unseen (audit gp17-08).
      if (editorEditKeysHeld()) return;
      // Nor while a body is split or a drag changes the design, as the keys of your own below (Antigravity, round 32).
      if (splitActiveRef.current || interactionActiveRefRef.current?.current) return;
      event.preventDefault();
      openPaletteRef.current();
    };
    window.addEventListener("keydown", openOnShortcut);
    return () => window.removeEventListener("keydown", openOnShortcut);
  }, []);
  // Keys of your own (Discussion #1399): the shortcut list puts a command of the search on a key, and the key runs it
  // here, through the same entry the search would run. The listener sits before every other one (capture on the
  // window) and stops the key when it is one of yours, so nothing else answers it as well. It keeps out of the way
  // where the editor's own keys do: in a text field, behind a window that holds the keys, behind the project overview,
  // while a body is split, while a drag changes the design, while the Interactive Help explains the commands instead of
  // running them (Antigravity, round 28), and while the list waits for a key to set.
  const buildPaletteCommandsRef = useRef<() => PaletteCommand[]>(() => []);
  const commandOfferedRef = useRef<(id: string) => boolean>(() => true);
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;
  const splitActiveRef = useRef(Boolean(splitActive));
  splitActiveRef.current = Boolean(splitActive);
  const interactiveHelpActiveRef = useRef(interactiveHelpActive);
  interactiveHelpActiveRef.current = interactiveHelpActive;
  const interactionActiveRefRef = useRef(interactionActiveRef);
  interactionActiveRefRef.current = interactionActiveRef;
  useEffect(() => {
    const runOwnKey = (event: KeyboardEvent) => {
      runCustomShortcutKey(event, () => buildPaletteCommandsRef.current(), {
        blocked: splitActiveRef.current || interactiveHelpActiveRef.current || Boolean(interactionActiveRefRef.current?.current),
        unavailable: (command) => onNoticeRef.current?.(command.reason || t("customKeys.unavailable", { command: command.label })),
        // In the presentation only the views' own keys: everything else would work on a selection nobody sees (audit gp17-08).
        allowed: (id) => id === "view-preview" || id === "view-presentation" || !editorEditKeysHeld(),
      });
    };
    window.addEventListener("keydown", runOwnKey, true);
    // The shortcut list reads the commands from here to offer them for a key.
    setCustomShortcutCommandSource(() => buildPaletteCommandsRef.current().filter((command) => !command.transient));
    return () => {
      window.removeEventListener("keydown", runOwnKey, true);
      setCustomShortcutCommandSource(null);
    };
  }, []);
  // Leaving the sketch closes the sketch's shape palette; at the start there is nothing to close (a pinned panel opens then).
  const sketchWasActiveRef = useRef(sketchActive);
  useEffect(() => {
    if (sketchWasActiveRef.current && !sketchActive) setShapesOpen(false);
    sketchWasActiveRef.current = sketchActive;
  }, [sketchActive]);
  useEffect(() => {
    if (!shapesOpen) return;
    // Pinned open, a click elsewhere is the click that puts the shape, and Esc cancels the placing: neither closes the panel.
    const closeOnPointerDown = (event: PointerEvent) => {
      // The favourite "Add shape" toggles the panel itself: closed here, its click would only open it again.
      const onFavorite = event.target instanceof Element && event.target.closest('[data-favorite-slot="shapes-panel"]');
      if (!shapesPinnedRef.current && !onFavorite && !shapesMenuRef.current?.contains(event.target as Node)) setShapesOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      // An Esc that takes back what an input method is composing in the shape search is not one for the panel.
      if (event.isComposing) return;
      if (event.key !== "Escape" || shapesPinnedRef.current) return;
      // Emptying the search or ending a rename in My shapes keeps the panel, and a dialog above it has the key itself.
      if (event.defaultPrevented || escapeWasHandled(event) || editorKeysHeld() || viewModeRef.current) return;
      // On the document: after React's handlers in the panel, ahead of the editor's listener on the window, which
      // would otherwise take the selection away too (round 24).
      markEscapeHandled(event);
      setShapesOpen(false);
    };
    window.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [shapesOpen]);
  useEffect(() => {
    if (!sketchSvgMenuOpen) return;
    const closeOnPointerDown = (event: PointerEvent) => {
      if (!sketchSvgMenuRef.current?.contains(event.target as Node)) setSketchSvgMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || escapeWasHandled(event) || editorKeysHeld() || viewModeRef.current) return;
      event.preventDefault();
      markEscapeHandled(event);
      if (sketchSvgMenuRef.current?.contains(document.activeElement)) {
        sketchSvgMenuRef.current.querySelector<HTMLButtonElement>(".sketch-import-svg-toggle")?.focus({ preventScroll: true });
      }
      setSketchSvgMenuOpen(false);
    };
    const closeOnViewportChange = () => setSketchSvgMenuOpen(false);
    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape, true);
    window.addEventListener("resize", closeOnViewportChange);
    window.addEventListener("scroll", closeOnViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape, true);
      window.removeEventListener("resize", closeOnViewportChange);
      window.removeEventListener("scroll", closeOnViewportChange, true);
    };
  }, [sketchSvgMenuOpen]);
  const toggleSketchSvgMenu = () => {
    if (sketchSvgMenuOpen) {
      setSketchSvgMenuOpen(false);
      return;
    }
    const triggerBounds = sketchSvgMenuRef.current?.getBoundingClientRect();
    if (triggerBounds) {
      const viewportGutter = 12;
      const menuWidth = Math.min(276, Math.max(0, window.innerWidth - viewportGutter * 2));
      setSketchSvgMenuPosition({
        top: triggerBounds.bottom + 8,
        left: Math.max(
          viewportGutter,
          Math.min(
            triggerBounds.left + triggerBounds.width / 2 - menuWidth / 2,
            window.innerWidth - menuWidth - viewportGutter,
          ),
        ),
      });
    }
    setShapesOpen(false);
    setVisibilityOpen(false);
    setSketchSvgMenuOpen(true);
  };
  useEffect(() => {
    if (!visibilityOpen) return;
    const closeOnPointerDown = (event: PointerEvent) => {
      if (!visibilityMenuRef.current?.contains(event.target as Node)) setVisibilityOpen(false);
    };
    // Ahead of the editor, which would otherwise take the selection away with the same key (Antigravity, round 20).
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || escapeWasHandled(event) || editorKeysHeld() || viewModeRef.current) return;
      event.preventDefault();
      markEscapeHandled(event);
      if (visibilityMenuRef.current?.contains(document.activeElement)) {
        visibilityMenuRef.current.querySelector<HTMLButtonElement>(".visibility-menu-trigger")?.focus({ preventScroll: true });
      }
      setVisibilityOpen(false);
    };
    const closeOnViewportChange = () => setVisibilityOpen(false);
    window.addEventListener("pointerdown", closeOnPointerDown);
    window.addEventListener("keydown", closeOnEscape, true);
    window.addEventListener("resize", closeOnViewportChange);
    window.addEventListener("scroll", closeOnViewportChange, true);
    return () => {
      window.removeEventListener("pointerdown", closeOnPointerDown);
      window.removeEventListener("keydown", closeOnEscape, true);
      window.removeEventListener("resize", closeOnViewportChange);
      window.removeEventListener("scroll", closeOnViewportChange, true);
    };
  }, [visibilityOpen]);
  const toggleVisibilityMenu = () => {
    if (visibilityOpen) {
      setVisibilityOpen(false);
      return;
    }
    const triggerBounds = visibilityMenuRef.current?.getBoundingClientRect();
    if (triggerBounds) {
      const viewportGutter = 12;
      const menuWidth = Math.min(276, Math.max(0, window.innerWidth - viewportGutter * 2));
      setVisibilityMenuPosition({
        top: triggerBounds.bottom + 8,
        left: Math.max(
          viewportGutter,
          Math.min(
            triggerBounds.left + triggerBounds.width / 2 - menuWidth / 2,
            window.innerWidth - menuWidth - viewportGutter,
          ),
        ),
      });
    }
    setShapesOpen(false);
    onTopPanel(null);
    setVisibilityOpen(true);
  };
  // Die Leiste haengt an der Sprache: ohne dieses Abonnement bliebe sie stehen,
  // falls sie spaeter einmal memoisiert wird.
  const toolbarLanguage = useLanguage();
  const brandLogoSrc = useBrandLogoSrc();
  // The simple mode (#695) shows the tools of a workshop only; the others stay in the lists the command search and the keys read.
  const profile = getEditorProfile();
  const availableInRibbon = (id: string) => profileToolVisible(profile, id, !simpleMode || simpleModeKeepsTool(id));
  const availableTools = <T extends { id: string }>(tools: readonly T[]) => tools.filter(({ id }) => availableInRibbon(id));
  const shownLayoutTools = <T extends { id: string }>(tools: readonly T[]) => shownInRibbon(availableTools(tools), ribbonHidden);
  const shownShapeAssets = simpleMode ? libraryShapeAssets.filter((shape) => simpleModeKeepsShape(shape.id)) : libraryShapeAssets;
  const leftTools = [
    { id: "copy", label: t("editor.tool.copy"), icon: ToolbarCopyIcon, action: onCopy, enabled: hasSelection, needs: need("selection") },
    { id: "paste", label: t("editor.tool.paste"), icon: ToolbarPasteIcon, action: onPaste, enabled: hasClipboard, hint: hasClipboard ? null : t("editor.needs.clipboard") },
    { id: "duplicate", label: t("editor.tool.duplicate"), icon: ToolbarDuplicateIcon, action: onDuplicate, enabled: hasSelection, needs: need("selection") },
    { id: "delete", label: t("editor.tool.delete"), icon: ToolbarTrashIcon, action: onDelete, enabled: canModifySelection && !selectionFacts.bodyLocked, needs: need("selection") },
    { id: "undo", label: t("editor.tool.undo"), icon: ToolbarUndoIcon, action: onUndo, enabled: canUndo, hint: canUndo ? undoHint : null, onHover: onUndoRedoHover },
    { id: "redo", label: t("editor.tool.redo"), icon: ToolbarRedoIcon, action: onRedo, enabled: canRedo, hint: canRedo ? redoHint : null, onHover: onUndoRedoHover },
    { id: "history", label: t("editor.tool.history"), icon: ToolbarHistoryIcon, action: onHistoryView, enabled: canHistoryView, active: historyViewActive },
  ];
  const visibilityTools = [
    {
      id: "outliner",
      label: outlinerOpen ? t("editor.tool.hideOutliner") : t("editor.tool.showOutliner"),
      icon: ListTree,
      action: () => {
        setVisibilityOpen(false);
        onToggleOutliner();
      },
      enabled: true,
      active: outlinerOpen,
    },
    {
      id: "toggle-hidden",
      label: selectionHidden ? t("editor.tool.showSelected") : t("editor.tool.hideSelected"),
      icon: ToolbarHideSelectedIcon,
      action: () => {
        setVisibilityOpen(false);
        onToggleHidden();
      },
      enabled: hasSelection,
      needs: need("selection"),
    },
  ];
  const combineTools = [
    { id: "group", label: t("editor.tool.group"), icon: ToolbarGroupIcon, action: onGroup, enabled: canGroup, needs: need("twoBodies") },
    { id: "bundle", label: t("editor.tool.bundle"), icon: ToolbarBundleIcon, action: onBundle, enabled: canGroup, needs: need("twoBodies") },
    { id: "ungroup", label: t("editor.tool.ungroup"), icon: ToolbarUngroupIcon, action: onUngroup, enabled: canUngroup, needs: need("group") },
    { id: "intersect", label: t("editor.tool.intersect"), icon: ToolbarIntersectionIcon, action: onIntersect, enabled: canIntersect || intersectPreviewActive, active: intersectPreviewActive, needs: need("intersect") },
    { id: "cutOut", label: t("editor.tool.cutOut"), icon: ToolbarCutOutIcon, action: onCutOut, enabled: canCutOut || cutOutActive, active: cutOutActive, needs: need("twoOrMoreSolids") },
    { id: "punch", label: t("editor.tool.punch"), icon: ToolbarPunchIcon, action: onPunch, enabled: (canPunch ?? false) || punchActive, active: punchActive, needs: need("twoSolids") },
    { id: "ruin", label: t("editor.tool.ruin"), icon: ToolbarRuinIcon, action: onRuin, enabled: canRuin || ruinActive, active: ruinActive, needs: need("looseBricks") },
    { id: "hull", label: t("editor.tool.hull"), icon: ToolbarHullIcon, action: onHull, enabled: canHull, needs: need("twoBodies") },
    { id: "blend", label: t("editor.tool.blend"), icon: ToolbarBlendIcon, action: onBlend, enabled: canBlend, needs: need("twoBodies") },
    { id: "adapter", label: t("editor.tool.adapter"), icon: ToolbarAdapterIcon, action: onAdapter, enabled: canAdapter || adapterActive, active: adapterActive, needs: need("adapter") },
    { id: "loftSketches", label: t("editor.tool.loftSketches"), icon: ToolbarLoftSketchesIcon, action: onLoftSketches, enabled: canLoftSketches, needs: need("loft") },
  ];
  // Looking a design over before printing: a group of its own beside File (Discussion #2805).
  const printTools = [
    { id: "clearance-check", label: t("editor.tool.clearance"), icon: ToolbarClearanceIcon, action: onClearanceCheck, enabled: canCheckClearance || clearanceActive, active: clearanceActive, needs: need("visibleBodies") },
    { id: "print-check", label: t("editor.tool.printCheck"), icon: ToolbarPrintCheckIcon, action: onPrintCheck, enabled: canCheckClearance || printCheckActive, active: printCheckActive, needs: need("visibleBodies") },
    { id: "layer-check", label: t("editor.tool.layerCheck"), icon: ToolbarLayerCheckIcon, action: onLayerCheck, enabled: canCheckClearance || layerCheckActive, active: layerCheckActive, needs: need("visibleBodies") },
  ];
  const modifyTools = [
    { id: "mirror", section: "pattern", label: t("editor.tool.mirror"), icon: ToolbarMirrorIcon, action: onMirror, enabled: canMirror ?? (canModifySelection && !selectionFacts.bodyLocked), active: mirrorMode, needs: need("selection") },
    { id: "pivot", section: "pattern", label: t("editor.tool.rotationPivot"), icon: ToolbarRotationPivotIcon, action: onRotationPivot, enabled: canModifySelection, active: rotationPivotActive, needs: need("selection") },
    { id: "array", section: "pattern", label: t("editor.tool.array"), icon: ToolbarPatternIcon, action: onArray, enabled: canModifySelection, active: arrayActive, needs: need("selection") },
    { id: "holePattern", section: "pattern", label: t("holePattern.title"), icon: ToolbarHolePatternIcon, action: onHolePattern, enabled: canHolePattern, active: holePatternActive, needs: need("oneSolid") },
    { id: "faceTool", section: "pattern", label: t("faceTool.title"), icon: ToolbarFaceToolIcon, action: onFaceTool, enabled: canFaceTool, active: faceToolActive, needs: need("oneSolid") },
    { id: "split", section: "shape", label: t("editor.tool.split"), icon: ToolbarSplitIcon, action: onSplit, enabled: splitMode || canSplit, active: splitMode, needs: need("visibleBodies") },
    { id: "flexi", section: "shape", label: t("editor.tool.flexi"), icon: ToolbarFlexiIcon, action: onFlexi, enabled: canFlexi || flexiActive, active: flexiActive, needs: need("solid") },
    { id: "jigsaw", section: "shape", label: t("editor.tool.jigsaw"), icon: ToolbarJigsawIcon, action: onJigsaw, enabled: canJigsaw || jigsawActive, active: jigsawActive, needs: need("solid") },
    { id: "supportRib", section: "shape", label: t("supportRib.title"), icon: ToolbarSupportRibIcon, action: onSupportRib, enabled: canFaceTool || supportRibActive, active: supportRibActive, needs: need("oneSolid") },
    { id: "stencilBridges", section: "shape", label: t("stencilBridges.title"), icon: ToolbarStencilBridgeIcon, action: onStencilBridges, enabled: canStencilBridges || stencilBridgesActive, active: stencilBridgesActive, needs: need("solid") },
    { id: "cookieCutter", section: "shape", label: t("editor.tool.cookieCutter"), icon: ToolbarCookieCutterIcon, action: onCookieCutter, enabled: canCookieCutter, needs: need("body") },
    { id: "mold", section: "shape", label: t("editor.tool.mold"), icon: ToolbarMoldIcon, action: onMold, enabled: canLid || moldActive, active: moldActive, needs: need("solid") },
    { id: "chamfer", section: "edges", label: t("editor.tool.chamfer"), icon: ToolbarChamferIcon, action: onChamfer, enabled: canEdgeModify, active: edgeModifierKind === "chamfer" || edgeModifierKind === "chamfillet", needs: need("oneBody") },
    { id: "fillet", section: "edges", label: t("editor.tool.fillet"), icon: ToolbarFilletIcon, action: onFillet, enabled: canEdgeModify, active: edgeModifierKind === "fillet", needs: need("oneBody") },
    { id: "moulding", section: "edges", label: t("editor.tool.moulding"), icon: ToolbarMouldingIcon, action: onMoulding, enabled: canEdgeModify, active: edgeModifierKind === "moulding", needs: need("oneBody") },
    { id: "hollow", section: "edges", label: t("editor.tool.hollow"), icon: ToolbarHollowIcon, action: onHollow, enabled: canEdgeModify, active: hollowActive, needs: need("oneBody") },
    { id: "lid", section: "edges", label: t("editor.tool.lid"), icon: ToolbarLidIcon, action: onLid, enabled: canLid || lidActive, active: lidActive, needs: need("solid") },
    { id: "cableChannel", section: "edges", label: t("editor.tool.cableChannel"), icon: ToolbarCableChannelIcon, action: onCableChannel, enabled: canCableChannel || cableChannelActive, active: cableChannelActive, needs: need("oneSolid") },
    { id: "offset", section: "edges", label: t("editor.tool.offset"), icon: ToolbarOffsetIcon, action: onOffset, enabled: canOffset, active: offsetActive, needs: need("body") },
    { id: "deleteFace", section: "edges", label: t("editor.tool.deleteFace"), icon: ToolbarDeleteFaceIcon, action: onDeleteFace, enabled: canEdgeModify, active: deleteFaceActive, needs: need("oneBody") },
    { id: "simplify", section: "surface", label: t("editor.tool.simplify"), icon: ToolbarSimplifyIcon, action: onSimplify, enabled: canSimplify, active: simplifyActive, needs: need("mesh") },
    { id: "makeExact", section: "surface", label: t("editor.tool.makeExact"), icon: ToolbarMakeExactIcon, action: onMakeExact, enabled: canMakeExact && !makeExactBusy, active: makeExactBusy, needs: need("exactMesh") },
    { id: "surfaceTexture", section: "surface", label: t("inspector.surfaceTexture"), icon: ToolbarSurfaceTextureIcon, action: onSurfaceTextureTool, enabled: canSurfaceTexture, active: surfaceTextureActive, needs: need("oneBody") },
    { id: "paint", section: "surface", label: t("paint.title"), icon: ToolbarPaintIcon, action: onPaint, enabled: canPaint || paintActive, active: paintActive, needs: need("solid") },
  ] satisfies readonly ({ section: ModifySection } & Record<string, unknown>)[];
  const arrangeTools = [
    { id: "align", label: t("editor.tool.align"), icon: ToolbarAlignIcon, action: onAlign, enabled: canAlign, active: alignMode, needs: need("twoObjects") },
    { id: "snap", label: t("editor.tool.snapToGrid"), icon: ToolbarSnapGridIcon, action: onSnap, enabled: canModifySelection, needs: need("selection") },
    { id: "drop", label: t("editor.tool.dropToWorkplane"), icon: ToolbarDropToWorkplaneIcon, action: onDropToWorkplane, enabled: canModifySelection, needs: need("selection") },
    { id: "layFlat", label: t("editor.tool.layFlat"), icon: ToolbarLayFlatIcon, action: onLayFlat, enabled: canModifySelection, active: layFlatActive, needs: need("selection") },
    { id: "mateFaces", label: t("editor.tool.mateFaces"), icon: ToolbarMateFacesIcon, action: onMateFaces, enabled: canModifySelection, active: mateFacesActive, needs: need("selection") },
    { id: "center", label: t("editor.tool.centerOnWorkplane"), icon: ToolbarCenterOnWorkplaneIcon, action: onCenterOnWorkplane, enabled: canModifySelection, needs: need("selection") },
    ...(onBuildPlates ? [{ id: "buildPlates", label: t("editor.tool.buildPlates"), icon: ToolbarBuildPlatesIcon, action: onBuildPlates, enabled: true, active: Boolean(buildPlatesActive) }] : []),
  ];
  const sketchClipboardTools = [
    { id: "sketch-copy", label: t("editor.tool.copy"), icon: ToolbarCopyIcon, action: onSketchCopy, enabled: sketchHasSelection, hint: sketchHasSelection ? null : t("editor.needs.sketchSelection") },
    { id: "sketch-paste", label: t("editor.tool.paste"), icon: ToolbarPasteIcon, action: onSketchPaste, enabled: sketchHasClipboard, hint: sketchHasClipboard ? null : t("editor.needs.clipboard") },
    { id: "sketch-duplicate", label: t("editor.tool.duplicate"), icon: ToolbarDuplicateIcon, action: onSketchDuplicate, enabled: sketchHasSelection, hint: sketchHasSelection ? null : t("editor.needs.sketchSelection") },
    { id: "sketch-delete", label: t("editor.tool.delete"), icon: ToolbarTrashIcon, action: onSketchDelete, enabled: sketchHasSelection, hint: sketchHasSelection ? null : t("editor.needs.sketchSelection") },
  ];
  type ToolbarTool = (typeof leftTools)[number] | (typeof visibilityTools)[number] | (typeof combineTools)[number] | (typeof modifyTools)[number] | (typeof arrangeTools)[number] | (typeof printTools)[number]
    | Pick<(typeof leftTools)[number], "id" | "label" | "icon" | "action" | "enabled">;
  const renderToolButton = (tool: ToolbarTool) => toolButton(tool, false);
  /** One shape of the library: a click puts it in, a drag drops it where it is let go, a tap does on a touch screen. */
  function shapeTile(shape: ToolbarShapeAsset) {
    // A building part's tile stands for its whole style: the number on it says how many parts that is (Issue #2510).
    const partCount = shape.kind === "archPart" ? archPartEntryPartCount(shape.id) : 0;
    const tileTitle = shapeAssetTileTitle(shape);
    return (
      <button
        className="shape-menu-item"
        key={shape.id}
        type="button"
        data-tool-card={`shape-${shape.id}`}
        data-help={shapeAssetLabel(shape)}
        data-help-keep=""
        data-favorite-id={LIBRARY_TOOL_IDS.has(shape.id) ? undefined : `shape-${shape.id}`}
        title={tileTitle}
        aria-label={tileTitle}
        style={{ "--shape-default-color": shapeAssetColor(shape, shapeCustomizations[shape.kind]) } as CSSProperties}
        draggable={!coarsePointer && !LIBRARY_TOOL_IDS.has(shape.id)}
        disabled={LIBRARY_TOOL_IDS.has(shape.id) && !canHolePattern && !threadInsertActive && hasSelection}
        onClick={() => {
          if (suppressNextShapeClickRef.current) {
            suppressNextShapeClickRef.current = false;
            return;
          }
          addShapeFromMenu(shape);
        }}
        onPointerDown={(event) => {
          if (event.pointerType === "touch") {
            touchShapeStartRef.current = { id: shape.id, x: event.clientX, y: event.clientY };
          }
        }}
        onPointerUp={(event) => {
          if (event.pointerType !== "touch") {
            return;
          }
          const start = touchShapeStartRef.current;
          touchShapeStartRef.current = null;
          // A long press opens the favourites menu instead (Discussion #2327).
          if (longPressFiredRef.current) {
            return;
          }
          if (!start || start.id !== shape.id || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
            return;
          }
          event.preventDefault();
          suppressNextShapeClickRef.current = true;
          window.setTimeout(() => {
            suppressNextShapeClickRef.current = false;
          }, 350);
          addShapeFromMenu(shape);
        }}
        onTouchStart={(event) => {
          const touch = event.changedTouches[0];
          if (touch) {
            touchShapeStartRef.current = { id: shape.id, x: touch.clientX, y: touch.clientY };
          }
        }}
        onTouchEnd={(event) => {
          const touch = event.changedTouches[0];
          const start = touchShapeStartRef.current;
          touchShapeStartRef.current = null;
          if (longPressFiredRef.current) {
            return;
          }
          if (!touch || !start || start.id !== shape.id || Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 8) {
            return;
          }
          event.preventDefault();
          suppressNextShapeClickRef.current = true;
          window.setTimeout(() => {
            suppressNextShapeClickRef.current = false;
          }, 350);
          addShapeFromMenu(shape);
        }}
        onDragStart={(event) => {
          if (LIBRARY_TOOL_IDS.has(shape.id)) {
            event.preventDefault();
            return;
          }
          event.dataTransfer.effectAllowed = "copy";
          event.dataTransfer.setData("application/x-layerling-shape", JSON.stringify(shape));
          noteDragStart(event);
        }}
        onDragEnd={(event) => {
          clickIfWiggle(event);
          closeShapesAfterPick();
        }}
      >
        <span
          className={shape.colorIcon ? "shape-menu-thumb own-colors" : "shape-menu-thumb"}
          style={{ "--shape-icon": `url(/${(shape.colorIcon ?? shape.menuIcon).replace(/^\/+/, "")})` } as CSSProperties}
        >
          <img src={shape.menuIcon} alt="" draggable={false} />
          {partCount > 0 ? <span className="shape-menu-count" aria-hidden="true">{partCount}</span> : null}
        </span>
        <span className={shapeAssetMenuLabel(shape).split(/\s+/).some((word) => word.length > 13) ? "long-word" : undefined}>{shapeAssetMenuLabel(shape)}</span>
      </button>
    );
  }

  /** `inFold`: the copy on a folded group's button, which leaves the tool's name for MCP and tests to the one in the group. */
  function toolButton(tool: ToolbarTool, inFold: boolean, inFavorites = false, badge?: { className: string; node: ReactNode }) {
    const { id, icon: Icon, action, label } = tool;
    // Im Verlaufsblick schlaeft jedes Werkzeug ausser dem, das ihn beendet -
    // wirklich, nicht nur im Aussehen: eine Auswahl aus der Zeit davor darf
    // kein Loeschen freischalten, waehrend die Flaeche etwas anderes zeigt.
    const enabled = tool.enabled && (!historyViewActive || HISTORY_VIEW_COMMANDS.has(id));
    const active = "active" in tool && Boolean(tool.active);
    const missing = missingForTool({ id, enabled, needs: "needs" in tool ? tool.needs : undefined }, historyViewActive, selectionFacts);
    const hint = missing ?? ("hint" in tool && tool.hint ? tool.hint : null);
    const onHover = "onHover" in tool ? tool.onHover : undefined;
    // Switched off by aria-disabled, not by the disabled attribute: a disabled button gets no pointer events,
    // so Chrome and Edge never showed its tooltip, and what a greyed-out icon was for could not be found out
    // by hovering it (a donor's mail, 29.10.2026).
    return (
      <button
        className={`toolbar-icon ${enabled ? "" : "disabled"} ${active ? "active" : ""}${badge ? ` ${badge.className}` : ""}`}
        key={id}
        data-layerling-tool={inFold || inFavorites ? undefined : id}
        data-collapse-action={inFold ? true : undefined}
        data-favorite-id={id}
        aria-label={label}
        title={`${hint ? `${label}: ${hint}` : label}${COMMAND_SHORTCUTS[id] ? ` (${comboLabel(COMMAND_SHORTCUTS[id])})` : ""}`}
        onPointerEnter={onHover}
        onFocus={onHover}
        onClick={enabled ? action : missing && onNotice ? () => onNotice(missing) : undefined}
        aria-disabled={enabled ? undefined : true}
      >
        <Icon />
        {badge?.node}
      </button>
    );
  }

  // Everything the toolbar and its menus can do, as entries of the command
  // search. Built from the same lists as the buttons, so a new tool shows up in
  // both without a second place to remember; only built while the search is open.
  const buildPaletteCommands = (): PaletteCommand[] => {
    // A key of your own is shown where the command's usual key would be.
    const ownKeys = readCustomShortcuts();
    // What the profile hides or the simple mode keeps away, a search or a key of your own does not reach either
    // (Antigravity, round 29): the ribbon decides, as it does for the favourites.
    return buildAllPaletteCommands().filter((command) => commandOfferedRef.current(command.id)).map((command) => {
      const shown = ownKeys[command.id] ? { ...command, shortcut: ownKeys[command.id].combo } : command;
      // A view that is on can still be left there.
      const leavesView = command.active && (command.id === "view-preview" || command.id === "view-presentation");
      return historyViewActive && !leavesView && !HISTORY_VIEW_COMMANDS.has(command.id)
        ? { ...shown, enabled: false, reason: t("editor.needs.historyView") }
        : shown;
    });
  };
  // Opens or closes the shapes panel, as its button does: a command of its own, so it can go on a key (#1399).
  const toggleShapesPanel = () => {
    setVisibilityOpen(false);
    setShapesOpen((open) => !open);
  };
  const buildAllPaletteCommands = (): PaletteCommand[] => {
    const fromTool = (
      tool: { id: string; label: string; icon: PaletteCommand["icon"]; action: () => void; enabled: boolean; active?: boolean; needs?: ToolNeed; hint?: string | null },
      group: string,
    ): PaletteCommand => ({
      id: tool.id,
      label: tool.label,
      group,
      keywords: COMMAND_KEYWORDS[tool.id],
      shortcut: COMMAND_SHORTCUTS[tool.id],
      icon: tool.icon,
      enabled: tool.enabled,
      reason: missingForTool({ id: tool.id, enabled: tool.enabled, needs: tool.needs }, historyViewActive, selectionFacts) ?? (!tool.enabled ? tool.hint ?? null : null),
      active: tool.active,
      run: () => tool.action(),
    });
    const plain = (
      id: string,
      label: string,
      group: string,
      enabled: boolean,
      run: () => void,
      extra: Partial<PaletteCommand> = {},
    ): PaletteCommand => ({ id, label, group, keywords: COMMAND_KEYWORDS[id], shortcut: COMMAND_SHORTCUTS[id], enabled, run, ...extra });
    const helpGroup = t("editor.group.help");
    const helpCommands = [
      plain("guide", t("editor.guide"), helpGroup, true, onGuide, { icon: ToolbarGuideIcon }),
      plain("user-guide", t("guide.fullGuide"), helpGroup, true, () => window.open(guideHref(getLanguage()), "_blank", "noopener"), { icon: BookOpen }),
      plain("shortcuts", t("editor.keyboardShortcuts"), helpGroup, true, onShortcuts, { icon: ToolbarKeyboardIcon }),
      // The table of the view bar's buttons in the guide, with their icons and keys (Discussion #2297).
      plain("view-bar-guide", t("camera.controls"), helpGroup, true, () => window.open(guideHref(getLanguage(), undefined, "cameraBar"), "_blank", "noopener"), { icon: PanelLeft }),
      ...(onWhatsNew ? [plain("whats-new", t("whatsNew.footerLink"), helpGroup, true, onWhatsNew, { icon: Sparkles })] : []),
      plain("interactive-help", t("interactiveHelp.title"), helpGroup, true, onInteractiveHelp, { icon: CircleHelp, active: interactiveHelpActive }),
      plain("pdfs", t("dashboard.pdfsLink"), helpGroup, true, () => window.open(pdfsHref(getLanguage()), "_blank", "noopener"), { icon: FileText }),
      plain("logos", t("dashboard.logosLink"), helpGroup, true, () => window.open(logosHref(getLanguage()), "_blank", "noopener"), { icon: Download }),
    ];
    // Preview and presentation, in the 3D view and in an open sketch (Discussions #2858, #2954).
    const viewModeCommands = [
      plain("view-preview", viewMode === "preview" ? t("viewMode.leavePreview") : t("viewMode.preview"), t("shortcuts.group.view"), Boolean(onViewModeChange), () => onViewModeChange?.(viewMode === "preview" ? null : "preview"), { icon: Eye, active: viewMode === "preview" }),
      plain("view-presentation", viewMode === "presentation" ? t("viewMode.leavePresentation") : t("viewMode.presentation"), t("shortcuts.group.view"), Boolean(onViewModeChange), () => onViewModeChange?.(viewMode === "presentation" ? null : "presentation"), { icon: Presentation, active: viewMode === "presentation" }),
    ];
    const settingsCommand = plain("settings", t("editor.workspaceSettings"), t("editor.group.help"), true, () => window.dispatchEvent(new Event("layerling:open-workspace-settings")), { icon: ToolbarSettingsIcon });
    const detailsCommand = onEditProjectDetails ? [plain("name-and-description", t("dashboard.nameAndDescription"), t("editor.group.file"), true, onEditProjectDetails, { icon: FileText })] : [];
    const newDesignCommand = onNewDesign ? [plain("new-design", t("dashboard.createDesign"), t("editor.group.file"), toolbarMode === "geometry", () => onNewDesign(), { icon: ToolbarNewDesignIcon })] : [];
    if (toolbarMode === "sketch") {
      const modeGroup = t("palette.group.mode");
      const modeCommand = plain("mode-geometry", t("palette.switchGeometry"), modeGroup, true, () => selectToolbarMode("geometry"));
      if (!sketchActive) {
        const createGroup = t("sketch.group.create");
        return [
          plain("sketch-extrude", t("sketch.extrude"), createGroup, true, () => startSketch("extrude")),
          plain("sketch-revolve", t("sketch.revolve"), createGroup, true, () => startSketch("revolve")),
          plain("sketch-sweep", t("sketch.sweep"), createGroup, true, () => startSketch("sweep")),
          plain("sketch-edit", t("sketch.editTo3d"), createGroup, canEditSketch, onEditSketch),
          modeCommand,
          ...newDesignCommand,
          ...detailsCommand,
          settingsCommand,
          ...helpCommands,
        ];
      }
      const drawGroup = t("sketch.group.draw");
      const selectGroup = t("sketch.group.select");
      const finishGroup = t("sketch.group.finish");
      return [
        plain("sketch-line", t("sketch.line"), drawGroup, true, () => onSketchTool("line"), { icon: SKETCH_PALETTE_ICONS.line, active: sketchTool === "line" }),
        plain("sketch-arc", t("sketch.arc"), drawGroup, true, () => onSketchTool("arc"), { icon: SKETCH_PALETTE_ICONS.arc, active: sketchTool === "arc" }),
        plain("sketch-bezier", t("sketch.bezier"), drawGroup, true, () => onSketchTool("bezier"), { icon: SKETCH_PALETTE_ICONS.bezier, active: sketchTool === "bezier" }),
        plain("sketch-smooth", t("sketch.smooth"), drawGroup, true, () => onSketchTool("smooth"), { icon: SKETCH_PALETTE_ICONS.smooth, active: sketchTool === "smooth" }),
        plain("sketch-freehand", t("sketch.freehand"), drawGroup, true, () => onSketchTool("freehand"), { icon: SKETCH_PALETTE_ICONS.freehand, active: sketchTool === "freehand" }),
        plain("note", t("editor.tool.note"), t("editor.group.visibility"), true, onNoteTool, { icon: ToolbarNoteIcon, active: noteMode }),
        plain("notes", t("visibility.notes"), t("editor.group.visibility"), noteCount > 0, onToggleNotes, { icon: notesVisible ? Eye : EyeOff, active: notesVisible }),
        plain("sketch-construction", t("sketch.construction"), drawGroup, true, () => onSketchConstruction?.(), { icon: ToolbarConstructionLineIcon, active: Boolean(sketchConstruction), keywords: ["construction", "guide", "helper", "hilfslinie", "hilfs", "konstruktion"] }),
        plain("sketch-from-middle", t("sketch.fromMiddle"), drawGroup, true, () => onSketchFromMiddle?.(), { icon: ToolbarMiddleLineIcon, active: Boolean(sketchFromMiddle), keywords: ["middle", "center", "centre", "mitte", "mittellinie", "symmetric", "symmetrisch"] }),
        plain("sketch-bezier-split", t("sketch.bezierSplit"), drawGroup, true, () => onSketchBezierSplit?.(), { icon: Split, active: Boolean(sketchBezierSplit), keywords: ["bezier", "split", "handles", "cusp", "independent", "griffe", "trennen", "anfasser", "embroidery"] }),
        plain("sketch-import-svg", t("sketch.importSvg"), drawGroup, Boolean(onSketchImportSvg), () => onSketchImportSvg?.(false), { icon: ToolbarImportIcon }),
        plain("sketch-import-svg-construction", t("sketch.importSvgConstruction"), drawGroup, Boolean(onSketchImportSvg), () => onSketchImportSvg?.(true), { icon: ToolbarConstructionLineIcon }),
        ...sketchShapeMenuItems.map(({ primitive, label, icon }) => plain(
          `sketch-shape-${primitive}`,
          t("palette.addShape", { shape: t(label) }),
          t("sketch.group.shapes"),
          true,
          () => onSketchPrimitive(primitive),
          { icon, keywords: [primitive, ...(COMMAND_KEYWORDS[`sketch-shape-${primitive}`] ?? [])] },
        )),
        plain("shapes-panel", t("palette.openShapes"), t("sketch.group.shapes"), true, toggleShapesPanel, { icon: ToolbarShapeAddIcon, active: shapesOpen }),
        plain("sketch-select", t("sketch.select"), selectGroup, true, () => onSketchTool("select"), { icon: SKETCH_PALETTE_ICONS.select, active: sketchTool === "select" }),
        plain("sketch-image", t("sketch.addImage"), selectGroup, true, onSketchImage, { icon: SKETCH_PALETTE_ICONS.image }),
        plain("sketch-refine", t("sketch.refine"), selectGroup, true, () => onSketchTool("refine"), { icon: SKETCH_PALETTE_ICONS.refine, active: sketchTool === "refine" }),
        plain("sketch-chamfer", t("sketch.chamferCorner"), selectGroup, Boolean(canFilletSketchPoint), () => onSketchCornerDialog?.(sketchCornerDialog === "chamfer" ? null : "chamfer"), { icon: ToolbarChamferIcon, active: sketchCornerDialog === "chamfer" }),
        plain("sketch-fillet", t("sketch.filletCorner"), selectGroup, Boolean(canFilletSketchPoint), () => onSketchCornerDialog?.(sketchCornerDialog === "fillet" ? null : "fillet"), { icon: ToolbarFilletIcon, active: sketchCornerDialog === "fillet" }),
        plain("sketch-erase", t("sketch.erase"), selectGroup, true, () => onSketchTool("erase"), { icon: SKETCH_PALETTE_ICONS.erase, active: sketchTool === "erase" }),
        ...sketchClipboardTools.map((tool) => fromTool(tool, t("editor.group.clipboard"))),
        plain("sketch-undo", t("editor.tool.undo"), t("editor.group.history"), sketchCanUndo, onSketchUndo, { icon: ToolbarUndoIcon }),
        plain("sketch-redo", t("editor.tool.redo"), t("editor.group.history"), sketchCanRedo, onSketchRedo, { icon: ToolbarRedoIcon }),
        plain("sketch-stroke", t("sketch.strokeHint"), finishGroup, true, () => onSketchStroke?.(), { icon: SKETCH_PALETTE_ICONS.line, active: Boolean(sketchStrokeActive) }),
        plain("sketch-finish", sketchOperation === "revolve" ? t("sketch.finishRevolve") : sketchOperation === "sweep" ? t("sketch.finishSweep") : t("sketch.finishSketch"), finishGroup, true, onSketchFinish),
        plain("sketch-cancel", t("sketch.cancel"), finishGroup, true, onSketchCancel),
        ...viewModeCommands,
        modeCommand,
        ...newDesignCommand,
        ...detailsCommand,
        settingsCommand,
        ...helpCommands,
      ];
    }
    // Small turns and moves, and the view's own steps, for keys of your own and the dials of a control deck. Listed once
    // something is typed: 26 lines would bury the rest. A sign reads left to right in every language.
    const stepSign = ({ sign }: StepCommand<unknown>) => (["ar", "he"].includes(getLanguage()) ? `\u2066${sign}\u2069` : sign);
    const stepCommands: PaletteCommand[] = [
      ...(onStepSelection ? SELECTION_STEP_COMMANDS.map((command) => ({
        ...fromTool({
          id: command.id,
          label: t(command.step.kind === "turn" ? "palette.stepTurn" : "palette.stepMove", { step: stepSign(command) }),
          icon: undefined,
          action: () => onStepSelection(command.step),
          enabled: canModifySelection,
          needs: need("selection"),
        }, t("editor.group.arrange")),
        keywords: command.keywords,
        searchOnly: true,
        yields: true,
      })) : []),
      ...VIEW_STEP_COMMANDS.map((command) => plain(
        command.id,
        t(command.step.kind === "orbit" ? "palette.stepOrbit" : "palette.stepPan", { step: stepSign(command) }),
        t("shortcuts.group.view"),
        true,
        () => runViewStep(command.step),
        { keywords: command.keywords, searchOnly: true, yields: true },
      )),
    ];
    const shapesGroup = t("editor.group.shapes");
    const visibilityGroup = t("editor.group.visibility");
    const fileGroup = t("editor.group.file");
    return [
      ...leftTools.slice(0, 4).map((tool) => fromTool(tool, t("editor.group.clipboard"))),
      ...leftTools.slice(4).map((tool) => fromTool(tool, t("editor.group.history"))),
      ...libraryShapeAssets.map((shape) => plain(
        `shape-${shape.id}`,
        t("palette.addShape", { shape: shapeAssetMenuLabel(shape) }),
        shapesGroup,
        true,
        () => addShapeFromMenu(shape),
        { image: shape.menuIcon, keywords: [shape.id, shape.name, ...(SHAPE_KEYWORDS[shape.id] ?? [])] },
      )),
      ...(onInsertCustomShape ? customShapeCommands(customShapeEntries ?? [], shapesGroup, (name) => t("palette.addCustomShape", { shape: name }), onInsertCustomShape) : []),
      plain("shapes-panel", t("palette.openShapes"), shapesGroup, true, toggleShapesPanel, { icon: ToolbarShapeAddIcon, active: shapesOpen }),
      ...visibilityTools.map((tool) => fromTool(tool, visibilityGroup)),
      plain(
        "show-hidden",
        hiddenShapeCount === 0 ? t("visibility.nothingHidden") : t("visibility.showAllHidden", { count: hiddenShapeCount }),
        visibilityGroup,
        hiddenShapeCount > 0,
        onShowHidden,
        { icon: Eye },
      ),
      plain("hide-others", t("contextMenu.hideOthers"), visibilityGroup, hasSelection, onHideOthers, { icon: EyeOff }),
      ...(onTogglePlateHidden ? [plain("toggle-plate-hidden", t(activePlateHidden ? "plates.show" : "plates.hide"), visibilityGroup, canTogglePlateHidden, onTogglePlateHidden, { icon: activePlateHidden ? Eye : EyeOff })] : []),
      ...(onHideOtherPlates ? [plain("hide-other-plates", t("plates.hideOthers"), visibilityGroup, canHideOtherPlates, onHideOtherPlates, { icon: EyeOff })] : []),
      plain("invert-selection", t("contextMenu.invertSelection"), t("shortcuts.group.selection"), true, onInvertSelection, { icon: ArrowLeftRight }),
      plain("select-same-colour", t("contextMenu.selectSameColor"), t("shortcuts.group.selection"), hasSelection, onSelectSameColor, { icon: Palette }),
      plain("keep-selection", t("selectionSets.save"), t("shortcuts.group.selection"), hasSelection, onKeepSelection, { icon: BookmarkPlus }),
      plain("new-list-folder", t("folders.fromSelection"), t("shortcuts.group.selection"), hasSelection, onNewListFolder, { icon: FolderPlus }),
      ...(onNewDesignFromSelection ? [plain("new-design-from-selection", t("newFromSelection.command"), t("shortcuts.group.selection"), hasSelection, onNewDesignFromSelection, { icon: FilePlus2 })] : []),
      ...selectionSetNames.map((name) => plain(`selection-set:${name}`, t("selectionSets.command", { name }), t("shortcuts.group.selection"), true, () => onSelectSet(name), { icon: BookmarkPlus })),
      plain("notes", t("visibility.notes"), visibilityGroup, noteCount > 0, onToggleNotes, { icon: notesVisible ? Eye : EyeOff, active: notesVisible }),
      plain("overhangs", t("visibility.overhangs", { angle: overhangAngle }), visibilityGroup, true, onToggleOverhangs, { icon: AlertTriangle, active: overhangsVisible }),
      // Hide or show the plate and its grid with a key of one's own, like the eye over the grid in the view bar (Discussion #2545).
      plain("toggle-workplane", t("camera.hideWorkplane"), t("shortcuts.group.view"), true, () => window.dispatchEvent(new Event("layerling:toggle-workplane")), { icon: GridEyeIcon }),
      plain("look-onto-workplane", t("camera.lookOntoWorkplane"), t("shortcuts.group.view"), true, () => window.dispatchEvent(new Event("layerling:look-onto-workplane")), { icon: ScanEye }),
      // The view bar's buttons without a key of their own, so one taken out of the bar is still here (Antigravity round 39, point 29).
      ...VIEW_BAR_COMMANDS.map(({ id, label }) => plain(`view-bar-${id}`, t(label), t("shortcuts.group.view"), id !== "outlineSketch" || hasSelection, () => window.dispatchEvent(new CustomEvent(VIEW_BAR_COMMAND_EVENT, { detail: { id } })))),
      // A button of the tape measure, found by what it makes (Discussion #3131).
      plain("tape-bar", t("camera.tapeBar"), t("shortcuts.group.view"), true, () => window.dispatchEvent(new CustomEvent(VIEW_BAR_COMMAND_EVENT, { detail: { id: "tapeBar" } })), { icon: Cylinder }),
      ...combineTools.map((tool) => fromTool(tool, t("editor.group.combine"))),
      plain("ungroup-all", t("contextMenu.ungroupAll"), t("editor.group.combine"), canUngroupAll, onUngroupAll, {
        icon: ToolbarUngroupIcon,
        reason: canUngroupAll
          ? null
          : historyViewActive
            ? t("editor.needs.historyView")
            : selectionFacts.locked && selectionFacts.hasNestedGroups
              ? t("editor.needs.locked")
              : null,
      }),
      ...modifyTools.map((tool) => fromTool(tool, t(modifySectionLabel(tool.section)))),
      // Copy and paste a texture as commands of their own, so they can go on keys of your own too (Discussion #2333).
      ...(onCopySurfaceTexture ? [plain("surface-texture-copy", t("inspector.surfaceCopy"), t(modifySectionLabel("surface")), canCopySurfaceTexture, onCopySurfaceTexture, { icon: Copy })] : []),
      ...(onPasteSurfaceTexture ? [plain("surface-texture-paste", t("inspector.surfacePaste"), t(modifySectionLabel("surface")), hasSelection && copiedSurfaceTexture() !== null, onPasteSurfaceTexture, { icon: ClipboardPaste })] : []),
      ...(onRemoveSurfaceTexture ? [plain("surface-texture-remove", t("inspector.surfaceRemove"), t(modifySectionLabel("surface")), canRemoveSurfaceTexture, onRemoveSurfaceTexture, { icon: Eraser })] : []),
      plain("carry", t("contextMenu.carry"), t("editor.group.arrange"), canModifySelection, onCarryOntoFace, { icon: ArrowDownToLine }),
      plain("scalePercent", t("scalePercent.title"), t("editor.group.modify"), canModifySelection && !selectionFacts.bodyLocked, onScalePercent, { icon: Percent, active: scalePercentActive }),
      ...arrangeTools.map((tool) => fromTool(tool, t("editor.group.arrange"))),
      // After the tools of the group: a search for "align" finds Align first.
      ...(onAlignBaseline ? [plain("alignBaseline", t("inspector.alignBaseline"), t("editor.group.arrange"), canAlignBaseline, onAlignBaseline, { icon: Baseline })] : []),
      ...(onMatchThreads ? [plain("matchThreads", t("inspector.matchThreads"), t("editor.group.arrange"), canMatchThreads, onMatchThreads, { keywords: t("palette.matchThreadsKeywords").split(/\s+/).filter(Boolean), reason: canMatchThreads ? null : matchThreadsReason ?? t("matchThreads.selectTwo") })] : []),
      ...printTools.map((tool) => fromTool(tool, t("editor.group.print"))),
      ...(onAlignFrame ? [plain("alignFrame", t("inspector.alignFrame"), t("editor.group.arrange"), canAlignFrame, onAlignFrame, { icon: ToolbarLayFlatIcon, active: alignFrameActive })] : []),
      plain("note", t("editor.tool.note"), visibilityGroup, true, onNoteTool, { icon: ToolbarNoteIcon, active: noteMode }),
      plain("import", t("editor.import"), fileGroup, true, () => onTopPanel("import"), { icon: ToolbarImportIcon }),
      plain("export", t("editor.export"), fileGroup, true, () => onTopPanel("export"), { icon: ToolbarVectorExportIcon }),
      plain("file-backups", t("backups.title"), fileGroup, true, () => window.dispatchEvent(new Event(OPEN_FILE_BACKUPS_EVENT)), { icon: ArchiveRestore, keywords: ["backup", "backups", "version", "versions", "restore", "sicherung", "fassung", "wiederherstellen"] }),
      plain("attachments", t("editor.attachments"), fileGroup, true, () => onTopPanel("attachments"), { icon: ToolbarAttachmentsIcon, keywords: ["attachment", "file", "notes", "instructions", "readme", "anhang", "datei"] }),
      ...newDesignCommand,
      ...detailsCommand,
      settingsCommand,
      plain("focus-mode", focusMode ? t("focusMode.leave") : t("focusMode.enter"), t("shortcuts.group.view"), Boolean(onFocusModeChange), () => onFocusModeChange?.(!focusMode), { icon: focusMode ? Minimize2 : Maximize2, active: focusMode }),
      ...viewModeCommands,
      plain("mode-sketch", t("palette.switchSketch"), t("palette.group.mode"), true, () => selectToolbarMode("sketch")),
      ...helpCommands,
      ...stepCommands,
      ...objects.map((object) => plain(
        `object-${object.id}`,
        t("palette.selectObject", { name: object.name }),
        t("palette.group.objects"),
        true,
        () => onSelectObject(object.id),
        { keywords: [object.name, object.kind, ...(object.hidden ? ["hidden", "ausgeblendet", "versteckt"] : [])], searchOnly: true, transient: true },
      )),
    ];
  };
  buildPaletteCommandsRef.current = buildPaletteCommands;

  // The command search's list is what 3DxWare offers for the 3D mouse's buttons (spaceMouseConnection.ts), grouped as in
  // the search, with the view's own commands first, which the views answer. A press runs the entry as it is at that
  // moment, if it can run, and not where a key of your own would not run it either.
  const driverSketch = toolbarMode === "sketch";
  useEffect(() => {
    const viewGroup = t("shortcuts.group.view");
    const viewLabels: Record<NavlibViewCommand, string> = {
      "view-fit": t("camera.focusSelection"),
      "view-home": t("camera.home"),
      "view-projection": t("shortcuts.projection"),
      "view-front": t("view.front"),
      "view-back": t("view.back"),
      "view-left": t("view.left"),
      "view-right": t("view.right"),
      "view-top": t("view.top"),
      "view-bottom": t("view.bottom"),
    };
    const categories: NavlibCategory[] = [{
      id: "cat-view",
      label: viewGroup,
      actions: navlibViewCommands(driverSketch).map((id) => ({ id, label: viewLabels[id], description: id === "view-fit" ? t("shortcuts.focusSelection") : undefined })),
    }];
    buildPaletteCommandsRef.current().forEach((command) => {
      if (command.transient) return;
      let category = categories.find((entry) => entry.label === command.group);
      if (!category) {
        category = { id: `cat-${command.id}`, label: command.group, actions: [] };
        categories.push(category);
      }
      if (!category.actions.some((action) => action.id === command.id)) category.actions.push({ id: command.id, label: command.label });
    });
    offerSpaceMouseDriverCommands({
      id: driverSketch ? NAVLIB_SET_SKETCH : NAVLIB_SET_EDITOR,
      label: driverSketch ? t("editor.modeSketch") : "Layerling",
      categories,
    });
  }, [driverSketch, sketchActive, toolbarLanguage]);
  useEffect(() => onSpaceMouseDriverCommand((id) => {
    if (isNavlibViewCommand(id) || editorKeysHeld()) return;
    // In the presentation only the views' own entries, as with the keys of your own (audit gp17-08).
    if (editorEditKeysHeld() && id !== "view-preview" && id !== "view-presentation") return;
    if (splitActiveRef.current || interactiveHelpActiveRef.current || interactionActiveRefRef.current?.current) return;
    const command = buildPaletteCommandsRef.current().find((entry) => entry.id === id);
    if (command?.enabled) command.run();
  }), []);

  // The profile and the mode define the available tools. Personal ribbon settings can hide or reorder those tools.
  const clipboardTools = leftTools.slice(0, 4).filter(({ id }) => profileToolVisible(profile, id, true));
  const clipboardShown = shownInRibbon(ordered("clipboard", clipboardTools), ribbonHidden);
  const historyShown = shownLayoutTools(ordered("history", leftTools.slice(4)));
  const visibilityShown = shownInRibbon(ordered("visibility", visibilityTools), ribbonHidden);
  const combineShown = shownLayoutTools(ordered("combine", combineTools));
  // Modify's four groups (#1551), each with the tools of its section.
  const modifyGroups = MODIFY_SECTIONS.map(([section, group, labelKey, priority]) => {
    const tools = modifyTools.filter((tool) => tool.section === section);
    return { section, group, label: t(labelKey), priority, tools, shown: shownLayoutTools(ordered(group, tools)) };
  });
  const arrangeShown = shownLayoutTools(ordered("arrange", arrangeTools));
  const printShown = shownLayoutTools(ordered("print", printTools));
  const fileToolsShipped = [
    ...(profileToolVisible(profile, "import", !simpleMode) ? [{ id: "import", label: t("editor.import") }] : []),
    { id: "export", label: t("editor.export") },
    { id: "attachments", label: t("editor.attachments") },
  ];
  const fileTools = ordered("manage", fileToolsShipped);
  const fileShown = shownInRibbon(fileTools, ribbonHidden);
  // Shapes is a group like the others (#1550): it moves and can be taken out. Taken out, its panel still opens from the
  // command search and its key, from the spot where the group would stand.
  const shapesTools = [{ id: "shapes-panel", label: t("editor.addShape") }];
  const shapesInRibbon = ribbonGroupShown("shapes", ribbonHidden, shownInRibbon(shapesTools, ribbonHidden));
  /**
   * The arrow at the lower edge of a group that has buttons taken out, and the box with them (#3319); useToolbarCollapse
   * opens and shuts it. It stands inside the group's tools, so a folded group shows it at the edge of its opened box. Its
   * buttons are there all the time, unseen, as a folded group's are. The simple mode takes buttons away by itself: no arrow.
   */
  const moreBox = <T extends { id: string }>(label: string, tools: readonly T[], render: (tool: T) => ReactNode) => {
    const takenOut = simpleMode || !ribbonMore ? [] : takenOutOfRibbon(tools, ribbonHidden);
    if (takenOut.length === 0) return null;
    const hint = t("editor.group.takenOutHint", { group: label });
    return (
      <span className="toolbar-more" data-more>
        <button className="toolbar-more-tab" type="button" aria-label={hint} title={hint} aria-expanded={false} data-more-trigger />
        <span className="toolbar-more-box" role="group" aria-label={hint} data-more-box>{takenOut.map(render)}</span>
      </span>
    );
  };
  // The File group's three buttons, in the order set for the group (#1519).
  const renderFileButton = (tool: { id: string }) => {
    if (tool.id === "import") {
      return (
        <button key="import" className="action-icon-button" data-favorite-id="import" aria-label={t("editor.import")} title={`${t("editor.import")} (${comboLabel(COMMAND_SHORTCUTS.import)})`} onClick={() => onTopPanel("import")} disabled={historyViewActive}>
            <ToolbarImportIcon />
          </button>
      );
    }
    if (tool.id === "export") {
      return (
        <button key="export" className="action-icon-button" data-favorite-id="export" aria-label={t("editor.export")} title={`${t("editor.export")} (${comboLabel(COMMAND_SHORTCUTS.export)})`} onClick={() => onTopPanel("export")}>
            <ToolbarVectorExportIcon />
          </button>
      );
    }
    // The dot says there is something attached without opening the panel, as the badge on the visibility button says there is something hidden.
    return (
      <button
            key="attachments"
            data-favorite-id="attachments"
            className={`action-icon-button ${attachmentCount > 0 ? "has-attachments" : ""}`}
            aria-label={attachmentsLabel}
            title={attachmentsLabel}
            onClick={() => onTopPanel("attachments")}
          >
            <ToolbarAttachmentsIcon />
            {attachmentCount > 0 ? <span className="attachments-indicator" aria-hidden="true" /> : null}
          </button>
    );
  };
  // The settings window lists the groups and buttons from here, named as on the buttons. Help stays: without it the
  // settings could not be found again.
  // List only tools available in the active layout, so each setting affects the ribbon.
  const pick = (tools: readonly { id: string; label: string; section?: string }[], cut = true) => tools
    .filter((tool) => !cut || availableInRibbon(tool.id))
    .map(({ id, label, section }) => ({ id, label, ...(section ? { section } : {}) }));
  // A group as the settings list it: its buttons in the order set for it, and the ids in the order the ribbon ships them.
  const layoutGroup = (group: string, label: string, tools: readonly { id: string; label: string; section?: string }[], cut = true) => ({
    group,
    label,
    shipped: pick(tools, cut).map((tool) => tool.id),
    tools: pick(ordered(group, tools), cut),
  });
  const layoutGroups = [
    layoutGroup("clipboard", t("editor.group.clipboard"), clipboardTools, false),
    layoutGroup("history", t("editor.group.history"), leftTools.slice(4)),
    layoutGroup("shapes", t("editor.group.shapes"), shapesTools, false),
    ...(simpleMode ? [] : [layoutGroup("visibility", t("editor.group.visibility"), visibilityTools, false)]),
    layoutGroup("combine", t("editor.group.combine"), combineTools),
    ...modifyGroups.map((entry) => layoutGroup(entry.group, entry.label, entry.tools)),
    layoutGroup("arrange", t("editor.group.arrange"), arrangeTools),
    layoutGroup("print", t("editor.group.print"), printTools),
    layoutGroup("manage", t("editor.group.file"), fileToolsShipped, false),
  ].filter((group) => group.tools.length > 0);
  setRibbonLayout(layoutGroups.sort((one, other) => ribbonOrder.indexOf(one.group as (typeof ribbonOrder)[number]) - ribbonOrder.indexOf(other.group as (typeof ribbonOrder)[number])));

  // Favourites (Discussion #2327). Every button of the 3D ribbon can be one, and so can a shape of the library: a
  // favourite is drawn here by the same function as in its own group, so it is greyed out with the same hint, and taken
  // out of its group (#1519) it stays among the favourites. Only what the editor offers now is shown.
  const favoriteSources = new Map<string, { tool: ToolbarTool; group: string }>();
  leftTools.slice(0, 4).forEach((tool) => favoriteSources.set(tool.id, { tool, group: "clipboard" }));
  leftTools.slice(4).forEach((tool) => favoriteSources.set(tool.id, { tool, group: "history" }));
  visibilityTools.forEach((tool) => favoriteSources.set(tool.id, { tool, group: "visibility" }));
  combineTools.forEach((tool) => favoriteSources.set(tool.id, { tool, group: "combine" }));
  modifyGroups.forEach((entry) => entry.tools.forEach((tool) => favoriteSources.set(tool.id, { tool, group: entry.group })));
  arrangeTools.forEach((tool) => favoriteSources.set(tool.id, { tool, group: "arrange" }));
  printTools.forEach((tool) => favoriteSources.set(tool.id, { tool, group: "print" }));
  const fileFavorite = (id: string, label: string, icon: typeof ToolbarImportIcon, panel: TopPanel) => {
    if (fileToolsShipped.some((tool) => tool.id === id)) favoriteSources.set(id, { tool: { id, label, icon, action: () => onTopPanel(panel), enabled: true }, group: "manage" });
  };
  fileFavorite("import", t("editor.import"), ToolbarImportIcon, "import");
  fileFavorite("export", t("editor.export"), ToolbarVectorExportIcon, "export");
  fileFavorite("attachments", attachmentsLabel, ToolbarAttachmentsIcon, "attachments");
  favoriteSources.set("shapes-panel", { tool: { id: "shapes-panel", label: t("editor.addShape"), icon: ToolbarShapeAddIcon, action: toggleShapesPanel, enabled: true, active: shapesOpen }, group: "shapes" });
  // Named also while the mode or profile hides them, so the settings' list never shows a bare id.
  const favoriteLabels: Record<string, string> = { import: t("editor.import") };
  favoriteSources.forEach(({ tool }, id) => { favoriteLabels[id] = tool.label; });
  libraryShapeAssets.forEach((shape) => {
    if (!LIBRARY_TOOL_IDS.has(shape.id)) favoriteLabels[`shape-${shape.id}`] = shapeAssetMenuLabel(shape).replace(/\s+/g, " ");
  });
  setFavoriteToolLabels(favoriteLabels);
  commandOfferedRef.current = (id: string) => {
    if (!profileToolVisible(profile, id, true)) return false;
    if (id.startsWith("shape-")) return !simpleMode || simpleModeKeepsShape(id.slice("shape-".length));
    // Commands without a ribbon button of their own go with the one they belong to (Antigravity, round 30): Import as
    // the File group ships it, Sweep as its sketch button (not in the simple mode), the texture commands as the
    // Surface texture tool.
    if (id === "import") return fileToolsShipped.some((tool) => tool.id === "import");
    if (id === "sketch-sweep") return !simpleMode;
    if (id.startsWith("surface-texture-")) return availableInRibbon("surfaceTexture");
    const source = favoriteSources.get(id);
    return !source || availableInRibbon(id) || (source.group === "clipboard" && profileToolVisible(profile, id, true))
      || (source.group === "visibility" && !simpleMode) || source.group === "manage" || source.group === "shapes";
  };
  const favoriteItems: FavoriteItem[] = toolbarMode === "geometry" ? favorites.ids.flatMap((id): FavoriteItem[] => {
    const source = favoriteSources.get(id);
    // As in their groups: Clipboard follows the profile, Visibility is there unless the simple mode hides the whole
    // group, File and Shapes are listed above as offered.
    const shown = availableInRibbon(id) || (source?.group === "clipboard" && profileToolVisible(profile, id, true))
      || (source?.group === "visibility" && !simpleMode) || source?.group === "manage" || source?.group === "shapes";
    // The clip shows its dot here too while the design has attachments.
    const badge = id === "attachments" && attachmentCount > 0 ? { className: "has-attachments", node: <span className="attachments-indicator" aria-hidden="true" /> } : undefined;
    if (source) return shown ? [{ id, label: source.tool.label, group: source.group, node: toolButton(source.tool, false, true, badge) }] : [];
    const shape = id.startsWith("shape-") ? shownShapeAssets.find((entry) => `shape-${entry.id}` === id && !LIBRARY_TOOL_IDS.has(entry.id)) : undefined;
    if (!shape) return [];
    const label = favoriteLabels[id];
    return [{
      id,
      label,
      group: "shapes",
      node: (
        <button
          className={`toolbar-icon favorite-shape-button ${historyViewActive ? "disabled" : ""}`}
          type="button"
          data-favorite-id={id}
          aria-label={label}
          title={historyViewActive ? `${label}: ${t("editor.needs.historyView")}` : label}
          aria-disabled={historyViewActive ? true : undefined}
          onClick={historyViewActive ? undefined : () => addShapeFromMenu(shape)}
        >
          <img src={shape.menuIcon} alt="" draggable={false} />
        </button>
      ),
    }];
  }) : [];
  // The group's own menu (Discussion #3227) opens on its name and, folded, on its one button; on the free space of a
  // group too. The simple mode keeps the ribbon as it is.
  const openGroupMenu = (element: Element, x: number, y: number) => {
    const section = element.closest<HTMLElement>(".toolbar-section[data-group]");
    const group = section?.dataset.group;
    const content = toolbarContentRef.current;
    if (!section || !group || !content) return;
    const shown = Array.from(content.querySelectorAll<HTMLElement>(".toolbar-section[data-group]:not(.out-of-ribbon)"), (one) => one.dataset.group!);
    const name = section.querySelector<HTMLElement>(":scope > .toolbar-section-label")?.textContent ?? group;
    setFavoriteMenu(null);
    // A folded group under the pointer neither opens nor stays open beneath the menu.
    content.dispatchEvent(new Event(CLOSE_FOLDED_GROUPS_EVENT));
    setGroupMenu({ group, label: withoutBreaks(name), x, y, ...ribbonGroupNeighbours(ribbonOrder, shown, group) });
  };
  const onToolbarContextMenu = (event: ReactMouseEvent) => {
    if (toolbarMode !== "geometry" || !(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>("[data-favorite-id]");
    const id = target?.dataset.favoriteId;
    if (!target || !id) {
      const groupPlace = event.target.matches(".toolbar-section, .toolbar-section-tools, .action-buttons") || event.target.closest(".toolbar-section-label, [data-collapse-trigger], [data-more-trigger]");
      if (simpleMode || !groupPlace || !event.target.closest(".toolbar-section[data-group]")) return;
      event.preventDefault();
      event.stopPropagation();
      if (longPressRef.current || longPressFiredRef.current) return;
      openGroupMenu(event.target, event.clientX, event.clientY);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    // Android Chrome sends a context menu while the finger still lies on a favourite: the long press opens the menu
    // once the finger is let go, and a favourite held to be moved must not get a menu over the bar in between.
    if (longPressRef.current || longPressFiredRef.current) return;
    setGroupMenu(null);
    setFavoriteMenu({ id, label: favoriteLabels[id] ?? target.getAttribute("aria-label") ?? id, x: event.clientX, y: event.clientY, inBar: Boolean(target.closest("[data-favorite-slot]")) });
  };

  const endLongPress = () => {
    if (longPressRef.current) window.clearTimeout(longPressRef.current.timer);
    longPressRef.current = null;
  };
  useEffect(() => endLongPress, []);
  const longPressHandlers = {
    onPointerDownCapture: (event: ReactPointerEvent) => {
      endLongPress();
      if (event.pointerType !== "touch" || toolbarMode !== "geometry" || !(event.target instanceof Element)) return;
      // A held favourite first; else a group's name or folded button (not the favourites' name, which is dragged).
      const target = event.target.closest<HTMLElement>("[data-favorite-id]")
        ?? (simpleMode || event.target.closest(".favorites-section-grip") ? null : event.target.closest<HTMLElement>(".toolbar-section-label, [data-collapse-trigger], [data-more-trigger]"));
      if (!target) return;
      const press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, timer: 0, held: false, moved: false, target };
      press.timer = window.setTimeout(() => { press.held = true; }, TOUCH_HOLD_MS);
      longPressRef.current = press;
    },
    onPointerMoveCapture: (event: ReactPointerEvent) => {
      const press = longPressRef.current;
      if (!press || press.pointerId !== event.pointerId || Math.hypot(event.clientX - press.x, event.clientY - press.y) <= TOUCH_SLOP) return;
      if (press.held) press.moved = true;
      else endLongPress();
    },
    onPointerUpCapture: (event: ReactPointerEvent) => {
      const press = longPressRef.current;
      if (!press || press.pointerId !== event.pointerId) return;
      endLongPress();
      if (!press.held || press.moved) return;
      const id = press.target.dataset.favoriteId;
      longPressFiredRef.current = true;
      window.setTimeout(() => { longPressFiredRef.current = false; }, 400);
      if (!id) {
        openGroupMenu(press.target, press.x, press.y);
        return;
      }
      setFavoriteMenu({ id, label: favoriteLabels[id] ?? press.target.getAttribute("aria-label") ?? id, x: press.x, y: press.y, inBar: Boolean(press.target.closest("[data-favorite-slot]")) });
    },
    onPointerCancelCapture: endLongPress,
    onClickCapture: (event: ReactMouseEvent) => {
      if (!longPressFiredRef.current) return;
      longPressFiredRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };

  // Beside the name, in the title row and in the bar of focus mode: the window with the name and the description.
  const detailsButton = onEditProjectDetails ? (
    <button
      className="action-icon-button toolbar-project-details"
      type="button"
      data-tool-card="top-name-description"
      aria-label={t("dashboard.nameAndDescription")}
      title={t("dashboard.nameAndDescription")}
      data-layerling-tool="name-and-description"
      onClick={onEditProjectDetails}
    >
      <FileText size={17} aria-hidden="true" />
    </button>
  ) : null;

  const newDesignButtonTitle = canNewDesignFromSelectionPlus
    ? `${t("dashboard.createDesign")} — ${t("newFromSelection.plusTooltip", { keys: `${comboLabel("Shift+Click")} / ${comboLabel("Ctrl+Click")}` })}`
    : t("dashboard.createDesign");

  return (
    <div className="secondary-toolbar" onContextMenu={onToolbarContextMenu} {...longPressHandlers}>
      {favoriteMenu ? <FavoriteContextMenu menu={favoriteMenu} favorites={favorites} onClose={closeFavoriteMenu} /> : null}
      {groupMenu && toolbarMode === "geometry" ? <RibbonGroupMenu menu={groupMenu} onClose={closeGroupMenu} /> : null}
      {favoritesGroupShown && favorites.floating && favoriteItems.length > 0 ? <FavoritesFloatingBar items={favoriteItems} favorites={favorites} anchor={toolbarContentRef.current} /> : null}
      {paletteOpen ? <CommandPalette commands={buildPaletteCommands()} onClose={() => setPaletteOpen(false)} /> : null}
      <div className="toolbar-title-row">
        {/* The brand, in the same corner as on the start page. Not a link:
            leaving the editor is not something to trigger by accident. */}
        <div className="toolbar-brand">
          <img src={brandLogoSrc} alt="Layerling" />
          <span className="toolbar-brand-text">
            <span className="toolbar-brand-name">layerling<span className="brand-tld">.com</span></span>
            <span className="toolbar-brand-tagline">{t("brand.tagline")}</span>
          </span>
        </div>
        {/* Back to the start page, before the tabs rather than as a group of its own in the ribbon, which needs the room
            (Stefan, 29.10.2026). An open sketch is finished or left first, as before, when the button was only in 3D. */}
        {onHome ? (
          <button
            className="toolbar-title-home editor-home-control"
            type="button"
            aria-label={t("editor.homeDashboard")}
            title={t("editor.homeDashboard")}
            disabled={toolbarMode !== "geometry"}
            onClick={onHome}
          >
            <ToolbarHomeIcon />
          </button>
        ) : null}
        {onNewDesign ? (
          <button
            className="toolbar-title-new editor-new-design-control"
            type="button"
            data-tool-card="top-new-design"
            aria-label={t("dashboard.createDesign")}
            title={newDesignButtonTitle}
            disabled={toolbarMode !== "geometry"}
            onClick={onNewDesign}
          >
            <ToolbarNewDesignIcon />
          </button>
        ) : null}
        <div className="toolbar-workspace-tabs" role="tablist" aria-label={t("editor.modeLabel")}>
          <button
            className={toolbarMode === "geometry" ? "active" : ""}
            type="button"
            role="tab"
            aria-selected={toolbarMode === "geometry"}
            onClick={() => selectToolbarMode("geometry")}
          >
            {t("editor.modeGeometry")}
          </button>
          <button
            className={toolbarMode === "sketch" ? "active" : ""}
            type="button"
            role="tab"
            aria-selected={toolbarMode === "sketch"}
            onClick={() => selectToolbarMode("sketch")}
            disabled={historyViewActive}
          >
            {t("editor.modeSketch")}
          </button>
        </div>
        <div className="toolbar-project-name">
          <ProjectNameField projectName={projectName} onProjectNameChange={onProjectNameChange} />
          {detailsButton}
        </div>
        <div className="toolbar-title-row-actions">
          {/* Focus mode (Discussion #1554): this row and the footer make room, a small bar over the view keeps the tabs. */}
          {onFocusModeChange ? (
            <button
              className="action-icon-button toolbar-focus-mode"
              type="button"
              data-tool-card="top-focus-mode"
              aria-label={t("focusMode.enter")}
              title={`${t("focusMode.enter")} (${comboLabel(FOCUS_MODE_SHORTCUT)}) - ${t("focusMode.enterHint")}`}
              data-layerling-tool="focus-mode"
              onClick={() => onFocusModeChange(true)}
            >
              <Maximize2 size={17} aria-hidden="true" />
            </button>
          ) : null}
          {simpleMode ? null : (
            <button
              className={`toolbar-ribbon-pin ${ribbonPinned ? "active" : ""}`}
              type="button"
              aria-pressed={ribbonPinned}
              aria-label={t("editor.ribbonPin")}
              title={ribbonPinned ? t("editor.ribbonUnpin") : t("editor.ribbonPin")}
              onClick={toggleRibbonPinned}
            >
              {ribbonPinned ? <Pin size={17} aria-hidden="true" /> : <PinOff size={17} aria-hidden="true" />}
            </button>
          )}
          {/* The help is the same in 3D and in a sketch, so it sits in the title row they share, framed in its colour, and
              the ribbon keeps its room for the tools (Stefan, 29.10.2026). No name beside it: that read as a button too. */}
          {simpleMode ? null : (
            <div className="toolbar-title-help" data-group="help" role="group" aria-label={t("editor.group.help")} title={t("editor.group.help")}>
              <button className="action-icon-button" type="button" data-tool-card="top-command-search" aria-label={t("palette.open")} title={t("palette.open")} aria-haspopup="dialog" data-layerling-tool="command-search" onClick={openPalette}>
                <Search className="toolbar-search-icon" aria-hidden="true" />
              </button>
              <button className="action-icon-button" type="button" aria-label={t("editor.guide")} title={t("editor.guide")} onClick={onGuide}>
                <ToolbarGuideIcon />
              </button>
              {/* What's new (#1530) beside the guide, so the list of updates can be read without leaving the design. */}
              {onWhatsNew ? (
                <button className="action-icon-button" type="button" data-tool-card="top-whats-new" aria-label={t("whatsNew.footerLink")} title={t("whatsNew.footerLink")} data-layerling-tool="whats-new" onClick={onWhatsNew}>
                  <Sparkles className="toolbar-search-icon" aria-hidden="true" />
                </button>
              ) : null}
              <button className="action-icon-button" type="button" aria-label={t("editor.keyboardShortcuts")} title={t("editor.keyboardShortcuts")} onClick={onShortcuts}>
                <ToolbarKeyboardIcon />
              </button>
              <button className={`action-icon-button ${interactiveHelpActive ? "active" : ""}`} type="button" data-tool-card="top-interactive-help" aria-label={t("interactiveHelp.title")} title={`${t("interactiveHelp.title")} (${comboLabel(COMMAND_SHORTCUTS["interactive-help"])})`} aria-pressed={interactiveHelpActive} data-layerling-tool="interactive-help" data-help-exempt onClick={onInteractiveHelp}>
                <CircleHelp className="toolbar-search-icon" aria-hidden="true" />
              </button>
            </div>
          )}
          <ThemeSwitch />
          <LanguageSwitch />
          {/* The settings sit with the theme and the language, which are settings too, in the corner every mode shares (Stefan, 31.10.2026). */}
          <button className="action-icon-button toolbar-title-settings" type="button" data-tool-card="top-settings" aria-label={t("editor.workspaceSettings")} title={t("editor.workspaceSettings")} onClick={() => window.dispatchEvent(new Event("layerling:open-workspace-settings"))}>
            <ToolbarSettingsIcon />
          </button>
        </div>
      </div>
      <div ref={toolbarContentRef} className={`toolbar-mode-content ${toolbarMode}${ribbonPinned && !simpleMode ? " ribbon-pinned" : ""}`}>
        {toolbarMode === "geometry" ? (
          <>
      <div className="tool-group left">
        {ribbonGroupShown("clipboard", ribbonHidden, clipboardShown) ? (
        <div className="toolbar-section" data-group="clipboard" {...foldProps("clipboard", 2)} style={{ order: sectionOrder.clipboard }} inert={historyViewActive}>
          <div className="toolbar-section-label" title={t("editor.group.clipboard")} {...ribbonLabel(t("editor.group.clipboard"))} />
          {collapseBox(t("editor.group.clipboard"), ToolbarPasteIcon)}
          <div className="toolbar-section-tools">{clipboardShown.map(renderToolButton)}{moreBox(t("editor.group.clipboard"), ordered("clipboard", clipboardTools), renderToolButton)}</div>
        </div>
        ) : null}
        {ribbonGroupShown("history", ribbonHidden, historyShown) ? (
        <div className="toolbar-section" data-group="history" {...foldProps("history", 3)} style={{ order: sectionOrder.history }}>
          <div className="toolbar-section-label" title={t("editor.group.history")} {...ribbonLabel(t("editor.group.history"))} />
          {collapseBox(t("editor.group.history"), ToolbarUndoIcon, historyShown.find((tool) => tool.id === "undo"))}
          <div className="toolbar-section-tools">{historyShown.map(renderToolButton)}{moreBox(t("editor.group.history"), availableTools(ordered("history", leftTools.slice(4))), renderToolButton)}</div>
        </div>
        ) : null}
        <div className={`toolbar-section toolbar-shapes-section${shapesInRibbon ? "" : " out-of-ribbon"}`} data-group="shapes" style={{ order: sectionOrder.shapes }} ref={shapesMenuRef} inert={historyViewActive} {...shapesHoverProps}>
          {shapesInRibbon ? (
          <>
          <div className="toolbar-section-label" title={t("editor.group.shapes")}>{t("editor.group.shapes")}</div>
          <div className="toolbar-section-tools">
            <button
              className={`shape-menu-trigger ${shapesOpen ? "active" : ""}`}
              aria-label={t("editor.addShape")}
              aria-expanded={shapesOpen}
              data-favorite-id="shapes-panel"
              onClick={toggleShapesFromButton}
            >
              <ToolbarShapeAddIcon />
              {shapesTab}
            </button>
          </div>
          </>
          ) : null}
          {shapesOpen ? inPinnedShapesHome(
            <ShapeMenuPanel
              title={t("shape.basicShapes")}
              helpSection="addShape"
              className={pinnedShapesHome ? "shape-menu-under-inspector" : ""}
              pinned={shapesPinned}
              onTogglePinned={toggleShapesPinned}
              resizable
            >
              <div className="shape-menu-body">
              {simpleMode ? (
                // The simple mode keeps its short list as it was, without sections (#1170).
                <div className="shape-menu-list">{shownShapeAssets.map(shapeTile)}</div>
              ) : (
                <ShapeLibraryList
                  shapes={shownShapeAssets}
                  label={(shape) => shapeAssetMenuLabel(shape).replace(/\s+/g, " ")}
                  renderTile={shapeTile}
                  customShapes={renderMyShapes ? (query: string) => renderMyShapes(closeShapesAfterPick, query) : null}
                  countCustomMatches={countMyShapeMatches}
                  customShapeEntries={customShapeEntries}
                  renderCustomTile={onInsertCustomShape ? (shape) => (
                    <MyShapeTileButton
                      shape={shape}
                      onInsert={(id) => {
                        closeShapesAfterPick();
                        onInsertCustomShape(id);
                      }}
                      onDragDone={closeShapesAfterPick}
                    />
                  ) : undefined}
                />
              )}
              </div>
            </ShapeMenuPanel>,
          ) : null}
        </div>
      </div>
      <div className="toolbar-spacer" />
      <div className="tool-group right" inert={historyViewActive}>
        {simpleMode || !ribbonGroupShown("visibility", ribbonHidden) ? null : (
        <div
          className="toolbar-section compact toolbar-visibility-section"
          data-group="visibility"
          {...foldProps("visibility", 5)}
          style={{ order: sectionOrder.visibility }}
          ref={visibilityMenuRef}
          onKeyDown={(event) => {
            if (!visibilityOpen) return;
            const menu = visibilityMenuRef.current?.querySelector<HTMLElement>(".visibility-dropdown");
            if (!menu || !moveMenuFocus(menu, event)) return;
            event.stopPropagation();
            event.nativeEvent.stopPropagation();
          }}
        >
          <div className="toolbar-section-label" title={t("editor.group.visibility")} {...ribbonLabel(t("editor.group.visibility"))} />
          {collapseBox(t("editor.group.visibility"), ToolbarHideSelectedIcon)}
          <div className="toolbar-section-tools">
            {visibilityShown.map(renderToolButton)}
            <span className="visibility-trigger-wrap">
              <button
                className={`toolbar-icon visibility-menu-trigger ${visibilityOpen ? "active" : ""}`}
                type="button"
                aria-label={t("editor.visibilityOptions")}
                title={t("editor.visibilityOptions")}
                aria-haspopup="menu"
                aria-expanded={visibilityOpen}
                onClick={toggleVisibilityMenu}
              >
                <ToolbarCaretDownIcon />
              </button>
              {hiddenShapeCount > 0 ? (
                // What is hidden is seen without opening the menu; a click shows it all (#489).
                <button
                  className="visibility-hidden-badge"
                  type="button"
                  aria-label={t("visibility.showAllHidden", { count: hiddenShapeCount })}
                  title={t("visibility.showAllHidden", { count: hiddenShapeCount })}
                  onClick={onShowHidden}
                >
                  {hiddenShapeCount}
                </button>
              ) : null}
            </span>
            {moreBox(t("editor.group.visibility"), ordered("visibility", visibilityTools), renderToolButton)}
          </div>
          {visibilityOpen ? (
            <div
              className="visibility-dropdown"
              role="menu"
              aria-label={t("editor.visibilityOptions")}
              style={visibilityMenuPosition}
            >
              <button
                className="visibility-dropdown-action"
                type="button"
                role="menuitem"
                onClick={() => {
                  setVisibilityOpen(false);
                  onToggleOutliner();
                }}
              >
                <ListTree size={20} aria-hidden="true" />
                <strong>{outlinerOpen ? t("visibility.hideOutliner") : t("visibility.showOutliner")}</strong>
              </button>
              <button
                className="visibility-dropdown-action"
                type="button"
                role="menuitem"
                disabled={hiddenShapeCount === 0}
                onClick={() => {
                  setVisibilityOpen(false);
                  onShowHidden();
                }}
              >
                <Eye size={20} aria-hidden="true" />
                <strong>{hiddenShapeCount === 0
                  ? t("visibility.nothingHidden")
                  : t("visibility.showAllHidden", { count: hiddenShapeCount })}</strong>
              </button>
              <button
                className="visibility-dropdown-action"
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={hasSelection ? undefined : t("editor.needs.selection")}
                onClick={() => {
                  setVisibilityOpen(false);
                  onHideOthers();
                }}
              >
                <EyeOff size={20} aria-hidden="true" />
                <strong>{t("contextMenu.hideOthers")}</strong>
              </button>
              <button
                className="visibility-dropdown-action"
                type="button"
                role="menuitemcheckbox"
                aria-checked={notesVisible}
                disabled={noteCount === 0}
                onClick={() => {
                  setVisibilityOpen(false);
                  onToggleNotes();
                }}
              >
                {notesVisible ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}
                <strong>{t("visibility.notes")}{noteCount > 0 ? ` (${noteCount})` : ""}</strong>
              </button>
              <button
                className="visibility-dropdown-action"
                type="button"
                role="menuitemcheckbox"
                aria-checked={overhangsVisible}
                onClick={() => {
                  setVisibilityOpen(false);
                  onToggleOverhangs();
                }}
              >
                <AlertTriangle size={20} aria-hidden="true" className={overhangsVisible ? "overhang-menu-icon active" : "overhang-menu-icon"} />
                <strong>{t("visibility.overhangs", { angle: overhangAngle })}</strong>
              </button>
              <div className="visibility-dropdown-help">
                <span>{t("visibility.eyeAgain")}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {comboLabel(COMMAND_SHORTCUTS["show-hidden"]).split("+").map((key, index) => (
                    <Fragment key={`${key}-${index}`}>{index > 0 ? " + " : null}<kbd>{key}</kbd></Fragment>
                  ))}
                  {t("visibility.allShortcut")}
                </span>
                <GuideHelpLink section="selecting" iconSize={14} />
              </div>
            </div>
          ) : null}
        </div>
        )}
        {ribbonGroupShown("combine", ribbonHidden, combineShown) ? (
        <div className="toolbar-section" data-group="combine" {...foldProps("combine", 6)} style={{ order: sectionOrder.combine }}>
          <div className="toolbar-section-label" title={t("editor.group.combine")} {...ribbonLabel(t("editor.group.combine"))} />
          {collapseBox(t("editor.group.combine"), ToolbarGroupIcon)}
          <div className="toolbar-section-tools">{combineShown.map(renderToolButton)}{moreBox(t("editor.group.combine"), availableTools(ordered("combine", combineTools)), renderToolButton)}</div>
        </div>
        ) : null}
        {modifyGroups.map((entry) => ribbonGroupShown(entry.group, ribbonHidden, entry.shown) ? (
        <div key={entry.group} className="toolbar-section" data-group={entry.group} data-collapse={foldProps(entry.group, entry.priority)["data-collapse"]} data-fold={foldProps(entry.group, entry.priority)["data-fold"]} style={{ order: sectionOrder[entry.group] }}>
          <div className="toolbar-section-label" title={entry.label} {...ribbonLabel(entry.label)} />
          {collapseBox(entry.label, MODIFY_SECTION_ICONS[entry.section])}
          <div className="toolbar-section-tools">{entry.shown.map(renderToolButton)}{moreBox(entry.label, availableTools(ordered(entry.group, entry.tools)), renderToolButton)}</div>
        </div>
        ) : null)}
        {ribbonGroupShown("arrange", ribbonHidden, arrangeShown) ? (
        <div className="toolbar-section" data-group="arrange" {...foldProps("arrange", 4)} style={{ order: sectionOrder.arrange }}>
          <div className="toolbar-section-label" title={t("editor.group.arrange")} {...ribbonLabel(t("editor.group.arrange"))} />
          {collapseBox(t("editor.group.arrange"), ToolbarAlignIcon)}
          <div className="toolbar-section-tools">{arrangeShown.map(renderToolButton)}{moreBox(t("editor.group.arrange"), availableTools(ordered("arrange", arrangeTools)), renderToolButton)}</div>
        </div>
        ) : null}
        {ribbonGroupShown("print", ribbonHidden, printShown) ? (
        <div className="toolbar-section" data-group="print" {...foldProps("print", 4.5)} style={{ order: sectionOrder.print }}>
          <div className="toolbar-section-label" title={t("editor.group.print")} {...ribbonLabel(t("editor.group.print"))} />
          {collapseBox(t("editor.group.print"), ToolbarPrintCheckIcon)}
          <div className="toolbar-section-tools">{printShown.map(renderToolButton)}{moreBox(t("editor.group.print"), availableTools(ordered("print", printTools)), renderToolButton)}</div>
        </div>
        ) : null}
      </div>
      {ribbonGroupShown("manage", ribbonHidden, fileShown) ? (
      <div className="toolbar-section toolbar-actions-section" data-group="manage" {...foldProps("manage", 1)} style={{ order: sectionOrder.manage }}>
        <div className="toolbar-section-label" title={t("editor.group.file")} {...ribbonLabel(t("editor.group.file"))} />
        {collapseBox(t("editor.group.file"), ToolbarVectorExportIcon)}
        <div className="action-buttons">
          {fileShown.map(renderFileButton)}
          {moreBox(t("editor.group.file"), fileTools, renderFileButton)}
        </div>
      </div>
      ) : null}
      {favoritesGroupShown && !favorites.floating && favoriteItems.length > 0 ? (
        <FavoritesRibbonGroup
          items={favoriteItems}
          foldBox={collapseBox(t("favorites.title"), StarIcon)}
          // Beside File wherever File stands. A few favourites are the last group to fold, as they hold what is used most;
          // a long row of them folds first (before File's 1; 0 would mean never), or it would push every other group into
          // its button.
          sectionProps={{ ...foldProps("favorites", favoriteItems.length <= FAVORITES_FOLD_LAST ? 20 : 0.5), style: { order: sectionOrder.manage } }}
        />
      ) : null}
          </>
        ) : (
          <div className="sketch-toolbar-ribbon" aria-label={t("sketch.toolbar")}>
            {sketchActive ? (
              <>
                <div className="toolbar-section sketch-create-section" data-group="draw">
                  <div className="toolbar-section-label" title={t("sketch.group.draw")}>{t("sketch.group.draw")}</div>
                  <div className="toolbar-section-tools">
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "line" ? "active" : ""}`} type="button" data-tool-card="sketch-line" aria-label={t("sketch.line")} title={`${t("sketch.line")} (${comboLabel(COMMAND_SHORTCUTS["sketch-line"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-line"]} onClick={() => onSketchTool("line")}>
                      <SketchReferenceIcon name="line" />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "arc" ? "active" : ""}`} type="button" data-tool-card="sketch-arc" aria-label={t("sketch.arc")} title={`${t("status.sketchTool.arc")} (${comboLabel(COMMAND_SHORTCUTS["sketch-arc"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-arc"]} onClick={() => onSketchTool("arc")}>
                      <SketchReferenceIcon name="arc" />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "bezier" ? "active" : ""}`} type="button" data-tool-card="sketch-bezier" aria-label={t("sketch.bezier")} title={`${t("sketch.bezier")} (${comboLabel(COMMAND_SHORTCUTS["sketch-bezier"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-bezier"]} onClick={() => onSketchTool("bezier")}>
                      <SketchReferenceIcon name="bezier" />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "smooth" ? "active" : ""}`} type="button" data-tool-card="sketch-smooth" aria-label={t("sketch.smooth")} title={`${t("sketch.smooth")} (${comboLabel(COMMAND_SHORTCUTS["sketch-smooth"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-smooth"]} onClick={() => onSketchTool("smooth")}>
                      <SketchReferenceIcon name="smooth" />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "freehand" ? "active" : ""}`} type="button" data-tool-card="sketch-freehand" aria-label={t("sketch.freehand")} title={`${t("status.sketchTool.freehand")} (${comboLabel(COMMAND_SHORTCUTS["sketch-freehand"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-freehand"]} onClick={() => onSketchTool("freehand")}>
                      <SketchReferenceIcon name="freehand" />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon sketch-construction-toggle ${sketchConstruction ? "active" : ""}`} type="button" data-tool-card="sketch-construction" aria-pressed={Boolean(sketchConstruction)} aria-label={t("sketch.construction")} title={`${t("sketch.constructionHint")} (${comboLabel(COMMAND_SHORTCUTS["sketch-construction"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-construction"]} onClick={onSketchConstruction}>
                      <ToolbarConstructionLineIcon />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon sketch-from-middle-toggle ${sketchFromMiddle ? "active" : ""}`} type="button" data-tool-card="sketch-from-middle" aria-pressed={Boolean(sketchFromMiddle)} aria-label={t("sketch.fromMiddle")} title={`${t("sketch.fromMiddleHint")} (${comboLabel(COMMAND_SHORTCUTS["sketch-from-middle"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-from-middle"]} onClick={onSketchFromMiddle}>
                      <ToolbarMiddleLineIcon />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon sketch-bezier-split-toggle ${sketchBezierSplit ? "active" : ""}`} type="button" data-tool-card="sketch-bezier-split" aria-pressed={Boolean(sketchBezierSplit)} aria-label={t("sketch.bezierSplit")} title={`${t("sketch.bezierSplitHint")} (${comboLabel(COMMAND_SHORTCUTS["sketch-bezier-split"])})`} aria-keyshortcuts={COMMAND_SHORTCUTS["sketch-bezier-split"]} onClick={onSketchBezierSplit}>
                      <Split />
                    </button>
                    {onSketchImportSvg ? (
                      <span
                        className="visibility-trigger-wrap"
                        ref={sketchSvgMenuRef}
                        onKeyDown={(event) => {
                          if (!sketchSvgMenuOpen) return;
                          const menu = sketchSvgMenuRef.current?.querySelector<HTMLElement>(".visibility-dropdown");
                          if (!menu || !moveMenuFocus(menu, event)) return;
                          event.stopPropagation();
                          event.nativeEvent.stopPropagation();
                        }}
                      >
                        <button
                          className={`toolbar-icon sketch-tool-icon sketch-import-svg-toggle ${sketchSvgMenuOpen ? "active" : ""}`}
                          type="button"
                          data-tool-card="sketch-import-svg"
                          data-layerling-tool="sketch-import-svg"
                          aria-label={t("sketch.importSvg")}
                          title={t("sketch.importSvgHint")}
                          aria-haspopup="menu"
                          aria-expanded={sketchSvgMenuOpen}
                          onClick={toggleSketchSvgMenu}
                        >
                          <ToolbarImportIcon />
                        </button>
                        {sketchSvgMenuOpen ? (
                          <div
                            className="visibility-dropdown"
                            role="menu"
                            aria-label={t("sketch.importSvg")}
                            style={sketchSvgMenuPosition}
                          >
                            <button
                              className="visibility-dropdown-action"
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setSketchSvgMenuOpen(false);
                                onSketchImportSvg(false);
                              }}
                            >
                              <ToolbarImportIcon />
                              <strong>{t("sketch.importSvg")}</strong>
                            </button>
                            <button
                              className="visibility-dropdown-action"
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setSketchSvgMenuOpen(false);
                                onSketchImportSvg(true);
                              }}
                            >
                              <ToolbarConstructionLineIcon />
                              <strong>{t("sketch.importSvgConstruction")}</strong>
                            </button>
                          </div>
                        ) : null}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="toolbar-section toolbar-shapes-section sketch-shapes-section" data-group="shapes" ref={shapesMenuRef} {...shapesHoverProps}>
                  <div className="toolbar-section-label" title={t("sketch.group.shapes")}>{t("sketch.group.shapes")}</div>
                  <div className="toolbar-section-tools">
                    <button
                      className={`shape-menu-trigger ${shapesOpen ? "active" : ""}`}
                      type="button"
                      data-tool-card="sketch-add-shape"
                      aria-label={t("sketch.addShape")}
                      title={t("sketch.addShape")}
                      aria-haspopup="menu"
                      aria-expanded={shapesOpen}
                      onClick={toggleShapesFromButton}
                    >
                      <ToolbarShapeAddIcon />
                      {shapesTab}
                    </button>
                  </div>
                  {shapesOpen ? (
                    <ShapeMenuPanel
                      className="sketch-shape-menu-dropdown"
                      role="menu"
                      ariaLabel={t("sketch.shapesMenu")}
                      title={t("sketch.shapesTitle")}
                      helpSection="sketchDrawing"
                      pinned={shapesPinned}
                      onTogglePinned={toggleShapesPinned}
                      scope="sketch"
                      resizable
                    >
                      <div className="shape-menu-list">
                        {sketchShapeMenuItems.map(({ primitive, label, icon: Icon }) => (
                          <button
                            className="shape-menu-item sketch-primitive-source"
                            key={primitive}
                            type="button"
                            role="menuitem"
                            draggable
                            title={t("sketch.addPrimitiveHint", { shape: t(label) })}
                            onClick={() => addSketchShapeFromMenu(primitive)}
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = "copy";
                              event.dataTransfer.setData("application/x-layerling-sketch-primitive", primitive);
                              noteDragStart(event);
                            }}
                            onDragEnd={(event) => {
                              clickIfWiggle(event);
                              closeShapesAfterPick();
                            }}
                          >
                            <Icon className="sketch-shape-menu-icon" aria-hidden="true" />
                            <span>{t(label)}</span>
                          </button>
                        ))}
                      </div>
                      <div className="sketch-shape-options">
                        <SketchShapeNumberField
                          label={t("sketch.polygonSides")}
                          value={sketchShapeOptions.sides}
                          min={SKETCH_POLYGON_MIN_SIDES}
                          max={SKETCH_POLYGON_MAX_SIDES}
                          normalize={normalizePolygonSides}
                          onChange={(sides) => onSketchShapeOptions({ ...sketchShapeOptions, sides })}
                        />
                        <SketchShapeNumberField
                          label={t("sketch.starInner")}
                          value={sketchShapeOptions.innerPercent}
                          min={SKETCH_STAR_MIN_INNER_PERCENT}
                          max={SKETCH_STAR_MAX_INNER_PERCENT}
                          suffix="%"
                          normalize={normalizeStarInnerPercent}
                          onChange={(innerPercent) => onSketchShapeOptions({ ...sketchShapeOptions, innerPercent })}
                        />
                      </div>
                    </ShapeMenuPanel>
                  ) : null}
                </div>
                <div className="toolbar-section sketch-edit-section" data-group="select">
                  <div className="toolbar-section-label" title={t("sketch.group.select")}>{t("sketch.group.select")}</div>
                  <div className="toolbar-section-tools">
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "select" ? "active" : ""}`} type="button" data-tool-card="sketch-select" aria-label={t("sketch.select")} title={t("sketch.select")} onClick={() => onSketchTool("select")}>
                      <SketchReferenceIcon name="select" />
                    </button>
                    <button
                      className="toolbar-icon sketch-tool-icon"
                      type="button"
                      data-tool-card="sketch-image"
                      aria-label={t("sketch.addImage")}
                      title={`${t("sketch.addImageReady")} (${comboLabel(COMMAND_SHORTCUTS["sketch-image"])})`}
                      onClick={onSketchImage}
                    >
                      <SketchReferenceIcon name="image" />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "refine" ? "active" : ""}`} type="button" data-tool-card="sketch-refine" aria-label={t("sketch.refine")} title={t("sketch.refine")} onClick={() => onSketchTool("refine")}>
                      <SketchReferenceIcon name="refine" />
                    </button>
                    <button
                      className={`toolbar-icon sketch-tool-icon ${canFilletSketchPoint ? "" : "disabled"} ${sketchCornerDialog === "chamfer" ? "active" : ""}`}
                      type="button"
                      data-tool-card="sketch-chamfer"
                      aria-label={t("sketch.chamferCorner")}
                      title={canFilletSketchPoint ? t("sketch.chamferCorner") : t("sketch.chamferCornerDisabled")}
                      onClick={() => {
                        if (!canFilletSketchPoint) return;
                        onSketchCornerDialog?.(sketchCornerDialog === "chamfer" ? null : "chamfer");
                      }}
                      aria-disabled={canFilletSketchPoint ? undefined : true}
                    >
                      <ToolbarChamferIcon />
                    </button>
                    <button
                      className={`toolbar-icon sketch-tool-icon ${canFilletSketchPoint ? "" : "disabled"} ${sketchCornerDialog === "fillet" ? "active" : ""}`}
                      type="button"
                      data-tool-card="sketch-fillet"
                      aria-label={t("sketch.filletCorner")}
                      title={canFilletSketchPoint ? t("sketch.filletCorner") : t("sketch.filletCornerDisabled")}
                      onClick={() => {
                        if (!canFilletSketchPoint) return;
                        onSketchCornerDialog?.(sketchCornerDialog === "fillet" ? null : "fillet");
                      }}
                      aria-disabled={canFilletSketchPoint ? undefined : true}
                    >
                      <ToolbarFilletIcon />
                    </button>
                    <button className={`toolbar-icon sketch-tool-icon ${sketchTool === "erase" ? "active" : ""}`} type="button" data-tool-card="sketch-erase" aria-label={t("sketch.erase")} title={t("sketch.erase")} onClick={() => onSketchTool("erase")}>
                      <SketchReferenceIcon name="erase" />
                    </button>
                  </div>
                </div>
                <div className="toolbar-section sketch-clipboard-section" data-group="clipboard" data-collapse="1" style={{ order: sketchSectionOrder.clipboard }}>
                  <div className="toolbar-section-label" title={t("editor.group.clipboard")} {...ribbonLabel(t("editor.group.clipboard"))} />
                  {collapseBox(t("editor.group.clipboard"), ToolbarPasteIcon)}
                  <div className="toolbar-section-tools">{sketchClipboardTools.map(renderToolButton)}</div>
                </div>
                <div className="toolbar-section sketch-history-section" data-group="history" data-collapse="2" style={{ order: sketchSectionOrder.history }}>
                  <div className="toolbar-section-label" title={t("editor.group.history")} {...ribbonLabel(t("editor.group.history"))} />
                  {collapseBox(t("editor.group.history"), ToolbarUndoIcon, { id: "sketch-undo", label: t("sketch.undo"), icon: ToolbarUndoIcon, action: onSketchUndo, enabled: sketchCanUndo })}
                  <div className="toolbar-section-tools">
                    <button className={`toolbar-icon ${sketchCanUndo ? "" : "disabled"}`} type="button" aria-label={t("sketch.undo")} title={`${t("status.undo")} (${comboLabel(COMMAND_SHORTCUTS["sketch-undo"])})`} onClick={onSketchUndo} disabled={!sketchCanUndo}>
                      <ToolbarUndoIcon />
                    </button>
                    <button className={`toolbar-icon ${sketchCanRedo ? "" : "disabled"}`} type="button" aria-label={t("sketch.redo")} title={`${t("status.redo")} (${comboLabel(COMMAND_SHORTCUTS["sketch-redo"])})`} onClick={onSketchRedo} disabled={!sketchCanRedo}>
                      <ToolbarRedoIcon />
                    </button>
                  </div>
                </div>
                <div className="toolbar-spacer" />
                <div className="toolbar-section sketch-finish-section" data-group="finish">
                  <div className="toolbar-section-label" title={t("sketch.group.finish")}>{t("sketch.group.finish")}</div>
                  <div className="toolbar-section-tools">
                    <button
                      className={`sketch-command-button ${sketchStrokeActive ? "active" : ""}`}
                      type="button"
                      data-tool-card="sketch-stroke"
                      aria-pressed={Boolean(sketchStrokeActive)}
                      title={t("sketch.strokeHint")}
                      onClick={onSketchStroke}
                    >
                      <SketchReferenceIcon name="line" />
                      <span>{t("sketch.stroke")}</span>
                    </button>
                    <button className="sketch-command-button primary" type="button" data-tool-card="sketch-finish" title={sketchOperation === "revolve" ? t("sketch.finishRevolve") : sketchOperation === "sweep" ? t("sketch.finishSweep") : t("sketch.finishSketch")} onClick={onSketchFinish}>
                      <Check />
                      <span>{sketchOperation === "revolve" ? t("sketch.finishRevolve") : sketchOperation === "sweep" ? t("sketch.finishSweep") : t("sketch.finishSketch")}</span>
                    </button>
                    <button className="sketch-command-button cancel" type="button" onClick={onSketchCancel}>
                      <X />
                      <span>{t("sketch.cancel")}</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="toolbar-section sketch-start-section" data-group="create">
                <div className="toolbar-section-label" title={t("sketch.group.create")}>{t("sketch.group.create")}</div>
                <div className="toolbar-section-tools">
                  <button
                    className="sketch-command-button primary"
                    type="button"
                    data-tool-card="sketch-extrude"
                    aria-label={t("sketch.extrude")}
                    title={`${t("sketch.extrude")} - ${t("sketch.extrudeHint")}`}
                    onClick={() => startSketch("extrude")}
                  >
                    <ArrowUpFromLine aria-hidden="true" />
                    <span>{t("sketch.extrude")}</span>
                  </button>
                  <button
                    className="sketch-command-button primary"
                    type="button"
                    data-tool-card="sketch-revolve"
                    aria-label={t("sketch.revolve")}
                    title={`${t("sketch.revolve")} - ${t("sketch.revolveHint")}`}
                    onClick={() => startSketch("revolve")}
                  >
                    <Rotate3d aria-hidden="true" />
                    <span>{t("sketch.revolve")}</span>
                  </button>
                  {simpleMode ? null : <button
                    className="sketch-command-button primary"
                    type="button"
                    data-tool-card="sketch-sweep"
                    aria-label={t("sketch.sweep")}
                    title={`${t("sketch.sweep")} - ${t("sketch.sweepHint")}`}
                    onClick={() => startSketch("sweep")}
                  >
                    <RouteIcon aria-hidden="true" />
                    <span>{t("sketch.sweep")}</span>
                  </button>}
                  <GuideHelpLink section="sketchStart" />
                  <button className={`sketch-command-button ${canEditSketch ? "" : "disabled"}`} type="button" data-tool-card="sketch-edit" aria-label={t("sketch.editTo3d")} title={t("sketch.editTo3d")} onClick={canEditSketch ? onEditSketch : undefined} aria-disabled={canEditSketch ? undefined : true}>
                    <SketchReferenceIcon name="editSketchTo3d" />
                    <span>{t("sketch.edit")}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {focusMode && onFocusModeChange ? (
        <FocusModeBar
          toolbarMode={toolbarMode === "sketch" ? "sketch" : "geometry"}
          sketchDisabled={historyViewActive}
          onSelectMode={selectToolbarMode}
          onHome={onHome}
          homeDisabled={toolbarMode !== "geometry"}
          onNewDesign={onNewDesign}
          newDesignDisabled={toolbarMode !== "geometry"}
          newDesignTitle={newDesignButtonTitle}
          onSearch={openPalette}
          onSettings={() => window.dispatchEvent(new Event("layerling:open-workspace-settings"))}
          onLeave={() => onFocusModeChange(false)}
          showSearch={!simpleMode}
          nameField={(
            <>
              <ProjectNameField className="focus-mode-bar-name" projectName={projectName} onProjectNameChange={onProjectNameChange} />
              {detailsButton}
            </>
          )}
        />
      ) : null}
    </div>
  );
});
