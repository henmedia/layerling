"use client";

import { forgetRequestedSettingsSection, requestedSettingsSection } from "@/lib/settingsSectionRequest";
import { BROWSER_BACK_EVENT, BROWSER_BACK_LEAVES_STORAGE_KEY, readBrowserBackLeaves, writeBrowserBackLeaves } from "@/lib/browserBackGuard";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { ToolsCatalogueLink } from "@/components/ToolsCatalogueLink";
import { defaultPropertyHintKey, settingHintProps } from "@/lib/settingHelpCard";
import { RibbonButtonsSetting } from "@/components/workplane/RibbonButtonsSetting";
import { ViewBarButtonsSetting } from "@/components/workplane/ViewBarButtonsSetting";
import { MAX_SHAPED_BULGE, MAX_SHAPED_RIM, MAX_SHAPED_WALL, MAX_SHAPED_WIDEST, MIN_SHAPED_WIDEST, normalizeShapedBottomMode, SHAPED_BOTTOM_MODES, SHAPED_CYLINDER_DEFAULTS } from "@/lib/shapedCylinderSettings";
import type { GuideSection } from "@/lib/guideLinks";
import {
  DEFAULT_EGG_BEAD, DEFAULT_EGG_HEIGHT, DEFAULT_EGG_HOLE, DEFAULT_EGG_NECK, DEFAULT_EGG_PARTS, DEFAULT_EGG_PITCH, DEFAULT_EGG_WALL, DEFAULT_EGG_WIDTH, EGG_PARTS, MAX_EGG_BEAD, MAX_EGG_GAP, MAX_EGG_HOLE,
  MAX_EGG_NECK, MAX_EGG_PITCH, MAX_EGG_SIDES, MAX_EGG_SIZE, MAX_EGG_WALL, MIN_EGG_BEAD, MIN_EGG_GAP, MIN_EGG_NECK, MIN_EGG_PITCH, MIN_EGG_SIDES, MIN_EGG_SIZE, MIN_EGG_WALL, eggGapStart, eggSides, normalizeEggSides,
} from "@/lib/eggPlan";
import {
  DEFAULT_EGG_CRACK_DEPTH, DEFAULT_EGG_CRACK_WIDTH, DEFAULT_EGG_TEETH, MAX_EGG_CRACK_DEPTH, MAX_EGG_CRACK_WIDTH, MAX_EGG_TEETH, MIN_EGG_CRACK_DEPTH, MIN_EGG_CRACK_WIDTH, MIN_EGG_TEETH,
} from "@/lib/eggCrack";
import { MAX_OVERHANG_ANGLE, MIN_OVERHANG_ANGLE } from "@/lib/overhangLimits";
import { ArchiveRestore, ArrowDownWideNarrow, Box as BoxIcon, ChevronDown, ChevronUp, Download, GripVertical, Grid3X3, History, MousePointer2, Palette, PanelTop, Plus, RotateCcw, Ruler, Search, Trash2, X, type LucideIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useModalDialog } from "@/lib/useModalDialog";
import { isSaveShortcut } from "@/lib/keyPressed";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { normalizeWheelStep } from "@/lib/wheelValueStep";
import { useSettingsSearch } from "@/lib/useSettingsSearch";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { SpaceMouseSetting } from "@/components/workplane/SpaceMouseSetting";
import { printerPlayShapeStart } from "@/lib/printerPlay";
import { usePrinterPlayFor } from "@/lib/usePrinterPlay";
import { PrinterPlaySetting } from "@/components/workplane/PrinterPlaySetting";
import {
  formatCompactSettingsLength,
  formatPresetLengthWithUnit,
  formatSettingsLengthPair,
  SettingsLengthInput,
  type SettingsLengthWorkspace,
} from "@/components/workplane/SettingsLengthInput";
import { WorkspaceProfiles } from "@/components/workplane/WorkspaceProfiles";
import { SettingsFileButtons } from "@/components/workplane/SettingsFileButtons";
import { FileBackupSettingsSection } from "@/components/workplane/FileBackupSettingsSection";
import { createPortal } from "react-dom";
import { BUILT_IN_TEXT_FONTS } from "@/lib/textFontNames";
import { customFontList, onCustomFontsChanged, textFontLabel } from "@/lib/textFonts";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { APP_THEME_OPTIONS, type AppThemePreference } from "@/lib/appTheme";
import { CORNER_RULER_COLOR_PRESETS, CORNER_RULER_THEME_COLOR, getCornerRulerColor, setCornerRulerColor, subscribeToCornerRulerColor } from "@/lib/cornerRulerColor";
import { setToolbarSize, TOOLBAR_SIZE_OPTIONS, type ToolbarSize } from "@/lib/toolbarSize";
import { useToolbarSize } from "@/lib/useToolbarSize";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { useShapeColors } from "@/lib/useShapeColors";
import { setShapeColors } from "@/lib/shapeColors";
import { confirmTabCloseOn, setConfirmTabClose } from "@/lib/confirmTabClose";
import { useConfirmTabClose } from "@/lib/useConfirmTabClose";
import { isSimpleModeFixed, setSimpleMode } from "@/lib/simpleMode";
import { useViewCubePosition } from "@/lib/useViewCubePosition";
import { useViewBars, writeViewBars } from "@/lib/viewBars";
import { setViewCubePosition, VIEW_CUBE_POSITION_OPTIONS, type ViewCubePosition } from "@/lib/viewCubePosition";
import { gearCenterHoleLimits, gearToothPitch, gearTypeHasHelix, MAX_GEAR_TEETH, MIN_GEAR_TEETH } from "@/lib/gearGeometry";
import { automaticSideCount } from "@/lib/roundSideCount";
import { torusTessellation } from "@/lib/torusTessellation";
import { printerPresetById } from "@/lib/printBed";
import { PRINTER_PRESETS } from "@/lib/printerPresets.generated";
import { maxDovetailNeckWidth } from "@/lib/dovetailGeometry";
import { DEFAULT_SKADIS_LABEL_HEIGHT, DEFAULT_SKADIS_LABEL_THICKNESS, DEFAULT_SKADIS_NOTCH_WIDTH, DEFAULT_SKADIS_NOTCH_DEPTH, MIN_SKADIS_LABEL, MAX_SKADIS_LABEL, MIN_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL_THICKNESS, MIN_SKADIS_NOTCH_WIDTH, MAX_SKADIS_NOTCH_WIDTH, MIN_SKADIS_NOTCH_DEPTH, MAX_SKADIS_NOTCH_DEPTH, DEFAULT_SKADIS_ARM, DEFAULT_SKADIS_ARM_THICKNESS, DEFAULT_SKADIS_FILLET, DEFAULT_SKADIS_FORK_GAP, DEFAULT_SKADIS_OPENING, DEFAULT_SKADIS_TIP, MAX_SKADIS_ARM, MAX_SKADIS_ARM_THICKNESS, MAX_SKADIS_FILLET, MAX_SKADIS_FORK_GAP, MAX_SKADIS_OPENING, MAX_SKADIS_ROUND, MAX_SKADIS_TIP, MIN_SKADIS_ARM, MIN_SKADIS_ARM_THICKNESS, MIN_SKADIS_FORK_GAP, MIN_SKADIS_OPENING } from "@/lib/skadisGeometry";
import {
  DEFAULT_THREAD_CLEARANCE,
  DEFAULT_THREAD_BOLT_CLEARANCE,
  MIN_THREAD_BOLT_CLEARANCE,
  DEFAULT_THREAD_AXIAL_CLEARANCE,
  threadAxialClearanceLimit,
  MAX_THREAD_BOLT_CLEARANCE,
  DEFAULT_THREAD_DIAMETER,
  DEFAULT_THREAD_HAND,
  DEFAULT_THREAD_HEAD,
  DEFAULT_THREAD_PITCH,
  DEFAULT_THREAD_PROFILE,
  DEFAULT_THREAD_ROLE,
  MAX_THREAD_CLEARANCE,
  MAX_THREAD_DIAMETER,
  MAX_THREAD_QUALITY,
  MIN_THREAD_CLEARANCE,
  MIN_THREAD_DIAMETER,
  MIN_THREAD_QUALITY,
  threadPitchLimits,
  threadQualityForDiameter,
  defaultThreadChamfer,
} from "@/lib/threadGeometry";
import {
  DEFAULT_SPRING_QUALITY,
  DEFAULT_SPRING_TURNS,
  DEFAULT_SPRING_HAND,
  DEFAULT_SPRING_WIRE,
  MAX_SPRING_QUALITY,
  MIN_SPRING_QUALITY,
  springTurnLimits,
  springWireLimits,
} from "@/lib/springGeometry";
import {
  DEFAULT_FLAT_SPRING_ENDS,
  DEFAULT_FLAT_SPRING_PATTERN,
  DEFAULT_FLAT_SPRING_TURNS,
  DEFAULT_FLAT_SPRING_WIRE,
  flatSpringTurnLimits,
  flatSpringWireLimits,
  normalizeFlatSpringEnds,
  normalizeFlatSpringPattern,
} from "@/lib/flatSpringGeometry";
import { DEFAULT_SPIRAL_SPRING_INNER } from "@/lib/spiralSpringGeometry";
import {
  DEFAULT_ROUNDED_BOX_CORNER_FILLET,
  DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET,
  DEFAULT_ROUNDED_BOX_QUALITY,
  MIN_ROUNDED_BOX_QUALITY,
  MAX_ROUNDED_BOX_QUALITY,
} from "@/lib/roundedBoxGeometry";
import {
  DEFAULT_BENT_TUBE_INNER_PROFILE,
  DEFAULT_BENT_TUBE_PROFILE,
  DEFAULT_BENT_TUBE_QUALITY,
  DEFAULT_BENT_TUBE_SIZE,
  DEFAULT_BENT_TUBE_WALL,
  MAX_BENT_TUBE_QUALITY,
  MIN_BENT_TUBE_QUALITY,
  MIN_BENT_TUBE_SIZE,
  MIN_BENT_TUBE_WALL,
  bentTubeSettings,
} from "@/lib/bentTubeGeometry";
import { CHANNEL_BRANCH_ENDS, channelBranchPlan, DEFAULT_CHANNEL_BRANCH_LENGTH, DEFAULT_CHANNEL_DOVETAIL_GAP, MAX_CHANNEL_BRANCH_LENGTH, MAX_CHANNEL_DOVETAIL_GAP, MIN_CHANNEL_DOVETAIL_GAP } from "@/lib/uChannelDovetail";
import { numberLocale, shownNumber, t, type MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import {
  readStartCornerRulerPlace,
  readStartWithCornerRuler,
  START_CORNER_RULER_EVENT,
  START_CORNER_RULER_PLACE_STORAGE_KEY,
  START_WITH_CORNER_RULER_STORAGE_KEY,
  writeStartCornerRulerPlace,
  writeStartWithCornerRuler,
  type StartCornerRulerPlace,
} from "@/lib/cornerRulerStore";
import { formatLengthWithUnit, lengthDisplayUnit, measurementOptionLabel, normalizeScaleForUnits, parseMeasurementInput, scaleOptionsForUnits, showsInchFractions, WORKSPACE_UNIT_OPTIONS, parseLengthInput } from "@/lib/measurementUnits";
import { shapeAssetDefaultDimensions, shapeAssetLabel, shapeAssetSpecialDefaults, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { BOOLEAN_TRIANGLE_LIMIT_PRESETS, BOOLEAN_TRIANGLE_LIMIT_STEP, DEFAULT_HOLE_COLOR, DEFAULT_WORKPLANE_WORKSPACE, HOLE_OPACITY_MAX, HOLE_OPACITY_MIN, effectiveHoleOpacity, ZOOM_SPEED_SLIDER_MAX, PAN_SPEED_SLIDER_MAX, MAX_BOOLEAN_TRIANGLE_LIMIT, MAX_CUSTOM_SHAPE_DIMENSION, MAX_GRID_BLOCK_SIZE, MAX_HIGH_RESOLUTION_SIDES, MAX_HIGH_RESOLUTION_STEPS, MAX_WORKSPACE_SIZE, MIN_BOOLEAN_TRIANGLE_LIMIT, MIN_CUSTOM_SHAPE_DIMENSION, MIN_GRID_BLOCK_SIZE, MIN_WORKSPACE_SIZE, booleanTriangleLimitPreset, workspaceForUnits, snapGridForUnits, snapGridStep, type BooleanTriangleLimitPreset, DEFAULT_SNAP_GRID, MAX_CUSTOM_SNAP_GRID, MAX_CUSTOM_SNAP_GRID_NAME, MAX_CUSTOM_SNAP_GRIDS, MIN_CUSTOM_SNAP_GRID, customSnapGridDivisors, customSnapGridLabel, customSnapGridSize, moveCustomSnapGrid, normalizeFlushFaces, normalizeHoleColorMode, normalizeMouseScheme, parseCustomSnapGrid, readWorkspaceDefault, resetGridInSavedDefault, snapGridOptions, sortCustomSnapGridsBySize, standardGridSettings, workspaceWithSavedDefault } from "@/lib/workplaneSettings";
import { storeViewHabits } from "@/lib/viewHabits";
import { DEFAULT_SKETCH_BACKGROUND, DEFAULT_SKETCH_GRID_COLOR, DEFAULT_SKETCH_PLATE_COLOR, IMPERIAL_GRID_BLOCK_PRESETS, inchGridPresetMm, workplaneGridPalette } from "@/lib/workplaneGrid";
import type { BentTubeProfile, CustomSnapGrid, GearProfile, GearType, GridSize, MouseScheme, ShapeCustomization, ShapeKind, ThreadHand, ThreadHead, ThreadProfile, ThreadRole, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { DEFAULT_LOFT } from "@/lib/loftGeometry";
import { DEFAULT_GRIDFINITY_TRAY_SIZE, normalizeGridfinityType } from "@/lib/gridfinityGeometry";
import { selectWholeValue } from "@/lib/numberField";
import { normalizeHexColor } from "@/lib/coloredImport";
import { SOLID_COLORS } from "@/lib/solidColors";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import {
  defaultRoundFlangeRise,
  DEFAULT_PULLEY_BELT_WIDTH,
  DEFAULT_PULLEY_BORE,
  DEFAULT_PULLEY_DIAMETER,
  DEFAULT_PULLEY_FLANGE,
  DEFAULT_PULLEY_FLANGE_RISE,
  DEFAULT_PULLEY_GROOVE_ANGLE,
  DEFAULT_PULLEY_GROOVE_DEPTH,
  DEFAULT_PULLEY_GROOVE_WIDTH,
  DEFAULT_PULLEY_HUB_DIAMETER,
  DEFAULT_PULLEY_HUB_HEIGHT,
  DEFAULT_PULLEY_ROPE_DIAMETER,
  DEFAULT_PULLEY_TEETH,
  MAX_PULLEY_BELT_WIDTH,
  MAX_PULLEY_DIAMETER,
  MAX_PULLEY_FLANGE,
  MAX_PULLEY_FLANGE_RISE,
  MAX_PULLEY_GROOVE_ANGLE,
  MAX_PULLEY_GROOVE_DEPTH,
  MAX_PULLEY_GROOVE_WIDTH,
  MAX_PULLEY_HUB_HEIGHT,
  MAX_PULLEY_ROPE_DIAMETER,
  MAX_PULLEY_TEETH,
  MIN_PULLEY_BELT_WIDTH,
  MIN_PULLEY_DIAMETER,
  MIN_PULLEY_FLANGE_RISE,
  MIN_PULLEY_GROOVE_ANGLE,
  MIN_PULLEY_GROOVE_DEPTH,
  MIN_PULLEY_GROOVE_WIDTH,
  MIN_PULLEY_ROPE_DIAMETER,
  normalizePulleyGroove,
} from "@/lib/pulleyGeometry";
import { isToothedPulleyGroove, minPulleyTeeth, PULLEY_BELT_OPTIONS } from "@/lib/pulleyBelts";
import {
  DEFAULT_BEARING_BORE,
  DEFAULT_BEARING_CLEARANCE,
  DEFAULT_BEARING_OUTER_DIAMETER,
  DEFAULT_BEARING_RIDGE_DEPTH,
  DEFAULT_BEARING_WIDTH,
  MIN_BEARING_BORE,
  MAX_BEARING_BORE,
  MIN_BEARING_CLEARANCE,
  MAX_BEARING_CLEARANCE,
  MIN_BEARING_OUTER_DIAMETER,
  MAX_BEARING_OUTER_DIAMETER,
  MIN_BEARING_RIDGE_DEPTH,
  MAX_BEARING_RIDGE_DEPTH,
  MIN_BEARING_WIDTH,
  MAX_BEARING_WIDTH,
} from "@/lib/bearingGeometry";
import { MAX_TEXT_LENGTH } from "@/lib/textLength";
import { DEFAULT_KEYHOLE_LIP, DEFAULT_KEYHOLE_SHANK, MIN_KEYHOLE_LIP, MIN_KEYHOLE_MARGIN } from "@/lib/keyholeShape";
import { CORRUGATED_TYPES, corrugatedDefaultsForType, corrugatedLayout, corrugatedStartFields, MIN_CORRUGATED_PITCH, MIN_CORRUGATED_THICKNESS, normalizeCorrugatedType } from "@/lib/corrugatedSheet";
import { DEFAULT_GEM_CROWN, DEFAULT_GEM_CUT, DEFAULT_GEM_GIRDLE, DEFAULT_GEM_TABLE, GEM_CUTS, gemstoneLayout, MAX_GEM_CROWN, MAX_GEM_TABLE, MIN_GEM_CROWN, MIN_GEM_GIRDLE, MIN_GEM_TABLE } from "@/lib/gemstone";
import {
  DEFAULT_TURNING_KNOB_CENTER,
  DEFAULT_TURNING_KNOB_CHAMFER,
  DEFAULT_TURNING_KNOB_COLLAR_DIAMETER,
  DEFAULT_TURNING_KNOB_COLLAR_HEIGHT,
  DEFAULT_TURNING_KNOB_DIAMETER,
  DEFAULT_TURNING_KNOB_FLUTES,
  DEFAULT_TURNING_KNOB_GRIP,
  DEFAULT_TURNING_KNOB_HEX_SIZE,
  DEFAULT_TURNING_KNOB_HUB_DIAMETER,
  DEFAULT_TURNING_KNOB_LOBES,
  DEFAULT_TURNING_KNOB_POINTER_LENGTH,
  DEFAULT_TURNING_KNOB_WING_LENGTH,
  TURNING_KNOB_MAX_DIAMETER,
  TURNING_KNOB_MAX_LOBES,
  TURNING_KNOB_METRIC_HEX_SIZES,
  TURNING_KNOB_MIN_LOBES,
  turningKnobPlan,
} from "@/lib/turningKnob";
import {
  DEFAULT_SHELF_CONNECTOR_ARM_LENGTH,
  DEFAULT_SHELF_CONNECTOR_BASE,
  DEFAULT_SHELF_CONNECTOR_BOARD,
  DEFAULT_SHELF_CONNECTOR_BRACE,
  DEFAULT_SHELF_CONNECTOR_BRACE_SIZE,
  DEFAULT_SHELF_CONNECTOR_CLEARANCE,
  DEFAULT_SHELF_CONNECTOR_GRIP_DEPTH,
  DEFAULT_SHELF_CONNECTOR_SCREW_HEAD,
  DEFAULT_SHELF_CONNECTOR_SCREW_HOLE,
  DEFAULT_SHELF_CONNECTOR_TYPE,
  DEFAULT_SHELF_CONNECTOR_WALL,
  SHELF_CONNECTOR_BRACES,
  SHELF_CONNECTOR_MAX_ARM_LENGTH,
  SHELF_CONNECTOR_MAX_BASE,
  SHELF_CONNECTOR_MAX_BOARD,
  SHELF_CONNECTOR_MAX_CLEARANCE,
  SHELF_CONNECTOR_MAX_GRIP_DEPTH,
  SHELF_CONNECTOR_MAX_SCREW_HEAD,
  SHELF_CONNECTOR_MAX_SCREW_HOLE,
  SHELF_CONNECTOR_MAX_WALL,
  SHELF_CONNECTOR_MIN_ARM_LENGTH,
  SHELF_CONNECTOR_MIN_BASE,
  SHELF_CONNECTOR_MIN_BOARD,
  SHELF_CONNECTOR_MIN_BRACE_SIZE,
  SHELF_CONNECTOR_MIN_CLEARANCE,
  SHELF_CONNECTOR_MIN_GRIP_DEPTH,
  SHELF_CONNECTOR_MIN_SCREW_HOLE,
  SHELF_CONNECTOR_MIN_WALL,
  SHELF_CONNECTOR_TYPES,
  shelfConnectorPlan,
} from "@/lib/shelfConnector";
import {
  DEFAULT_PIPE_FITTING_CLEARANCE,
  DEFAULT_PIPE_FITTING_CONNECTION,
  DEFAULT_PIPE_FITTING_DIAMETER,
  DEFAULT_PIPE_FITTING_LENGTH,
  DEFAULT_PIPE_FITTING_MIDDLE_LENGTH,
  DEFAULT_PIPE_FITTING_TYPE,
  DEFAULT_PIPE_FITTING_WALL,
  PIPE_FITTING_CONNECTIONS,
  PIPE_FITTING_MAX_DIAMETER,
  PIPE_FITTING_MAX_LENGTH,
  PIPE_FITTING_MAX_MIDDLE_LENGTH,
  PIPE_FITTING_MIN_CLEARANCE,
  PIPE_FITTING_MIN_DIAMETER,
  PIPE_FITTING_MIN_LENGTH,
  PIPE_FITTING_MIN_MIDDLE_LENGTH,
  PIPE_FITTING_MIN_WALL,
  PIPE_FITTING_TYPES,
  pipeFittingAngleBounds,
  pipeFittingHasAngle,
  pipeFittingHasBendRadius,
  pipeFittingHasEndC,
  pipeFittingHasEndD,
  pipeFittingPlan,
} from "@/lib/pipeFittingPlan";
import { MAX_PROFILE_BAR_CLEARANCE, MIN_PROFILE_BAR_SLOT, MIN_PROFILE_BAR_WALL, normalizeProfileBarType, PROFILE_BAR_TYPES, profileBarClearancePatch, profileBarDefaultsForType, profileBarLayout, profileBarStartFields, profileBarStartSize } from "@/lib/profileBar";
import { DEFAULT_ARROW_ANGLE, DEFAULT_ARROW_HEAD, DEFAULT_ARROW_HEAD_WIDTH, DEFAULT_ARROW_SHAFT, MAX_ARROW_ANGLE, MIN_ARROW_ANGLE, MIN_ARROW_HEAD, MIN_ARROW_SHAFT } from "@/lib/arrowShape";
import { DEFAULT_HIRTH_BORE, DEFAULT_HIRTH_TEETH, MAX_HIRTH_TEETH, MIN_HIRTH_TEETH, MIN_HIRTH_TOOTH_HEIGHT, hirthBoreLimit, hirthToothHeightLimit } from "@/lib/hirthGeometry";

type WorkspaceSettings = WorkplaneWorkspaceSettings;
type WorkspaceSettingsSection = "appearance" | "controls" | "output" | "ribbon" | "measurement" | "workplane" | "shapes" | "history" | "backups";
// The question mark of each tab opens that tab's own part of the guide.
const SETTINGS_HELP_SECTION: Record<WorkspaceSettingsSection, GuideSection> = {
  appearance: "settingsAppearance",
  controls: "settingsSelecting",
  output: "settingsOutput",
  ribbon: "ribbonButtons",
  measurement: "settingsMeasurement",
  workplane: "settingsWorkplane",
  shapes: "settingsShapes",
  history: "settingsHistory",
  backups: "fileBackups",
};

/** The tabs of the window, in the order they stand. */
const SETTINGS_SECTIONS: ReadonlyArray<{ id: WorkspaceSettingsSection; label: MessageKey; icon: LucideIcon }> = [
  { id: "appearance", label: "workspace.appearance", icon: Palette },
  { id: "controls", label: "workspace.controls", icon: MousePointer2 },
  { id: "output", label: "workspace.output", icon: Download },
  { id: "ribbon", label: "workspace.ribbon", icon: PanelTop },
  { id: "measurement", label: "workspace.measurement", icon: Ruler },
  { id: "workplane", label: "workspace.workplane", icon: Grid3X3 },
  { id: "shapes", label: "workspace.shapeDefaults", icon: BoxIcon },
  { id: "history", label: "workspace.history", icon: History },
  { id: "backups", label: "backups.settingsTitle", icon: ArchiveRestore },
];

const MOUSE_SCHEME_HINTS: Record<MouseScheme, MessageKey> = {
  layerling: "workspace.mouseSchemeLayerlingHint",
  fusion: "workspace.mouseSchemeFusionHint",
  solidworks: "workspace.mouseSchemeSolidWorksHint",
  slicer: "workspace.mouseSchemeSlicerHint",
};
const WORKSPACE_SIZE_PRESETS = [
  { label: "200 x 200 mm", width: 200, depth: 200 },
  { label: "300 x 300 mm", width: 300, depth: 300 },
  { label: "500 x 500 mm", width: 500, depth: 500 },
  { label: "1000 x 1000 mm", width: 1000, depth: 1000 },
  { label: "2000 x 2000 mm", width: 2000, depth: 2000 },
  { label: "Custom", width: 200, depth: 200 },
];
// Alphabetical, numbers counted as numbers (Ender 3 before Ender 10): the list of the slicer is in no order a person could search by (#305).
const PRINTER_COLLATOR = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const PRINTER_VENDORS = [...new Set(PRINTER_PRESETS.map((preset) => preset.vendor))].sort(PRINTER_COLLATOR.compare);
const PRINTERS_BY_VENDOR = new Map(PRINTER_VENDORS.map((vendor) => [
  vendor,
  PRINTER_PRESETS.filter((preset) => preset.vendor === vendor).sort((a, b) => PRINTER_COLLATOR.compare(a.model, b.model)),
]));
const GRID_BLOCK_PRESETS = ["1 mm", "2.5 mm", "5 mm", "10 mm", "20 mm", "50 mm", "100 mm", "Custom"] as const;
/** Nur die freie Wahl wird uebersetzt; Masse bleiben Masse. */
const THEME_LABEL_KEYS: Record<AppThemePreference, MessageKey> = {
  system: "workspace.themeSystem",
  light: "workspace.themeLight",
  silver: "workspace.themeSilver",
  dark: "workspace.themeDark",
  graphite: "workspace.themeGraphite",
};

const TOOLBAR_SIZE_LABEL_KEYS: Record<ToolbarSize, MessageKey> = {
  small: "workspace.toolbarSizeSmall",
  medium: "workspace.toolbarSizeMedium",
  large: "workspace.toolbarSizeLarge",
};

const VIEW_CUBE_POSITION_LABEL_KEYS: Record<ViewCubePosition, MessageKey> = {
  "top-left": "workspace.viewCubePositionTopLeft",
  "top-right": "workspace.viewCubePositionTopRight",
  "bottom-left": "workspace.viewCubePositionBottomLeft",
  "bottom-right": "workspace.viewCubePositionBottomRight",
};

function workspaceSizePresetLabel(preset: string, workspace: SettingsLengthWorkspace) {
  if (preset === "Custom") return t("workspace.custom");
  if (lengthDisplayUnit(workspace).label === "mm") return preset;
  const entry = WORKSPACE_SIZE_PRESETS.find((item) => item.label === preset);
  return entry ? formatSettingsLengthPair(entry.width, entry.depth, workspace) : preset;
}

function gridBlockPresetLabel(preset: string, workspace: SettingsLengthWorkspace) {
  if (preset === "Custom") return t("workspace.custom");
  const unit = lengthDisplayUnit(workspace);
  const inchMm = inchGridPresetMm(preset);
  if (unit.label === "mm" && inchMm === null) return preset;
  if (unit.label === "in" && showsInchFractions(workspace) && inchMm !== null) return preset;
  const mm = inchMm ?? Number.parseFloat(preset);
  return Number.isFinite(mm) && mm > 0 ? formatPresetLengthWithUnit(mm, workspace) : preset;
}

function snapGridOptionLabel(option: string, workspace: WorkspaceSettings) {
  const custom = customSnapGridLabel(option, workspace.customSnapGrids, workspace);
  if (custom) return custom;
  if (option === "Off" || option === "Brick") return measurementOptionLabel(option);
  const unit = lengthDisplayUnit(workspace);
  const isInch = /^\d+(?:\/\d+)? in$/.test(option);
  if (unit.label === "mm" && !isInch) return option;
  if (unit.label === "in" && showsInchFractions(workspace) && isInch) return option;
  const mm = snapGridStep(option as GridSize);
  return mm > 0 ? formatPresetLengthWithUnit(mm, workspace) : measurementOptionLabel(option);
}
const HISTORY_LIMIT_OPTIONS = [30, 50, 100, "unlimited", "custom"] as const;
const BOOLEAN_LIMIT_PRESET_LABEL_KEYS: Record<BooleanTriangleLimitPreset, MessageKey> = {
  older: "workspace.booleanTriangleLimitOlder",
  normal: "workspace.booleanTriangleLimitNormal",
  fast: "workspace.booleanTriangleLimitFast",
};
const HISTORY_CUSTOM_DEFAULT = 250;
const GEAR_TYPE_OPTIONS: Array<{ value: GearType; label: MessageKey }> = [
  { value: "spur", label: "gear.spur" },
  { value: "helical", label: "gear.helical" },
  { value: "herringbone", label: "gear.herringbone" },
  { value: "bevel", label: "gear.bevel" },
  { value: "internal", label: "gear.internal" },
  { value: "rack", label: "gear.rack" },
  { value: "worm", label: "gear.worm" },
  { value: "wormWheel", label: "gear.wormWheel" },
  { value: "ratchet", label: "gear.ratchet" },
];
const GEAR_PROFILE_OPTIONS: Array<{ value: GearProfile; label: MessageKey }> = [
  { value: "involute", label: "gear.profileInvolute" },
  { value: "round", label: "gear.profileRound" },
  { value: "simple", label: "gear.profileSimple" },
];
const THREAD_ROLE_OPTIONS: Array<{ value: ThreadRole; label: MessageKey }> = [
  { value: "rod", label: "thread.rod" },
  { value: "screw", label: "thread.screw" },
  { value: "nut", label: "thread.nut" },
  { value: "bore", label: "thread.bore" },
];
const THREAD_HEAD_OPTIONS: Array<{ value: ThreadHead; label: MessageKey }> = [
  { value: "cylinder", label: "thread.headCylinder" },
  { value: "countersunk", label: "thread.headCountersunk" },
  { value: "hex", label: "thread.headHex" },
  { value: "square", label: "thread.headSquare" },
  { value: "flange", label: "thread.headFlange" },
  { value: "wing", label: "thread.headWing" },
  { value: "knob", label: "thread.headKnob" },
  { value: "hammer", label: "thread.headHammer" },
];
const THREAD_HAND_OPTIONS: Array<{ value: ThreadHand; label: MessageKey }> = [
  { value: "right", label: "thread.right" },
  { value: "left", label: "thread.left" },
];
const THREAD_PROFILE_OPTIONS: Array<{ value: ThreadProfile; label: MessageKey }> = [
  { value: "v", label: "thread.profileV" },
  { value: "trapezoidal", label: "thread.profileTrapezoidal" },
  { value: "round", label: "thread.profileRound" },
  { value: "whitworth", label: "thread.profileWhitworth" },
];

const BENT_TUBE_PROFILE_OPTIONS: Array<{ value: BentTubeProfile; label: MessageKey }> = [
  { value: "round", label: "bentTube.profileRound" },
  { value: "square", label: "bentTube.profileSquare" },
  { value: "hexagon", label: "bentTube.profileHexagon" },
  { value: "octagon", label: "bentTube.profileOctagon" },
];
/** The bent tube's own outer profiles also have the rectangle and the U channel (their width is a setting of its own); the inner one and the straight tube keep the four. */
const BENT_TUBE_OUTER_PROFILE_OPTIONS: Array<{ value: BentTubeProfile; label: MessageKey }> = [
  ...BENT_TUBE_PROFILE_OPTIONS,
  { value: "rectangle", label: "bentTube.profileRectangle" },
  { value: "uChannel", label: "bentTube.profileUChannel" },
];

type ShapeSpecialNumberKey = "corrugatedThickness" | "corrugatedPitch" | "profileBarWeb" | "profileBarFlange" | "profileBarRadius" | "profileBarSlot" | "profileBarBore" | "profileBarClearance" | "steps" | "sides" | "arrowShaft" | "arrowHead" | "arrowHeadWidth" | "arrowAngle" | "keyholeShank" | "keyholeLip" | "bevel" | "segments" | "topRadius" | "baseRadius" | "teeth" | "toothSize" | "toothWidth" | "centerHoleSize" | "helixAngle" | "helixQuality" | "gearPressureAngle" | "gearBacklash" | "gearRim" | "threadDiameter" | "threadPitch" | "threadClearance" | "threadBoltClearance" | "threadAxialClearance" | "threadStartAngle" | "threadQuality" | "threadChamfer" | "threadHeadChamfer" | "springTurns" | "springWire" | "springInner" | "springQuality" | "topWidth" | "topDepth" | "starPoints" | "starInnerSize" | "starOuterFillet" | "starInnerFillet" | "starQuality" | "heartTipFillet" | "heartQuality" | "crescentThickness" | "crescentTipFillet" | "crescentQuality" | "honeycombCellSize" | "honeycombWallThickness" | "honeycombFrameWidth" | "dovetailNeckWidth" | "dovetailClearance" | "skadisClearance" | "skadisFillet" | "skadisRound" | "skadisArm" | "skadisArmThickness" | "skadisTip" | "skadisOpening" | "skadisForkGap" | "skadisLabelHeight" | "skadisLabelThickness" | "skadisNotchWidth" | "skadisNotchDepth" | "hingeKnuckles" | "hingePinDiameter" | "hingeLeafThickness" | "hingeClearance" | "screwHoleShaft" | "screwHoleHeadDepth" | "screwHoleAngle" | "cornerFillet" | "topBottomFillet" | "roundedBoxQuality" | "bentTubeSize" | "bentTubeProfileWidth" | "bentTubeWall" | "bentTubeQuality" | "knurlCount" | "knurlDepth" | "knurlAngle" | "knurlChamfer"
  | "loftBottomWidth" | "loftBottomDepth" | "loftTopWidth" | "loftTopDepth" | "loftWall"
  | "pulleyDiameter" | "pulleyGrooveAngle" | "pulleyGrooveDepth" | "pulleyGrooveWidth" | "pulleyRopeDiameter" | "pulleyBeltWidth" | "pulleyFlange" | "pulleyFlangeRise" | "pulleyHubHeight" | "pulleyHubDiameter"
  | "shapedTop" | "shapedBottom" | "shapedTopRim" | "shapedBottomRim" | "shapedWall" | "shapedSide" | "shapedWidest" | "shapedFullness"
  | "turningKnobDiameter" | "turningKnobLobes" | "turningKnobLength" | "turningKnobHubDiameter" | "turningKnobFlutes" | "turningKnobCollarHeight" | "turningKnobCollarDiameter" | "turningKnobChamfer"
  | "shelfConnectorBoardThickness" | "shelfConnectorClearance" | "shelfConnectorArmLength" | "shelfConnectorGripDepth" | "shelfConnectorWall" | "shelfConnectorBase" | "shelfConnectorBraceSize" | "shelfConnectorScrewHole" | "shelfConnectorScrewHead"
  | "bellDepth" | "bellClearance" | "channelDovetailGap" | "channelBranchLength"
  | "pipeFittingAngle" | "pipeFittingBendRadius" | "pipeFittingMiddleLength" | "pipeFittingWall" | "pipeFittingClearance" | "pipeFittingEndADiameter" | "pipeFittingEndALength" | "pipeFittingEndACentre" | "pipeFittingEndBDiameter" | "pipeFittingEndBLength" | "pipeFittingEndBCentre" | "pipeFittingEndCDiameter" | "pipeFittingEndCLength" | "pipeFittingEndDDiameter" | "pipeFittingEndDLength"
  | "eggWidth" | "eggHeight" | "eggHole" | "eggWall" | "eggNeck" | "eggPitch" | "eggGap" | "eggBead" | "eggTeeth" | "eggCrackWidth" | "eggCrackDepth"
  | "bearingBore" | "bearingOuterDiameter" | "bearingWidth" | "bearingClearance" | "bearingRidgeDepth"
  | "wormStarts" | "wormDiameterFactor" | "ratchetToothDepth"
  | "gemTable" | "gemCrown" | "gemGirdle"
  | "trapezohedronTopFlat" | "trapezohedronBottomFlat";
type ShapeSpecialField =
  | { type: "number"; key: ShapeSpecialNumberKey; label: string; defaultValue: number; min: number; max: number; step?: number; unit?: string }
  | { type: "select"; key: "font" | "gearType" | "gearProfile" | "wormHand" | "ratchetDirection" | "pulleyGroove" | "threadRole" | "threadHead" | "threadHand" | "threadProfile" | "springHand" | "springForm" | "springPattern" | "springEnds" | "bentTubeProfile" | "bentTubeInnerProfile" | "knurlPattern" | "gridfinityType" | "loftBottomOutline" | "loftTopOutline" | "arrowStyle" | "eggParts" | "profileBarType" | "corrugatedType" | "gemCut" | "shapedBottomMode" | "turningKnobGrip" | "turningKnobCenter" | "turningKnobHexSize" | "shelfConnectorType" | "shelfConnectorBrace" | "pipeFittingType" | "pipeFittingEndAConnection" | "pipeFittingEndBConnection" | "pipeFittingEndCConnection" | "pipeFittingEndDConnection" | "bellEnd" | "channelDovetail" | "channelBranch"; label: string; defaultValue: string; options: Array<{ value: string; label: string }> }
  | { type: "text"; key: "text"; label: string; defaultValue: string; maxLength: number };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function gridBlockSizeForPreset(preset: string, fallback: number) {
  if (preset === "Custom") {
    return clamp(fallback, MIN_GRID_BLOCK_SIZE, MAX_GRID_BLOCK_SIZE);
  }
  return clamp(inchGridPresetMm(preset) ?? (Number.parseFloat(preset) || DEFAULT_WORKPLANE_WORKSPACE.gridBlockSize), MIN_GRID_BLOCK_SIZE, MAX_GRID_BLOCK_SIZE);
}

function isHistoryLimitPreset(value: unknown): value is 30 | 50 | 100 {
  return value === 30 || value === 50 || value === 100;
}

/** The built-in fonts and those of one's own; a default this browser has no font for stays in the list, named as missing. */
function textFontDefaultOptions(chosen: string | undefined) {
  const options = [
    ...BUILT_IN_TEXT_FONTS.map((value) => ({ value, label: value })),
    ...customFontList().map((font) => ({ value: font.id, label: font.name })),
  ];
  if (chosen && !options.some((option) => option.value === chosen)) options.push({ value: chosen, label: textFontLabel(chosen) ?? t("font.missing") });
  return options;
}

export function specialFieldsForShape(
  kind: ShapeKind,
  dimensions: { width: number; depth: number; height: number },
  customization: ShapeCustomization,
  printerPlay: number | null = null,
): ShapeSpecialField[] {
  // A clearance that follows the printer's play starts from it here too, as a new shape of the kind does.
  const defaults = { ...shapeAssetSpecialDefaults(kind, dimensions), ...printerPlayShapeStart(kind, printerPlay, customization) };
  // Ohne eigene Angabe folgt die Seitenzahl der Groesse; hier steht, was das
  // bei den Vorgabemassen ergibt. Eine eingetragene Zahl haelt sie fest.
  // The curved cone's top and bend are kept as shares; "Save as default" on its card keeps them.
  if (kind === "cylinder" || kind === "ellipse" || kind === "slot" || kind === "curvedCone" || kind === "head") {
    return [{
      type: "number",
      key: "sides",
      label: t("prop.sides"),
      defaultValue: defaults.sides ?? automaticSideCount(dimensions.width, dimensions.depth),
      min: 3,
      max: MAX_HIGH_RESOLUTION_SIDES,
      step: 1,
    }];
  }
  if (kind === "sphere" || kind === "halfSphere" || kind === "paraboloid") return [{ type: "number", key: "steps", label: t("prop.steps"), defaultValue: defaults.steps ?? (kind === "halfSphere" || kind === "paraboloid" ? 32 : 24), min: 6, max: MAX_HIGH_RESOLUTION_STEPS, step: 1 }];
  if (kind === "torus") {
    const effective = torusTessellation({ sides: defaults.sides, steps: defaults.steps }, dimensions.width, dimensions.depth, dimensions.height);
    return [
      { type: "number", key: "sides", label: t("prop.torusSides"), defaultValue: effective.ringSides, min: 12, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 },
      { type: "number", key: "steps", label: t("prop.torusSteps"), defaultValue: effective.tubeSteps, min: 6, max: MAX_HIGH_RESOLUTION_STEPS, step: 1 },
    ];
  }
  if (kind === "cone") {
    return [
      { type: "number", key: "topRadius", label: t("prop.topRadius"), defaultValue: defaults.topRadius ?? 0, min: 0, max: MAX_CUSTOM_SHAPE_DIMENSION / 2, unit: "mm" },
      { type: "number", key: "baseRadius", label: t("prop.baseRadius"), defaultValue: defaults.baseRadius ?? dimensions.width / 2, min: MIN_CUSTOM_SHAPE_DIMENSION, max: MAX_CUSTOM_SHAPE_DIMENSION / 2, unit: "mm" },
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? automaticSideCount(dimensions.width, dimensions.depth), min: 3, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 },
    ];
  }
  if (kind === "pyramid") {
    return [
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? 4, min: 3, max: 24, step: 1 },
      { type: "number", key: "topDepth", label: t("prop.topLength"), defaultValue: defaults.topDepth ?? 0, min: 0, max: MAX_CUSTOM_SHAPE_DIMENSION, unit: "mm" },
      { type: "number", key: "topWidth", label: t("prop.topWidth"), defaultValue: defaults.topWidth ?? 0, min: 0, max: MAX_CUSTOM_SHAPE_DIMENSION, unit: "mm" },
    ];
  }
  if (kind === "trapezohedron") {
    return [
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? 5, min: 3, max: 24, step: 1 },
      { type: "number", key: "trapezohedronTopFlat", label: t("prop.trapezohedronTopFlat"), defaultValue: defaults.trapezohedronTopFlat ?? 0, min: 0, max: 100, step: 1 },
      { type: "number", key: "trapezohedronBottomFlat", label: t("prop.trapezohedronBottomFlat"), defaultValue: defaults.trapezohedronBottomFlat ?? 0, min: 0, max: 100, step: 1 },
    ];
  }
  if (kind === "shapedCylinder") {
    const number = (key: "shapedTop" | "shapedBottom" | "shapedTopRim" | "shapedBottomRim" | "shapedWall" | "shapedSide" | "shapedWidest" | "shapedFullness", min: number, max: number, step: number, unit?: string): ShapeSpecialField =>
      ({ type: "number", key, label: t(`prop.${key}`), defaultValue: SHAPED_CYLINDER_DEFAULTS[key], min, max, step, ...(unit ? { unit } : {}) });
    const mode = normalizeShapedBottomMode(customization.shapedBottomMode);
    return [
      number("shapedTop", -MAX_SHAPED_BULGE, MAX_SHAPED_BULGE, 0.5, "mm"),
      { type: "select", key: "shapedBottomMode", label: t("prop.shapedBottomMode"), defaultValue: SHAPED_CYLINDER_DEFAULTS.shapedBottomMode, options: SHAPED_BOTTOM_MODES.map((value) => ({ value, label: t(`shapedBottomMode.${value}`) })) },
      // Tied to the top the bottom has no measure of its own.
      ...(mode === "own" ? [number("shapedBottom", -MAX_SHAPED_BULGE, MAX_SHAPED_BULGE, 0.5, "mm")] : []),
      number("shapedTopRim", 0, MAX_SHAPED_RIM, 0.1, "mm"),
      number("shapedBottomRim", 0, MAX_SHAPED_RIM, 0.1, "mm"),
      number("shapedWall", 0, MAX_SHAPED_WALL, 0.5, "mm"),
      number("shapedSide", -100, 100, 1),
      number("shapedWidest", MIN_SHAPED_WIDEST, MAX_SHAPED_WIDEST, 1),
      number("shapedFullness", 0, 100, 1),
    ];
  }
  if (kind === "egg") {
    return [
      { type: "select", key: "eggParts", label: t("prop.eggParts"), defaultValue: defaults.eggParts ?? DEFAULT_EGG_PARTS, options: EGG_PARTS.map((parts) => ({ value: parts, label: t(`eggParts.${parts}`) })) },
      { type: "number", key: "eggWidth", label: t("prop.width"), defaultValue: defaults.eggWidth ?? DEFAULT_EGG_WIDTH, min: MIN_EGG_SIZE, max: MAX_EGG_SIZE, unit: "mm" },
      { type: "number", key: "eggHeight", label: t("prop.height"), defaultValue: defaults.eggHeight ?? DEFAULT_EGG_HEIGHT, min: MIN_EGG_SIZE, max: MAX_EGG_SIZE, unit: "mm" },
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? eggSides({ ...defaults, ...customization }), min: MIN_EGG_SIDES, max: MAX_EGG_SIDES, step: 4 },
      { type: "number", key: "eggHole", label: t("prop.eggHole"), defaultValue: defaults.eggHole ?? DEFAULT_EGG_HOLE, min: 0, max: MAX_EGG_HOLE, step: 0.5, unit: "mm" },
      { type: "number", key: "eggWall", label: t("prop.bentTubeWall"), defaultValue: defaults.eggWall ?? DEFAULT_EGG_WALL, min: MIN_EGG_WALL, max: MAX_EGG_WALL, step: 0.1, unit: "mm" },
      { type: "number", key: "eggNeck", label: t("prop.eggNeck"), defaultValue: defaults.eggNeck ?? DEFAULT_EGG_NECK, min: MIN_EGG_NECK, max: MAX_EGG_NECK, step: 0.5, unit: "mm" },
      { type: "number", key: "eggPitch", label: t("prop.pitch"), defaultValue: defaults.eggPitch ?? DEFAULT_EGG_PITCH, min: MIN_EGG_PITCH, max: MAX_EGG_PITCH, step: 0.1, unit: "mm" },
      { type: "number", key: "eggGap", label: t("prop.bearingClearance"), defaultValue: eggGapStart(customization.eggParts, printerPlay), min: MIN_EGG_GAP, max: MAX_EGG_GAP, step: 0.05, unit: "mm" },
      { type: "number", key: "eggBead", label: t("prop.eggBead"), defaultValue: defaults.eggBead ?? DEFAULT_EGG_BEAD, min: MIN_EGG_BEAD, max: MAX_EGG_BEAD, step: 0.01, unit: "mm" },
      { type: "number", key: "eggTeeth", label: t("prop.eggTeeth"), defaultValue: defaults.eggTeeth ?? DEFAULT_EGG_TEETH, min: MIN_EGG_TEETH, max: MAX_EGG_TEETH, step: 1 },
      { type: "number", key: "eggCrackWidth", label: t("prop.eggCrackWidth"), defaultValue: defaults.eggCrackWidth ?? DEFAULT_EGG_CRACK_WIDTH, min: MIN_EGG_CRACK_WIDTH, max: MAX_EGG_CRACK_WIDTH, step: 0.1, unit: "mm" },
      { type: "number", key: "eggCrackDepth", label: t("prop.eggCrackDepth"), defaultValue: defaults.eggCrackDepth ?? DEFAULT_EGG_CRACK_DEPTH, min: MIN_EGG_CRACK_DEPTH, max: MAX_EGG_CRACK_DEPTH, step: 0.1, unit: "mm" },
    ];
  }
  if (kind === "bearing") {
    return [
      { type: "number", key: "bearingBore", label: t("prop.bearingBore"), defaultValue: defaults.bearingBore ?? DEFAULT_BEARING_BORE, min: MIN_BEARING_BORE, max: MAX_BEARING_BORE, step: 0.5, unit: "mm" },
      { type: "number", key: "bearingOuterDiameter", label: t("prop.bearingOuterDiameter"), defaultValue: defaults.bearingOuterDiameter ?? DEFAULT_BEARING_OUTER_DIAMETER, min: MIN_BEARING_OUTER_DIAMETER, max: MAX_BEARING_OUTER_DIAMETER, step: 0.5, unit: "mm" },
      { type: "number", key: "bearingWidth", label: t("prop.bearingWidth"), defaultValue: defaults.bearingWidth ?? DEFAULT_BEARING_WIDTH, min: MIN_BEARING_WIDTH, max: MAX_BEARING_WIDTH, step: 0.5, unit: "mm" },
      { type: "number", key: "bearingClearance", label: t("prop.bearingClearance"), defaultValue: defaults.bearingClearance ?? DEFAULT_BEARING_CLEARANCE, min: MIN_BEARING_CLEARANCE, max: MAX_BEARING_CLEARANCE, step: 0.05, unit: "mm" },
      { type: "number", key: "bearingRidgeDepth", label: t("prop.bearingRidgeDepth"), defaultValue: defaults.bearingRidgeDepth ?? DEFAULT_BEARING_RIDGE_DEPTH, min: MIN_BEARING_RIDGE_DEPTH, max: MAX_BEARING_RIDGE_DEPTH, step: 0.1, unit: "mm" },
    ];
  }
  if (kind === "polygon") return [{ type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? 6, min: 3, max: 24, step: 1 }];
  if (kind === "roundRoof") return [{ type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? 64, min: 4, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 }];
  if (kind === "tube" || kind === "ring") {
    const profileOptions = BENT_TUBE_PROFILE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }));
    const bellOptions = [
      { value: "none", label: t("bellEnd.none") },
      { value: "start", label: t("bellEnd.bottom") },
      { value: "end", label: t("bellEnd.top") },
      { value: "both", label: t("bellEnd.both") },
    ];
    return [
      { type: "select", key: "bentTubeProfile", label: t("prop.bentTubeProfile"), defaultValue: defaults.bentTubeProfile ?? DEFAULT_BENT_TUBE_PROFILE, options: profileOptions },
      { type: "select", key: "bentTubeInnerProfile", label: t("prop.bentTubeInnerProfile"), defaultValue: defaults.bentTubeInnerProfile ?? DEFAULT_BENT_TUBE_INNER_PROFILE, options: [{ value: "none", label: t("bentTube.innerNone") }, ...profileOptions] },
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? automaticSideCount(dimensions.width, dimensions.depth), min: 3, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 },
      { type: "number", key: "bevel", label: t("prop.bentTubeWall"), defaultValue: defaults.bevel ?? 4, min: 0.1, max: 20, unit: "mm" },
      { type: "select", key: "bellEnd", label: t("prop.bellEnd"), defaultValue: defaults.bellEnd ?? "none", options: bellOptions },
      { type: "number", key: "bellDepth", label: t("prop.bellDepth"), defaultValue: defaults.bellDepth ?? 10, min: 2, max: 200, step: 0.5, unit: "mm" },
      { type: "number", key: "bellClearance", label: t("prop.bellClearance"), defaultValue: defaults.bellClearance ?? 0.2, min: 0, max: 2, step: 0.05, unit: "mm" },
    ];
  }
  if (kind === "text") {
    return [
      { type: "text", key: "text", label: t("prop.text"), defaultValue: defaults.text ?? "TEXT", maxLength: MAX_TEXT_LENGTH },
      { type: "select", key: "font", label: t("prop.font"), defaultValue: defaults.font ?? "Multilanguage", options: textFontDefaultOptions(customization.font) },
      { type: "number", key: "bevel", label: t("prop.bevel"), defaultValue: defaults.bevel ?? 0, min: 0, max: 8, unit: "mm" },
      { type: "number", key: "segments", label: t("prop.segments"), defaultValue: defaults.segments ?? 0, min: 0, max: 24, step: 1 },
    ];
  }
  if (kind === "spring") {
    const form = { type: "select" as const, key: "springForm" as const, label: t("prop.springForm"), defaultValue: defaults.springForm ?? "coil", options: [{ value: "coil", label: t("spring.coil") }, { value: "flat", label: t("spring.flat") }] };
    if ((customization.springForm ?? defaults.springForm) === "flat") {
      const pattern = normalizeFlatSpringPattern(customization.springPattern ?? defaults.springPattern);
      const ends = normalizeFlatSpringEnds(customization.springEnds ?? defaults.springEnds);
      const wireLimits = flatSpringWireLimits(dimensions.width, dimensions.depth, pattern, ends);
      const turnLimits = flatSpringTurnLimits(dimensions.width, dimensions.depth, customization.springWire ?? defaults.springWire, pattern, ends);
      return [
        form,
        { type: "select", key: "springPattern", label: t("prop.springPattern"), defaultValue: defaults.springPattern ?? DEFAULT_FLAT_SPRING_PATTERN, options: [{ value: "round", label: t("spring.round") }, { value: "zigzag", label: t("spring.zigzag") }, { value: "square", label: t("spring.square") }, { value: "spiral", label: t("spring.spiral") }] },
        { type: "select", key: "springEnds", label: t("prop.springEnds"), defaultValue: defaults.springEnds ?? DEFAULT_FLAT_SPRING_ENDS, options: [{ value: "eye", label: t("spring.eye") }, { value: "tab", label: t("spring.tab") }, { value: "none", label: t("spring.none") }] },
        { type: "number", key: "springTurns", label: t("prop.bends"), defaultValue: defaults.springTurns ?? DEFAULT_FLAT_SPRING_TURNS, min: turnLimits.min, max: turnLimits.max, step: 1 },
        { type: "number", key: "springWire", label: t("prop.band"), defaultValue: defaults.springWire ?? DEFAULT_FLAT_SPRING_WIRE, min: wireLimits.min, max: wireLimits.max, unit: "mm" },
        ...(pattern === "spiral" ? [{ type: "number" as const, key: "springInner" as const, label: t("prop.innerDiameter"), defaultValue: DEFAULT_SPIRAL_SPRING_INNER, min: 1, max: 480, unit: "mm" }] : []),
        { type: "number", key: "springQuality", label: t("prop.quality"), defaultValue: defaults.springQuality ?? DEFAULT_SPRING_QUALITY, min: MIN_SPRING_QUALITY, max: MAX_SPRING_QUALITY, step: 4 },
      ];
    }
    const across = Math.max(dimensions.width, dimensions.depth);
    const wireLimits = springWireLimits(across, dimensions.height);
    const turnLimits = springTurnLimits(across, dimensions.height, customization.springWire ?? defaults.springWire);
    return [
      form,
      { type: "number", key: "springTurns", label: t("prop.turns"), defaultValue: defaults.springTurns ?? DEFAULT_SPRING_TURNS, min: turnLimits.min, max: turnLimits.max, step: 1 },
      { type: "number", key: "springWire", label: t("prop.wire"), defaultValue: defaults.springWire ?? DEFAULT_SPRING_WIRE, min: wireLimits.min, max: wireLimits.max, unit: "mm" },
      { type: "number", key: "springQuality", label: t("prop.quality"), defaultValue: defaults.springQuality ?? DEFAULT_SPRING_QUALITY, min: MIN_SPRING_QUALITY, max: MAX_SPRING_QUALITY, step: 4 },
      { type: "select", key: "springHand", label: t("prop.springHand"), defaultValue: defaults.springHand ?? DEFAULT_SPRING_HAND, options: [{ value: "right", label: t("spring.right") }, { value: "left", label: t("spring.left") }] },
    ];
  }
  if (kind === "thread") {
    const diameter = customization.threadDiameter ?? defaults.threadDiameter ?? DEFAULT_THREAD_DIAMETER;
    const pitchLimits = threadPitchLimits(diameter);
    const fields: ShapeSpecialField[] = [
      { type: "select", key: "threadRole", label: t("inspector.threadRole"), defaultValue: defaults.threadRole ?? DEFAULT_THREAD_ROLE, options: THREAD_ROLE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })) },
    ];
    if ((customization.threadRole ?? defaults.threadRole) === "screw") {
      fields.push({ type: "select", key: "threadHead", label: t("inspector.threadHead"), defaultValue: defaults.threadHead ?? DEFAULT_THREAD_HEAD, options: THREAD_HEAD_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })) });
    }
    // Die Aussenfase kennen Schraubenkopf und Mutter gleichermassen.
    if (["screw", "nut"].includes(customization.threadRole ?? defaults.threadRole ?? DEFAULT_THREAD_ROLE)) {
      const istMutter = (customization.threadRole ?? defaults.threadRole) === "nut";
      fields.push({ type: "number", key: "threadHeadChamfer", label: t(istMutter ? "prop.rimChamfer" : "prop.headChamfer"), defaultValue: defaults.threadHeadChamfer ?? 0, min: 0, max: 40, unit: "mm" });
    }
    fields.push(
      { type: "number", key: "threadDiameter", label: t("prop.diameter"), defaultValue: defaults.threadDiameter ?? DEFAULT_THREAD_DIAMETER, min: MIN_THREAD_DIAMETER, max: MAX_THREAD_DIAMETER, unit: "mm" },
      { type: "number", key: "threadPitch", label: t("prop.pitch"), defaultValue: defaults.threadPitch ?? DEFAULT_THREAD_PITCH, min: pitchLimits.min, max: pitchLimits.max, unit: "mm" },
      { type: "number", key: "threadStartAngle", label: t("prop.threadStartAngle"), defaultValue: defaults.threadStartAngle ?? 0, min: 0, max: 359.99, step: 1, unit: "°" },
      { type: "select", key: "threadHand", label: t("prop.threadHand"), defaultValue: defaults.threadHand ?? DEFAULT_THREAD_HAND, options: THREAD_HAND_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })) },
      { type: "select", key: "threadProfile", label: t("prop.threadProfile"), defaultValue: defaults.threadProfile ?? DEFAULT_THREAD_PROFILE, options: THREAD_PROFILE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })) },
      { type: "number", key: "threadClearance", label: t("prop.clearance"), defaultValue: defaults.threadClearance ?? DEFAULT_THREAD_CLEARANCE, min: MIN_THREAD_CLEARANCE, max: MAX_THREAD_CLEARANCE, unit: "mm" },
      { type: "number", key: "threadAxialClearance", label: t("prop.axialClearance"), defaultValue: defaults.threadAxialClearance ?? DEFAULT_THREAD_AXIAL_CLEARANCE, min: 0, max: threadAxialClearanceLimit(defaults.threadPitch ?? DEFAULT_THREAD_PITCH), step: 0.05, unit: "mm" },
      { type: "number", key: "threadBoltClearance", label: t("prop.boltClearance"), defaultValue: defaults.threadBoltClearance ?? DEFAULT_THREAD_BOLT_CLEARANCE, min: MIN_THREAD_BOLT_CLEARANCE, max: MAX_THREAD_BOLT_CLEARANCE, unit: "mm" },
      { type: "number", key: "threadChamfer", label: t("prop.chamfer"), defaultValue: defaults.threadChamfer ?? defaultThreadChamfer(defaults.threadPitch ?? DEFAULT_THREAD_PITCH, defaults.threadProfile ?? DEFAULT_THREAD_PROFILE, defaults.threadRole ?? DEFAULT_THREAD_ROLE), min: 0, max: 40, unit: "mm" },
      { type: "number", key: "threadQuality", label: t("prop.quality"), defaultValue: threadQualityForDiameter(diameter, customization.threadProfile ?? defaults.threadProfile ?? DEFAULT_THREAD_PROFILE, customization.threadFlankAngle ?? defaults.threadFlankAngle), min: MIN_THREAD_QUALITY, max: MAX_THREAD_QUALITY, step: 6 },
    );
    return fields;
  }
  if (kind === "gear") {
    const teeth = customization.teeth ?? defaults.teeth ?? 12;
    const toothSize = customization.toothSize ?? defaults.toothSize ?? 2.5;
    const toothPitch = gearToothPitch(dimensions.width, dimensions.depth, teeth);
    const gearProfile = customization.gearProfile ?? defaults.gearProfile ?? "involute";
    const gearType = customization.gearType ?? defaults.gearType ?? "spur";
    const isRatchet = gearType === "ratchet";
    const ratchetToothDepth = customization.ratchetToothDepth ?? defaults.ratchetToothDepth;
    const centerHoleLimits = gearCenterHoleLimits(dimensions.width, dimensions.depth, toothSize, { teeth, gearProfile, gearType, ratchetToothDepth });
    const fields: ShapeSpecialField[] = [
      { type: "select", key: "gearType", label: t("inspector.gearType"), defaultValue: defaults.gearType ?? "spur", options: GEAR_TYPE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })) },
      ...(!isRatchet ? [
        { type: "select", key: "gearProfile", label: t("prop.gearProfile"), defaultValue: defaults.gearProfile ?? "involute", options: GEAR_PROFILE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })) },
      ] satisfies ShapeSpecialField[] : []),
      { type: "number", key: "teeth", label: t("prop.teeth"), defaultValue: defaults.teeth ?? 12, min: MIN_GEAR_TEETH, max: MAX_GEAR_TEETH, step: 1 },
      ...(!isRatchet ? (gearProfile === "involute" || gearProfile === "round" ? [
        ...(gearProfile === "involute" ? [
          { type: "number", key: "gearPressureAngle", label: t("prop.gearPressureAngle"), defaultValue: defaults.gearPressureAngle ?? 20, min: 14.5, max: 30, step: 0.5, unit: "°" },
        ] satisfies ShapeSpecialField[] : []),
        { type: "number", key: "gearBacklash", label: t("prop.gearBacklash"), defaultValue: defaults.gearBacklash ?? 0.2, min: 0, max: 2, step: 0.05, unit: "mm" },
      ] satisfies ShapeSpecialField[] : [
        { type: "number", key: "toothSize", label: t("prop.toothSize"), defaultValue: defaults.toothSize ?? 2.5, min: 0.2, max: Math.max(0.2, Math.min(dimensions.width, dimensions.depth) * 0.22), unit: "mm" },
        { type: "number", key: "toothWidth", label: t("prop.toothWidth"), defaultValue: defaults.toothWidth ?? toothPitch * 0.54, min: toothPitch * 0.12, max: toothPitch * 0.82, unit: "mm" },
      ] satisfies ShapeSpecialField[]) : []),
      { type: "number", key: "centerHoleSize", label: t("prop.centerHole"), defaultValue: defaults.centerHoleSize ?? 6, min: centerHoleLimits.min, max: centerHoleLimits.max, unit: "mm" },
    ];
    if (gearType === "internal") {
      fields.push({ type: "number", key: "gearRim", label: t("prop.gearRim"), defaultValue: defaults.gearRim ?? 3, min: 0.5, max: 60, unit: "mm" });
    }
    if (gearType === "worm" || gearType === "wormWheel") {
      fields.push(
        { type: "number", key: "wormStarts", label: t("prop.wormStarts"), defaultValue: defaults.wormStarts ?? 1, min: 1, max: 4, step: 1 },
        { type: "number", key: "wormDiameterFactor", label: t("prop.wormDiameterFactor"), defaultValue: defaults.wormDiameterFactor ?? 11, min: 6, max: 24, step: 0.5 },
        { type: "select", key: "wormHand", label: t("prop.wormHand"), defaultValue: defaults.wormHand ?? "right", options: [{ value: "right", label: t("thread.right") }, { value: "left", label: t("thread.left") }] },
      );
    }
    if (gearType === "ratchet") {
      fields.push(
        { type: "number", key: "ratchetToothDepth", label: t("prop.ratchetToothDepth"), defaultValue: defaults.ratchetToothDepth ?? 0.45, min: 0.15, max: 1, step: 0.05 },
        { type: "select", key: "ratchetDirection", label: t("prop.ratchetDirection"), defaultValue: defaults.ratchetDirection ?? "clockwise", options: [{ value: "clockwise", label: t("gear.ratchetClockwise") }, { value: "anticlockwise", label: t("gear.ratchetAnticlockwise") }] },
      );
    }
    if (gearTypeHasHelix(gearType)) {
      fields.push(
        { type: "number", key: "helixAngle", label: t("prop.helixAngle"), defaultValue: defaults.helixAngle ?? 22.5, min: -45, max: 45, unit: "°" },
        { type: "number", key: "helixQuality", label: t("prop.helixQuality"), defaultValue: defaults.helixQuality ?? 16, min: 4, max: 32, step: 1 },
      );
    }
    return fields;
  }
  if (kind === "pulley") {
    // The fields are those of the groove chosen here; the app's own is only what stands under the choice.
    const groove = normalizePulleyGroove(customization.pulleyGroove ?? defaults.pulleyGroove);
    const fields: ShapeSpecialField[] = [
      {
        type: "select",
        key: "pulleyGroove",
        label: t("prop.pulleyGroove"),
        defaultValue: normalizePulleyGroove(defaults.pulleyGroove),
        options: [
          { value: "gt2", label: t("prop.pulleyGrooveGt2") },
          ...PULLEY_BELT_OPTIONS,
          { value: "v", label: t("prop.pulleyGrooveV") },
          { value: "round", label: t("prop.pulleyGrooveRound") },
        ],
      },
    ];
    if (isToothedPulleyGroove(groove)) {
      fields.push(
        { type: "number", key: "teeth", label: t("prop.teeth"), defaultValue: Math.max(defaults.teeth ?? DEFAULT_PULLEY_TEETH, minPulleyTeeth(groove)), min: minPulleyTeeth(groove), max: MAX_PULLEY_TEETH, step: 1 },
        { type: "number", key: "pulleyBeltWidth", label: t("prop.pulleyBeltWidth"), defaultValue: defaults.pulleyBeltWidth ?? DEFAULT_PULLEY_BELT_WIDTH, min: MIN_PULLEY_BELT_WIDTH, max: MAX_PULLEY_BELT_WIDTH, unit: "mm" },
      );
    } else if (groove === "v") {
      fields.push(
        { type: "number", key: "pulleyDiameter", label: t("prop.pulleyDiameter"), defaultValue: defaults.pulleyDiameter ?? DEFAULT_PULLEY_DIAMETER, min: MIN_PULLEY_DIAMETER, max: MAX_PULLEY_DIAMETER, unit: "mm" },
        { type: "number", key: "pulleyGrooveAngle", label: t("prop.pulleyGrooveAngle"), defaultValue: defaults.pulleyGrooveAngle ?? DEFAULT_PULLEY_GROOVE_ANGLE, min: MIN_PULLEY_GROOVE_ANGLE, max: MAX_PULLEY_GROOVE_ANGLE, unit: "°" },
        { type: "number", key: "pulleyGrooveDepth", label: t("prop.pulleyGrooveDepth"), defaultValue: defaults.pulleyGrooveDepth ?? DEFAULT_PULLEY_GROOVE_DEPTH, min: MIN_PULLEY_GROOVE_DEPTH, max: MAX_PULLEY_GROOVE_DEPTH, unit: "mm" },
        { type: "number", key: "pulleyGrooveWidth", label: t("prop.pulleyGrooveWidth"), defaultValue: defaults.pulleyGrooveWidth ?? DEFAULT_PULLEY_GROOVE_WIDTH, min: MIN_PULLEY_GROOVE_WIDTH, max: MAX_PULLEY_GROOVE_WIDTH, unit: "mm" },
      );
    } else {
      fields.push(
        { type: "number", key: "pulleyDiameter", label: t("prop.pulleyDiameter"), defaultValue: defaults.pulleyDiameter ?? DEFAULT_PULLEY_DIAMETER, min: MIN_PULLEY_DIAMETER, max: MAX_PULLEY_DIAMETER, unit: "mm" },
        { type: "number", key: "pulleyRopeDiameter", label: t("prop.pulleyRopeDiameter"), defaultValue: defaults.pulleyRopeDiameter ?? DEFAULT_PULLEY_ROPE_DIAMETER, min: MIN_PULLEY_ROPE_DIAMETER, max: MAX_PULLEY_ROPE_DIAMETER, unit: "mm" },
      );
    }
    fields.push(
      { type: "number", key: "centerHoleSize", label: t("prop.centerHole"), defaultValue: defaults.centerHoleSize ?? DEFAULT_PULLEY_BORE, min: 0, max: MAX_PULLEY_BELT_WIDTH, unit: "mm" },
      { type: "number", key: "pulleyFlange", label: t("prop.pulleyFlange"), defaultValue: defaults.pulleyFlange ?? DEFAULT_PULLEY_FLANGE, min: 0, max: MAX_PULLEY_FLANGE, unit: "mm" },
    );
    if (groove !== "v") {
      fields.push({ type: "number", key: "pulleyFlangeRise", label: t("prop.pulleyFlangeRise"), defaultValue: groove === "round" ? defaultRoundFlangeRise(customization.pulleyRopeDiameter ?? DEFAULT_PULLEY_ROPE_DIAMETER) : defaults.pulleyFlangeRise ?? DEFAULT_PULLEY_FLANGE_RISE, min: MIN_PULLEY_FLANGE_RISE, max: MAX_PULLEY_FLANGE_RISE, unit: "mm" });
    }
    fields.push(
      { type: "number", key: "pulleyHubHeight", label: t("prop.pulleyHubHeight"), defaultValue: defaults.pulleyHubHeight ?? DEFAULT_PULLEY_HUB_HEIGHT, min: 0, max: MAX_PULLEY_HUB_HEIGHT, unit: "mm" },
      { type: "number", key: "pulleyHubDiameter", label: t("prop.pulleyHubDiameter"), defaultValue: defaults.pulleyHubDiameter ?? DEFAULT_PULLEY_HUB_DIAMETER, min: 1, max: MAX_PULLEY_BELT_WIDTH, unit: "mm" },
    );
    return fields;
  }
  if (kind === "hirth") {
    return [
      { type: "number", key: "teeth", label: t("prop.teeth"), defaultValue: defaults.teeth ?? DEFAULT_HIRTH_TEETH, min: MIN_HIRTH_TEETH, max: MAX_HIRTH_TEETH, step: 1 },
      { type: "number", key: "toothSize", label: t("prop.hirthToothHeight"), defaultValue: defaults.toothSize ?? 2.6, min: MIN_HIRTH_TOOTH_HEIGHT, max: hirthToothHeightLimit(dimensions.width, dimensions.depth, dimensions.height), unit: "mm" },
      { type: "number", key: "centerHoleSize", label: t("prop.centerHole"), defaultValue: defaults.centerHoleSize ?? DEFAULT_HIRTH_BORE, min: 0, max: hirthBoreLimit(dimensions.width, dimensions.depth), unit: "mm" },
    ];
  }
  if (kind === "star") {
    return [
      { type: "number", key: "starPoints", label: t("prop.starPoints"), defaultValue: defaults.starPoints ?? 5, min: 3, max: 32, step: 1 },
      { type: "number", key: "starInnerSize", label: t("prop.starInnerSize"), defaultValue: defaults.starInnerSize ?? 20, min: 0.1, max: dimensions.width - 0.1, unit: "mm" },
      { type: "number", key: "starOuterFillet", label: t("prop.starOuterFillet"), defaultValue: defaults.starOuterFillet ?? 0, min: 0, max: 40, unit: "mm" },
      { type: "number", key: "starInnerFillet", label: t("prop.starInnerFillet"), defaultValue: defaults.starInnerFillet ?? 0, min: 0, max: 40, unit: "mm" },
      { type: "number", key: "starQuality", label: t("prop.quality"), defaultValue: defaults.starQuality ?? 16, min: 4, max: 48, step: 2 },
    ];
  }
  if (kind === "counterbore" || kind === "countersink" || kind === "doubleCountersink") {
    return [
      { type: "number", key: "screwHoleShaft", label: t("prop.screwHoleShaft"), defaultValue: defaults.screwHoleShaft ?? 3.4, min: 0.1, max: Math.max(0.2, dimensions.width * 0.95), unit: "mm" },
      kind === "counterbore"
        ? { type: "number", key: "screwHoleHeadDepth", label: t("prop.screwHoleHeadDepth"), defaultValue: defaults.screwHoleHeadDepth ?? 3.2, min: 0.1, max: Math.max(0.3, dimensions.height - 0.2), unit: "mm" }
        : { type: "number", key: "screwHoleAngle", label: t("prop.screwHoleAngle"), defaultValue: defaults.screwHoleAngle ?? 90, min: 30, max: 150, step: 1, unit: "°" },
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? automaticSideCount(dimensions.width, dimensions.depth), min: 3, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 },
    ];
  }
  if (kind === "finishingWasher") {
    return [
      { type: "number", key: "screwHoleShaft", label: t("prop.centerHole"), defaultValue: defaults.screwHoleShaft ?? 4.5, min: 0.1, max: Math.max(0.2, dimensions.width * 0.95), unit: "mm" },
      { type: "number", key: "screwHoleHeadDepth", label: t("prop.finishingWasherSeatDepth"), defaultValue: defaults.screwHoleHeadDepth ?? 2.45, min: 0, max: Math.max(0.1, dimensions.height - 0.2), unit: "mm" },
      { type: "number", key: "screwHoleAngle", label: t("prop.screwHoleAngle"), defaultValue: defaults.screwHoleAngle ?? 90, min: 30, max: 150, step: 1, unit: "°" },
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? automaticSideCount(dimensions.width, dimensions.depth), min: 3, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 },
    ];
  }
  if (kind === "arrow") {
    return [
      { type: "select", key: "arrowStyle", label: t("prop.arrowStyle"), defaultValue: defaults.arrowStyle ?? "straight", options: [{ value: "straight", label: t("arrow.straight") }, { value: "curved", label: t("arrow.curved") }] },
      { type: "number", key: "arrowShaft", label: t("prop.arrowShaft"), defaultValue: defaults.arrowShaft ?? DEFAULT_ARROW_SHAFT, min: MIN_ARROW_SHAFT, max: 100, step: 0.1, unit: "mm" },
      { type: "number", key: "arrowHead", label: t("prop.arrowHead"), defaultValue: defaults.arrowHead ?? DEFAULT_ARROW_HEAD, min: MIN_ARROW_HEAD, max: 100, step: 0.1, unit: "mm" },
      { type: "number", key: "arrowHeadWidth", label: t("prop.arrowHeadWidth"), defaultValue: defaults.arrowHeadWidth ?? DEFAULT_ARROW_HEAD_WIDTH, min: 0.2, max: 100, step: 0.1, unit: "mm" },
      { type: "number", key: "arrowAngle", label: t("prop.arrowAngle"), defaultValue: defaults.arrowAngle ?? DEFAULT_ARROW_ANGLE, min: MIN_ARROW_ANGLE, max: MAX_ARROW_ANGLE, step: 1, unit: "°" },
    ];
  }
  if (kind === "corrugatedSheet") {
    const start = corrugatedStartFields(normalizeCorrugatedType(customization.corrugatedType), dimensions.height);
    const { limits } = corrugatedLayout({ ...start, ...customization, width: dimensions.width, height: dimensions.height });
    return [
      { type: "select", key: "corrugatedType", label: t("prop.corrugatedType"), defaultValue: "wave", options: CORRUGATED_TYPES.map((value) => ({ value, label: t(`corrugated.${value}`) })) },
      { type: "number", key: "corrugatedThickness", label: t("prop.corrugatedThickness"), defaultValue: start.corrugatedThickness, min: MIN_CORRUGATED_THICKNESS, max: Math.max(MIN_CORRUGATED_THICKNESS, limits.thickness), step: 0.1, unit: "mm" },
      { type: "number", key: "corrugatedPitch", label: t("prop.corrugatedPitch"), defaultValue: start.corrugatedPitch, min: MIN_CORRUGATED_PITCH, max: Math.max(MIN_CORRUGATED_PITCH, limits.pitch), step: 0.1, unit: "mm" },
    ];
  }
  if (kind === "gemstone") {
    const layout = gemstoneLayout({ ...customization, width: dimensions.width, depth: dimensions.depth, height: dimensions.height });
    const isCabochon = layout.cut === "cabochon";
    return [
      { type: "select", key: "gemCut", label: t("prop.gemCut"), defaultValue: DEFAULT_GEM_CUT, options: GEM_CUTS.map((value) => ({ value, label: t(`gem.cut.${value}`) })) },
      ...(!isCabochon ? [{ type: "number" as const, key: "gemTable" as const, label: t("prop.gemTable"), defaultValue: DEFAULT_GEM_TABLE, min: MIN_GEM_TABLE, max: MAX_GEM_TABLE, step: 0.01 }] : []),
      ...(!isCabochon && !layout.flatBack ? [{ type: "number" as const, key: "gemCrown" as const, label: t("prop.gemCrown"), defaultValue: DEFAULT_GEM_CROWN, min: MIN_GEM_CROWN, max: MAX_GEM_CROWN, step: 0.01 }] : []),
      { type: "number", key: "gemGirdle", label: t("prop.gemGirdle"), defaultValue: DEFAULT_GEM_GIRDLE, min: MIN_GEM_GIRDLE, max: Math.max(MIN_GEM_GIRDLE, layout.limits.girdle.max), step: 0.1, unit: "mm" },
    ];
  }
  if (kind === "turningKnob") {
    const plan = turningKnobPlan({ ...customization, height: dimensions.height });
    return [
      { type: "select", key: "turningKnobGrip", label: t("prop.turningKnobGrip"), defaultValue: DEFAULT_TURNING_KNOB_GRIP, options: (["star", "wing", "pointer", "fluted"] as const).map((value) => ({ value, label: t(`turningKnob.grip.${value}`) })) },
      // Each grip has its own measures; the knob's box follows from them.
      ...(plan.grip === "wing" || plan.grip === "pointer" ? [
        { type: "number" as const, key: "turningKnobLength" as const, label: t("prop.length"), defaultValue: plan.grip === "wing" ? DEFAULT_TURNING_KNOB_WING_LENGTH : DEFAULT_TURNING_KNOB_POINTER_LENGTH, min: plan.limits.minLength, max: plan.limits.maxLength, step: 1, unit: "mm" },
        { type: "number" as const, key: "turningKnobHubDiameter" as const, label: t("prop.turningKnobHubDiameter"), defaultValue: DEFAULT_TURNING_KNOB_HUB_DIAMETER, min: plan.limits.minHubDiameter, max: plan.limits.maxHubDiameter, step: 1, unit: "mm" },
      ] : [
        { type: "number" as const, key: "turningKnobDiameter" as const, label: t("prop.diameter"), defaultValue: DEFAULT_TURNING_KNOB_DIAMETER, min: plan.limits.minDiameter, max: TURNING_KNOB_MAX_DIAMETER, step: 1, unit: "mm" },
        plan.grip === "fluted"
          ? { type: "number" as const, key: "turningKnobFlutes" as const, label: t("prop.turningKnobFlutes"), defaultValue: DEFAULT_TURNING_KNOB_FLUTES, min: plan.limits.minFlutes, max: plan.limits.maxFlutes, step: 1 }
          : { type: "number" as const, key: "turningKnobLobes" as const, label: t("prop.knobLobes"), defaultValue: DEFAULT_TURNING_KNOB_LOBES, min: TURNING_KNOB_MIN_LOBES, max: TURNING_KNOB_MAX_LOBES, step: 1 },
      ]),
      { type: "number", key: "turningKnobCollarHeight", label: t("prop.collarHeight"), defaultValue: DEFAULT_TURNING_KNOB_COLLAR_HEIGHT, min: 0, max: 80, step: 0.5, unit: "mm" },
      { type: "number", key: "turningKnobCollarDiameter", label: t("prop.collarDiameter"), defaultValue: DEFAULT_TURNING_KNOB_COLLAR_DIAMETER, min: plan.limits.minCollarDiameter, max: plan.limits.maxCollarDiameter, step: 0.5, unit: "mm" },
      { type: "number", key: "turningKnobChamfer", label: t("prop.chamfer"), defaultValue: DEFAULT_TURNING_KNOB_CHAMFER, min: 0, max: plan.limits.maxChamfer, step: 0.1, unit: "mm" },
      { type: "select", key: "turningKnobCenter", label: t("prop.turningKnobCenter"), defaultValue: DEFAULT_TURNING_KNOB_CENTER, options: (["hex", "insert", "shaft", "round", "none"] as const).map((value) => ({ value, label: t(`turningKnob.center.${value}`) })) },
      { type: "select", key: "turningKnobHexSize", label: t("prop.turningKnobHexSize"), defaultValue: DEFAULT_TURNING_KNOB_HEX_SIZE, options: [...TURNING_KNOB_METRIC_HEX_SIZES.map((value) => ({ value, label: value })), { value: "custom", label: t("turningKnob.custom") }] },
    ];
  }
  if (kind === "shelfConnector") {
    const plan = shelfConnectorPlan(customization);
    const is3d = plan.type === "corner3d";
    return [
      { type: "select", key: "shelfConnectorType", label: t("prop.shelfConnectorType"), defaultValue: DEFAULT_SHELF_CONNECTOR_TYPE, options: SHELF_CONNECTOR_TYPES.map((value) => ({ value, label: t(`shelfConnector.type.${value}`) })) },
      { type: "number", key: "shelfConnectorBoardThickness", label: t("prop.shelfConnectorBoardThickness"), defaultValue: DEFAULT_SHELF_CONNECTOR_BOARD, min: SHELF_CONNECTOR_MIN_BOARD, max: SHELF_CONNECTOR_MAX_BOARD, step: 0.01, unit: "mm" },
      { type: "number", key: "shelfConnectorClearance", label: t("prop.shelfConnectorClearance"), defaultValue: DEFAULT_SHELF_CONNECTOR_CLEARANCE, min: SHELF_CONNECTOR_MIN_CLEARANCE, max: SHELF_CONNECTOR_MAX_CLEARANCE, step: 0.01, unit: "mm" },
      { type: "number", key: "shelfConnectorArmLength", label: t("prop.shelfConnectorArmLength"), defaultValue: DEFAULT_SHELF_CONNECTOR_ARM_LENGTH, min: SHELF_CONNECTOR_MIN_ARM_LENGTH, max: SHELF_CONNECTOR_MAX_ARM_LENGTH, step: 0.01, unit: "mm" },
      ...(!is3d ? [
        { type: "number" as const, key: "shelfConnectorGripDepth" as const, label: t("prop.shelfConnectorGripDepth"), defaultValue: DEFAULT_SHELF_CONNECTOR_GRIP_DEPTH, min: SHELF_CONNECTOR_MIN_GRIP_DEPTH, max: SHELF_CONNECTOR_MAX_GRIP_DEPTH, step: 0.01, unit: "mm" },
      ] : []),
      { type: "number", key: "shelfConnectorWall", label: t("prop.shelfConnectorWall"), defaultValue: DEFAULT_SHELF_CONNECTOR_WALL, min: SHELF_CONNECTOR_MIN_WALL, max: SHELF_CONNECTOR_MAX_WALL, step: 0.01, unit: "mm" },
      ...(!is3d ? [
        { type: "number" as const, key: "shelfConnectorBase" as const, label: t("prop.shelfConnectorBase"), defaultValue: DEFAULT_SHELF_CONNECTOR_BASE, min: SHELF_CONNECTOR_MIN_BASE, max: SHELF_CONNECTOR_MAX_BASE, step: 0.01, unit: "mm" },
      ] : []),
      ...(plan.type !== "straight" ? [
        { type: "select" as const, key: "shelfConnectorBrace" as const, label: t(is3d ? "prop.shelfConnectorCorner" : "prop.shelfConnectorBrace"), defaultValue: DEFAULT_SHELF_CONNECTOR_BRACE, options: SHELF_CONNECTOR_BRACES.map((value) => ({ value, label: t(is3d && value === "none" ? "shelfConnector.corner.none" : `shelfConnector.brace.${value}`) })) },
        ...(plan.brace !== "none" ? [
          { type: "number" as const, key: "shelfConnectorBraceSize" as const, label: t(is3d ? "prop.shelfConnectorCornerSize" : "prop.shelfConnectorBraceSize"), defaultValue: DEFAULT_SHELF_CONNECTOR_BRACE_SIZE, min: SHELF_CONNECTOR_MIN_BRACE_SIZE, max: plan.armLength, step: 0.01, unit: "mm" },
        ] : []),
      ] : []),
      { type: "number", key: "shelfConnectorScrewHole", label: t("prop.shelfConnectorScrewHole"), defaultValue: DEFAULT_SHELF_CONNECTOR_SCREW_HOLE, min: SHELF_CONNECTOR_MIN_SCREW_HOLE, max: SHELF_CONNECTOR_MAX_SCREW_HOLE, step: 0.01, unit: "mm" },
      { type: "number", key: "shelfConnectorScrewHead", label: t("prop.shelfConnectorScrewHead"), defaultValue: DEFAULT_SHELF_CONNECTOR_SCREW_HEAD, min: plan.screwHole, max: SHELF_CONNECTOR_MAX_SCREW_HEAD, step: 0.01, unit: "mm" },
    ];
  }
  if (kind === "pipeFitting") {
    const plan = pipeFittingPlan({
      ...(defaults.pipeFittingClearance !== undefined ? { pipeFittingClearance: defaults.pipeFittingClearance } : {}),
      ...customization,
    });
    const angleBounds = pipeFittingAngleBounds(plan.type, plan.curvedBranch);
    const hasEndC = pipeFittingHasEndC(plan.type);
    const hasEndD = pipeFittingHasEndD(plan.type);
    const connOptions = PIPE_FITTING_CONNECTIONS.map((value) => ({ value, label: t(`pipeFitting.connection.${value}`) }));
    const endBLabel = plan.type === "elbow"
      ? "prop.pipeFittingEndBOutlet"
      : plan.type === "doubleElbow"
        ? "prop.pipeFittingEndBRight"
        : "prop.pipeFittingEndBTop";
    const endCLabel = plan.type === "doubleElbow"
      ? "prop.pipeFittingEndCLeft"
      : hasEndD
        ? "prop.pipeFittingEndCRight"
        : "prop.pipeFittingEndC";
    return [
      { type: "select", key: "pipeFittingType", label: t("prop.pipeFittingType"), defaultValue: DEFAULT_PIPE_FITTING_TYPE, options: PIPE_FITTING_TYPES.map((value) => ({ value, label: t(`pipeFitting.type.${value}`) })) },
      ...(pipeFittingHasAngle(plan.type) ? [
        { type: "number" as const, key: "pipeFittingAngle" as const, label: t("prop.pipeFittingAngle"), defaultValue: angleBounds.fallback, min: angleBounds.min, max: angleBounds.max, step: 1, unit: "°" },
      ] : []),
      ...(pipeFittingHasBendRadius(plan.type, plan.curvedBranch) ? [
        { type: "number" as const, key: "pipeFittingBendRadius" as const, label: t("prop.pipeFittingBendRadius"), defaultValue: plan.limits.defaultBendRadius, min: plan.limits.minBendRadius, max: plan.limits.maxBendRadius, step: 0.01, unit: "mm" },
      ] : []),
      ...(plan.type === "coupler" ? [
        { type: "number" as const, key: "pipeFittingMiddleLength" as const, label: t("prop.pipeFittingMiddleLength"), defaultValue: DEFAULT_PIPE_FITTING_MIDDLE_LENGTH, min: PIPE_FITTING_MIN_MIDDLE_LENGTH, max: PIPE_FITTING_MAX_MIDDLE_LENGTH, step: 0.01, unit: "mm" },
      ] : []),
      { type: "select", key: "pipeFittingEndAConnection", label: t("prop.pipeFittingEndA"), defaultValue: DEFAULT_PIPE_FITTING_CONNECTION, options: connOptions },
      { type: "number", key: "pipeFittingEndADiameter", label: t("prop.pipeFittingEndADiameter"), defaultValue: DEFAULT_PIPE_FITTING_DIAMETER, min: plan.ends.a.connection === "spigot" ? plan.limits.minSpigotDiameter : PIPE_FITTING_MIN_DIAMETER, max: PIPE_FITTING_MAX_DIAMETER, step: 0.01, unit: "mm" },
      { type: "number", key: "pipeFittingEndALength", label: t("prop.pipeFittingEndALength"), defaultValue: DEFAULT_PIPE_FITTING_LENGTH, min: PIPE_FITTING_MIN_LENGTH, max: PIPE_FITTING_MAX_LENGTH, step: 0.01, unit: "mm" },
      ...(plan.type === "elbow" ? [
        { type: "number" as const, key: "pipeFittingEndACentre" as const, label: t("prop.pipeFittingEndACentre"), defaultValue: plan.ends.a.minCentre, min: plan.ends.a.minCentre, max: plan.ends.a.maxCentre, step: 0.01, unit: "mm" },
      ] : []),
      { type: "select", key: "pipeFittingEndBConnection", label: t(endBLabel), defaultValue: DEFAULT_PIPE_FITTING_CONNECTION, options: connOptions },
      { type: "number", key: "pipeFittingEndBDiameter", label: t("prop.pipeFittingEndBDiameter"), defaultValue: DEFAULT_PIPE_FITTING_DIAMETER, min: plan.ends.b.connection === "spigot" ? plan.limits.minSpigotDiameter : PIPE_FITTING_MIN_DIAMETER, max: PIPE_FITTING_MAX_DIAMETER, step: 0.01, unit: "mm" },
      { type: "number", key: "pipeFittingEndBLength", label: t("prop.pipeFittingEndBLength"), defaultValue: DEFAULT_PIPE_FITTING_LENGTH, min: PIPE_FITTING_MIN_LENGTH, max: PIPE_FITTING_MAX_LENGTH, step: 0.01, unit: "mm" },
      ...(plan.type === "elbow" ? [
        { type: "number" as const, key: "pipeFittingEndBCentre" as const, label: t("prop.pipeFittingEndBCentre"), defaultValue: plan.ends.b.minCentre, min: plan.ends.b.minCentre, max: plan.ends.b.maxCentre, step: 0.01, unit: "mm" },
      ] : []),
      ...(hasEndC ? [
        { type: "select" as const, key: "pipeFittingEndCConnection" as const, label: t(endCLabel), defaultValue: DEFAULT_PIPE_FITTING_CONNECTION, options: connOptions },
        { type: "number" as const, key: "pipeFittingEndCDiameter" as const, label: t("prop.pipeFittingEndCDiameter"), defaultValue: DEFAULT_PIPE_FITTING_DIAMETER, min: plan.ends.c.connection === "spigot" ? plan.limits.minSpigotDiameter : PIPE_FITTING_MIN_DIAMETER, max: PIPE_FITTING_MAX_DIAMETER, step: 0.01, unit: "mm" },
        { type: "number" as const, key: "pipeFittingEndCLength" as const, label: t("prop.pipeFittingEndCLength"), defaultValue: DEFAULT_PIPE_FITTING_LENGTH, min: PIPE_FITTING_MIN_LENGTH, max: PIPE_FITTING_MAX_LENGTH, step: 0.01, unit: "mm" },
      ] : []),
      ...(hasEndD ? [
        { type: "select" as const, key: "pipeFittingEndDConnection" as const, label: t("prop.pipeFittingEndD"), defaultValue: DEFAULT_PIPE_FITTING_CONNECTION, options: connOptions },
        { type: "number" as const, key: "pipeFittingEndDDiameter" as const, label: t("prop.pipeFittingEndDDiameter"), defaultValue: DEFAULT_PIPE_FITTING_DIAMETER, min: plan.ends.d.connection === "spigot" ? plan.limits.minSpigotDiameter : PIPE_FITTING_MIN_DIAMETER, max: PIPE_FITTING_MAX_DIAMETER, step: 0.01, unit: "mm" },
        { type: "number" as const, key: "pipeFittingEndDLength" as const, label: t("prop.pipeFittingEndDLength"), defaultValue: DEFAULT_PIPE_FITTING_LENGTH, min: PIPE_FITTING_MIN_LENGTH, max: PIPE_FITTING_MAX_LENGTH, step: 0.01, unit: "mm" },
      ] : []),
      { type: "number", key: "pipeFittingClearance", label: t("prop.pipeFittingClearance"), defaultValue: defaults.pipeFittingClearance ?? DEFAULT_PIPE_FITTING_CLEARANCE, min: PIPE_FITTING_MIN_CLEARANCE, max: plan.limits.maxClearance, step: 0.01, unit: "mm" },
      { type: "number", key: "pipeFittingWall", label: t("prop.pipeFittingWall"), defaultValue: DEFAULT_PIPE_FITTING_WALL, min: PIPE_FITTING_MIN_WALL, max: plan.limits.maxWall, step: 0.01, unit: "mm" },
    ];
  }
  if (kind === "profileBar") {
    const type = normalizeProfileBarType(customization.profileBarType);
    const start = profileBarStartFields(type, dimensions.width, dimensions.height, { double: customization.profileBarDouble, clearance: customization.profileBarClearance ?? defaults.profileBarClearance });
    const { limits, flange } = profileBarLayout({ ...start, ...customization, width: dimensions.width, height: dimensions.height });
    const slotted = type === "slotted";
    // A C purlin's lip is measured from the outside, so it is at least as long as its side is thick (lib/profileBar).
    const minSlot = type === "c" ? flange : MIN_PROFILE_BAR_SLOT;
    return [
      { type: "select", key: "profileBarType", label: t("prop.profileBarType"), defaultValue: "i", options: PROFILE_BAR_TYPES.map((value) => ({ value, label: t(`profileBar.${value}`) })) },
      { type: "number", key: "profileBarWeb", label: t("prop.profileBarWeb"), defaultValue: start.profileBarWeb, min: MIN_PROFILE_BAR_WALL, max: Math.max(MIN_PROFILE_BAR_WALL, limits.web), step: 0.1, unit: "mm" },
      { type: "number", key: "profileBarFlange", label: t(slotted ? "prop.profileBarLip" : "prop.profileBarFlange"), defaultValue: start.profileBarFlange, min: MIN_PROFILE_BAR_WALL, max: Math.max(MIN_PROFILE_BAR_WALL, limits.flange), step: 0.1, unit: "mm" },
      ...(type === "insert" ? [] : [
        { type: "number" as const, key: "profileBarRadius" as const, label: t(slotted ? "prop.profileBarCorner" : "prop.profileBarRadius"), defaultValue: start.profileBarRadius, min: 0, max: Math.max(0.1, limits.radius), step: 0.1, unit: "mm" },
      ]),
      ...(slotted || type === "omega" || type === "c" ? [
        { type: "number" as const, key: "profileBarSlot" as const, label: t(slotted ? "prop.profileBarSlot" : type === "c" ? "prop.profileBarLipLength" : "prop.profileBarHat"), defaultValue: Math.max(minSlot, start.profileBarSlot ?? minSlot), min: minSlot, max: Math.max(minSlot, limits.slot), step: 0.1, unit: "mm" },
      ] : []),
      ...(slotted ? [
        { type: "number" as const, key: "profileBarBore" as const, label: t("prop.profileBarBore"), defaultValue: start.profileBarBore ?? 0, min: 0, max: Math.max(0.1, limits.bore), step: 0.1, unit: "mm" },
      ] : []),
      { type: "number", key: "profileBarClearance", label: t(type === "insert" ? "prop.snapFitClearance" : "prop.profileBarClearance"), defaultValue: defaults.profileBarClearance ?? 0.2, min: 0, max: MAX_PROFILE_BAR_CLEARANCE, step: 0.05, unit: "mm" },
    ];
  }
  if (kind === "keyhole") {
    return [
      { type: "number", key: "keyholeShank", label: t("prop.keyholeShank"), defaultValue: defaults.keyholeShank ?? DEFAULT_KEYHOLE_SHANK, min: 0.1, max: Math.max(0.1, Math.min(dimensions.width, dimensions.depth) - MIN_KEYHOLE_MARGIN), step: 0.1, unit: "mm" },
      { type: "number", key: "keyholeLip", label: t("prop.keyholeLip"), defaultValue: defaults.keyholeLip ?? DEFAULT_KEYHOLE_LIP, min: MIN_KEYHOLE_LIP, max: Math.max(MIN_KEYHOLE_LIP, dimensions.height - MIN_KEYHOLE_MARGIN), step: 0.1, unit: "mm" },
      { type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? automaticSideCount(dimensions.width, dimensions.width), min: 3, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 },
    ];
  }
  if (kind === "teardrop") {
    return [{ type: "number", key: "sides", label: t("prop.sides"), defaultValue: defaults.sides ?? automaticSideCount(dimensions.width, dimensions.width), min: 3, max: MAX_HIGH_RESOLUTION_SIDES, step: 1 }];
  }
  if (kind === "knurl") {
    return [
      { type: "select", key: "knurlPattern", label: t("prop.knurlPattern"), defaultValue: defaults.knurlPattern ?? "straight", options: [{ value: "straight", label: t("knurl.straight") }, { value: "diamond", label: t("knurl.diamond") }, { value: "round", label: t("knurl.round") }] },
      { type: "number", key: "knurlCount", label: t("prop.knurlCount"), defaultValue: defaults.knurlCount ?? 30, min: 6, max: 180, step: 1 },
      { type: "number", key: "knurlDepth", label: t("prop.knurlDepth"), defaultValue: defaults.knurlDepth ?? 0.6, min: 0.1, max: Math.max(0.2, dimensions.width / 6), step: 0.05, unit: "mm" },
      { type: "number", key: "knurlAngle", label: t("prop.knurlAngle"), defaultValue: defaults.knurlAngle ?? 30, min: 10, max: 60, step: 1, unit: "°" },
      { type: "number", key: "knurlChamfer", label: t("prop.knurlChamfer"), defaultValue: defaults.knurlChamfer ?? 0.5, min: 0, max: Math.max(0.05, Math.min(dimensions.width / 4, dimensions.height / 2 - 0.05)), step: 0.05, unit: "mm" },
    ];
  }
  if (kind === "gridfinity") {
    // The lip and the magnet holes are switches, which this list has no field for; saving a bin as the default from its panel keeps them.
    return [
      { type: "select", key: "gridfinityType", label: t("prop.gridfinityType"), defaultValue: defaults.gridfinityType ?? "bin", options: [{ value: "bin", label: t("gridfinity.bin") }, { value: "baseplate", label: t("gridfinity.baseplate") }, { value: "tray", label: t("gridfinity.tray") }] },
    ];
  }
  if (kind === "hinge") {
    return [
      { type: "number", key: "hingeKnuckles", label: t("prop.hingeKnuckles"), defaultValue: defaults.hingeKnuckles ?? 5, min: 3, max: 15, step: 2 },
      { type: "number", key: "hingePinDiameter", label: t("prop.hingePinDiameter"), defaultValue: defaults.hingePinDiameter ?? 3, min: 0.2, max: Math.max(0.4, dimensions.height - 1), step: 0.1, unit: "mm" },
      { type: "number", key: "hingeLeafThickness", label: t("prop.hingeLeafThickness"), defaultValue: defaults.hingeLeafThickness ?? 2, min: 0.4, max: Math.max(0.5, dimensions.height / 2), step: 0.1, unit: "mm" },
      { type: "number", key: "hingeClearance", label: t("prop.hingeClearance"), defaultValue: defaults.hingeClearance ?? 0.4, min: 0.1, max: 1, step: 0.05, unit: "mm" },
    ];
  }
  if (kind === "dovetail") {
    return [
      { type: "number", key: "dovetailNeckWidth", label: t("prop.dovetailNeckWidth"), defaultValue: defaults.dovetailNeckWidth ?? dimensions.width / 2, min: 0.1, max: maxDovetailNeckWidth(dimensions.width), unit: "mm" },
      { type: "number", key: "dovetailClearance", label: t("prop.dovetailClearance"), defaultValue: defaults.dovetailClearance ?? 0.2, min: 0, max: 2, step: 0.05, unit: "mm" },
    ];
  }
  if (kind === "skadis") {
    return [
      { type: "number", key: "skadisClearance", label: t("prop.skadisClearance"), defaultValue: defaults.skadisClearance ?? 0.2, min: 0, max: 1, step: 0.05, unit: "mm" },
      { type: "number", key: "skadisFillet", label: t("prop.skadisFillet"), defaultValue: defaults.skadisFillet ?? DEFAULT_SKADIS_FILLET, min: 0, max: MAX_SKADIS_FILLET, step: 0.1, unit: "mm" },
      { type: "number", key: "skadisRound", label: t("prop.skadisRound"), defaultValue: defaults.skadisRound ?? 0, min: 0, max: MAX_SKADIS_ROUND, step: 0.1, unit: "mm" },
      { type: "number", key: "skadisArm", label: t("prop.skadisArm"), defaultValue: defaults.skadisArm ?? DEFAULT_SKADIS_ARM, min: MIN_SKADIS_ARM, max: MAX_SKADIS_ARM, step: 1, unit: "mm" },
      { type: "number", key: "skadisArmThickness", label: t("prop.skadisArmThickness"), defaultValue: defaults.skadisArmThickness ?? DEFAULT_SKADIS_ARM_THICKNESS, min: MIN_SKADIS_ARM_THICKNESS, max: MAX_SKADIS_ARM_THICKNESS, step: 0.5, unit: "mm" },
      { type: "number", key: "skadisTip", label: t("prop.skadisTip"), defaultValue: defaults.skadisTip ?? DEFAULT_SKADIS_TIP, min: 0, max: MAX_SKADIS_TIP, step: 0.5, unit: "mm" },
      { type: "number", key: "skadisOpening", label: t("prop.skadisOpening"), defaultValue: defaults.skadisOpening ?? DEFAULT_SKADIS_OPENING, min: MIN_SKADIS_OPENING, max: MAX_SKADIS_OPENING, step: 0.5, unit: "mm" },
      { type: "number", key: "skadisForkGap", label: t("prop.skadisForkGap"), defaultValue: defaults.skadisForkGap ?? DEFAULT_SKADIS_FORK_GAP, min: MIN_SKADIS_FORK_GAP, max: MAX_SKADIS_FORK_GAP, step: 0.5, unit: "mm" },
      { type: "number", key: "skadisLabelHeight", label: t("prop.skadisLabelHeight"), defaultValue: defaults.skadisLabelHeight ?? DEFAULT_SKADIS_LABEL_HEIGHT, min: MIN_SKADIS_LABEL, max: MAX_SKADIS_LABEL, step: 0.5, unit: "mm" },
      { type: "number", key: "skadisLabelThickness", label: t("prop.skadisLabelThickness"), defaultValue: defaults.skadisLabelThickness ?? DEFAULT_SKADIS_LABEL_THICKNESS, min: MIN_SKADIS_LABEL_THICKNESS, max: MAX_SKADIS_LABEL_THICKNESS, step: 0.1, unit: "mm" },
      { type: "number", key: "skadisNotchWidth", label: t("prop.skadisNotchWidth"), defaultValue: defaults.skadisNotchWidth ?? DEFAULT_SKADIS_NOTCH_WIDTH, min: MIN_SKADIS_NOTCH_WIDTH, max: MAX_SKADIS_NOTCH_WIDTH, step: 0.5, unit: "mm" },
      { type: "number", key: "skadisNotchDepth", label: t("prop.skadisNotchDepth"), defaultValue: defaults.skadisNotchDepth ?? DEFAULT_SKADIS_NOTCH_DEPTH, min: MIN_SKADIS_NOTCH_DEPTH, max: MAX_SKADIS_NOTCH_DEPTH, step: 0.5, unit: "mm" },
    ];
  }
  if (kind === "heart") {
    return [
      { type: "number", key: "heartTipFillet", label: t("prop.heartTipFillet"), defaultValue: defaults.heartTipFillet ?? 0, min: 0, max: 20, unit: "mm" },
      { type: "number", key: "heartQuality", label: t("prop.quality"), defaultValue: defaults.heartQuality ?? 32, min: 16, max: 64, step: 2 },
    ];
  }
  if (kind === "crescent") {
    return [
      { type: "number", key: "crescentThickness", label: t("prop.crescentThickness"), defaultValue: defaults.crescentThickness ?? 14, min: 1, max: Math.max(2, dimensions.width * 0.85), unit: "mm" },
      { type: "number", key: "crescentTipFillet", label: t("prop.crescentTipFillet"), defaultValue: defaults.crescentTipFillet ?? 0.5, min: 0, max: 8, unit: "mm" },
      { type: "number", key: "crescentQuality", label: t("prop.quality"), defaultValue: defaults.crescentQuality ?? 32, min: 16, max: 64, step: 2 },
    ];
  }
  if (kind === "honeycomb") {
    return [
      { type: "number", key: "honeycombCellSize", label: t("prop.honeycombCellSize"), defaultValue: defaults.honeycombCellSize ?? 8, min: 3, max: 25, step: 0.5, unit: "mm" },
      { type: "number", key: "honeycombWallThickness", label: t("prop.honeycombWallThickness"), defaultValue: defaults.honeycombWallThickness ?? 1.6, min: 0.8, max: 5, step: 0.1, unit: "mm" },
      { type: "number", key: "honeycombFrameWidth", label: t("prop.honeycombFrameWidth"), defaultValue: defaults.honeycombFrameWidth ?? 3, min: 0, max: 15, step: 0.5, unit: "mm" },
    ];
  }
  if (kind === "loft") {
    const outlines = [{ value: "round", label: t("loft.round") }, { value: "rectangle", label: t("loft.rectangle") }, { value: "polygon", label: t("loft.polygon") }];
    return [
      { type: "select", key: "loftBottomOutline", label: t("prop.loftBottomOutline"), defaultValue: defaults.loftBottomOutline ?? DEFAULT_LOFT.bottomOutline, options: outlines },
      { type: "number", key: "loftBottomWidth", label: t("prop.loftBottomWidth"), defaultValue: defaults.loftBottomWidth ?? DEFAULT_LOFT.bottomWidth, min: 1, max: 300, unit: "mm" },
      { type: "number", key: "loftBottomDepth", label: t("prop.loftBottomDepth"), defaultValue: defaults.loftBottomDepth ?? DEFAULT_LOFT.bottomDepth, min: 1, max: 300, unit: "mm" },
      { type: "select", key: "loftTopOutline", label: t("prop.loftTopOutline"), defaultValue: defaults.loftTopOutline ?? DEFAULT_LOFT.topOutline, options: outlines },
      { type: "number", key: "loftTopWidth", label: t("prop.loftTopWidth"), defaultValue: defaults.loftTopWidth ?? DEFAULT_LOFT.topWidth, min: 1, max: 300, unit: "mm" },
      { type: "number", key: "loftTopDepth", label: t("prop.loftTopDepth"), defaultValue: defaults.loftTopDepth ?? DEFAULT_LOFT.topDepth, min: 1, max: 300, unit: "mm" },
      { type: "number", key: "loftWall", label: t("prop.loftWall"), defaultValue: defaults.loftWall ?? DEFAULT_LOFT.wall, min: 0, max: 50, step: 0.1, unit: "mm" },
    ];
  }
  if (kind === "bentTube") {
    const profileOptions = BENT_TUBE_PROFILE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }));
    const outerProfileOptions = BENT_TUBE_OUTER_PROFILE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }));
    const bellOptions = [
      { value: "none", label: t("bellEnd.none") },
      { value: "start", label: t("bellEnd.start") },
      { value: "end", label: t("bellEnd.end") },
      { value: "both", label: t("bellEnd.both") },
    ];
    return [
      { type: "select", key: "bentTubeProfile", label: t("prop.bentTubeProfile"), defaultValue: defaults.bentTubeProfile ?? DEFAULT_BENT_TUBE_PROFILE, options: outerProfileOptions },
      { type: "select", key: "bentTubeInnerProfile", label: t("prop.bentTubeInnerProfile"), defaultValue: defaults.bentTubeInnerProfile ?? DEFAULT_BENT_TUBE_INNER_PROFILE, options: [{ value: "none", label: t("bentTube.innerNone") }, ...profileOptions] },
      { type: "number", key: "bentTubeQuality", label: t("prop.quality"), defaultValue: defaults.bentTubeQuality ?? DEFAULT_BENT_TUBE_QUALITY, min: MIN_BENT_TUBE_QUALITY, max: MAX_BENT_TUBE_QUALITY, step: 4 },
      { type: "number", key: "bentTubeSize", label: t("prop.bentTubeSize"), defaultValue: defaults.bentTubeSize ?? DEFAULT_BENT_TUBE_SIZE, min: MIN_BENT_TUBE_SIZE, max: 100, step: 0.5, unit: "mm" },
      { type: "number", key: "bentTubeProfileWidth", label: t("prop.width"), defaultValue: defaults.bentTubeProfileWidth ?? defaults.bentTubeSize ?? DEFAULT_BENT_TUBE_SIZE, min: MIN_BENT_TUBE_SIZE, max: 100, step: 0.5, unit: "mm" },
      { type: "number", key: "bentTubeWall", label: t("prop.bentTubeWall"), defaultValue: defaults.bentTubeWall ?? DEFAULT_BENT_TUBE_WALL, min: MIN_BENT_TUBE_WALL, max: 20, step: 0.1, unit: "mm" },
      { type: "select", key: "bellEnd", label: t("prop.bellEnd"), defaultValue: defaults.bellEnd ?? "none", options: bellOptions },
      { type: "number", key: "bellDepth", label: t("prop.bellDepth"), defaultValue: defaults.bellDepth ?? 10, min: 2, max: 200, step: 0.5, unit: "mm" },
      { type: "number", key: "bellClearance", label: t("prop.bellClearance"), defaultValue: defaults.bellClearance ?? 0.2, min: 0, max: 2, step: 0.05, unit: "mm" },
      // The dovetail ends belong to the U channel, and their gap to a socket: shown by what is saved, as no tube starts so.
      ...(customization.bentTubeProfile === "uChannel" ? [
        { type: "select", key: "channelDovetail", label: t("prop.channelDovetail"), defaultValue: "none", options: bellOptions },
        // The side branch a T piece was saved with, which the library's T piece starts with.
        ...(customization.channelBranch ? [
          { type: "select", key: "channelBranch", label: t("prop.channelBranch"), defaultValue: "tail", options: CHANNEL_BRANCH_ENDS.map((value) => ({ value, label: t(`channelBranch.${value}`) })) },
          { type: "number", key: "channelBranchLength", label: t("prop.channelBranchLength"), defaultValue: DEFAULT_CHANNEL_BRANCH_LENGTH, min: channelBranchPlan(bentTubeSettings(customization)).minBranchLength, max: MAX_CHANNEL_BRANCH_LENGTH, step: 0.5, unit: "mm" },
        ] satisfies ShapeSpecialField[] : []),
        ...(customization.channelDovetail === "start" || customization.channelDovetail === "both" || customization.channelBranch === "socket" ? [
          { type: "number", key: "channelDovetailGap", label: t("prop.channelDovetailGap"), defaultValue: DEFAULT_CHANNEL_DOVETAIL_GAP, min: MIN_CHANNEL_DOVETAIL_GAP, max: MAX_CHANNEL_DOVETAIL_GAP, step: 0.01, unit: "mm" },
        ] satisfies ShapeSpecialField[] : []),
      ] satisfies ShapeSpecialField[] : []),
    ];
  }
  if (kind === "roundedBox") {
    return [
      { type: "number", key: "cornerFillet", label: t("prop.cornerFillet"), defaultValue: defaults.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET, min: 0, max: Math.max(1, Math.min(dimensions.width, dimensions.depth) / 2), step: 0.05, unit: "mm" },
      { type: "number", key: "topBottomFillet", label: t("prop.topBottomFillet"), defaultValue: defaults.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, min: 0, max: Math.max(1, dimensions.height / 2), step: 0.05, unit: "mm" },
      { type: "number", key: "roundedBoxQuality", label: t("prop.quality"), defaultValue: defaults.roundedBoxQuality ?? DEFAULT_ROUNDED_BOX_QUALITY, min: MIN_ROUNDED_BOX_QUALITY, max: MAX_ROUNDED_BOX_QUALITY, step: 1 },
    ];
  }
  return [];
}

export function WorkspaceSettingsModal({
  workspace,
  snap,
  themePreference,
  moveDimensionsEnabled,
  originDimensionsEnabled,
  startInPerspective,
  onWorkspaceChange,
  onSnapChange,
  onThemePreferenceChange,
  onMoveDimensionsEnabledChange,
  onOriginDimensionsEnabledChange,
  onStartInPerspectiveChange,
  hasStartView,
  onSaveStartView,
  onResetStartView,
  onMakeDefault,
  onMakeFitTest,
  onClose,
  forNewDesigns = false,
}: {
  workspace: WorkspaceSettings;
  snap: GridSize;
  themePreference: AppThemePreference;
  moveDimensionsEnabled: boolean;
  originDimensionsEnabled: boolean;
  startInPerspective: boolean;
  onWorkspaceChange: (next: WorkspaceSettings) => void;
  onSnapChange: (next: GridSize) => void;
  onThemePreferenceChange?: (preference: AppThemePreference) => void;
  onMoveDimensionsEnabledChange: (enabled: boolean) => void;
  onOriginDimensionsEnabledChange: (enabled: boolean) => void;
  onStartInPerspectiveChange: (perspective: boolean) => void;
  /** Whether a start view of the user's own is set (#853). */
  hasStartView: boolean;
  /** Takes the 3D view as the start view; left out where there is none, in a sketch (Discussion #1990). */
  onSaveStartView?: () => void;
  onResetStartView: () => void;
  onMakeDefault: () => void;
  /** Puts the fit test on the plate (fitTest.ts); the window closes for it. */
  onMakeFitTest?: () => void;
  onClose: () => void;
  /**
   * Opened from the start page (Discussion #2450): no design is open, so the window edits this browser's default for
   * new designs, saved at once, and the buttons that move settings between a design and the default are left out.
   */
  forNewDesigns?: boolean;
}) {
  const [defaultSaved, setDefaultSaved] = useState(false);
  // A default saved earlier or just now: what "Use my default" puts on this design (#754).
  const savedDefault = useMemo(() => readWorkspaceDefault(), [defaultSaved]);
  useLanguage();
  const simple = useSimpleMode();
  // The play of the printer chosen here (Discussion #1406), as a new shape for it starts from.
  const { play: printerPlay } = usePrinterPlayFor(workspace.printer ?? "");
  const [activeSection, setActiveSection] = useState<WorkspaceSettingsSection>(() => requestedSettingsSection() ?? "appearance");
  useEffect(() => forgetRequestedSettingsSection(), []);
  // A setting of this browser, not of the design: read when the window opens (#1386) and synced on settings import.
  const [startWithCornerRuler, setStartWithCornerRuler] = useState(readStartWithCornerRuler);
  const [browserBackLeaves, setBrowserBackLeaves] = useState(readBrowserBackLeaves);
  const [startCornerRulerPlace, setStartCornerRulerPlace] = useState(readStartCornerRulerPlace);
  useEffect(() => {
    const sync = () => {
      setStartWithCornerRuler(readStartWithCornerRuler());
      setStartCornerRulerPlace(readStartCornerRulerPlace());
      setBrowserBackLeaves(readBrowserBackLeaves());
    };
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === null
        || event.key === START_WITH_CORNER_RULER_STORAGE_KEY
        || event.key === START_CORNER_RULER_PLACE_STORAGE_KEY
        || event.key === BROWSER_BACK_LEAVES_STORAGE_KEY
      ) {
        sync();
      }
    };
    window.addEventListener(START_CORNER_RULER_EVENT, sync);
    window.addEventListener(BROWSER_BACK_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(START_CORNER_RULER_EVENT, sync);
      window.removeEventListener(BROWSER_BACK_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  // The framing square's colour; without one of its own the field shows what the theme on the page gives it.
  const cornerRulerColor = useSyncExternalStore(subscribeToCornerRulerColor, getCornerRulerColor, () => "");
  const cornerRulerThemeColor = CORNER_RULER_THEME_COLOR[typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  const [query, setQuery] = useState("");
  const { bodyRef, counts, noHits, searching, setMarkedQuery } = useSettingsSearch(query);
  const showsSection = (section: WorkspaceSettingsSection) => searching || activeSection === section;
  const toolbarSize = useToolbarSize();
  const shapeColors = useShapeColors();
  // For the whole browser, not the design (Discussion #2450).
  const confirmTabClose = confirmTabCloseOn(useConfirmTabClose(), workspace.confirmTabClose);
  const viewCubePosition = useViewCubePosition();
  const viewBars = useViewBars();
  const [selectedShapeKind, setSelectedShapeKind] = useState<ShapeKind>(toolbarShapeAssets[0].kind);
  const lengthUnitLabel = lengthDisplayUnit(workspace).label;
  const [customHistoryDraft, setCustomHistoryDraft] = useState(() =>
    typeof workspace.historyLimit === "number" && !isHistoryLimitPreset(workspace.historyLimit)
      ? String(workspace.historyLimit)
      : String(HISTORY_CUSTOM_DEFAULT),
  );
  const historyLimitMode: (typeof HISTORY_LIMIT_OPTIONS)[number] = workspace.historyLimit === "unlimited" || isHistoryLimitPreset(workspace.historyLimit)
    ? workspace.historyLimit
    : "custom";
  const historyLimitIndex = HISTORY_LIMIT_OPTIONS.indexOf(historyLimitMode);
  const [customBooleanLimitDraft, setCustomBooleanLimitDraft] = useState(() => String(workspace.booleanTriangleLimit));
  // "Custom" stays chosen while the field is open, even when the typed value happens to equal a preset.
  const [booleanLimitCustomOpen, setBooleanLimitCustomOpen] = useState(() => booleanTriangleLimitPreset(workspace.booleanTriangleLimit) === null);
  const booleanLimitMode: BooleanTriangleLimitPreset | "custom" = booleanLimitCustomOpen ? "custom" : booleanTriangleLimitPreset(workspace.booleanTriangleLimit) ?? "custom";
  const formatSettingCount = (value: number) => value.toLocaleString(numberLocale());
  const scaleOptions = scaleOptionsForUnits(workspace.units);
  const scaleValue = normalizeScaleForUnits(workspace.units, workspace.scale);
  const gridColor = /^#[0-9a-f]{6}$/i.test(workspace.gridColor)
    ? workspace.gridColor
    : DEFAULT_WORKPLANE_WORKSPACE.gridColor;
  const hexOrDefault = (value: string, fallback: string) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  const backgroundColor = hexOrDefault(workspace.background, DEFAULT_WORKPLANE_WORKSPACE.background);
  const surfaceColor = hexOrDefault(workspace.surfaceColor, DEFAULT_WORKPLANE_WORKSPACE.surfaceColor);
  const edgeColor = hexOrDefault(workspace.edgeColor, DEFAULT_WORKPLANE_WORKSPACE.edgeColor);
  const sketchBackground = hexOrDefault(workspace.sketchBackground, DEFAULT_SKETCH_BACKGROUND);
  const sketchGridColor = hexOrDefault(workspace.sketchGridColor, DEFAULT_SKETCH_GRID_COLOR);
  const sketchPlateColor = hexOrDefault(workspace.sketchPlateColor, DEFAULT_SKETCH_PLATE_COLOR);
  // The sketch's darker lines: their own colour, or by default the grid colour they are drawn from.
  const sketchGridMajorColor = hexOrDefault(workspace.sketchGridMajorColor, sketchGridColor);
  const mainGridColor = hexOrDefault(workspace.gridColor, DEFAULT_WORKPLANE_WORKSPACE.gridColor);
  // The darker grid lines: their own colour, or by default the one the grid colour gives them (#143).
  const derivedGridMajorColor = workplaneGridPalette("light", gridColor).major.color;
  const gridMajorColor = /^#[0-9a-f]{6}$/i.test(workspace.gridMajorColor) ? workspace.gridMajorColor : derivedGridMajorColor;
  const selectedShapeAsset = toolbarShapeAssets.find((asset) => asset.kind === selectedShapeKind) ?? toolbarShapeAssets[0];
  const selectedShapeCustomization = workspace.shapeCustomizations[selectedShapeKind] ?? {};
  // A Gridfinity tray (#837) starts at a tray's size, as a new one is made, not at the bin's.
  const selectedShapeAppDefaults = selectedShapeKind === "gridfinity" && normalizeGridfinityType(selectedShapeCustomization.gridfinityType) === "tray" ? DEFAULT_GRIDFINITY_TRAY_SIZE
    // A slotted profile bar (Discussion #3039) is square: one side given is both; an omega starts as a DIN rail.
    : selectedShapeKind === "profileBar" ? profileBarStartSize({ ...printerPlayShapeStart("profileBar", printerPlay, selectedShapeCustomization), ...selectedShapeCustomization }) : shapeAssetDefaultDimensions(selectedShapeKind);
  const selectedShapeEffectiveDimensions = {
    width: selectedShapeCustomization.width ?? selectedShapeAppDefaults.width,
    depth: selectedShapeCustomization.depth ?? selectedShapeAppDefaults.depth,
    height: selectedShapeCustomization.height ?? selectedShapeAppDefaults.height,
  };
  // The own fonts come with the editor; opened from the start page this window reads them itself. One that arrives later joins the list.
  const [, setFontRound] = useState(0);
  useEffect(() => {
    const stop = onCustomFontsChanged(() => setFontRound((round) => round + 1));
    void import("@/lib/customFontStore").then(({ loadMissingCustomFonts }) => loadMissingCustomFonts()).catch(() => undefined);
    return stop;
  }, []);
  const selectedShapeSpecialFields = specialFieldsForShape(selectedShapeKind, selectedShapeEffectiveDimensions, selectedShapeCustomization, printerPlay);
  // The fields whose starting value comes from the fit test: their line says so instead of "App".
  const selectedShapePlayStart = printerPlayShapeStart(selectedShapeKind, printerPlay, selectedShapeCustomization) as Record<string, number | undefined>;
  // Breite und Tiefe eines Gewindes folgen dem Durchmesser; nur die Hoehe
  // laesst sich sinnvoll vorgeben. Ein Zylinder ist immer kreisrund, daher
  // nur ein Durchmesser- (= Breiten-)Feld statt Breite und Tiefe getrennt.
  // Ein gebogenes Rohr bekommt seinen Rahmen ganz aus Profil und Segmenten.
  // Ein Uebergang bekommt Breite und Tiefe aus seinen beiden Enden, nur die Hoehe ist frei.
  // A GT2 pulley's box follows from its teeth, belt width, flanges and hub; a bearing's from its outer diameter and width.
  const selectedShapeDimensionKeys: Array<"width" | "depth" | "height"> = selectedShapeKind === "bentTube" || selectedShapeKind === "pulley" || selectedShapeKind === "bearing" || selectedShapeKind === "egg" || selectedShapeKind === "braille" || selectedShapeKind === "shelfConnector" || selectedShapeKind === "pipeFitting"
    ? []
    : selectedShapeKind === "loft" || selectedShapeKind === "turningKnob"
    ? ["height"]
    : selectedShapeKind === "thread"
    ? ["height"]
    // A VESA plate's width and depth follow its pattern (the 75 and the 100 card start at 95 and 120 mm); a panel scale's follow its layout; only height is free.
    : selectedShapeKind === "vesaPlate" || selectedShapeKind === "panelScale"
    ? ["height"]
    : selectedShapeKind === "cylinder"
      ? ["width", "height"]
      : ["width", "depth", "height"];
  const selectedShapeCustomized = Object.keys(selectedShapeCustomization).length > 0;
  useEffect(() => {
    if (typeof workspace.historyLimit === "number" && !isHistoryLimitPreset(workspace.historyLimit)) {
      setCustomHistoryDraft(String(workspace.historyLimit));
    }
  }, [workspace.historyLimit]);
  const patchWorkspace = (patch: Partial<WorkspaceSettings>) => {
    setDefaultSaved(false);
    // These two hold for every design in this browser, so they are kept before the design takes them (#2902).
    storeViewHabits(patch);
    const next = { ...workspace, ...patch };
    onWorkspaceChange({ ...next, scale: normalizeScaleForUnits(next.units, next.scale) });
  };
  const patchShapeCustomization = (kind: ShapeKind, patch: Partial<ShapeCustomization>) => {
    const nextEntry = Object.fromEntries(
      Object.entries({ ...workspace.shapeCustomizations[kind], ...patch }).filter(([, value]) => value !== undefined),
    ) as ShapeCustomization;
    const nextCustomizations = { ...workspace.shapeCustomizations };
    if (Object.keys(nextEntry).length > 0) nextCustomizations[kind] = nextEntry;
    else delete nextCustomizations[kind];
    patchWorkspace({ shapeCustomizations: nextCustomizations });
  };
  const setShapeDefaultDimension = (key: "width" | "depth" | "height", mm: number | null) => {
    if (mm === null || !Number.isFinite(mm)) return;
    const nextValue = clamp(mm, MIN_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
    patchShapeCustomization(selectedShapeKind, key === "width" && selectedShapeKind === "cone"
      ? { width: nextValue, baseRadius: nextValue / 2 }
      : key === "width" && selectedShapeKind === "cylinder"
        ? { width: nextValue, depth: nextValue }
        : { [key]: nextValue });
  };
  /** Another clearance of a saved profile bar: the size saved for an insert follows it, as in the properties (Discussion #3039). */
  const savedBarClearance = (value: number): Partial<ShapeCustomization> => {
    const saved = selectedShapeCustomization;
    const { width, height } = selectedShapeEffectiveDimensions;
    const change = profileBarClearancePatch({ ...printerPlayShapeStart("profileBar", printerPlay, saved), ...saved, width, height }, value) as Partial<ShapeCustomization>;
    return Object.fromEntries(Object.entries(change).filter(([key]) => key === "profileBarClearance" || saved[key as keyof ShapeCustomization] !== undefined));
  };
  const setShapeSpecialLength = (field: Extract<ShapeSpecialField, { type: "number" }>, mm: number | null) => {
    if (mm === null) {
      patchShapeCustomization(selectedShapeKind, { ...(field.key === "profileBarClearance" ? savedBarClearance(field.defaultValue) : {}), [field.key]: undefined });
      return;
    }
    if (!Number.isFinite(mm)) return;
    const nextValue = clamp(mm, field.min, field.max);
    patchShapeCustomization(selectedShapeKind, field.key === "baseRadius" && selectedShapeKind === "cone"
      ? { baseRadius: nextValue, width: nextValue * 2, depth: nextValue * 2 }
      : field.key === "profileBarClearance" ? savedBarClearance(nextValue)
      : (field.key === "pipeFittingEndACentre" || field.key === "pipeFittingEndBCentre") && nextValue <= field.min + 1e-4
        ? { [field.key]: undefined }
        : { [field.key]: nextValue });
  };
  const setShapeSpecialNumber = (field: Extract<ShapeSpecialField, { type: "number" }>, rawValue: string) => {
    if (!rawValue.trim()) {
      patchShapeCustomization(selectedShapeKind, { [field.key]: undefined });
      return;
    }
    const parsed = parseMeasurementInput(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = clamp(parsed, field.min, field.max);
    const nextValue = selectedShapeKind === "egg" && field.key === "sides" ? normalizeEggSides(clamped) ?? clamped : field.step === 1 ? Math.round(clamped) : clamped;
    patchShapeCustomization(selectedShapeKind, { [field.key]: nextValue });
  };
  // The app's own colour is not stored, so the kind goes on following it (as with "Save as default").
  const setShapeDefaultColor = (rawColor: string) => {
    const nextColor = normalizeHexColor(rawColor);
    if (!nextColor) return;
    patchShapeCustomization(selectedShapeKind, {
      color: nextColor === normalizeHexColor(selectedShapeAsset.color) ? undefined : nextColor,
    });
  };
  const setShapeSpecialText = (field: Extract<ShapeSpecialField, { type: "text" }>, rawValue: string) => {
    const nextValue = rawValue.slice(0, field.maxLength);
    patchShapeCustomization(selectedShapeKind, { [field.key]: nextValue || undefined });
  };
  const setShapeLimit = (mm: number | null) => {
    if (mm === null) {
      patchShapeCustomization(selectedShapeKind, { maxDimension: undefined });
      return;
    }
    if (!Number.isFinite(mm)) return;
    patchShapeCustomization(selectedShapeKind, {
      maxDimension: clamp(mm, MIN_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION),
    });
  };
  const resetSelectedShapeCustomization = () => {
    const nextCustomizations = { ...workspace.shapeCustomizations };
    delete nextCustomizations[selectedShapeKind];
    patchWorkspace({ shapeCustomizations: nextCustomizations });
  };
  const setDimension = (key: "width" | "depth", mm: number | null) => {
    if (mm === null || !Number.isFinite(mm)) return;
    const next = clamp(mm, MIN_WORKSPACE_SIZE, MAX_WORKSPACE_SIZE);
    // A size typed by hand is no longer the chosen printer's plate.
    patchWorkspace({ [key]: next, sizePreset: "Custom", printer: "" } as Partial<WorkspaceSettings>);
  };
  const setPrinter = (id: string) => {
    const printer = printerPresetById(id);
    if (!printer) {
      patchWorkspace({ printer: "" });
      return;
    }
    patchWorkspace({ printer: printer.id, width: printer.width, depth: printer.depth, sizePreset: "Custom" });
  };
  const chosenPrinter = printerPresetById(workspace.printer);
  const setWorkspaceSizePreset = (sizePreset: string) => {
    const preset = WORKSPACE_SIZE_PRESETS.find((entry) => entry.label === sizePreset);
    if (!preset || sizePreset === "Custom") {
      patchWorkspace({ sizePreset: "Custom" });
      return;
    }
    patchWorkspace({ sizePreset, width: preset.width, depth: preset.depth, printer: "" });
  };
  // Back to the grid the app starts with, here and in the default saved with "Make default" (#503).
  const resetGrid = () => {
    const standard = standardGridSettings(workspace.units);
    patchWorkspace(standard);
    resetGridInSavedDefault();
  };
  const setGridBlockPreset = (gridBlockPreset: string) => {
    patchWorkspace({ gridBlockPreset, gridBlockSize: gridBlockSizeForPreset(gridBlockPreset, workspace.gridBlockSize) });
  };
  const setGridBlockSize = (mm: number | null) => {
    if (mm === null || !Number.isFinite(mm)) return;
    const next = clamp(mm, MIN_GRID_BLOCK_SIZE, MAX_GRID_BLOCK_SIZE);
    patchWorkspace({ gridBlockPreset: "Custom", gridBlockSize: next });
  };
  const setHistoryLimitMode = (mode: (typeof HISTORY_LIMIT_OPTIONS)[number]) => {
    if (mode === "custom") {
      const parsed = parseIntegerCountInput(customHistoryDraft);
      patchWorkspace({ historyLimit: Number.isFinite(parsed) ? Math.round(clamp(parsed, 1, 5000)) : HISTORY_CUSTOM_DEFAULT });
      return;
    }
    patchWorkspace({ historyLimit: mode });
  };
  const setBooleanLimitMode = (mode: BooleanTriangleLimitPreset | "custom") => {
    if (mode === "custom") {
      // The free field starts from the current value, so picking "Custom" changes nothing yet.
      setCustomBooleanLimitDraft(String(workspace.booleanTriangleLimit));
      setBooleanLimitCustomOpen(true);
      return;
    }
    setBooleanLimitCustomOpen(false);
    const preset = BOOLEAN_TRIANGLE_LIMIT_PRESETS.find((entry) => entry.id === mode);
    if (preset) patchWorkspace({ booleanTriangleLimit: preset.limit });
  };
  const setCustomBooleanLimit = (value: string) => {
    const parsed = parseIntegerCountInput(value);
    const next = Number.isFinite(parsed) ? Math.round(clamp(parsed, MIN_BOOLEAN_TRIANGLE_LIMIT, MAX_BOOLEAN_TRIANGLE_LIMIT)) : workspace.booleanTriangleLimit;
    setCustomBooleanLimitDraft(String(next));
    if (next !== workspace.booleanTriangleLimit) patchWorkspace({ booleanTriangleLimit: next });
  };
  // The window is moved by its title bar, like every other panel, and remembers where it stood.
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.settingsPosition", {
    floatingStyle: { position: "absolute", margin: 0 },
  });
  const setCustomHistoryLimit = (value: string) => {
    const parsed = parseIntegerCountInput(value);
    const next = Number.isFinite(parsed) ? Math.round(clamp(parsed, 1, 5000)) : HISTORY_CUSTOM_DEFAULT;
    setCustomHistoryDraft(String(next));
    if (next !== workspace.historyLimit) patchWorkspace({ historyLimit: next });
  };
  // Track inputs that were actually edited during focus so focusing and blurring untouched fields never rounds or mutates settings.
  const editedInputsRef = useRef(new WeakSet<HTMLInputElement>());
  const openedTextsRef = useRef(new WeakMap<HTMLInputElement, string>());
  const focusTracked = (input: HTMLInputElement, select = true) => {
    editedInputsRef.current.delete(input);
    openedTextsRef.current.set(input, input.value);
    if (select) selectWholeValue(input);
  };
  const markEdited = (input: HTMLInputElement) => {
    editedInputsRef.current.add(input);
  };
  const consumeEdited = (input: HTMLInputElement) => {
    // Filled in without an input event, the text itself tells.
    const edited = editedInputsRef.current.has(input) || input.value !== (openedTextsRef.current.get(input) ?? input.value);
    editedInputsRef.current.delete(input);
    return edited;
  };

  const dialogRef = useRef<HTMLDivElement>(null);
  useModalDialog(dialogRef, { onEscape: onClose, ownEscapeInside: true });

  // The window takes the focus when it opens, so its keys are its own from the first one on.
  useEffect(() => {
    movable.panelRef.current?.focus();
    // Once, when the window opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={dialogRef}
      className="workspace-modal"
      role="dialog"
      aria-modal="true"
      data-allow-spacemouse={forNewDesigns ? undefined : "true"}
      aria-label={forNewDesigns ? t("workspace.titleNewDesigns") : t("workspace.title")}
      // Editor and viewport both listen for keys on the window; while the settings are open no key works on the
      // design behind them, and Escape closes the settings (in the search field it empties the search first).
      onKeyDown={(event) => {
        // Saving stays with the editor.
        if (isSaveShortcut(event)) return;
        event.stopPropagation();
        // A theme or language list open over the settings takes this Escape first (window capture) and marks it.
        if (event.key === "Escape" && !event.nativeEvent.isComposing && !event.defaultPrevented && !escapeWasHandled(event.nativeEvent)) {
          event.preventDefault();
          event.nativeEvent.stopPropagation();
          markEscapeHandled(event.nativeEvent);
          onClose();
        }
      }}
    >
      <div
        ref={movable.panelRef}
        className={`workspace-modal-card ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className="workspace-modal-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong>{forNewDesigns ? t("workspace.titleNewDesigns") : t("workspace.title")}</strong>
          <div className="panel-header-actions">
            <ToolsCatalogueLink />
            <GuideHelpLink section={searching ? "settingsSearch" : SETTINGS_HELP_SECTION[activeSection]} />
            <button aria-label={t("workspace.close")} onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="workspace-modal-layout">
          <nav className="workspace-settings-nav" aria-label={t("workspace.sections")}>
            <div className="workspace-settings-search" role="search" data-help={t("workspace.search")}>
              <Search size={15} aria-hidden="true" />
              <input
                type="text"
                value={query}
                placeholder={t("workspace.search")}
                aria-label={t("workspace.search")}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  setMarkedQuery("");
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  event.stopPropagation();
                  if (query) setQuery("");
                  else onClose();
                }}
              />
              {query ? (
                <button
                  type="button"
                  aria-label={t("workspace.searchClear")}
                  title={t("workspace.searchClear")}
                  onClick={(event) => {
                    setQuery("");
                    event.currentTarget.parentElement?.querySelector("input")?.focus();
                  }}
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
            {SETTINGS_SECTIONS.map(({ id, label, icon: Icon }) => {
              const current = !searching && activeSection === id;
              const count = searching ? counts[id] ?? 0 : null;
              return (
                <button
                  key={id}
                  type="button"
                  className={`${current ? "active" : ""}${count === 0 ? " no-hits" : ""}`.trim()}
                  data-help={t(label)}
                  aria-current={current ? "page" : undefined}
                  onClick={() => {
                    // Leaving the search for a whole tab: what was found stays marked in it.
                    setMarkedQuery(count ? query : "");
                    setQuery("");
                    setActiveSection(id);
                  }}
                >
                  <Icon size={18} />
                  <span>{t(label)}</span>
                  {count ? <small className="workspace-settings-nav-count">{count}</small> : null}
                </button>
              );
            })}
          </nav>

          <div className="workspace-modal-content">
            <div className="workspace-modal-body" ref={bodyRef}>
              {searching && noHits ? <p className="workspace-search-empty" role="status">{t("workspace.searchEmpty")}</p> : null}
              {showsSection("appearance") ? (
                <section className="workspace-settings-section" data-settings-section="appearance">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.appearance")}</strong>
                    <span>{t("workspace.appearanceHint")}</span>
                  </div>
                  <SimpleModeSetting />
                  <WorkspaceToggle
                    label={t("workspace.fastMode")}
                    description={t("workspace.fastModeHint")}
                    checked={workspace.fastMode}
                    onChange={(fastMode) => patchWorkspace({ fastMode })}
                  />
                  <label className="workspace-select" data-help={t("workspace.theme")}>
                    <span {...settingHintProps(t("workspace.theme"), t("workspace.themeHint"))}>{t("workspace.theme")}</span>
                    <select
                      value={themePreference}
                      onChange={(event) => onThemePreferenceChange?.(event.currentTarget.value as AppThemePreference)}
                    >
                      {APP_THEME_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {t(THEME_LABEL_KEYS[option.value])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <WorkspaceToggle
                    label={t("workspace.shapeColors")}
                    description={t("workspace.shapeColorsHint")}
                    checked={shapeColors}
                    onChange={setShapeColors}
                  />
                  <label className="workspace-select view-cube-position-setting" data-help={t("workspace.viewCubePosition")}>
                    <span {...settingHintProps(t("workspace.viewCubePosition"), t("workspace.viewCubePositionHint"))}>{t("workspace.viewCubePosition")}</span>
                    <select
                      value={viewCubePosition}
                      onChange={(event) => setViewCubePosition(event.currentTarget.value as ViewCubePosition)}
                    >
                      {VIEW_CUBE_POSITION_OPTIONS.map((position) => (
                        <option key={position} value={position}>
                          {t(VIEW_CUBE_POSITION_LABEL_KEYS[position])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <ColorSettingControl
                    label={t("workspace.backgroundColor")}
                    color={backgroundColor}
                    defaultColor={DEFAULT_WORKPLANE_WORKSPACE.background}
                    presets={BACKGROUND_COLOR_PRESETS}
                    onChange={(background) => patchWorkspace({ background })}
                  />
                  <ColorSettingControl
                    label={t("workspace.surfaceColor")}
                    color={surfaceColor}
                    defaultColor={DEFAULT_WORKPLANE_WORKSPACE.surfaceColor}
                    presets={SURFACE_COLOR_PRESETS}
                    onChange={(nextSurface) => patchWorkspace({ surfaceColor: nextSurface })}
                  />
                  <label className="workspace-range" data-help={t("workspace.surfaceOpacityBelow")} title={t("workspace.surfaceOpacityBelowHint")}>
                    <span {...settingHintProps(t("workspace.surfaceOpacityBelow"), t("workspace.surfaceOpacityBelowHint"))}>{t("workspace.surfaceOpacityBelow")}: {workspace.surfaceOpacityBelow} %</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={workspace.surfaceOpacityBelow}
                      onChange={(event) => patchWorkspace({ surfaceOpacityBelow: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ surfaceOpacityBelow: DEFAULT_WORKPLANE_WORKSPACE.surfaceOpacityBelow })}
                    />
                    <small>
                      <span>{t("workspace.holeOpacityClear")}</span>
                      <span>{t("workspace.holeOpacitySolid")}</span>
                    </small>
                  </label>
                  <WorkspaceToggle
                    label={t("workspace.showAxes")}
                    description={t("workspace.showAxesHint")}
                    checked={workspace.showAxes}
                    onChange={(showAxes) => patchWorkspace({ showAxes })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.edgeLines")}
                    description={workspace.fastMode ? t("workspace.offInFastMode") : t("workspace.edgeLinesHint")}
                    checked={workspace.edgeLines && !workspace.fastMode}
                    disabled={workspace.fastMode}
                    onChange={(edgeLines) => patchWorkspace({ edgeLines })}
                  />
                  <ColorSettingControl
                    label={t("workspace.edgeColor")}
                    color={edgeColor}
                    defaultColor={DEFAULT_WORKPLANE_WORKSPACE.edgeColor}
                    presets={EDGE_COLOR_PRESETS}
                    disabled={!workspace.edgeLines || workspace.fastMode}
                    onChange={(nextEdgeColor) => patchWorkspace({ edgeColor: nextEdgeColor })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.strongHoles")}
                    description={t("workspace.strongHolesHint")}
                    checked={workspace.strongHoles}
                    onChange={(strongHoles) => patchWorkspace({ strongHoles })}
                  />
                  <label className="workspace-range" data-help={t("workspace.holeOpacity")} title={t("workspace.holeOpacityHint")}>
                    <span {...settingHintProps(t("workspace.holeOpacity"), t("workspace.holeOpacityHint"))}>
                      {t("workspace.holeOpacity")}: {effectiveHoleOpacity(workspace)} %
                      {workspace.holeOpacity ? "" : ` (${t("workspace.holeOpacityAuto")})`}
                    </span>
                    <input
                      type="range"
                      min={HOLE_OPACITY_MIN}
                      max={HOLE_OPACITY_MAX}
                      value={effectiveHoleOpacity(workspace)}
                      onChange={(event) => patchWorkspace({ holeOpacity: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ holeOpacity: DEFAULT_WORKPLANE_WORKSPACE.holeOpacity })}
                    />
                    <small>
                      <span>{t("workspace.holeOpacityClear")}</span>
                      <span>{t("workspace.holeOpacitySolid")}</span>
                    </small>
                  </label>
                  <label className="workspace-select" data-help={t("workspace.holeColor")}>
                    <span {...settingHintProps(t("workspace.holeColor"), t("workspace.holeColorHint"))}>{t("workspace.holeColor")}</span>
                    <select
                      value={workspace.holeColorMode}
                      onChange={(event) => patchWorkspace({ holeColorMode: normalizeHoleColorMode(event.currentTarget.value) })}
                    >
                      <option value="grey">{t("workspace.holeColorGrey")}</option>
                      <option value="body">{t("workspace.holeColorBody")}</option>
                      <option value="custom">{t("workspace.holeColorCustom")}</option>
                    </select>
                    <small>{t("workspace.holeColorHint")}</small>
                  </label>
                  <ColorSettingControl
                    label={t("workspace.holeColorOwn")}
                    color={hexOrDefault(workspace.holeColor, DEFAULT_HOLE_COLOR)}
                    defaultColor={DEFAULT_HOLE_COLOR}
                    presets={HOLE_COLOR_PRESETS}
                    disabled={workspace.holeColorMode !== "custom"}
                    onChange={(holeColor) => patchWorkspace({ holeColor })}
                  />
                  <label className="workspace-select" data-help={t("workspace.flushFaces")}>
                    <span {...settingHintProps(t("workspace.flushFaces"), t("workspace.flushFacesHint"))}>{t("workspace.flushFaces")}</span>
                    <select
                      value={workspace.flushFaces}
                      onChange={(event) => patchWorkspace({ flushFaces: normalizeFlushFaces(event.currentTarget.value, undefined, undefined, DEFAULT_WORKPLANE_WORKSPACE.flushFaces) })}
                    >
                      <option value="calm">{t("workspace.flushFacesCalm")}</option>
                      <option value="flicker">{t("workspace.flushFacesFlicker")}</option>
                      <option value="hatch">{t("workspace.flushFacesHatch")}</option>
                    </select>
                    <small>{t("workspace.flushFacesHint")}</small>
                  </label>
                  <ColorSettingControl
                    label={t("workspace.sketchBackground")}
                    color={sketchBackground}
                    defaultColor={DEFAULT_SKETCH_BACKGROUND}
                    presets={SKETCH_BACKGROUND_PRESETS}
                    onChange={(nextBackground) => patchWorkspace({ sketchBackground: nextBackground })}
                  />
                  <ColorSettingControl
                    label={t("workspace.sketchPlateColor")}
                    color={sketchPlateColor}
                    defaultColor={DEFAULT_SKETCH_PLATE_COLOR}
                    presets={SKETCH_BACKGROUND_PRESETS}
                    onChange={(nextPlate) => patchWorkspace({ sketchPlateColor: nextPlate })}
                  />
                  <ColorSettingControl
                    label={t("workspace.sketchGridColor")}
                    color={sketchGridColor}
                    defaultColor={DEFAULT_SKETCH_GRID_COLOR}
                    presets={SKETCH_GRID_PRESETS}
                    onChange={(nextGrid) => patchWorkspace({ sketchGridColor: nextGrid })}
                  />
                  <ColorSettingControl
                    label={t("workspace.sketchGridMajorColor")}
                    color={sketchGridMajorColor}
                    defaultColor={sketchGridColor}
                    presets={SKETCH_GRID_PRESETS}
                    onChange={(nextColor) => patchWorkspace({ sketchGridMajorColor: nextColor.toLowerCase() === sketchGridColor.toLowerCase() ? "" : nextColor })}
                  />
                  <div className="property-defaults-actions">
                    <button
                      type="button"
                      title={t("workspace.sketchMatchHint")}
                      disabled={sketchBackground === backgroundColor && sketchGridColor === mainGridColor && sketchPlateColor === surfaceColor && workspace.sketchGridMajorColor === workspace.gridMajorColor}
                      onClick={() => patchWorkspace({ sketchBackground: backgroundColor, sketchGridColor: mainGridColor, sketchPlateColor: surfaceColor, sketchGridMajorColor: workspace.gridMajorColor })}
                    >
                      {t("workspace.sketchMatch")}
                    </button>
                  </div>
                  <hr className="workspace-divider" />
                  <WorkspaceToggle
                    label={t("workspace.showMoveDimensions")}
                    hint={t("workspace.showMoveDimensionsHint")}
                    checked={moveDimensionsEnabled}
                    onChange={onMoveDimensionsEnabledChange}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showOriginDimensions")}
                    hint={t("workspace.showOriginDimensionsHint")}
                    checked={originDimensionsEnabled}
                    onChange={onOriginDimensionsEnabledChange}
                  />
                  <WorkspaceToggle
                    label={t("workspace.dimensionsAlwaysVisible")}
                    hint={t("workspace.dimensionsAlwaysVisibleHint")}
                    checked={workspace.dimensionsAlwaysVisible}
                    onChange={(dimensionsAlwaysVisible) => patchWorkspace({ dimensionsAlwaysVisible })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.dimensionAxisColors")}
                    description={t("workspace.dimensionAxisColorsHint")}
                    checked={workspace.dimensionAxisColors}
                    onChange={(dimensionAxisColors) => patchWorkspace({ dimensionAxisColors })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showRotationAngles")}
                    hint={t("workspace.showRotationAnglesHint")}
                    checked={workspace.showRotationAngles}
                    onChange={(showRotationAngles) => patchWorkspace({ showRotationAngles })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.rotationArrowsOnPlate")}
                    description={t("workspace.rotationArrowsOnPlateHint")}
                    checked={workspace.rotationArrowsOnPlate}
                    onChange={(rotationArrowsOnPlate) => patchWorkspace({ rotationArrowsOnPlate })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showSlideArrows")}
                    description={t("workspace.showSlideArrowsHint")}
                    checked={workspace.showSlideArrows}
                    onChange={(showSlideArrows) => patchWorkspace({ showSlideArrows })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showHoverHints")}
                    description={t("workspace.showHoverHintsHint")}
                    checked={workspace.showHoverHints}
                    onChange={(showHoverHints) => patchWorkspace({ showHoverHints })}
                  />
                  {workspace.showHoverHints ? null : (
                    <WorkspaceToggle
                      label={t("workspace.hoverHintsOffOnWorkplaneOnly")}
                      description={t("workspace.hoverHintsOffOnWorkplaneOnlyHint")}
                      checked={workspace.hoverHintsOffOnWorkplaneOnly}
                      onChange={(hoverHintsOffOnWorkplaneOnly) => patchWorkspace({ hoverHintsOffOnWorkplaneOnly })}
                    />
                  )}
                  {workspace.showHoverHints || workspace.hoverHintsOffOnWorkplaneOnly ? (
                    <WorkspaceToggle
                      label={t("workspace.showToolCards")}
                      description={t("workspace.showToolCardsHint")}
                      checked={workspace.showToolCards}
                      onChange={(showToolCards) => patchWorkspace({ showToolCards })}
                    />
                  ) : null}
                  <WorkspaceToggle
                    label={t("workspace.startInPerspective")}
                    hint={t("workspace.startInPerspectiveHint")}
                    checked={startInPerspective}
                    onChange={onStartInPerspectiveChange}
                  />
                  <WorkspaceToggle
                    label={t("workspace.startWithScrollbars")}
                    hint={t("workspace.startWithScrollbarsHint")}
                    checked={workspace.startWithScrollbars}
                    onChange={(startWithScrollbars) => patchWorkspace({ startWithScrollbars })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showViewBar")}
                    description={t("workspace.showViewBarHint")}
                    checked={viewBars.viewBar}
                    onChange={(viewBar) => writeViewBars({ ...viewBars, viewBar })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.measureBar")}
                    description={t("workspace.measureBarHint")}
                    checked={viewBars.measureBar}
                    onChange={(measureBar) => writeViewBars({ ...viewBars, measureBar })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.viewBarOpensOnHover")}
                    description={t("workspace.viewBarOpensOnHoverHint")}
                    checked={workspace.viewBarOpensOnHover}
                    onChange={(viewBarOpensOnHover) => patchWorkspace({ viewBarOpensOnHover })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.memoryBar")}
                    description={t("workspace.memoryBarHint")}
                    checked={viewBars.memoryBar}
                    onChange={(memoryBar) => writeViewBars({ ...viewBars, memoryBar })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showStepNotices")}
                    description={t("workspace.showStepNoticesHint")}
                    checked={workspace.showStepNotices}
                    onChange={(showStepNotices) => patchWorkspace({ showStepNotices })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.viewCubeKeepsTurn")}
                    description={t("workspace.viewCubeKeepsTurnHint")}
                    checked={workspace.viewCubeKeepsTurn}
                    onChange={(viewCubeKeepsTurn) => patchWorkspace({ viewCubeKeepsTurn })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.viewCubeLocksSideView")}
                    description={t("workspace.viewCubeLocksSideViewHint")}
                    checked={workspace.viewCubeSideLock}
                    onChange={(viewCubeSideLock) => patchWorkspace({ viewCubeSideLock })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.viewCentredOnOpenArea")}
                    description={t("workspace.viewCentredOnOpenAreaHint")}
                    checked={workspace.viewCentredOnOpenArea}
                    onChange={(viewCentredOnOpenArea) => patchWorkspace({ viewCentredOnOpenArea })}
                  />
                  <div className="workspace-reset-row" data-help={t("workspace.startView")}>
                    <span {...settingHintProps(t("workspace.startView"), t("workspace.startViewHint"))}>{t("workspace.startView")}</span>
                    <div className="property-defaults-actions">
                      {onSaveStartView ? (
                        <button type="button" title={t("workspace.startViewHint")} onClick={onSaveStartView}>
                          {t("workspace.startViewUseCurrent")}
                        </button>
                      ) : null}
                      <button type="button" disabled={!hasStartView} onClick={onResetStartView}>
                        <RotateCcw size={14} />
                        <span>{t("workspace.startViewStandard")}</span>
                      </button>
                    </div>
                  </div>
                  <WorkspaceToggle
                    label={t("workspace.showShadows")}
                    description={workspace.fastMode ? t("workspace.offInFastMode") : undefined}
                    hint={workspace.fastMode ? t("workspace.offInFastMode") : t("workspace.showShadowsHint")}
                    checked={workspace.showShadows && !workspace.fastMode}
                    disabled={workspace.fastMode}
                    onChange={(showShadows) => patchWorkspace({ showShadows })}
                  />
                  <label className="workspace-range" data-help={t("workspace.shadowStrength")}>
                    <span {...settingHintProps(t("workspace.shadowStrength"), t("workspace.shadowStrengthHint"))}>{t("workspace.shadowStrength")}: {workspace.shadowStrength} %</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={workspace.shadowStrength}
                      disabled={!workspace.showShadows || workspace.fastMode}
                      onChange={(event) => patchWorkspace({ shadowStrength: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ shadowStrength: DEFAULT_WORKPLANE_WORKSPACE.shadowStrength })}
                    />
                  </label>
                  <label className="workspace-range" data-help={t("workspace.shadowSoftness")}>
                    <span {...settingHintProps(t("workspace.shadowSoftness"), t("workspace.shadowSoftnessHint"))}>{t("workspace.shadowSoftness")}: {workspace.shadowSoftness} %</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={workspace.shadowSoftness}
                      disabled={!workspace.showShadows || workspace.fastMode}
                      onChange={(event) => patchWorkspace({ shadowSoftness: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ shadowSoftness: DEFAULT_WORKPLANE_WORKSPACE.shadowSoftness })}
                    />
                    <small>
                      <span>{t("workspace.shadowCrisp")}</span>
                      <span>{t("workspace.shadowSoft")}</span>
                    </small>
                  </label>
                  <label className="workspace-range" data-help={t("workspace.lightAzimuth")}>
                    <span {...settingHintProps(t("workspace.lightAzimuth"), t("workspace.lightAzimuthHint"))}>{t("workspace.lightAzimuth")}: {workspace.lightAzimuth}°</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={5}
                      value={workspace.lightAzimuth}
                      onChange={(event) => patchWorkspace({ lightAzimuth: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ lightAzimuth: DEFAULT_WORKPLANE_WORKSPACE.lightAzimuth })}
                    />
                    <small>
                      <span>{t("workspace.lightFromLeft")}</span>
                      <span>{t("workspace.lightFromFront")}</span>
                      <span>{t("workspace.lightFromRight")}</span>
                    </small>
                  </label>
                  <label className="workspace-range" data-help={t("workspace.lightElevation")}>
                    <span {...settingHintProps(t("workspace.lightElevation"), t("workspace.lightElevationHint"))}>{t("workspace.lightElevation")}: {workspace.lightElevation}°</span>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      step={5}
                      value={workspace.lightElevation}
                      onChange={(event) => patchWorkspace({ lightElevation: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ lightElevation: DEFAULT_WORKPLANE_WORKSPACE.lightElevation })}
                    />
                    <small>
                      <span>{t("workspace.lightLow")}</span>
                      <span>{t("workspace.lightAbove")}</span>
                    </small>
                  </label>
                  <WorkspaceToggle
                    label={t("workspace.softLighting")}
                    description={t("workspace.softLightingHint")}
                    checked={workspace.softLighting}
                    onChange={(softLighting) => patchWorkspace({ softLighting })}
                  />
                  <label className="workspace-range" data-help={t("workspace.shadeContrast")}>
                    <span {...settingHintProps(t("workspace.shadeContrast"), t("workspace.shadeContrastHint"))}>{t("workspace.shadeContrast")}: {workspace.shadeContrast}</span>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={5}
                      value={workspace.shadeContrast}
                      onChange={(event) => patchWorkspace({ shadeContrast: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ shadeContrast: DEFAULT_WORKPLANE_WORKSPACE.shadeContrast })}
                    />
                    <small>
                      <span>{t("workspace.shadeSoft")}</span>
                      <span>{t("workspace.shadePunchy")}</span>
                    </small>
                  </label>
                  <div className="property-defaults-actions">
                    <button
                      type="button"
                      disabled={(["shadowStrength", "shadowSoftness", "shadeContrast", "lightAzimuth", "lightElevation", "softLighting"] as const).every((key) => workspace[key] === DEFAULT_WORKPLANE_WORKSPACE[key])}
                      onClick={() => patchWorkspace({
                        shadowStrength: DEFAULT_WORKPLANE_WORKSPACE.shadowStrength,
                        shadowSoftness: DEFAULT_WORKPLANE_WORKSPACE.shadowSoftness,
                        shadeContrast: DEFAULT_WORKPLANE_WORKSPACE.shadeContrast,
                        lightAzimuth: DEFAULT_WORKPLANE_WORKSPACE.lightAzimuth,
                        lightElevation: DEFAULT_WORKPLANE_WORKSPACE.lightElevation,
                        softLighting: DEFAULT_WORKPLANE_WORKSPACE.softLighting,
                      })}
                    >
                      {t("workspace.lightReset")}
                    </button>
                    <button
                      type="button"
                      title={t("workspace.classicLookHint")}
                      onClick={() => patchWorkspace(classicLookPatch(workspace))}
                    >
                      {t("workspace.classicLook")}
                    </button>
                  </div>
                  <label className="workspace-range" data-help={t("workspace.overhangAngle", { angle: "{angle}" })}>
                    <span {...settingHintProps(t("workspace.overhangAngle", { angle: workspace.overhangAngle }), t("workspace.overhangAngleHint"))}>{t("workspace.overhangAngle", { angle: workspace.overhangAngle })}</span>
                    <input
                      type="range"
                      min={MIN_OVERHANG_ANGLE}
                      max={MAX_OVERHANG_ANGLE}
                      step={5}
                      value={workspace.overhangAngle}
                      onChange={(event) => patchWorkspace({ overhangAngle: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ overhangAngle: DEFAULT_WORKPLANE_WORKSPACE.overhangAngle })}
                    />
                    <small>
                      <span>{t("workspace.overhangStrict")}</span>
                      <span>{t("workspace.overhangLoose")}</span>
                    </small>
                  </label>
                  <label className="workspace-select" data-help={t("workspace.booleanTriangleLimit")}>
                    <span {...settingHintProps(t("workspace.booleanTriangleLimit"), t("workspace.booleanTriangleLimitNote"))}>{t("workspace.booleanTriangleLimit")}</span>
                    <select
                      value={booleanLimitMode}
                      onChange={(event) => setBooleanLimitMode(event.currentTarget.value as BooleanTriangleLimitPreset | "custom")}
                    >
                      {BOOLEAN_TRIANGLE_LIMIT_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {t(BOOLEAN_LIMIT_PRESET_LABEL_KEYS[preset.id], { count: formatSettingCount(preset.limit) })}
                        </option>
                      ))}
                      <option value="custom">{t("workspace.custom")}</option>
                    </select>
                  </label>
                  {booleanLimitMode === "custom" ? (
                    <label className="workspace-history-custom">
                      <span {...settingHintProps(t("workspace.booleanTriangleLimitCustom"), t("workspace.booleanTriangleLimitNote"))}>{t("workspace.booleanTriangleLimitCustom")}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        data-wheel-step={BOOLEAN_TRIANGLE_LIMIT_STEP}
                        data-wheel-min={MIN_BOOLEAN_TRIANGLE_LIMIT}
                        data-wheel-max={MAX_BOOLEAN_TRIANGLE_LIMIT}
                        value={customBooleanLimitDraft}
                        onFocus={(event) => focusTracked(event.currentTarget)}
                        onChange={(event) => {
                          markEdited(event.currentTarget);
                          setCustomBooleanLimitDraft(event.currentTarget.value);
                        }}
                        onBlur={(event) => {
                          if (consumeEdited(event.currentTarget)) setCustomBooleanLimit(event.currentTarget.value);
                        }}
                        onKeyDown={(event) => {
                          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                          stepCountOnArrow(event, BOOLEAN_TRIANGLE_LIMIT_STEP, MIN_BOOLEAN_TRIANGLE_LIMIT, MAX_BOOLEAN_TRIANGLE_LIMIT, (text) => {
                            markEdited(event.currentTarget);
                            setCustomBooleanLimitDraft(text);
                          });
                          if (event.key === "Enter") event.currentTarget.blur();
                        }}
                      />
                    </label>
                  ) : null}
                  <p className="workspace-history-note">{t("workspace.booleanTriangleLimitNote")}</p>
                </section>
              ) : null}

              {showsSection("controls") ? (
                <section className="workspace-settings-section" data-settings-section="controls">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.controls")}</strong>
                    <span>{t("workspace.controlsHint")}</span>
                  </div>
                  <WorkspaceToggle
                    label={t("workspace.selectBeforeMoving")}
                    hint={t("workspace.selectBeforeMovingHint")}
                    checked={workspace.selectBeforeMove}
                    onChange={(selectBeforeMove) => patchWorkspace({ selectBeforeMove })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.frameByDirection")}
                    description={t("workspace.frameByDirectionHint")}
                    checked={workspace.frameByDirection}
                    onChange={(frameByDirection) => patchWorkspace({ frameByDirection })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.pasteCentered")}
                    description={t("workspace.pasteCenteredHint")}
                    checked={workspace.pasteCentered}
                    onChange={(pasteCentered) => patchWorkspace({ pasteCentered })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.moveAlongShapeAxes")}
                    description={t("workspace.moveAlongShapeAxesHint")}
                    checked={workspace.moveAlongShapeAxes}
                    onChange={(moveAlongShapeAxes) => patchWorkspace({ moveAlongShapeAxes })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showShapeWorkplaneWhileMoving")}
                    description={t("workspace.showShapeWorkplaneWhileMovingHint")}
                    checked={workspace.showShapeWorkplaneWhileMoving}
                    onChange={(showShapeWorkplaneWhileMoving) => patchWorkspace({ showShapeWorkplaneWhileMoving })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.doubleClickOpensSketch")}
                    hint={t("workspace.doubleClickOpensSketchHint")}
                    checked={workspace.doubleClickOpensSketch}
                    onChange={(doubleClickOpensSketch) => patchWorkspace({ doubleClickOpensSketch })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.doubleClickOpensGroup")}
                    hint={t("workspace.doubleClickOpensGroupHint")}
                    checked={workspace.doubleClickOpensGroup}
                    onChange={(doubleClickOpensGroup) => patchWorkspace({ doubleClickOpensGroup })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.doubleClickCentersView")}
                    hint={t("workspace.doubleClickCentersViewHint")}
                    checked={workspace.doubleClickCentersView}
                    onChange={(doubleClickCentersView) => patchWorkspace({ doubleClickCentersView })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.objectSnap")}
                    hint={t("workspace.objectSnapHint")}
                    checked={workspace.objectSnap}
                    onChange={(objectSnap) => patchWorkspace({ objectSnap })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.snapHighlight")}
                    hint={t("workspace.snapHighlightHint")}
                    checked={workspace.snapHighlight}
                    disabled={!workspace.objectSnap}
                    onChange={(snapHighlight) => patchWorkspace({ snapHighlight })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.cruise")}
                    hint={t("workspace.cruiseHint")}
                    checked={workspace.clickToPlaceShapes}
                    onChange={(clickToPlaceShapes) => patchWorkspace({ clickToPlaceShapes })}
                  />
                  <label className="workspace-range" data-help={t("workspace.zoomSpeed")}>
                    <span {...settingHintProps(t("workspace.zoomSpeed"), t("workspace.zoomSpeedHint"))}>{t("workspace.zoomSpeed")}</span>
                    <input
                      type="range"
                      min={1}
                      max={ZOOM_SPEED_SLIDER_MAX}
                      value={workspace.zoomSpeed}
                      onChange={(event) => patchWorkspace({ zoomSpeed: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ zoomSpeed: DEFAULT_WORKPLANE_WORKSPACE.zoomSpeed })}
                    />
                    <small>
                      <span>{t("workspace.slow")}</span>
                      <span>{t("workspace.fast")}</span>
                    </small>
                  </label>
                  <label className="workspace-range" data-help={t("workspace.panSpeed")} title={t("workspace.panSpeedHint")}>
                    <span {...settingHintProps(t("workspace.panSpeed"), t("workspace.panSpeedHint"))}>{t("workspace.panSpeed")}</span>
                    <input
                      type="range"
                      min={1}
                      max={PAN_SPEED_SLIDER_MAX}
                      value={workspace.panSpeed}
                      onChange={(event) => patchWorkspace({ panSpeed: Number(event.currentTarget.value) })}
                      onDoubleClick={() => patchWorkspace({ panSpeed: DEFAULT_WORKPLANE_WORKSPACE.panSpeed })}
                    />
                    <small>
                      <span>{t("workspace.slow")}</span>
                      <span>{t("workspace.fast")}</span>
                    </small>
                  </label>
                  <label className="workspace-select" data-help={t("workspace.mouseScheme")}>
                    <span {...settingHintProps(t("workspace.mouseScheme"), t(MOUSE_SCHEME_HINTS[workspace.mouseScheme] ?? MOUSE_SCHEME_HINTS.layerling))}>{t("workspace.mouseScheme")}</span>
                    <select
                      value={workspace.mouseScheme}
                      onChange={(event) => patchWorkspace({ mouseScheme: normalizeMouseScheme(event.currentTarget.value, "layerling") })}
                    >
                      <option value="layerling">{t("workspace.mouseSchemeLayerling")}</option>
                      <option value="fusion">{t("workspace.mouseSchemeFusion")}</option>
                      <option value="solidworks">{t("workspace.mouseSchemeSolidWorks")}</option>
                      <option value="slicer">{t("workspace.mouseSchemeSlicer")}</option>
                    </select>
                    <small>{t(MOUSE_SCHEME_HINTS[workspace.mouseScheme] ?? MOUSE_SCHEME_HINTS.layerling)}</small>
                  </label>
                  <SpaceMouseSetting startPage={forNewDesigns} />
                  <WorkspaceToggle
                    label={t("workspace.cameraInertia")}
                    description={workspace.fastMode ? t("workspace.offInFastMode") : t("workspace.cameraInertiaHint")}
                    checked={workspace.cameraInertia && !workspace.fastMode}
                    disabled={workspace.fastMode}
                    onChange={(cameraInertia) => patchWorkspace({ cameraInertia })}
                  />
                </section>
              ) : null}

              {showsSection("output") ? (
                <section className="workspace-settings-section" data-settings-section="output">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.output")}</strong>
                    <span>{t("workspace.outputHint")}</span>
                  </div>
                  <WorkspaceToggle
                    label={t("workspace.stlAsDownload")}
                    description={t("workspace.stlAsDownloadHint")}
                    checked={workspace.stlAsDownload}
                    onChange={(stlAsDownload) => patchWorkspace({ stlAsDownload })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.lylAsDownload")}
                    description={t("workspace.lylAsDownloadHint")}
                    checked={workspace.lylAsDownload}
                    onChange={(lylAsDownload) => patchWorkspace({ lylAsDownload })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.confirmTabClose")}
                    description={t("workspace.confirmTabCloseHint")}
                    checked={confirmTabClose}
                    onChange={setConfirmTabClose}
                  />
                </section>
              ) : null}

              {showsSection("ribbon") ? (
                <section className="workspace-settings-section" data-settings-section="ribbon">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.ribbon")}</strong>
                    <span>{t("workspace.ribbonHint")}</span>
                  </div>
                  <label className="workspace-select" data-help={t("workspace.toolbarSize")}>
                    <span {...settingHintProps(t("workspace.toolbarSize"), t("workspace.toolbarSizeHint"))}>{t("workspace.toolbarSize")}</span>
                    <select
                      value={toolbarSize}
                      onChange={(event) => setToolbarSize(event.currentTarget.value as ToolbarSize)}
                    >
                      {TOOLBAR_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>
                          {t(TOOLBAR_SIZE_LABEL_KEYS[size])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <RibbonButtonsSetting />
                  <ViewBarButtonsSetting />
                </section>
              ) : null}
              {showsSection("measurement") ? (
                <section className="workspace-settings-section" data-settings-section="measurement">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.measurement")}</strong>
                    <span>{t("workspace.measurementHint")}</span>
                  </div>
                  <WorkspaceSelect
                    label={t("workspace.units")}
                    hint={t("workspace.unitsHint")}
                    value={workspace.units}
                    options={WORKSPACE_UNIT_OPTIONS}
                    optionLabel={measurementOptionLabel}
                    onChange={(units) => {
                      patchWorkspace(workspaceForUnits(workspace, units));
                      const nextSnap = snapGridForUnits(units, snap);
                      if (nextSnap !== snap) onSnapChange(nextSnap);
                    }}
                  />
                  {workspace.units === "Imperial" ? (
                    <WorkspaceSelect
                      label={t("workspace.inchFormat")}
                      hint={t("workspace.inchFormatHint")}
                      value={workspace.inchFormat}
                      options={["fraction", "decimal"]}
                      optionLabel={(value) => t(value === "decimal" ? "workspace.inchFormatDecimal" : "workspace.inchFormatFraction")}
                      onChange={(inchFormat) => patchWorkspace({ inchFormat: inchFormat === "decimal" ? "decimal" : "fraction" })}
                    />
                  ) : null}
                  <WorkspaceSelect
                    label={t("workspace.scale")}
                    hint={t("workspace.scaleHint")}
                    value={scaleValue}
                    options={scaleOptions}
                    optionLabel={measurementOptionLabel}
                    onChange={(scale) => patchWorkspace({ scale })}
                  />
                  <WorkspaceSelect
                    label={t("workspace.accuracy")}
                    hint={t("workspace.accuracyHint")}
                    value={`0.${"0".repeat(workspace.accuracy)}`}
                    options={["0.0", "0.00", "0.000"]}
                    onChange={(accuracy) => patchWorkspace({ accuracy: accuracy.slice(2).length as WorkspaceSettings["accuracy"] })}
                  />
                  <WorkspaceSelect
                    label={t("workspace.snapGrid")}
                    hint={t("workspace.snapGridHint")}
                    value={snap}
                    options={snapGridOptions(workspace.units, workspace.customSnapGrids)}
                    optionLabel={(option) => snapGridOptionLabel(option, workspace)}
                    onChange={(next) => {
                      setDefaultSaved(false);
                      onSnapChange(next as GridSize);
                    }}
                  />
                  <CustomSnapGridList
                    grids={workspace.customSnapGrids}
                    workspace={workspace}
                    onChange={(customSnapGrids, resized) => {
                      patchWorkspace({ customSnapGrids });
                      // The step in use follows its measure: resized with it, back to the usual step when it goes.
                      const current = parseCustomSnapGrid(snap);
                      if (!current) return;
                      const owner = customSnapGrids.find((grid) => grid.size === (resized && resized.from === current.size ? resized.to : current.size));
                      // Only the whole measure is offered now: a half or quarter in use goes to the whole.
                      if (owner && !customSnapGridDivisors(owner).includes(current.divisor)) onSnapChange(customSnapGridSize(owner.size, 1));
                      else if (resized && resized.from === current.size) onSnapChange(customSnapGridSize(resized.to, current.divisor));
                      else if (!customSnapGrids.some((grid) => grid.size === current.size)) onSnapChange(workspace.units === "Imperial" ? "1/8 in" : DEFAULT_SNAP_GRID);
                    }}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showFieldStepButtons")}
                    description={t(simple ? "workspace.showFieldStepButtonsSimpleHint" : "workspace.showFieldStepButtonsHint")}
                    checked={simple || workspace.showFieldStepButtons}
                    disabled={simple}
                    onChange={(showFieldStepButtons) => patchWorkspace({ showFieldStepButtons })}
                  />
                  <WheelStepField
                    id="workspace-wheel-field-step"
                    label={t("workspace.wheelFieldStep")}
                    description={t("workspace.wheelFieldStepHint")}
                    value={workspace.wheelFieldStep}
                    unitLabel={lengthDisplayUnit(workspace).label}
                    perUnit={lengthDisplayUnit(workspace).millimetersPerUnit}
                    parseWorkspace={workspace}
                    allowAuto
                    onChange={(wheelFieldStep) => patchWorkspace({ wheelFieldStep })}
                  />
                  <WheelStepField
                    id="workspace-wheel-drag-step"
                    label={t("workspace.wheelDragStep")}
                    description={t("workspace.wheelDragStepHint")}
                    value={workspace.wheelDragStep}
                    unitLabel={lengthDisplayUnit(workspace).label}
                    perUnit={lengthDisplayUnit(workspace).millimetersPerUnit}
                    parseWorkspace={workspace}
                    onChange={(wheelDragStep) => patchWorkspace({ wheelDragStep })}
                  />
                  <WheelStepField
                    id="workspace-wheel-turn-step"
                    label={t("workspace.wheelTurnStep")}
                    description={t("workspace.wheelTurnStepHint")}
                    value={workspace.wheelTurnStep}
                    unitLabel="°"
                    perUnit={1}
                    onChange={(wheelTurnStep) => patchWorkspace({ wheelTurnStep })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.browserBackLeaves")}
                    description={t("workspace.browserBackLeavesHint")}
                    checked={browserBackLeaves}
                    onChange={(on) => {
                      setBrowserBackLeaves(on);
                      writeBrowserBackLeaves(on);
                    }}
                  />
                  <ColorSettingControl
                    label={t("workspace.cornerRulerColor")}
                    hint={t("workspace.cornerRulerColorHint")}
                    color={cornerRulerColor || cornerRulerThemeColor}
                    defaultColor={cornerRulerThemeColor}
                    presets={[cornerRulerThemeColor, ...CORNER_RULER_COLOR_PRESETS]}
                    onChange={(color) => setCornerRulerColor(color.toLowerCase() === cornerRulerThemeColor ? "" : color)}
                  />
                  <WorkspaceToggle
                    label={t("workspace.startWithCornerRuler")}
                    description={t("workspace.startWithCornerRulerHint")}
                    checked={startWithCornerRuler}
                    onChange={(on) => {
                      setStartWithCornerRuler(on);
                      writeStartWithCornerRuler(on);
                    }}
                  />
                  {startWithCornerRuler ? (
                    <label className="workspace-select" data-help={t("workspace.startCornerRulerPlace")}>
                      <span {...settingHintProps(t("workspace.startCornerRulerPlace"), t("workspace.startCornerRulerPlaceHint"))}>{t("workspace.startCornerRulerPlace")}</span>
                      <select
                        data-testid="start-corner-ruler-place"
                        value={startCornerRulerPlace}
                        onChange={(event) => {
                          const place = event.currentTarget.value as StartCornerRulerPlace;
                          setStartCornerRulerPlace(place);
                          writeStartCornerRulerPlace(place);
                        }}
                      >
                        <option value="origin">{t("workspace.startCornerRulerPlace.origin")}</option>
                        <option value="plateCorner">{t("workspace.startCornerRulerPlace.plateCorner")}</option>
                      </select>
                    </label>
                  ) : null}
                </section>
              ) : null}

              {showsSection("workplane") ? (
                <section className="workspace-settings-section" data-settings-section="workplane">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.workplane")}</strong>
                    <span>{t("workspace.workplaneHint")}</span>
                  </div>
                  <label className="workspace-select" data-help={t("workspace.printer")}>
                    <span {...settingHintProps(t("workspace.printer"), t("workspace.printerHint"))}>{t("workspace.printer")}</span>
                    <select value={chosenPrinter?.id ?? ""} onChange={(event) => setPrinter(event.currentTarget.value)}>
                      <option value="">{t("workspace.printerNone")}</option>
                      {PRINTER_VENDORS.map((vendor) => (
                        <optgroup key={vendor} label={vendor}>
                          {(PRINTERS_BY_VENDOR.get(vendor) ?? []).map((preset) => (
                            <option key={preset.id} value={preset.id}>{`${preset.vendor} ${preset.model}`}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  <p className="workspace-printer-info">
                    {chosenPrinter
                      ? chosenPrinter.round
                        ? t("workspace.printerInfoRound", { diameter: formatLengthWithUnit(chosenPrinter.width, workspace), height: formatLengthWithUnit(chosenPrinter.height, workspace) })
                        : t("workspace.printerInfo", {
                            width: (() => {
                              const text = formatLengthWithUnit(chosenPrinter.width, workspace);
                              const suffix = ` ${lengthDisplayUnit(workspace).label}`;
                              return text.endsWith(suffix) ? text.slice(0, -suffix.length) : text;
                            })(),
                            depth: formatLengthWithUnit(chosenPrinter.depth, workspace),
                            height: formatLengthWithUnit(chosenPrinter.height, workspace),
                          })
                      : t("workspace.printerHint")}
                  </p>
                  <PrinterPlaySetting
                    onMakeFitTest={onMakeFitTest}
                    printer={chosenPrinter?.id ?? ""}
                    printerName={chosenPrinter ? `${chosenPrinter.vendor} ${chosenPrinter.model}` : ""}
                    workspace={workspace}
                  />
                  <WorkspaceToggle
                    label={t("workspace.showPlateLabels")}
                    description={t("workspace.showPlateLabelsHint")}
                    checked={workspace.showPlateLabels}
                    onChange={(showPlateLabels) => patchWorkspace({ showPlateLabels })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.warnBedOverhang")}
                    description={t("workspace.warnBedOverhangHint")}
                    checked={workspace.warnBedOverhang}
                    onChange={(warnBedOverhang) => patchWorkspace({ warnBedOverhang })}
                  />
                  <WorkspaceToggle
                    label={t("workspace.gridLinesGrow")}
                    description={t("workspace.gridLinesGrowHint")}
                    checked={workspace.gridLinesGrow}
                    onChange={(gridLinesGrow) => patchWorkspace({ gridLinesGrow })}
                  />
                  <WorkspaceSelect
                    label={t("workspace.size")}
                    hint={t("workspace.sizeHint")}
                    value={workspace.sizePreset}
                    options={WORKSPACE_SIZE_PRESETS.map((preset) => preset.label)}
                    optionLabel={(preset) => workspaceSizePresetLabel(preset, workspace)}
                    onChange={setWorkspaceSizePreset}
                  />
                  <div className="workspace-dimensions">
                    <label data-help={t("workspace.size")}>
                      <span>{t("workspace.width")}</span>
                      <span className="workspace-length-field">
                        <SettingsLengthInput
                          valueMm={workspace.width}
                          workspace={workspace}
                          minMm={MIN_WORKSPACE_SIZE}
                          maxMm={MAX_WORKSPACE_SIZE}
                          onCommitMm={(mm) => setDimension("width", mm)}
                        />
                        <span className="workspace-length-unit">{lengthUnitLabel}</span>
                      </span>
                    </label>
                    <label data-help={t("workspace.size")}>
                      <span>{t("workspace.length")}</span>
                      <span className="workspace-length-field">
                        <SettingsLengthInput
                          valueMm={workspace.depth}
                          workspace={workspace}
                          minMm={MIN_WORKSPACE_SIZE}
                          maxMm={MAX_WORKSPACE_SIZE}
                          onCommitMm={(mm) => setDimension("depth", mm)}
                        />
                        <span className="workspace-length-unit">{lengthUnitLabel}</span>
                      </span>
                    </label>
                  </div>
                  <WorkspaceToggle
                    label={t("workspace.showGrid")}
                    hint={t("workspace.showGridHint")}
                    checked={workspace.showGrid}
                    onChange={(showGrid) => patchWorkspace({ showGrid })}
                  />
                  <WorkspaceSelect label={t("workspace.gridBlockSize")} hint={t("workspace.gridBlockSizeHint")} value={workspace.gridBlockPreset} options={workspace.units === "Imperial" ? [...IMPERIAL_GRID_BLOCK_PRESETS, "Custom"] : GRID_BLOCK_PRESETS}
                    optionLabel={(preset) => gridBlockPresetLabel(preset, workspace)} onChange={setGridBlockPreset} />
                  <ColorSettingControl
                    label={t("workspace.gridColor")}
                    color={gridColor}
                    defaultColor={DEFAULT_WORKPLANE_WORKSPACE.gridColor}
                    presets={GRID_COLOR_PRESETS}
                    onChange={(nextGridColor) => patchWorkspace({ gridColor: nextGridColor })}
                  />
                  {workspace.units === "Imperial" ? null : (
                    <WorkspaceSelect
                      label={t("workspace.gridMajorEvery")}
                      hint={t("workspace.gridMajorEveryHint")}
                      value={String(workspace.gridMajorInterval === 10 ? 10 : 5)}
                      options={["5", "10"]}
                      optionLabel={(option) => t("workspace.gridMajorSteps", { count: Number(option) })}
                      onChange={(option) => patchWorkspace({ gridMajorInterval: option === "10" ? 10 : 5 })}
                    />
                  )}
                  <ColorSettingControl
                    label={t("workspace.gridMajorColor")}
                    color={gridMajorColor}
                    defaultColor={derivedGridMajorColor}
                    presets={GRID_COLOR_PRESETS}
                    onChange={(nextColor) => patchWorkspace({ gridMajorColor: nextColor.toLowerCase() === derivedGridMajorColor.toLowerCase() ? "" : nextColor })}
                  />
                  {workspace.gridBlockPreset === "Custom" ? (
                    <div className="workspace-dimensions workspace-grid-dimensions">
                      <label>
                        <span {...settingHintProps(t("workspace.blockSize"), t("workspace.gridBlockSizeHint"))}>{t("workspace.blockSize")}</span>
                        <span className="workspace-length-field">
                          <SettingsLengthInput
                            valueMm={workspace.gridBlockSize}
                            workspace={workspace}
                            minMm={MIN_GRID_BLOCK_SIZE}
                            maxMm={MAX_GRID_BLOCK_SIZE}
                            onCommitMm={setGridBlockSize}
                          />
                          <span className="workspace-length-unit">{lengthUnitLabel}</span>
                        </span>
                      </label>
                    </div>
                  ) : null}
                  <div className="workspace-reset-row">
                    <span>{t("workspace.resetGridHint")}</span>
                    <button type="button" onClick={resetGrid}>
                      <RotateCcw size={14} />
                      <span>{t("workspace.resetGrid")}</span>
                    </button>
                  </div>
                </section>
              ) : null}

              {showsSection("shapes") ? (
                <section className="workspace-settings-section" data-settings-section="shapes">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.shapeDefaults")}</strong>
                    <span>{t("workspace.shapeDefaultsHint")}</span>
                  </div>
                  <label className="workspace-shape-picker">
                    <span>{t("workspace.shape")}</span>
                    <span className="workspace-shape-picker-control">
                      <img src={selectedShapeAsset.menuIcon} alt="" />
                      <select value={selectedShapeKind} onChange={(event) => setSelectedShapeKind(event.currentTarget.value as ShapeKind)}>
                        {toolbarShapeAssets.map((asset) => (
                          <option key={asset.kind} value={asset.kind}>
                            {shapeAssetLabel(asset)}{workspace.shapeCustomizations[asset.kind] ? t("workspace.customizedSuffix") : ""}
                          </option>
                        ))}
                      </select>
                    </span>
                  </label>
                  <div className="workspace-shape-card">
                    <div className="workspace-shape-card-heading">
                      <span>
                        <strong>{shapeAssetLabel(selectedShapeAsset)}</strong>
                        <small>{selectedShapeCustomized ? t("workspace.customActive") : t("workspace.usingDefaults")}</small>
                      </span>
                      <button type="button" onClick={resetSelectedShapeCustomization} disabled={!selectedShapeCustomized}>
                        <RotateCcw size={14} />
                        <span>{t("workspace.useAppDefaults")}</span>
                      </button>
                    </div>
                    {/* The colour a new shape of this kind starts with: the same value "Save as default" keeps (#2280). */}
                    <ColorSettingControl
                      key={`${selectedShapeKind}-color`}
                      label={t("inspector.color")}
                      color={selectedShapeCustomization.color ?? selectedShapeAsset.color}
                      defaultColor={selectedShapeAsset.color}
                      presets={SOLID_COLORS}
                      onChange={setShapeDefaultColor}
                    />
                    <div className="workspace-shape-dimensions">
                      {selectedShapeDimensionKeys.map((key) => (
                        <label data-help={t("workspace.shapeDefaults")} key={`${selectedShapeKind}-${key}`}>
                          <span>{t(key === "depth" ? "prop.length" : key === "width" ? (selectedShapeKind === "cylinder" ? "prop.diameter" : "prop.width") : "prop.height")}</span>
                          <span className="workspace-length-field">
                            <SettingsLengthInput
                              key={`${selectedShapeKind}-${key}`}
                              valueMm={selectedShapeCustomization[key] ?? selectedShapeAppDefaults[key]}
                              workspace={workspace}
                              minMm={MIN_CUSTOM_SHAPE_DIMENSION}
                              maxMm={MAX_CUSTOM_SHAPE_DIMENSION}
                              onCommitMm={(mm) => setShapeDefaultDimension(key, mm)}
                            />
                            <span className="workspace-length-unit">{lengthUnitLabel}</span>
                          </span>
                          <small>{t("workspace.appDefault", { value: formatLengthWithUnit(selectedShapeAppDefaults[key], workspace) })}</small>
                        </label>
                      ))}
                    </div>
                    {selectedShapeSpecialFields.length > 0 ? (
                      <div className="workspace-shape-specials">
                        <div className="workspace-shape-specials-heading">
                          <strong>{t("workspace.shapeDetails")}</strong>
                          <small>{t("workspace.shapeDetailsHint")}</small>
                        </div>
                        <div className="workspace-shape-special-fields">
                          {selectedShapeSpecialFields.map((field) => {
                            const customizedValue = selectedShapeCustomization[field.key];
                            const effectiveValue = customizedValue ?? field.defaultValue;
                            const fieldHintKey = defaultPropertyHintKey(field.key);
                            const fieldHint = fieldHintKey ? t(fieldHintKey) : t("workspace.shapeDetailsHint");
                            if (field.type === "select") {
                              return (
                                <label data-help={t("workspace.shapeDefaults")} key={`${selectedShapeKind}-${field.key}`}>
                                  <span {...settingHintProps(field.label, fieldHint)}>{field.label}</span>
                                  <select
                                    value={String(effectiveValue)}
                                    onChange={(event) => patchShapeCustomization(selectedShapeKind, { [field.key]: event.currentTarget.value, ...(field.key === "arrowStyle" ? { width: undefined, depth: undefined } : field.key === "corrugatedType" ? corrugatedDefaultsForType(selectedShapeCustomization, normalizeCorrugatedType(event.currentTarget.value)) : field.key === "profileBarType" ? profileBarDefaultsForType(selectedShapeCustomization, normalizeProfileBarType(event.currentTarget.value)) : {}) })}
                                  >
                                    {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                  </select>
                                  <small>{t("workspace.appDefault", {
                                    value: field.options.find((option) => option.value === field.defaultValue)?.label ?? field.defaultValue,
                                  })}</small>
                                </label>
                              );
                            }
                            if (field.type === "text") {
                              return (
                                <label data-help={t("workspace.shapeDefaults")} key={`${selectedShapeKind}-${field.key}`}>
                                  <span {...settingHintProps(field.label, fieldHint)}>{field.label}</span>
                                  <input
                                    key={`${selectedShapeKind}-${field.key}-${String(customizedValue ?? "app")}`}
                                    type="text"
                                    maxLength={field.maxLength}
                                    defaultValue={String(effectiveValue)}
                                    onBlur={(event) => setShapeSpecialText(field, event.currentTarget.value)}
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") event.currentTarget.blur();
                                    }}
                                  />
                                  <small>{t("workspace.appDefault", { value: field.defaultValue })}</small>
                                </label>
                              );
                            }
                            const numericValue = selectedShapeKind === "pipeFitting" || (selectedShapeKind === "pulley" && field.key === "teeth")
                              ? clamp(Number(effectiveValue), field.min, field.max)
                              : Number(effectiveValue);
                            const isLength = field.unit === "mm";
                            return (
                              <label data-help={t("workspace.shapeDefaults")} key={`${selectedShapeKind}-${field.key}`}>
                                <span {...settingHintProps(field.label, fieldHint)}>{field.label}</span>
                                {isLength ? (
                                  <span className="workspace-length-field">
                                    <SettingsLengthInput
                                      key={`${selectedShapeKind}-${field.key}`}
                                      valueMm={numericValue}
                                      workspace={workspace}
                                      minMm={field.min}
                                      maxMm={field.max}
                                      allowEmpty
                                      onCommitMm={(mm) => setShapeSpecialLength(field, mm)}
                                    />
                                    <span className="workspace-length-unit">{lengthUnitLabel}</span>
                                  </span>
                                ) : (
                                  <input
                                    key={`${selectedShapeKind}-${field.key}-${String(customizedValue ?? "app")}-${field.defaultValue}${selectedShapeKind === "pulley" ? `-${field.min}` : ""}`}
                                    type="text"
                                    inputMode="decimal"
                                    data-wheel-step={field.step}
                                    data-wheel-min={field.min}
                                    data-wheel-max={field.max}
                                    onFocus={(event) => focusTracked(event.currentTarget)}
                                    onChange={(event) => markEdited(event.currentTarget)}
                                    defaultValue={field.step === 1 ? String(Math.round(numericValue)) : numericValue.toFixed(workspace.accuracy)}
                                    onBlur={(event) => {
                                      if (consumeEdited(event.currentTarget)) setShapeSpecialNumber(field, event.currentTarget.value);
                                    }}
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") event.currentTarget.blur();
                                    }}
                                  />
                                )}
                                <small>{t(selectedShapePlayStart[field.key] !== undefined ? "workspace.fitTestDefault" : "workspace.appDefault", {
                                    value: isLength
                                      ? formatLengthWithUnit(field.defaultValue, workspace)
                                      : `${field.step === 1 ? Math.round(field.defaultValue) : shownNumber(Number(field.defaultValue.toFixed(workspace.accuracy)))}${field.unit ? ` ${field.unit}` : ""}`,
                                  })}</small>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                    <label className="workspace-shape-limit" data-help={t("workspace.customLimit")}>
                      <span>
                        <strong {...settingHintProps(t("workspace.customLimit"), t("workspace.customLimitHint"))}>{t("workspace.customLimit")}</strong>
                        <small>{t("workspace.customLimitHint")}</small>
                      </span>
                      <span className="workspace-length-field workspace-shape-limit-field">
                        <SettingsLengthInput
                          key={`${selectedShapeKind}-limit`}
                          valueMm={selectedShapeCustomization.maxDimension}
                          workspace={workspace}
                          minMm={MIN_CUSTOM_SHAPE_DIMENSION}
                          maxMm={MAX_CUSTOM_SHAPE_DIMENSION}
                          allowEmpty
                          placeholder={t("workspace.appLimits")}
                          onCommitMm={setShapeLimit}
                        />
                        <span className="workspace-length-unit">{lengthUnitLabel}</span>
                      </span>
                    </label>
                    <p className="workspace-shape-note">{t("workspace.shapeNote", { max: formatLengthWithUnit(MAX_CUSTOM_SHAPE_DIMENSION, workspace) })}</p>
                  </div>
                </section>
              ) : null}

              {showsSection("backups") ? (
                <section className="workspace-settings-section" data-settings-section="backups">
                  <FileBackupSettingsSection canShowBackups={!forNewDesigns} />
                </section>
              ) : null}

              {showsSection("history") ? (
                <section className="workspace-settings-section" data-settings-section="history">
                  <div className="workspace-section-heading">
                    <strong>{t("workspace.savedHistory")}</strong>
                    <span>{t("workspace.savedHistoryHint")}</span>
                  </div>
                  <div className="workspace-history-setting">
                    <div
                      className="workspace-history-range-control"
                      data-limit={String(historyLimitMode)}
                    >
                      <input
                        type="range"
                        min={0}
                        max={HISTORY_LIMIT_OPTIONS.length - 1}
                        step={1}
                        value={historyLimitIndex}
                        aria-label={t("workspace.historyActions")}
                        data-help={t("workspace.savedHistory")}
                        aria-valuetext={historyLimitMode === "unlimited"
                          ? t("workspace.unlimited")
                          : t("export.actionCount", { count: historyLimitMode === "custom" ? String(workspace.historyLimit) : historyLimitMode })}
                        onChange={(event) => setHistoryLimitMode(HISTORY_LIMIT_OPTIONS[Number(event.currentTarget.value)] ?? "unlimited")}
                      />
                    </div>
                    <div className="workspace-history-labels" aria-hidden="true">
                      {HISTORY_LIMIT_OPTIONS.map((option) => (
                        <span key={option} className={historyLimitMode === option ? "active" : undefined}>
                          {option === "unlimited" ? t("workspace.unlimited") : option === "custom" ? t("workspace.custom") : option}
                        </span>
                      ))}
                    </div>
                    {historyLimitMode === "custom" ? (
                      <label className="workspace-history-custom">
                        <span {...settingHintProps(t("workspace.actionsToRetain"), t("workspace.historyNote", { count: DEFAULT_WORKPLANE_WORKSPACE.historyLimit }))}>{t("workspace.actionsToRetain")}</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          data-wheel-step={1}
                          data-wheel-min={1}
                          data-wheel-max={5000}
                          value={customHistoryDraft}
                          onFocus={(event) => focusTracked(event.currentTarget)}
                          onChange={(event) => {
                            markEdited(event.currentTarget);
                            setCustomHistoryDraft(event.currentTarget.value);
                          }}
                          onBlur={(event) => {
                            if (consumeEdited(event.currentTarget)) setCustomHistoryLimit(event.currentTarget.value);
                          }}
                          onKeyDown={(event) => {
                            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                            stepCountOnArrow(event, 1, 1, 5000, (text) => {
                              markEdited(event.currentTarget);
                              setCustomHistoryDraft(text);
                            });
                            if (event.key === "Enter") event.currentTarget.blur();
                          }}
                        />
                      </label>
                    ) : null}
                    <p className="workspace-history-note">
                      {t("workspace.historyNote", { count: DEFAULT_WORKPLANE_WORKSPACE.historyLimit })}
                    </p>
                  </div>
                </section>
              ) : null}
            </div>

            <WorkspaceProfiles
              workspace={workspace}
              snap={snap}
              suggestedName={chosenPrinter ? `${chosenPrinter.vendor} ${chosenPrinter.model}` : null}
              onWorkspaceChange={(next) => {
                onWorkspaceChange({ ...next, scale: normalizeScaleForUnits(next.units, next.scale) });
              }}
              onSnapChange={onSnapChange}
              forNewDesigns={forNewDesigns}
            />
            <div className="workspace-modal-footer">
              <span className="workspace-footer-hint">{forNewDesigns ? t("workspace.footerHintNewDesigns", { button: t("workspace.useMyDefault") }) : t("workspace.footerHint")}</span>
              <div className="workspace-footer-buttons">
                {savedDefault && !forNewDesigns ? (
                  <button
                    className="make-default-button"
                    title={t("workspace.useMyDefaultHint")}
                    onClick={() => {
                      const next = workspaceWithSavedDefault(workspace, savedDefault.workspace);
                      onWorkspaceChange({ ...next, scale: normalizeScaleForUnits(next.units, next.scale) });
                      if (savedDefault.workspace.units === workspace.units) onSnapChange(savedDefault.snap);
                    }}
                  >
                    {t("workspace.useMyDefault")}
                  </button>
                ) : null}
                <SettingsFileButtons
                  workspace={workspace}
                  snap={snap}
                  onWorkspaceChange={(next) => {
                    onWorkspaceChange({ ...next, scale: normalizeScaleForUnits(next.units, next.scale) });
                  }}
                  onSnapChange={onSnapChange}
                  forNewDesigns={forNewDesigns}
                />
                {forNewDesigns ? null : <button
                  className="make-default-button"
                  onClick={() => {
                    onMakeDefault();
                    setDefaultSaved(true);
                  }}
                >
                  {defaultSaved ? t("workspace.defaultSaved") : t("workspace.makeDefault")}
                </button>}
              </div>
            </div>
          </div>
        </div>
      </div>
      <button type="button" tabIndex={-1} className="workspace-modal-backdrop" aria-label={t("workspace.close")} onClick={onClose} />
    </div>
  );
}

const GRID_COLOR_PRESETS = [
  DEFAULT_WORKPLANE_WORKSPACE.gridColor,
  "#0e69f1",
  "#23a66f",
  "#e0842f",
  "#dc5252",
  "#945bd4",
  "#718695",
] as const;

// The light theme's own cream first, then neutral and cool grounds.
const BACKGROUND_COLOR_PRESETS = [
  DEFAULT_WORKPLANE_WORKSPACE.background,
  "#ffffff",
  "#f1f1f1",
  "#dfe4e8",
  "#c4cad0",
  "#8a949c",
  "#3a3f44",
] as const;

const SURFACE_COLOR_PRESETS = [
  DEFAULT_WORKPLANE_WORKSPACE.surfaceColor,
  "#ffffff",
  "#ececec",
  "#d9dee3",
  "#c8d3dc",
  "#b9c8b5",
  "#8a949c",
] as const;

const SKETCH_BACKGROUND_PRESETS = [
  DEFAULT_SKETCH_BACKGROUND,
  "#ffffff",
  "#f1f1f1",
  "#dfe4e8",
  "#c4cad0",
  "#8a949c",
  "#3a3f44",
] as const;

const SKETCH_GRID_PRESETS = [
  DEFAULT_SKETCH_GRID_COLOR,
  "#c08a12",
  "#777777",
  "#333333",
  "#0e69f1",
  "#2f8f5b",
  "#ffffff",
] as const;

const HOLE_COLOR_PRESETS = [
  DEFAULT_HOLE_COLOR,
  "#e0842f",
  "#0e69f1",
  "#23a66f",
  "#945bd4",
  "#333333",
  "#ffffff",
] as const;

const EDGE_COLOR_PRESETS = [
  DEFAULT_WORKPLANE_WORKSPACE.edgeColor,
  "#333333",
  "#777777",
  "#ffffff",
  "#0e69f1",
  "#e0842f",
  "#dc5252",
] as const;

/**
 * The work area as similar tools show it, with the values @prmod3d measured (#143): white ground,
 * pale blue grid with darker lines every centimetre, black edge lines, light from straight above
 * with soft shadows. Everything stays adjustable afterwards.
 */
function classicLookPatch(workspace: WorkplaneWorkspaceSettings): Partial<WorkplaneWorkspaceSettings> {
  return {
    background: "#ffffff",
    surfaceColor: "#fafafa",
    gridColor: "#c8edf9",
    gridMajorColor: "#8fcbe1",
    gridMajorInterval: 10,
    ...(workspace.units === "Imperial" ? {} : { gridBlockPreset: "1 mm", gridBlockSize: 1 }),
    sketchBackground: "#ffffff",
    sketchPlateColor: "#fafafa",
    sketchGridColor: "#8fcbe1",
    sketchGridMajorColor: "",
    edgeLines: true,
    edgeColor: "#000000",
    shadeContrast: 10,
    shadowStrength: 100,
    shadowSoftness: 100,
    lightAzimuth: 90,
    lightElevation: 90,
    softLighting: false,
  };
}

function ColorSettingControl({
  label,
  hint,
  color,
  defaultColor,
  presets,
  disabled = false,
  onChange,
}: {
  label: string;
  /** What the colour applies to, shown as the help card of its name. */
  hint?: string;
  color: string;
  defaultColor: string;
  presets: readonly string[];
  disabled?: boolean;
  onChange: (color: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draftColor, setDraftColor] = useState(color);
  const draftColorRef = useRef(color);
  const pickerCommitAbortRef = useRef<AbortController | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const previewColor = (nextColor: string) => {
    draftColorRef.current = nextColor;
    setDraftColor(nextColor);
  };

  // The outside-click listener lives as long as the picker is open; it must call the newest onChange.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const commitDraftColor = () => {
    onChangeRef.current(draftColorRef.current);
  };
  // A hex value typed into the field counted only when the field lost focus, and a click
  // outside closed the picker first - so the value was lost (#143). Closing keeps it now.
  const colorRef = useRef(color);
  colorRef.current = color;
  const closeKeepingDraft = () => {
    if (draftColorRef.current.toLowerCase() !== colorRef.current.toLowerCase()) commitDraftColor();
    setOpen(false);
  };

  const armPickerCommit = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    pickerCommitAbortRef.current?.abort();
    const controller = new AbortController();
    pickerCommitAbortRef.current = controller;
    const finish = () => {
      commitDraftColor();
      controller.abort();
      if (pickerCommitAbortRef.current === controller) {
        pickerCommitAbortRef.current = null;
      }
    };
    window.addEventListener("pointerup", finish, { once: true, signal: controller.signal });
    window.addEventListener("pointercancel", finish, { once: true, signal: controller.signal });
  };

  useEffect(() => () => pickerCommitAbortRef.current?.abort(), []);

  useEffect(() => {
    if (!open) {
      previewColor(color);
    }
  }, [color, open]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        closeKeepingDraft();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;

    const updatePopoverPosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const triggerRect = trigger.getBoundingClientRect();
      const viewportPadding = 12;
      const gap = 8;
      const width = Math.min(286, Math.max(220, window.innerWidth - viewportPadding * 2));
      const measuredHeight = popoverRef.current?.offsetHeight ?? 320;
      const roomBelow = window.innerHeight - triggerRect.bottom - viewportPadding;
      const roomAbove = triggerRect.top - viewportPadding;
      const openAbove = roomBelow < measuredHeight + gap && roomAbove > roomBelow;
      const preferredTop = openAbove
        ? triggerRect.top - measuredHeight - gap
        : triggerRect.bottom + gap;
      const top = Math.min(
        Math.max(viewportPadding, preferredTop),
        Math.max(viewportPadding, window.innerHeight - measuredHeight - viewportPadding),
      );
      const left = Math.min(
        Math.max(viewportPadding, triggerRect.right - width),
        Math.max(viewportPadding, window.innerWidth - width - viewportPadding),
      );
      const popover = popoverRef.current;
      if (!popover) return;
      popover.style.top = `${top}px`;
      popover.style.left = `${left}px`;
      popover.style.width = `${width}px`;
      popover.style.visibility = "visible";
    };

    updatePopoverPosition();
    window.addEventListener("resize", updatePopoverPosition);
    window.addEventListener("scroll", updatePopoverPosition, true);
    return () => {
      window.removeEventListener("resize", updatePopoverPosition);
      window.removeEventListener("scroll", updatePopoverPosition, true);
    };
  }, [open]);

  const popover = open && typeof document !== "undefined"
    ? createPortal(
      <div
        ref={popoverRef}
        className="workspace-color-popover"
        // Tab goes round inside it while it has the focus (useModalDialog), as the settings behind it are a dialog.
        data-modal-popover=""
        role="group"
        aria-label={label}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            // Only the colour picker closes, not the settings behind it.
            event.stopPropagation();
            setOpen(false);
            triggerRef.current?.focus();
          }
        }}
      >
        <div onPointerDownCapture={armPickerCommit} data-help-all={label}>
          <HexColorPicker
            className="workspace-hex-color-picker"
            color={draftColor}
            onChange={previewColor}
            onChangeEnd={(nextColor) => {
              previewColor(nextColor);
              onChange(nextColor);
            }}
          />
        </div>
        <div className="workspace-color-presets" aria-label={t("aria.colorPresets", { name: label })}>
          {presets.map((preset) => (
            <button
              key={preset}
              className={preset.toLowerCase() === draftColor.toLowerCase() ? "selected" : ""}
              data-help={label}
              type="button"
              aria-label={t("aria.useColor", { name: label, color: preset })}
              aria-pressed={preset.toLowerCase() === draftColor.toLowerCase()}
              style={{ backgroundColor: preset }}
              onClick={() => {
                previewColor(preset);
                onChange(preset);
              }}
            />
          ))}
        </div>
        <div className="workspace-color-popover-footer">
          <label data-help={label}>
            <span>HEX</span>
            <HexColorInput
              color={draftColor}
              onChange={previewColor}
              onBlur={commitDraftColor}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitDraftColor();
                }
              }}
              prefixed
              aria-label={t("aria.colorHex", { name: label })}
            />
          </label>
          <button
            className="workspace-color-reset"
            data-help={label}
            type="button"
            title={t("aria.resetColor", { name: label })}
            aria-label={t("aria.resetColor", { name: label })}
            onClick={() => {
              previewColor(defaultColor);
              onChange(defaultColor);
            }}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>,
      document.body,
    )
    : null;

  return (
    <div className="workspace-row workspace-grid-color-row">
      <span {...(hint ? settingHintProps(label, hint) : {})}>{label}</span>
      <div
        className="workspace-color-control"
        ref={rootRef}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          // Only the open colour picker closes, not the settings behind it.
          event.stopPropagation();
          setOpen(false);
        }}
      >
        <button
          ref={triggerRef}
          className="workspace-color-trigger"
          data-help={label}
          type="button"
          aria-label={t("aria.colorValue", { name: label, color })}
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (open) {
              closeKeepingDraft();
              return;
            }
            previewColor(color);
            setOpen(true);
          }}
        >
          <span className="workspace-color-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
          <span>{color.toUpperCase()}</span>
          <ChevronDown className={open ? "open" : ""} size={15} aria-hidden="true" />
        </button>
        {popover}
      </div>
    </div>
  );
}

/** How long the button to leave the simple mode is held: a child does not switch it off by a tap, an adult does (#695). */
const SIMPLE_MODE_HOLD_MS = 2000;

/**
 * The simple mode switch (#695). Switching it on is a tap; switching it off is a press held for two seconds. A server that
 * fixes the mode (`LAYERLING_SIMPLE_MODE=always`) takes the switch away.
 */
function SimpleModeSetting() {
  const simple = useSimpleMode();
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);
  const cancel = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setHolding(false);
  };
  const start = () => {
    if (timerRef.current !== null) return;
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      setSimpleMode(false);
    }, SIMPLE_MODE_HOLD_MS);
  };
  useEffect(() => cancel, []);
  if (isSimpleModeFixed()) return null;
  if (!simple) {
    return <WorkspaceToggle label={t("workspace.simpleMode")} description={t("workspace.simpleModeHint")} checked={false} onChange={() => setSimpleMode(true)} />;
  }
  return (
    <div className="workspace-toggle simple-mode-setting" data-help={t("workspace.simpleMode")}>
      <span className="workspace-toggle-copy">
        <span {...settingHintProps(t("workspace.simpleMode"), t("workspace.simpleModeHint"))}>{t("workspace.simpleMode")}</span>
        <small>{t("workspace.simpleModeHint")}</small>
      </span>
      <button
        type="button"
        className={holding ? "simple-mode-hold holding" : "simple-mode-hold"}
        onPointerDown={start}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        // On a phone or tablet a long press opens the browser's own menu, which takes the touch away and cancels the hold
        // (#1671): the menu stays shut here, so the two seconds run through.
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if ((event.key === "Enter" || event.key === " ") && !event.repeat) start();
        }}
        onKeyUp={cancel}
        onBlur={cancel}
      >
        {t("workspace.simpleModeOff")}
      </button>
    </div>
  );
}

function WorkspaceToggle({
  label,
  description,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description?: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={disabled ? "workspace-toggle is-disabled" : "workspace-toggle"} data-help={label}>
      <span className="workspace-toggle-copy">
        <span {...settingHintProps(label, hint ?? description)}>{label}</span>
        {description ? <small>{description}</small> : null}
      </span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.currentTarget.checked)} />
    </label>
  );
}

/** Parses an integer-only count input (e.g. triangle or history limit), accepting Arabic digits, formulas, and single or multiple thousands separators like "500,000" or "500 000". */
function parseIntegerCountInput(raw: string): number {
  const trimmed = raw.trim();
  if (/^[+-]?\d{1,3}(?:[.,]\d{3})+$/.test(trimmed)) return Number(trimmed.replace(/[.,]/g, ""));
  return parseMeasurementInput(trimmed);
}

/** Arrow up and down in a count field step it as a number field does; the new text goes in as if it were typed. */
function stepCountOnArrow(event: ReactKeyboardEvent<HTMLInputElement>, step: number, min: number, max: number, onDraft: (text: string) => void) {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const current = parseIntegerCountInput(event.currentTarget.value);
  if (!Number.isFinite(current)) return;
  event.preventDefault();
  onDraft(String(Math.round(clamp(current + (event.key === "ArrowUp" ? step : -step), min, max))));
}

/**
 * One step of the mouse wheel, typed in the unit shown (`perUnit` of the stored unit each). Emptied, a field that
 * allows Auto goes back to it; otherwise an empty or unreadable entry keeps the step it had.
 */
export function WheelStepField({
  id,
  label,
  description,
  value,
  unitLabel,
  perUnit,
  parseWorkspace,
  allowAuto,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  value: number;
  unitLabel: string;
  perUnit: number;
  parseWorkspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & Partial<Pick<WorkplaneWorkspaceSettings, "accuracy" | "inchFormat">>;
  allowAuto?: boolean;
  onChange: (value: number) => void;
}) {
  const shown = allowAuto && value <= 0 ? "" : String(Math.round((value / perUnit) * 1e6) / 1e6);
  const [draft, setDraft] = useState<string | null>(null);
  const cancelledRef = useRef(false);
  const commit = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setDraft(null);
      return;
    }
    if (draft === null) return;
    setDraft(null);
    if (draft.trim() === "") {
      if (allowAuto) onChange(0);
      return;
    }
    const parsed = parseWorkspace ? parseLengthInput(draft, parseWorkspace) : parseMeasurementInput(draft);
    if (!Number.isFinite(parsed) || !(parsed > 0 || (allowAuto && parsed === 0))) return;
    const raw = parsed * perUnit;
    if (!Number.isFinite(raw)) return;
    onChange(normalizeWheelStep(raw > 0 ? Number(raw.toPrecision(12)) : raw, value, allowAuto));
  };
  const lengthWorkspace: SettingsLengthWorkspace | null = parseWorkspace
    ? { units: parseWorkspace.units, scale: parseWorkspace.scale, accuracy: parseWorkspace.accuracy ?? 2, inchFormat: parseWorkspace.inchFormat }
    : null;
  return (
    <div className="workspace-select workspace-wheel-step" data-help={label}>
      <label htmlFor={id} {...settingHintProps(label, description)}>{label}</label>
      <span className="workspace-wheel-step-field">
        {lengthWorkspace ? (
          <SettingsLengthInput
            id={id}
            valueMm={allowAuto && value <= 0 ? null : value}
            workspace={lengthWorkspace}
            wheelStep="off"
            allowEmpty={allowAuto}
            trimTrailingZeros
            placeholder={allowAuto ? t("workspace.wheelAuto") : undefined}
            onCommitMm={(mm) => {
              if (mm === null) {
                if (allowAuto) onChange(0);
                return;
              }
              if (!(mm > 0 || (allowAuto && mm === 0))) return;
              onChange(normalizeWheelStep(mm, value, allowAuto));
            }}
          />
        ) : (
          <input
            id={id}
            type="text"
            inputMode="decimal"
            data-wheel-step="off"
            value={draft ?? shown}
            placeholder={allowAuto ? t("workspace.wheelAuto") : undefined}
            onFocus={(event) => {
              cancelledRef.current = false;
              selectWholeValue(event.currentTarget);
            }}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229) return;
              if (event.key === "Enter") {
                event.currentTarget.blur();
              } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                markEscapeHandled(event.nativeEvent);
                cancelledRef.current = true;
                setDraft(null);
                event.currentTarget.blur();
              }
            }}
          />
        )}
        <span>{unitLabel}</span>
      </span>
      <small>{description}</small>
    </div>
  );
}

/**
 * The user's own snap measures: a name and a size (stored in millimetres, shown and typed in the
 * chosen workspace unit). The snap menu then offers every one whole, halved and quartered - for a
 * key unit of 19.05 mm that is 1U, 0.5U and 0.25U. The menu lists them in the order of this list,
 * after the fixed steps: a row is dragged by its grip or moved with its arrows, and "Sort by size"
 * puts them small to large once (Discussion #2122).
 */
function CustomSnapGridList({
  grids,
  workspace,
  onChange,
}: {
  grids: CustomSnapGrid[];
  workspace: SettingsLengthWorkspace;
  /** `resized` names the measure whose size changed, so a snap step set to it can follow. */
  onChange: (grids: CustomSnapGrid[], resized?: { from: number; to: number }) => void;
}) {
  const [nameDrafts, setNameDrafts] = useState<Record<number, string>>({});
  // The row being dragged and where it would land; the rows show that order until the grip is let go.
  const [drag, setDrag] = useState<{ from: number; to: number; pointerId: number; heldBy: Element | null } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const unitLabel = lengthDisplayUnit(workspace).label;
  // A measure moved with the arrow keys keeps the focus on its grip, so the next press moves it further.
  const gripToFocus = useRef<number | null>(null);
  useEffect(() => {
    if (gripToFocus.current === null) return;
    listRef.current?.querySelector<HTMLButtonElement>(`[data-index="${gripToFocus.current}"] .workspace-custom-snap-grip`)?.focus();
    gripToFocus.current = null;
  }, [grids]);
  const reorder = (next: CustomSnapGrid[]) => {
    // The drafts belong to a place in the list, not to a measure.
    setNameDrafts({});
    onChange(next);
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= grids.length || to === from) return;
    reorder(moveCustomSnapGrid(grids, from, to));
  };
  // Where the dragged row lands: past every other row whose middle is above the pointer.
  const dropIndexAt = (clientY: number, from: number) =>
    [...(listRef.current?.querySelectorAll<HTMLElement>(".workspace-custom-snap-row") ?? [])]
      .filter((row) => Number(row.dataset.index) !== from)
      .filter((row) => {
        const box = row.getBoundingClientRect();
        return box.top + box.height / 2 < clientY;
      }).length;
  // A long list runs past the settings pane: dragging near its top or bottom edge scrolls it along.
  const scrollNearEdge = (clientY: number) => {
    let pane = listRef.current?.parentElement ?? null;
    while (pane && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY)) pane = pane.parentElement;
    if (!pane) return;
    const box = pane.getBoundingClientRect();
    if (clientY < box.top + 40) pane.scrollBy(0, -16);
    else if (clientY > box.bottom - 40) pane.scrollBy(0, 16);
  };
  const order = moveCustomSnapGrid(grids.map((_grid, index) => index), drag?.from ?? 0, drag?.to ?? 0);
  const sorted = grids.every((grid, index) => index === 0 || grids[index - 1].size <= grid.size);
  const commitSize = (index: number, mm: number | null) => {
    if (mm === null || !Number.isFinite(mm) || mm <= 0) return;
    const size = Number(clamp(mm, MIN_CUSTOM_SNAP_GRID, MAX_CUSTOM_SNAP_GRID).toFixed(4));
    const from = grids[index].size;
    if (size === from) return;
    onChange(grids.map((grid, at) => (at === index ? { ...grid, size } : grid)), { from, to: size });
  };
  return (
    <div className="workspace-custom-snap" ref={listRef}>
      <div className="workspace-custom-snap-heading">
        <strong {...settingHintProps(t("workspace.customSnapGrids"), t("workspace.customSnapGridsHint"))}>{t("workspace.customSnapGrids")}</strong>
        <span>{t("workspace.customSnapGridsHint")}</span>
      </div>
      {order.map((index, place) => { const grid = grids[index]; return (
        <div className={`workspace-custom-snap-row ${drag?.from === index ? "dragging" : ""}`} key={index} data-index={index}>
          {grids.length > 1 ? (
            <span className="workspace-custom-snap-order">
              <button
                type="button"
                className="workspace-custom-snap-grip"
                aria-label={t("workspace.customSnapGridMove")}
                title={t("workspace.customSnapGridMove")}
                onPointerDown={(event) => {
                  if (event.button !== 0 || dragHeldByAnotherPointer(drag, event.pointerId)) return;
                  capturePointer(event.currentTarget, event.pointerId);
                  setDrag({ from: index, to: index, pointerId: event.pointerId, heldBy: event.currentTarget });
                }}
                onPointerMove={(event) => {
                  if (drag?.from !== index || drag.pointerId !== event.pointerId) return;
                  scrollNearEdge(event.clientY);
                  const to = dropIndexAt(event.clientY, index);
                  if (to !== drag.to) setDrag({ ...drag, to });
                }}
                onPointerUp={(event) => {
                  if (drag?.from !== index || drag.pointerId !== event.pointerId) return;
                  setDrag(null);
                  move(index, dropIndexAt(event.clientY, index));
                }}
                onPointerCancel={(event) => { if (drag?.pointerId === event.pointerId) setDrag(null); }}
                onLostPointerCapture={(event) => { if (drag?.pointerId === event.pointerId) setDrag(null); }}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                  event.preventDefault();
                  const to = index + (event.key === "ArrowUp" ? -1 : 1);
                  if (to < 0 || to >= grids.length) return;
                  gripToFocus.current = to;
                  move(index, to);
                }}
              >
                <GripVertical size={14} />
              </button>
              <button
                type="button"
                aria-label={t("workspace.customSnapGridUp")}
                title={t("workspace.customSnapGridUp")}
                disabled={place === 0}
                onClick={() => move(index, index - 1)}
              >
                <ChevronUp size={13} />
              </button>
              <button
                type="button"
                aria-label={t("workspace.customSnapGridDown")}
                title={t("workspace.customSnapGridDown")}
                disabled={place === grids.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ChevronDown size={13} />
              </button>
            </span>
          ) : null}
          <input
            type="text"
            value={nameDrafts[index] ?? grid.name}
            maxLength={MAX_CUSTOM_SNAP_GRID_NAME}
            placeholder={t("workspace.customSnapGridName")}
            aria-label={t("workspace.customSnapGridName")}
            onChange={(event) => {
              // The settings come back a moment later; the field shows what is typed meanwhile.
              const name = event.currentTarget.value;
              setNameDrafts((drafts) => ({ ...drafts, [index]: name }));
              onChange(grids.map((entry, at) => (at === index ? { ...entry, name } : entry)));
            }}
            onBlur={() => setNameDrafts(({ [index]: _committed, ...rest }) => rest)}
          />
          <label>
            <SettingsLengthInput
              valueMm={grid.size}
              workspace={workspace}
              minMm={MIN_CUSTOM_SNAP_GRID}
              maxMm={MAX_CUSTOM_SNAP_GRID}
              trimTrailingZeros
              ariaLabel={t("workspace.customSnapGridSize")}
              onCommitMm={(mm) => commitSize(index, mm)}
            />
            <span>{unitLabel}</span>
          </label>
          <span className="workspace-custom-snap-steps" dir="ltr" aria-hidden="true">
            {customSnapGridDivisors(grid).map((divisor) => formatCompactSettingsLength(grid.size / divisor, workspace)).join(" · ")}
          </span>
          <label className="workspace-custom-snap-parts">
            <input
              type="checkbox"
              checked={!grid.wholeOnly}
              onChange={(event) => {
                const parts = event.currentTarget.checked;
                onChange(grids.map((entry, at) => {
                  if (at !== index) return entry;
                  const { wholeOnly: _whole, ...rest } = entry;
                  return parts ? rest : { ...rest, wholeOnly: true };
                }));
              }}
            />
            <span {...settingHintProps(t("workspace.customSnapGridParts"), t("workspace.customSnapGridsHint"))}>{t("workspace.customSnapGridParts")}</span>
          </label>
          <button
            type="button"
            aria-label={t("workspace.customSnapGridRemove")}
            title={t("workspace.customSnapGridRemove")}
            onClick={() => {
              setNameDrafts({});
              onChange(grids.filter((_entry, at) => at !== index));
            }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ); })}
      <div className="workspace-custom-snap-actions">
        {grids.length < MAX_CUSTOM_SNAP_GRIDS ? (
          <button type="button" className="workspace-custom-snap-add" data-help={t("workspace.customSnapGrids")} onClick={() => onChange([...grids, { name: "", size: 10 }])}>
            <Plus size={15} />
            <span>{t("workspace.customSnapGridAdd")}</span>
          </button>
        ) : null}
        {grids.length > 1 ? (
          <button type="button" className="workspace-custom-snap-add" data-help={t("workspace.customSnapGridSort")} title={t("workspace.customSnapGridSortHint")} disabled={sorted} onClick={() => reorder(sortCustomSnapGridsBySize(grids))}>
            <ArrowDownWideNarrow size={15} />
            <span>{t("workspace.customSnapGridSort")}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

function WorkspaceSelect({
  label,
  hint,
  value,
  options,
  optionLabel,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  options: readonly string[];
  /** Uebersetzt einzelne Eintraege; Masszahlen bleiben ohne. */
  optionLabel?: (option: string) => string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="workspace-select" data-help={label}>
      <span {...settingHintProps(label, hint)}>{label}</span>
      <select value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabel ? optionLabel(option) : option}
          </option>
        ))}
      </select>
    </label>
  );
}
