import { isChannelDovetailMode, MAX_CHANNEL_BRANCH_LENGTH, MAX_CHANNEL_DOVETAIL_GAP, MIN_CHANNEL_DOVETAIL_GAP, normalizeChannelBranch } from "@/lib/uChannelDovetail";
import { sliceStartSafe } from "@/lib/exportNames";
import {
  isBellEndMode,
  MAX_BELL_CLEARANCE,
  MAX_BELL_DEPTH,
  MIN_BELL_CLEARANCE,
  MIN_BELL_DEPTH,
} from "@/lib/pipeSocketMath";
import {
  PIPE_FITTING_ELBOW_MAX_ANGLE,
  PIPE_FITTING_ELBOW_MIN_ANGLE,
  PIPE_FITTING_MAX_CLEARANCE,
  PIPE_FITTING_MAX_DIAMETER,
  PIPE_FITTING_MAX_LENGTH,
  PIPE_FITTING_MAX_MIDDLE_LENGTH,
  PIPE_FITTING_MAX_WALL,
  PIPE_FITTING_MIN_CLEARANCE,
  PIPE_FITTING_MIN_DIAMETER,
  PIPE_FITTING_MIN_LENGTH,
  PIPE_FITTING_MIN_MIDDLE_LENGTH,
  PIPE_FITTING_MIN_WALL,
  normalizePipeFittingConnection,
  normalizePipeFittingType,
} from "@/lib/pipeFittingSettings";
import { MAX_BORE_CLEARANCE, MAX_BORE_TEETH, MIN_BORE_TEETH, normalizeBoreRotation } from "@/lib/shaftBoreLimits";
import { MAX_LETTER_SIZE, MAX_TEXT_RADIUS, MIN_TEXT_RADIUS } from "@/lib/letterSizeLimits";
import { DEFAULT_OVERHANG_ANGLE, normalizeOverhangAngle } from "@/lib/overhangLimits";
import { latchShapeMeasures, MAX_LID_LATCH_GRIP as MAX_LATCH_GRIP, MAX_LID_LATCH_WIDTH as MAX_LATCH_WIDTH, MIN_LID_LATCH_GRIP as MIN_LATCH_GRIP, MIN_LID_LATCH_WIDTH as MIN_LATCH_WIDTH } from "@/lib/lidLatch";
import {
  GRIDFINITY_LABEL_FONTS,
  MAX_CORNER_RELIEF,
  MAX_DRILL_POINT_ANGLE,
  MAX_GEAR_TEETH,
  MAX_GRIDFINITY_LABEL_WEDGE_ANGLE,
  MAX_RATCHET_TOOTH_DEPTH,
  MAX_HIRTH_STEEP_FLANK,
  MAX_HIRTH_TEETH,
  MAX_LATCH_SPACING,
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
  MAX_PULLEY_THRUST_RING_DIAMETER,
  MAX_PULLEY_THRUST_RING_HEIGHT,
  MAX_SKADIS_ARM,
  MAX_SKADIS_ARM_THICKNESS,
  MAX_SKADIS_FILLET,
  MAX_SKADIS_FORK_GAP,
  MAX_SKADIS_LABEL,
  MAX_SKADIS_LABEL_THICKNESS,
  MAX_SKADIS_NOTCH_DEPTH,
  MAX_SKADIS_NOTCH_WIDTH,
  MAX_SKADIS_OPENING,
  MAX_SKADIS_ROUND,
  MAX_SKADIS_TIP,
  MIN_CORNER_RELIEF,
  MIN_DRILL_POINT_ANGLE,
  MIN_SHAPE_FLARE,
  MAX_SHAPE_FLARE,
  FLARE_KINDS,
  MIN_GEAR_TEETH,
  MIN_RATCHET_TOOTH_DEPTH,
  MIN_GRIDFINITY_LABEL_TEXT_SIZE,
  MIN_GRIDFINITY_LABEL_WEDGE_ANGLE,
  normalizeGridfinityLabelCatchHeight,
  normalizeGridfinityLabelWedgePull,
  MIN_HIRTH_STEEP_FLANK,
  MIN_HIRTH_TEETH,
  MIN_HIRTH_TOOTH_HEIGHT,
  MIN_BEARING_BORE,
  MAX_BEARING_BORE,
  MIN_BEARING_OUTER_DIAMETER,
  MAX_BEARING_OUTER_DIAMETER,
  MIN_BEARING_WIDTH,
  MAX_BEARING_WIDTH,
  MIN_BEARING_CLEARANCE,
  MAX_BEARING_CLEARANCE,
  MIN_BEARING_RIDGE_DEPTH,
  MAX_BEARING_RIDGE_DEPTH,
  MIN_PULLEY_BELT_WIDTH,
  MIN_PULLEY_DIAMETER,
  MIN_PULLEY_FLANGE_RISE,
  MIN_PULLEY_GROOVE_ANGLE,
  MIN_PULLEY_GROOVE_DEPTH,
  MIN_PULLEY_GROOVE_WIDTH,
  MIN_PULLEY_ROPE_DIAMETER,
  MIN_PULLEY_TEETH,
  MIN_PULLEY_THRUST_RING_DIAMETER,
  MIN_PULLEY_THRUST_RING_HEIGHT,
  PULLEY_BEARINGS,
  PULLEY_GROOVES,
  MIN_SKADIS_ARM,
  MIN_SKADIS_ARM_THICKNESS,
  MIN_SKADIS_FORK_GAP,
  MIN_SKADIS_LABEL,
  MIN_SKADIS_LABEL_THICKNESS,
  MIN_SKADIS_NOTCH_DEPTH, MAX_SKADIS_SLOT_CHAMFER, MAX_SKADIS_SPLIT_BED, MIN_SKADIS_SCREW_SPACING, MAX_SKADIS_SCREW_SPACING, MIN_SKADIS_SCREW_SIZE, MAX_SKADIS_SCREW_SIZE, MIN_SKADIS_PATTERN_RIB, MAX_SKADIS_PATTERN_RIB, MAX_SKADIS_DIVIDERS, MIN_SKADIS_DIVIDER_THICKNESS, MAX_SKADIS_DIVIDER_THICKNESS, MIN_SKADIS_DIVIDER_HEIGHT,
  MIN_SKADIS_NOTCH_WIDTH,
  MIN_SKADIS_OPENING,
  MIN_SLOT_END_RATIO,
  PORT_PROFILES,
  MAX_T_CLIP_SEAT_WALL,
  T_CLIP_SEAT_THICKNESS,
  normalizeSkadisCompartmentWidths,
  normalizeSkadisHookMarks,
  normalizeSkadisHookCount,
  ratchetDirectionOf,
  normalizeGridfinityLabelOutsideLength,
  normalizeGridfinityLabelOutsideWidth,
} from "@/lib/shapeSettingLimits";
import { MAX_EGG_CRACK_AT, MAX_EGG_CRACK_DEPTH, MAX_EGG_CRACK_WIDTH, MAX_EGG_TEETH, MAX_EGG_TOOTH_HEIGHT, MIN_EGG_CRACK_AT, MIN_EGG_CRACK_DEPTH, MIN_EGG_CRACK_WIDTH, MIN_EGG_TEETH, MIN_EGG_TOOTH_HEIGHT } from "@/lib/eggCrack";
import { isShapedBottomMode, MAX_SHAPED_BULGE, MAX_SHAPED_RIM, MAX_SHAPED_WALL, MAX_SHAPED_WIDEST, MIN_SHAPED_WIDEST, normalizeShapedWall } from "@/lib/shapedCylinderSettings";
import {
  isTurningKnobHexSize,
  isTurningKnobInsertSize,
  normalizeTurningKnobCenter,
  normalizeTurningKnobGrip,
  normalizeTurningKnobPocketSide,
  TURNING_KNOB_MAX_DIAMETER,
  TURNING_KNOB_MAX_FLUTES,
  TURNING_KNOB_MAX_HEIGHT,
  TURNING_KNOB_MAX_LOBES,
  TURNING_KNOB_MAX_POCKET_DEPTH,
  TURNING_KNOB_MAX_POCKET_ROOM,
  TURNING_KNOB_MIN_FLUTE_DEPTH,
  TURNING_KNOB_MIN_FLUTES,
  TURNING_KNOB_MIN_LOBES,
  TURNING_KNOB_MIN_TIP_RADIUS,
} from "@/lib/turningKnobSettings";
import {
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
  normalizeShelfConnectorAlign,
  normalizeShelfConnectorBrace,
  normalizeShelfConnectorType,
} from "@/lib/shelfConnectorSettings";
import { EGG_OPEN_WALL_MAX_CELL, EGG_OPEN_WALL_MAX_SEED, EGG_OPEN_WALL_MAX_WEB, EGG_OPEN_WALL_MIN_CELL, EGG_OPEN_WALL_MIN_WEB, isEggParts, MAX_EGG_BASE, MAX_EGG_BEAD, MAX_EGG_GAP, MAX_EGG_HOLE, MAX_EGG_NECK, MAX_EGG_PITCH, MAX_EGG_SIDES, MAX_EGG_SIZE, MAX_EGG_WALL, MAX_EGG_WIDEST, MIN_EGG_BEAD, MIN_EGG_GAP, MIN_EGG_NECK, MIN_EGG_PITCH, MIN_EGG_SIDES, MIN_EGG_SIZE, MIN_EGG_WALL, MIN_EGG_WIDEST, normalizeEggSides } from "@/lib/eggPlan";
import type { CustomSnapGrid, CustomSnapGridSize, FlushFacesMode, GridSize, HistoryRetentionLimit, HoleColorMode, MeasurementAccuracy, ShapeCustomization, ShapeCustomizationMap, ShapeKind, WorkplaneWorkspaceSettings, MouseScheme } from "@/types/layerling";
import { formatLengthWithUnit, lengthDisplayUnit, normalizeScaleForUnits, showsInchFractions } from "@/lib/measurementUnits";
import { DEFAULT_IMPERIAL_GRID_BLOCK_PRESET, DEFAULT_METRIC_GRID_BLOCK_PRESET, DEFAULT_EDGE_LINE_COLOR, DEFAULT_LIGHT_AZIMUTH, DEFAULT_LIGHT_ELEVATION, DEFAULT_SKETCH_BACKGROUND, DEFAULT_SKETCH_GRID_COLOR, DEFAULT_SKETCH_PLATE_COLOR, DEFAULT_WORKPLANE_BACKGROUND, DEFAULT_WORKPLANE_GRID_COLOR, DEFAULT_WORKPLANE_SURFACE_COLOR, inchGridPresetMm } from "@/lib/workplaneGridDefaults";
import { isThreadProfile } from "@/lib/threadProfiles";
import { isTextFontName } from "@/lib/textFontNames";
import { MAX_THREAD_DIAMETER, MAX_THREAD_QUALITY, MIN_THREAD_DIAMETER, MIN_THREAD_QUALITY } from "@/lib/threadDiameterLimits";
import { MAX_TEXT_LENGTH } from "@/lib/textLength";
import { normalizeHexColor } from "@/lib/coloredImport";
import { DEFAULT_WHEEL_DRAG_STEP, DEFAULT_WHEEL_TURN_STEP, normalizeWheelStep } from "@/lib/wheelValueStep";
import { normalizePlateNames, normalizePlatesPerRow } from "@/lib/buildPlateNames";
import { normalizeFilamentNumbers } from "@/lib/filamentNumbers";
import { TORUS_MAX_TUBE_RATIO, TORUS_MIN_TUBE_RATIO } from "@/lib/torusShape";
import { pattiesSettingsInput, normalizePatties } from "@/lib/pattiesSettings";
import { CAGED_LADDER_KEYS, CAGED_LADDER_LIMITS } from "@/lib/cagedLadderLimits";
import { isMarbleTrackChoice, MARBLE_TRACK_CHOICES, MARBLE_TRACK_KEYS, MARBLE_TRACK_LIMITS } from "@/lib/marbleTrack";
import { HOUSE_ROOF_KEYS, HOUSE_ROOF_LIMITS, HOUSE_ROOF_TYPES } from "@/lib/houseRoofLimits";
import { ENTRY_STAIRS_KEYS, ENTRY_STAIRS_LIMITS, ENTRY_STAIRS_RAILINGS, ENTRY_STAIRS_STYLES } from "@/lib/entryStairs";
import { isLatticeTowerChoice, LATTICE_TOWER_CHOICES, LATTICE_TOWER_KEYS, LATTICE_TOWER_LIMITS } from "@/lib/latticeTowerLimits";
import { isPanelScaleChoice, isPanelScaleSwitch, isPanelScaleText, normalizePanelScaleLabels, PANEL_SCALE_CHOICES, PANEL_SCALE_KEYS, PANEL_SCALE_LIMITS } from "@/lib/panelScaleLimits";
import { isWheelChoice, isWheelCount, isWheelSwitch, isWheelText, normalizeWheelText, WHEEL_CHOICES, WHEEL_LIMITS, wheelKeysOf, type WheelNumberKey } from "@/lib/modelWheel";
import { GRATING_PLATFORM_BARS_ALONG, GRATING_PLATFORM_GRATINGS, GRATING_PLATFORM_KEYS, GRATING_PLATFORM_LIMITS, GRATING_PLATFORM_OPENINGS, GRATING_PLATFORM_SWITCHES, type GratingPlatformNumberKey, type GratingPlatformSwitchKey } from "@/lib/gratingPlatformLimits";
import { BRICK_ALL_TYPES, BRICK_KEYS, BRICK_LIMITS, BRICK_PITCH_LIMITS, BRICK_SCALE_CHOICES, BRICK_STUDS, BRICK_WALL_LIMITS, type BrickNumberKey } from "@/lib/brickLimits";
import { BRAILLE_KEYS, BRAILLE_LIMITS, BRAILLE_PLATE_MAX_SIZE, normalizeBraillePlateSize, normalizeBrailleText, type BrailleNumberKey } from "@/lib/brailleLimits";
import { readViewHabits, viewHabitsIn, type ViewHabits } from "@/lib/viewHabits";
import { WINDOW_FRAME_MAX_BAR, WINDOW_FRAME_MAX_CELLS, WINDOW_FRAME_MIN_BAR } from "@/lib/windowFrameLayout";
import { normalizeTextEdge } from "@/lib/textEdge";
import { MIN_MAGNET_POCKET_GAP } from "@/lib/magnetPocketLimits";
import { isPipeClampScrewSize, MAX_PIPE_CLAMP_EAR_LENGTH, MAX_PIPE_CLAMP_SPACER_THICKNESS, MIN_PIPE_CLAMP_SPACER_THICKNESS, MAX_PIPE_CLAMP_DIAMETER, MAX_PIPE_CLAMP_SLOT_DEPTH, MAX_PIPE_CLAMP_SLOT_PITCH, MAX_PIPE_CLAMP_SLOT_WIDTH, MIN_PIPE_CLAMP_SLOT_DEPTH, MIN_PIPE_CLAMP_SLOT_PITCH, MIN_PIPE_CLAMP_SLOT_WIDTH, MAX_PIPE_CLAMP_GAP, MAX_PIPE_CLAMP_PLAY, MAX_PIPE_CLAMP_SCREW_ROWS, MIN_PIPE_CLAMP_SCREW_ROWS, MAX_PIPE_CLAMP_WALL, MIN_PIPE_CLAMP_DIAMETER, MIN_PIPE_CLAMP_GAP, MIN_PIPE_CLAMP_PLAY, MIN_PIPE_CLAMP_WALL } from "@/lib/pipeClampLimits";
import type { PortProfile } from "@/types/layerling";

export const DEFAULT_SNAP_GRID: GridSize = "1.0 mm";
export const BRICK_SNAP_STEP = 8;
// Used only when the snap grid is off: fine steps, since that is why the grid is switched off (#293).
// An arrow moves 0.01 mm (#370, as in Tinkercad); Shift as many times that as with a grid.
export const KEYBOARD_NUDGE_FALLBACK_STEP = 0.01;
// Shift has always moved five times as far as a plain arrow press.
export const KEYBOARD_NUDGE_COARSE_FACTOR = 5;
export const KEYBOARD_NUDGE_FINE_DIVISOR = 5;
export const MIN_WORKSPACE_SIZE = 60;
export const MAX_WORKSPACE_SIZE = 5000;
export const MIN_GRID_BLOCK_SIZE = 1;
export const MAX_GRID_BLOCK_SIZE = 200;
export const MIN_CUSTOM_SHAPE_DIMENSION = 0.01;
export const MAX_CUSTOM_SHAPE_DIMENSION = 2000;
export const MAX_HIGH_RESOLUTION_SIDES = 512;
export const MAX_HIGH_RESOLUTION_STEPS = 256;

// How many triangles the exact kernel is handed for a cut, merge or intersection
// with an imported mesh. It works on the main thread: around a second for a few
// hundred thousand triangles, noticeably longer towards the upper end, so the
// default stays where a slower computer still answers within seconds.
export const DEFAULT_BOOLEAN_TRIANGLE_LIMIT = 250_000;
export const MIN_BOOLEAN_TRIANGLE_LIMIT = 10_000;
export const MAX_BOOLEAN_TRIANGLE_LIMIT = 5_000_000;
export const BOOLEAN_TRIANGLE_LIMIT_STEP = 10_000;
// Named choices for the limit; the free number field remains for other values.
export const BOOLEAN_TRIANGLE_LIMIT_PRESETS = [
  { id: "older", limit: 100_000 },
  { id: "normal", limit: DEFAULT_BOOLEAN_TRIANGLE_LIMIT },
  { id: "fast", limit: 1_000_000 },
] as const;
export type BooleanTriangleLimitPreset = (typeof BOOLEAN_TRIANGLE_LIMIT_PRESETS)[number]["id"];

export function booleanTriangleLimitPreset(limit: number): BooleanTriangleLimitPreset | null {
  return BOOLEAN_TRIANGLE_LIMIT_PRESETS.find((preset) => preset.limit === limit)?.id ?? null;
}

/** The hole opacity slider's range in percent (#1566); 0 stands for automatic. */
export const HOLE_OPACITY_MIN = 10;
export const HOLE_OPACITY_MAX = 90;
/** What automatic means: holes as they were drawn before the slider, plain and with Show holes more clearly. */
export const HOLE_OPACITY_AUTO = 52;
export const HOLE_OPACITY_AUTO_STRONG = 72;

/** The hole opacity in percent the view uses, with automatic resolved. */
export function effectiveHoleOpacity(workspace: Pick<WorkplaneWorkspaceSettings, "holeOpacity" | "strongHoles">) {
  return workspace.holeOpacity || (workspace.strongHoles ? HOLE_OPACITY_AUTO_STRONG : HOLE_OPACITY_AUTO);
}

/** The colour of holes with a colour of one's own (#3074) until one is chosen; far from the grey, so the choice shows at once. */
export const DEFAULT_HOLE_COLOR = "#dc5252";

export const DEFAULT_WORKPLANE_WORKSPACE: WorkplaneWorkspaceSettings = {
  width: 200,
  depth: 200,
  sizePreset: "200 x 200 mm",
  printer: "",
  gridBlockSize: 5,
  gridBlockPreset: "5 mm",
  gridColor: DEFAULT_WORKPLANE_GRID_COLOR,
  gridMajorInterval: 5,
  gridMajorColor: "",
  background: DEFAULT_WORKPLANE_BACKGROUND,
  surfaceColor: DEFAULT_WORKPLANE_SURFACE_COLOR,
  surfaceOpacityBelow: 100,
  showAxes: true,
  showPlateLabels: true,
  warnBedOverhang: true,
  gridLinesGrow: true,
  edgeLines: false,
  edgeColor: DEFAULT_EDGE_LINE_COLOR,
  strongHoles: false,
  holeOpacity: 0,
  holeColorMode: "grey",
  holeColor: DEFAULT_HOLE_COLOR,
  flushFaces: "hatch",
  showShadows: true,
  cameraInertia: true,
  fastMode: false,
  shadeContrast: 0,
  softLighting: false,
  shadowStrength: 100,
  shadowSoftness: 0,
  lightAzimuth: DEFAULT_LIGHT_AZIMUTH,
  lightElevation: DEFAULT_LIGHT_ELEVATION,
  sketchBackground: DEFAULT_SKETCH_BACKGROUND,
  sketchGridColor: DEFAULT_SKETCH_GRID_COLOR,
  sketchGridMajorColor: "",
  sketchPlateColor: DEFAULT_SKETCH_PLATE_COLOR,
  overhangAngle: DEFAULT_OVERHANG_ANGLE,
  showGrid: true,
  clickToPlaceShapes: true,
  selectBeforeMove: false,
  frameByDirection: false,
  pasteCentered: false,
  moveAlongShapeAxes: false,
  showShapeWorkplaneWhileMoving: false,
  doubleClickOpensSketch: true,
  doubleClickOpensGroup: true,
  doubleClickCentersView: true,
  objectSnap: true,
  snapHighlight: false,
  stlAsDownload: false,
  lylAsDownload: false,
  confirmTabClose: false,
  dimensionsAlwaysVisible: true,
  dimensionAxisColors: false,
  showRotationAngles: true,
  rotationArrowsOnPlate: false,
  showSlideArrows: true,
  showHoverHints: true,
  hoverHintsOffOnWorkplaneOnly: false,
  showToolCards: true,
  startWithScrollbars: false,
  viewBarOpensOnHover: false,
  showStepNotices: true,
  viewCubeKeepsTurn: false,
  viewCubeSideLock: false,
  viewCentredOnOpenArea: true,
  zoomSpeed: 5,
  showFieldStepButtons: false,
  wheelFieldStep: 0,
  wheelDragStep: DEFAULT_WHEEL_DRAG_STEP,
  wheelTurnStep: DEFAULT_WHEEL_TURN_STEP,
  panSpeed: 5,
  mouseScheme: "layerling",
  units: "Metric (Default)",
  inchFormat: "fraction",
  scale: "1:1 (millimeters)",
  accuracy: 2,
  historyLimit: 100,
  booleanTriangleLimit: DEFAULT_BOOLEAN_TRIANGLE_LIMIT,
  customSnapGrids: [],
  shapeCustomizations: {},
};

export const ZOOM_SPEED_SLIDER_MIN = 1;
/** The slider's top. Up to 10 it is the range it always had; the steps above go on at the same rate (#331). */
export const ZOOM_SPEED_SLIDER_MAX = 14;
const ZOOM_SPEED_STEPS_TO_FAST = 9;
const ZOOM_SPEED_FAST_TO_SLOW = 20;
/** Each slider step changes the rate by this factor, in the first ten steps and above them. */
const ZOOM_SPEED_STEP = ZOOM_SPEED_FAST_TO_SLOW ** (1 / ZOOM_SPEED_STEPS_TO_FAST);
// OrbitControls.zoomSpeed at the default slider position. The old mapping was
// 0.28 + slider * 0.09, which left the fast end only about three times the slow end.
export const DEFAULT_ORBIT_ZOOM_SPEED = 0.73;

/**
 * Maps the zoom slider onto OrbitControls.zoomSpeed.
 * Each wheel event scales camera distance by 0.95^(zoomSpeed * |deltaY| / 100),
 * so this value is the zoom rate. The curve is geometric: from 1 to 10 the fast end is
 * twenty times the slow end, the default slider position keeps the old rate, and the
 * steps from 10 to the top go on with the same factor per step.
 */
export function orbitControlsZoomSpeed(slider: number): number {
  const position = Number.isFinite(slider)
    ? Math.min(ZOOM_SPEED_SLIDER_MAX, Math.max(ZOOM_SPEED_SLIDER_MIN, slider))
    : DEFAULT_WORKPLANE_WORKSPACE.zoomSpeed;
  const slowest = DEFAULT_ORBIT_ZOOM_SPEED / ZOOM_SPEED_STEP ** (DEFAULT_WORKPLANE_WORKSPACE.zoomSpeed - ZOOM_SPEED_SLIDER_MIN);
  return slowest * ZOOM_SPEED_STEP ** (position - ZOOM_SPEED_SLIDER_MIN);
}

export const MOUSE_SCHEMES = ["layerling", "fusion", "solidworks", "slicer"] as const satisfies readonly MouseScheme[];

/** The mouse scheme a saved setting names; one it does not know leaves `fallback`. */
export function normalizeMouseScheme(value: unknown, fallback: MouseScheme): MouseScheme {
  return MOUSE_SCHEMES.find((scheme) => scheme === value) ?? fallback;
}

export const HOLE_COLOR_MODES = ["grey", "body", "custom"] as const satisfies readonly HoleColorMode[];

/** The colour holes are drawn in (#3074); anything unknown is the fallback. */
export function normalizeHoleColorMode(value: unknown, fallback: HoleColorMode = "grey"): HoleColorMode {
  return HOLE_COLOR_MODES.find((mode) => mode === value) ?? fallback;
}

export const FLUSH_FACES_MODES = ["calm", "flicker", "hatch"] as const satisfies readonly FlushFacesMode[];

/**
 * How flush faces between two bodies are drawn (#2902). Reads legacy pre-release `flushHatch` / `flushFlicker`
 * booleans when `flushFaces` is absent so saved test designs migrate cleanly; old fields are never written back.
 */
export function normalizeFlushFaces(
  value: unknown,
  legacyFlicker?: unknown,
  legacyHatch?: unknown,
  fallback: FlushFacesMode = "hatch",
): FlushFacesMode {
  const known = FLUSH_FACES_MODES.find((mode) => mode === value);
  if (known) return known;
  if (legacyHatch === true) return "hatch";
  if (legacyFlicker === true) return "flicker";
  return fallback;
}

export const PAN_SPEED_SLIDER_MIN = 1;
export const PAN_SPEED_SLIDER_MAX = 9;
/** Each pan slider step changes the rate by this factor: the left end is half the middle, the right end twice. */
const PAN_SPEED_STEP = 2 ** (1 / 4);

/**
 * Maps the pan slider onto OrbitControls.panSpeed (#1553).
 * At 1 the point you grab at the depth of the view's centre stays under the cursor; the middle of the
 * slider gives that. It was fixed at 0.65 before, so the view moved slower than the mouse.
 */
export function orbitControlsPanSpeed(slider: number): number {
  const position = Number.isFinite(slider)
    ? Math.min(PAN_SPEED_SLIDER_MAX, Math.max(PAN_SPEED_SLIDER_MIN, slider))
    : DEFAULT_WORKPLANE_WORKSPACE.panSpeed;
  return PAN_SPEED_STEP ** (position - DEFAULT_WORKPLANE_WORKSPACE.panSpeed);
}

/**
 * The slider position the buttons and keys +/- always step at. They do not follow the slider:
 * a trackpad wants it high, and there a single step jumped too far. At the default position a
 * step is the button's own multiplier, as it was for anyone who never moved the slider.
 */
const ZOOM_BUTTON_SLIDER_POSITION = DEFAULT_WORKPLANE_WORKSPACE.zoomSpeed;

/** The distance multipliers of one zoom step, shared by the toolbar buttons and the keys +/-. */
export const ZOOM_STEP_IN = 0.72;
export const ZOOM_STEP_OUT = 1.28;

/** Raises a fixed distance multiplier by the rate at ZOOM_BUTTON_SLIDER_POSITION. */
export function zoomDistanceScale(step: number): number {
  return step ** (orbitControlsZoomSpeed(ZOOM_BUTTON_SLIDER_POSITION) / DEFAULT_ORBIT_ZOOM_SPEED);
}

const METRIC_SNAP_GRIDS: GridSize[] = ["Off", "0.1 mm", "0.25 mm", "0.5 mm", "1.0 mm", "2.0 mm", "5.0 mm", "Brick"];
const IMPERIAL_SNAP_GRIDS: GridSize[] = ["Off", "1/64 in", "1/32 in", "1/16 in", "1/8 in", "1/4 in", "1/2 in", "1 in"];
const fixedSnapGrids: GridSize[] = [...METRIC_SNAP_GRIDS, ...IMPERIAL_SNAP_GRIDS.filter((size) => size !== "Off")];

export const MIN_CUSTOM_SNAP_GRID = 0.01;
export const MAX_CUSTOM_SNAP_GRID = 1000;
export const MAX_CUSTOM_SNAP_GRIDS = 12;
export const MAX_CUSTOM_SNAP_GRID_NAME = 32;
/** A custom measure snaps whole, halved and quartered: 1U, 0.5U and 0.25U (and with it 0.75U). */
export const CUSTOM_SNAP_GRID_DIVISORS = [1, 2, 4] as const;

/** The divisors a custom measure is offered with: all three, or only the whole when it is set to that (#329). */
export function customSnapGridDivisors(grid: { wholeOnly?: boolean }): readonly number[] {
  return grid.wholeOnly ? [1] : CUSTOM_SNAP_GRID_DIVISORS;
}
const CUSTOM_SNAP_GRID_FRACTIONS: Record<number, string> = { 1: "1", 2: "½", 4: "¼" };

function cleanCustomSnapSize(value: number) {
  return Number(Math.min(MAX_CUSTOM_SNAP_GRID, Math.max(MIN_CUSTOM_SNAP_GRID, value)).toFixed(4));
}

export function customSnapGridSize(size: number, divisor: number): CustomSnapGridSize {
  return `custom:${cleanCustomSnapSize(size)}:${divisor}`;
}

/** The measure and divisor a custom snap step stands for, or null for any other value. */
export function parseCustomSnapGrid(value: unknown): { size: number; divisor: number } | null {
  if (typeof value !== "string") return null;
  const match = /^custom:(\d+(?:\.\d+)?):(\d+)$/.exec(value);
  if (!match) return null;
  const size = Number(match[1]);
  const divisor = Number(match[2]);
  if (!(CUSTOM_SNAP_GRID_DIVISORS as readonly number[]).includes(divisor)) return null;
  if (!Number.isFinite(size) || size < MIN_CUSTOM_SNAP_GRID || size > MAX_CUSTOM_SNAP_GRID) return null;
  return { size, divisor };
}

export function normalizeCustomSnapGrids(value: unknown, fallback: CustomSnapGrid[] = []): CustomSnapGrid[] {
  if (!Array.isArray(value)) return fallback;
  const grids: CustomSnapGrid[] = [];
  for (const entry of value) {
    if (grids.length >= MAX_CUSTOM_SNAP_GRIDS) break;
    if (!entry || typeof entry !== "object") continue;
    const { name, size } = entry as { name?: unknown; size?: unknown };
    if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) continue;
    grids.push({
      name: typeof name === "string" ? sliceStartSafe(name.trim(), MAX_CUSTOM_SNAP_GRID_NAME) : "",
      size: cleanCustomSnapSize(size),
      ...((entry as { wholeOnly?: unknown }).wholeOnly === true ? { wholeOnly: true } : {}),
    });
  }
  return grids;
}

/**
 * The custom measures with the one at `from` moved to `to`. Their order is the order the snap menu lists them in,
 * after the fixed steps (Discussion #2122).
 */
export function moveCustomSnapGrid<T>(grids: readonly T[], from: number, to: number): T[] {
  const moved = [...grids];
  if (from < 0 || from >= moved.length) return moved;
  const [grid] = moved.splice(from, 1);
  moved.splice(Math.max(0, Math.min(to, moved.length)), 0, grid);
  return moved;
}

/** The custom measures from small to large, once, as "Sort by size" does (Discussion #2122); equal sizes keep their order. */
export function sortCustomSnapGridsBySize(grids: readonly CustomSnapGrid[]): CustomSnapGrid[] {
  return [...grids].sort((a, b) => a.size - b.size);
}

/** The snap steps offered for a unit system: inch fractions for Imperial, millimetres otherwise. */
export function snapGridOptionsForUnits(units: string): GridSize[] {
  return units === "Imperial" ? IMPERIAL_SNAP_GRIDS : METRIC_SNAP_GRIDS;
}

/** The snap menu: the steps of the unit system, then each custom measure whole, halved and quartered (or just whole, as set). */
export function snapGridOptions(units: string, customGrids: CustomSnapGrid[] = []): GridSize[] {
  const custom = customGrids.flatMap((grid) => customSnapGridDivisors(grid).map((divisor) => customSnapGridSize(grid.size, divisor)));
  return [...snapGridOptionsForUnits(units), ...new Set(custom)];
}

/**
 * The snap step a key picks from the snap menu (#748): Alt+1 to Alt+9 and Alt+0 take that entry of the
 * menu, so Alt+1 turns snapping off; comma and period step one entry finer or coarser. Off counts as finer than
 * the finest step: comma goes there from the finest step, period leaves it for the finest step.
 * The digit comes from the key's position, since Option+digit types a sign on the Mac. Null when the key
 * picks nothing or the step would stay the same.
 */
export function snapGridForShortcut(
  event: Pick<KeyboardEvent, "key" | "code" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey">,
  options: GridSize[],
  current: GridSize,
): GridSize | null {
  if (event.ctrlKey || event.metaKey) return null;
  let next: GridSize | undefined;
  const digit = /^Digit(\d)$/.exec(event.code);
  if (event.altKey) {
    if (event.shiftKey || !digit) return null;
    next = options[(Number(digit[1]) + 9) % 10];
  } else if ((event.key === "," || event.key === ".") && event.code !== "NumpadDecimal") {
    const steps: GridSize[] = options.filter((size) => size !== "Off");
    const index = steps.indexOf(current);
    if (index < 0) next = event.key === "." ? steps[0] : undefined;
    else if (index === 0 && event.key === "," && options.includes("Off")) next = "Off";
    else next = steps[index + (event.key === "." ? 1 : -1)];
  }
  return next && next !== current ? next : null;
}

/**
 * What a custom snap step is called in a menu: "½ × MX Key Unit". A step whose
 * measure is no longer in the list keeps working and shows its length (in the
 * workspace's unit when given, millimetres otherwise).
 */
export function customSnapGridLabel(
  value: unknown,
  customGrids: CustomSnapGrid[] = [],
  workspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] },
): string | null {
  const parsed = parseCustomSnapGrid(value);
  if (!parsed) return null;
  const fallbackWorkspace = workspace
    ? (() => {
        const unit = lengthDisplayUnit(workspace);
        const inches = parsed.size / unit.millimetersPerUnit;
        const exactSixtyFourth = Math.abs(inches * 64 - Math.round(inches * 64)) < 1e-4;
        return unit.label === "in" && showsInchFractions(workspace) && !exactSixtyFourth
          ? { ...workspace, inchFormat: "decimal" as const, accuracy: 4 as MeasurementAccuracy }
          : { ...workspace, accuracy: 4 as MeasurementAccuracy };
      })()
    : null;
  const fallbackSize = fallbackWorkspace ? formatLengthWithUnit(parsed.size, fallbackWorkspace) : `${parsed.size} mm`;
  const name = customGrids.find((grid) => grid.size === parsed.size)?.name.trim() || fallbackSize;
  // Used whole, a grid carries its name alone: "10 mm", not "1 × 10 mm" (#329).
  if (parsed.divisor === 1) return name;
  return `${CUSTOM_SNAP_GRID_FRACTIONS[parsed.divisor] ?? `1/${parsed.divisor}`} × ${name}`;
}

/**
 * The plate's grid for a unit system: an inch preset with Imperial, a
 * millimetre one otherwise. A preset of the other system (a design set to
 * Imperial before inch grids existed, or switched back to metric) gives way
 * to the usual default; a custom size stays as it is.
 */
export function gridBlockForUnits(units: string, preset: string, size: number): { gridBlockPreset: string; gridBlockSize: number } {
  const inchMm = inchGridPresetMm(preset);
  if (units === "Imperial") {
    if (inchMm !== null) return { gridBlockPreset: preset, gridBlockSize: inchMm };
    if (preset === "Custom") return { gridBlockPreset: preset, gridBlockSize: size };
    return { gridBlockPreset: DEFAULT_IMPERIAL_GRID_BLOCK_PRESET, gridBlockSize: inchGridPresetMm(DEFAULT_IMPERIAL_GRID_BLOCK_PRESET)! };
  }
  if (inchMm !== null) return { gridBlockPreset: DEFAULT_METRIC_GRID_BLOCK_PRESET, gridBlockSize: Number.parseFloat(DEFAULT_METRIC_GRID_BLOCK_PRESET) };
  return { gridBlockPreset: preset, gridBlockSize: size };
}

/**
 * The workspace in another unit system, as the unit field of the settings makes it: the plate's grid follows
 * (an inch preset with Imperial, a millimetre one otherwise) and the scale is one the system has (#422). The
 * snap step follows through `snapGridForUnits`. The grid of the system left behind is remembered, so switching
 * to inches and back brings "1 mm" back and not the usual 5 mm (#442).
 */
export function workspaceForUnits<T extends Pick<WorkplaneWorkspaceSettings, "units" | "gridBlockPreset" | "gridBlockSize" | "scale"> & { gridBlockOtherUnits?: string }>(workspace: T, units: string): T {
  if (units === workspace.units) return workspace;
  // Metric and Bricks share the millimetre grid: between them only the system and its scale change, so the inch grid remembered from before survives (Issue #2884, AG round 1).
  if ((workspace.units === "Imperial") === (units === "Imperial")) {
    const next = { ...workspace, units };
    return { ...next, scale: normalizeScaleForUnits(next.units, next.scale) };
  }
  const remembered = workspace.gridBlockOtherUnits;
  const arrivingInInches = units === "Imperial";
  const rememberedFits = remembered !== undefined && remembered !== "Custom" && (inchGridPresetMm(remembered) !== null) === arrivingInInches;
  const grid = rememberedFits
    ? { gridBlockPreset: remembered, gridBlockSize: inchGridPresetMm(remembered) ?? Number.parseFloat(remembered) }
    : gridBlockForUnits(units, workspace.gridBlockPreset, workspace.gridBlockSize);
  // A custom size goes with the user to the other system as it is, so only a preset is worth remembering.
  const left = workspace.gridBlockPreset !== "Custom" ? workspace.gridBlockPreset : remembered;
  const next = { ...workspace, units, ...grid, gridBlockOtherUnits: left };
  return { ...next, scale: normalizeScaleForUnits(next.units, next.scale) };
}

/** Keeps the current snap step when the unit system offers it, else the usual default (1.0 mm or 1/8 in). */
export function snapGridForUnits(units: string, snap: GridSize): GridSize {
  // A measure of the user's own is millimetres whatever the plate is ruled in.
  if (parseCustomSnapGrid(snap)) return snap;
  if (snapGridOptionsForUnits(units).includes(snap)) return snap;
  return units === "Imperial" ? "1/8 in" : DEFAULT_SNAP_GRID;
}
const customizableShapeKinds: ShapeKind[] = [
  "box", "roundedBox", "cylinder", "slot", "ellipse", "sphere", "sketch", "scribble", "cone", "pyramid", "trapezohedron", "roof", "text", "roundRoof",
  "halfSphere", "paraboloid", "curvedCone", "shapedCylinder", "head", "egg", "torus", "tube", "bentTube", "pipeFitting", "star", "heart", "crescent", "sector", "gear", "hirth", "pulley", "bearing", "patties", "honeycomb", "hinge", "knurl", "dovetail", "skadis", "screwBoss", "snapFit", "latch", "rib", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "turningKnob", "shelfConnector", "teardrop", "keyhole", "arrow", "port", "loft", "vase", "thread", "spring", "gridfinity", "ring", "wedge", "cove", "profileBar", "corrugatedSheet", "gemstone", "archPart", "pictureFrame", "lithophane", "lithophaneStand", "windowFrame", "vesaPlate", "pipeClamp", "cagedLadder", "entryStairs", "houseRoof", "marbleTrack", "gratingPlatform", "latticeTower", "panelScale", "tyre", "rim", "brick", "braille", "polygon", "icosahedron", "ruler", "mesh",
];

function numberOrDefault(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** A hole's opacity in percent, 10 to 90, or 0 for automatic (#1566). */
function holeOpacityOrAuto(value: unknown, fallback: number) {
  const percent = Math.round(numberOrDefault(value, fallback));
  return percent <= 0 ? 0 : Math.max(HOLE_OPACITY_MIN, Math.min(HOLE_OPACITY_MAX, percent));
}

function stringOrDefault(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function colorOrDefault(value: unknown, fallback: string) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value : fallback;
}

function booleanOrDefault(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function accuracyOrDefault(value: unknown, fallback: MeasurementAccuracy) {
  return value === 1 || value === 2 || value === 3 ? value : fallback;
}

function historyLimitOrDefault(value: unknown, fallback: HistoryRetentionLimit): HistoryRetentionLimit {
  if (value === "unlimited") return value;
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(5000, Math.max(1, Math.round(value)));
}

function booleanTriangleLimitOrDefault(value: unknown, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_BOOLEAN_TRIANGLE_LIMIT, Math.max(MIN_BOOLEAN_TRIANGLE_LIMIT, Math.round(value)));
}

function optionalShapeDimension(value: unknown, fallback: number | undefined) {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_CUSTOM_SHAPE_DIMENSION, Math.max(MIN_CUSTOM_SHAPE_DIMENSION, value));
}

function optionalShapeNumber(value: unknown, fallback: number | undefined, min: number, max: number, integer = false) {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const normalized = Math.min(max, Math.max(min, value));
  return integer ? Math.round(normalized) : normalized;
}

/** Four corner radii of a Rounded box, each a finite number clamped to 0 … half the largest size; anything else is none. */
function shapeCornerFillets(value: unknown): [number, number, number, number] | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  if (!value.every((radius) => typeof radius === "number" && Number.isFinite(radius))) return undefined;
  return value.map((radius: number) => Math.min(MAX_CUSTOM_SHAPE_DIMENSION / 2, Math.max(0, radius))) as [number, number, number, number];
}

function optionalShapeText(value: unknown, fallback: string | undefined, maxLength: number) {
  if (value === undefined) return fallback;
  if (typeof value !== "string") return fallback;
  return value.slice(0, maxLength) || " ";
}

export function normalizeShapeCustomizations(value: unknown, fallback: ShapeCustomizationMap = {}): ShapeCustomizationMap {
  const candidate = value && typeof value === "object" ? value as Partial<Record<ShapeKind, unknown>> : {};
  const normalized: ShapeCustomizationMap = {};
  customizableShapeKinds.forEach((kind) => {
    const raw = candidate[kind];
    const source = raw && typeof raw === "object" ? raw as Partial<ShapeCustomization> : {};
    const fallbackEntry = fallback[kind];
    const entry: ShapeCustomization = {
      width: optionalShapeDimension(source.width, fallbackEntry?.width),
      depth: optionalShapeDimension(source.depth, fallbackEntry?.depth),
      height: optionalShapeDimension(source.height, fallbackEntry?.height),
      maxDimension: optionalShapeDimension(source.maxDimension, fallbackEntry?.maxDimension),
      color: normalizeHexColor(typeof source.color === "string" ? source.color : undefined) ?? fallbackEntry?.color,
    };
    if (kind === "sphere" || kind === "halfSphere" || kind === "paraboloid" || kind === "torus") {
      entry.steps = optionalShapeNumber(source.steps, fallbackEntry?.steps, 6, MAX_HIGH_RESOLUTION_STEPS, true);
    }
    if (kind === "torus") {
      entry.sides = optionalShapeNumber(source.sides, fallbackEntry?.sides, 12, MAX_HIGH_RESOLUTION_SIDES, true);
      entry.torusTubeRatio = optionalShapeNumber(source.torusTubeRatio, fallbackEntry?.torusTubeRatio, TORUS_MIN_TUBE_RATIO, TORUS_MAX_TUBE_RATIO);
      entry.torusAngle = optionalShapeNumber(source.torusAngle, fallbackEntry?.torusAngle, 1, 360);
      entry.torusRingAngle = optionalShapeNumber(source.torusRingAngle, fallbackEntry?.torusRingAngle, 1, 360);
      entry.torusWall = optionalShapeNumber(source.torusWall, fallbackEntry?.torusWall, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.torusHollow = typeof source.torusHollow === "boolean" ? source.torusHollow : fallbackEntry?.torusHollow;
    }
    if (kind === "cylinder" || kind === "ellipse" || kind === "slot" || kind === "cone" || kind === "curvedCone" || kind === "head" || kind === "tube" || kind === "ring" || kind === "counterbore" || kind === "countersink" || kind === "doubleCountersink" || kind === "finishingWasher" || kind === "teardrop" || kind === "keyhole" || kind === "hinge") {
      entry.sides = optionalShapeNumber(source.sides, fallbackEntry?.sides, 3, MAX_HIGH_RESOLUTION_SIDES, true);
    } else if (kind === "pyramid" || kind === "polygon" || kind === "trapezohedron") {
      entry.sides = optionalShapeNumber(source.sides, fallbackEntry?.sides, 3, 24, true);
      // A polygon's rounded corners (roundedPolygonGeometry.ts), one radius for all.
      if (kind === "polygon") entry.cornerFillet = optionalShapeNumber(source.cornerFillet, fallbackEntry?.cornerFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      // A flat side in front (Discussion #1787), so a polygon made through the AI bridge or saved as default keeps it.
      if (kind === "polygon") entry.polygonFlat = typeof source.polygonFlat === "boolean" ? source.polygonFlat : fallbackEntry?.polygonFlat;
      if (kind === "pyramid") {
        entry.topWidth = optionalShapeNumber(source.topWidth, fallbackEntry?.topWidth, 0, MAX_CUSTOM_SHAPE_DIMENSION);
        entry.topDepth = optionalShapeNumber(source.topDepth, fallbackEntry?.topDepth, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      }
      if (kind === "trapezohedron") {
        entry.trapezohedronTopFlat = optionalShapeNumber(source.trapezohedronTopFlat, fallbackEntry?.trapezohedronTopFlat, 0, 100);
        entry.trapezohedronBottomFlat = optionalShapeNumber(source.trapezohedronBottomFlat, fallbackEntry?.trapezohedronBottomFlat, 0, 100);
      }
    } else if (kind === "roundRoof") {
      entry.sides = optionalShapeNumber(source.sides, fallbackEntry?.sides, 4, MAX_HIGH_RESOLUTION_SIDES, true);
    }
    if (kind === "cone") {
      entry.topRadius = optionalShapeNumber(source.topRadius, fallbackEntry?.topRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      // 0 is a cone on its tip (MCP, scripts): raised to 0.01 its top radius was read as 1000 times the base's.
      entry.baseRadius = optionalShapeNumber(source.baseRadius, fallbackEntry?.baseRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
    }
    if (kind === "arrow") {
      const style = source.arrowStyle ?? fallbackEntry?.arrowStyle;
      entry.arrowStyle = style === "curved" || style === "straight" ? style : undefined;
      entry.arrowShaft = optionalShapeNumber(source.arrowShaft, fallbackEntry?.arrowShaft, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.arrowHead = optionalShapeNumber(source.arrowHead, fallbackEntry?.arrowHead, 0.5, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.arrowHeadWidth = optionalShapeNumber(source.arrowHeadWidth, fallbackEntry?.arrowHeadWidth, 0.2, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.arrowAngle = optionalShapeNumber(source.arrowAngle, fallbackEntry?.arrowAngle, 10, 340);
      entry.arrowDouble = typeof source.arrowDouble === "boolean" ? source.arrowDouble : fallbackEntry?.arrowDouble;
      entry.arrowReverse = typeof source.arrowReverse === "boolean" ? source.arrowReverse : fallbackEntry?.arrowReverse;
    }
    if (kind === "keyhole") {
      entry.keyholeShank = optionalShapeNumber(source.keyholeShank, fallbackEntry?.keyholeShank, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.keyholeLip = optionalShapeNumber(source.keyholeLip, fallbackEntry?.keyholeLip, 0.2, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "head") {
      entry.headCrown = optionalShapeNumber(source.headCrown, fallbackEntry?.headCrown, 0.2, 0.7);
      entry.headJaw = optionalShapeNumber(source.headJaw, fallbackEntry?.headJaw, 0.3, 1);
      entry.headNeck = optionalShapeNumber(source.headNeck, fallbackEntry?.headNeck, 0.2, 1);
      entry.headTop = optionalShapeNumber(source.headTop, fallbackEntry?.headTop, 0, 0.9);
      entry.headNeckStraight = typeof source.headNeckStraight === "boolean" ? source.headNeckStraight : fallbackEntry?.headNeckStraight;
    }
    if (kind === "curvedCone") {
      entry.curvedConeTop = optionalShapeNumber(source.curvedConeTop, fallbackEntry?.curvedConeTop, 0, 1);
      entry.curvedConeBend = optionalShapeNumber(source.curvedConeBend, fallbackEntry?.curvedConeBend, -1, 1);
    }
    if (kind === "shapedCylinder") {
      entry.shapedTop = optionalShapeNumber(source.shapedTop, fallbackEntry?.shapedTop, -MAX_SHAPED_BULGE, MAX_SHAPED_BULGE);
      entry.shapedBottom = optionalShapeNumber(source.shapedBottom, fallbackEntry?.shapedBottom, -MAX_SHAPED_BULGE, MAX_SHAPED_BULGE);
      entry.shapedBottomMode = isShapedBottomMode(source.shapedBottomMode) ? source.shapedBottomMode : fallbackEntry?.shapedBottomMode;
      entry.shapedTopRim = optionalShapeNumber(source.shapedTopRim, fallbackEntry?.shapedTopRim, 0, MAX_SHAPED_RIM);
      entry.shapedBottomRim = optionalShapeNumber(source.shapedBottomRim, fallbackEntry?.shapedBottomRim, 0, MAX_SHAPED_RIM);
      const shapedWall = optionalShapeNumber(source.shapedWall, fallbackEntry?.shapedWall, 0, MAX_SHAPED_WALL);
      entry.shapedWall = shapedWall === undefined ? undefined : (normalizeShapedWall(shapedWall) ?? 0);
      entry.shapedSide = optionalShapeNumber(source.shapedSide, fallbackEntry?.shapedSide, -100, 100);
      entry.shapedWidest = optionalShapeNumber(source.shapedWidest, fallbackEntry?.shapedWidest, MIN_SHAPED_WIDEST, MAX_SHAPED_WIDEST);
      entry.shapedFullness = optionalShapeNumber(source.shapedFullness, fallbackEntry?.shapedFullness, 0, 100);
    }
    if (kind === "turningKnob") {
      entry.turningKnobGrip = source.turningKnobGrip !== undefined ? normalizeTurningKnobGrip(source.turningKnobGrip) : fallbackEntry?.turningKnobGrip;
      entry.turningKnobDiameter = optionalShapeNumber(source.turningKnobDiameter, fallbackEntry?.turningKnobDiameter, 10, TURNING_KNOB_MAX_DIAMETER);
      entry.turningKnobLobes = optionalShapeNumber(source.turningKnobLobes, fallbackEntry?.turningKnobLobes, TURNING_KNOB_MIN_LOBES, TURNING_KNOB_MAX_LOBES, true);
      entry.turningKnobNotchDepth = optionalShapeNumber(source.turningKnobNotchDepth, fallbackEntry?.turningKnobNotchDepth, 0.5, TURNING_KNOB_MAX_DIAMETER / 2);
      entry.turningKnobTipRadius = optionalShapeNumber(source.turningKnobTipRadius, fallbackEntry?.turningKnobTipRadius, TURNING_KNOB_MIN_TIP_RADIUS, TURNING_KNOB_MAX_DIAMETER / 2);
      entry.turningKnobLength = optionalShapeNumber(source.turningKnobLength, fallbackEntry?.turningKnobLength, 10, TURNING_KNOB_MAX_DIAMETER);
      entry.turningKnobHubDiameter = optionalShapeNumber(source.turningKnobHubDiameter, fallbackEntry?.turningKnobHubDiameter, 6, TURNING_KNOB_MAX_DIAMETER);
      entry.turningKnobArmWidth = optionalShapeNumber(source.turningKnobArmWidth, fallbackEntry?.turningKnobArmWidth, 2, TURNING_KNOB_MAX_DIAMETER);
      entry.turningKnobArmTipWidth = optionalShapeNumber(source.turningKnobArmTipWidth, fallbackEntry?.turningKnobArmTipWidth, 2, TURNING_KNOB_MAX_DIAMETER);
      entry.turningKnobFlutes = optionalShapeNumber(source.turningKnobFlutes, fallbackEntry?.turningKnobFlutes, TURNING_KNOB_MIN_FLUTES, TURNING_KNOB_MAX_FLUTES, true);
      entry.turningKnobFluteDepth = optionalShapeNumber(source.turningKnobFluteDepth, fallbackEntry?.turningKnobFluteDepth, TURNING_KNOB_MIN_FLUTE_DEPTH, TURNING_KNOB_MAX_DIAMETER / 2);
      entry.turningKnobCollarHeight = optionalShapeNumber(source.turningKnobCollarHeight, fallbackEntry?.turningKnobCollarHeight, 0, 80);
      entry.turningKnobCollarDiameter = optionalShapeNumber(source.turningKnobCollarDiameter, fallbackEntry?.turningKnobCollarDiameter, 4, TURNING_KNOB_MAX_DIAMETER);
      entry.turningKnobChamfer = optionalShapeNumber(source.turningKnobChamfer, fallbackEntry?.turningKnobChamfer, 0, TURNING_KNOB_MAX_HEIGHT / 2);
      entry.turningKnobCenter = source.turningKnobCenter !== undefined ? normalizeTurningKnobCenter(source.turningKnobCenter) : fallbackEntry?.turningKnobCenter;
      entry.turningKnobHexSize = isTurningKnobHexSize(source.turningKnobHexSize) ? source.turningKnobHexSize : fallbackEntry?.turningKnobHexSize;
      entry.turningKnobHexAcrossFlats = optionalShapeNumber(source.turningKnobHexAcrossFlats, fallbackEntry?.turningKnobHexAcrossFlats, 2, 100);
      entry.turningKnobHexHoleDiameter = optionalShapeNumber(source.turningKnobHexHoleDiameter, fallbackEntry?.turningKnobHexHoleDiameter, 0.5, 99);
      entry.turningKnobPocketDepth = optionalShapeNumber(source.turningKnobPocketDepth, fallbackEntry?.turningKnobPocketDepth, 1, TURNING_KNOB_MAX_POCKET_DEPTH);
      entry.turningKnobPocketSide = source.turningKnobPocketSide !== undefined ? normalizeTurningKnobPocketSide(source.turningKnobPocketSide) : fallbackEntry?.turningKnobPocketSide;
      entry.turningKnobPocketRoom = optionalShapeNumber(source.turningKnobPocketRoom, fallbackEntry?.turningKnobPocketRoom, 0, TURNING_KNOB_MAX_POCKET_ROOM);
      entry.turningKnobInsertSize = isTurningKnobInsertSize(source.turningKnobInsertSize) ? (source.turningKnobInsertSize as string) : fallbackEntry?.turningKnobInsertSize;
      entry.turningKnobInsertDiameter = optionalShapeNumber(source.turningKnobInsertDiameter, fallbackEntry?.turningKnobInsertDiameter, 1, 60);
      entry.turningKnobInsertLength = optionalShapeNumber(source.turningKnobInsertLength, fallbackEntry?.turningKnobInsertLength, 1, 100);
      entry.turningKnobHoleDepth = optionalShapeNumber(source.turningKnobHoleDepth, fallbackEntry?.turningKnobHoleDepth, 0, TURNING_KNOB_MAX_POCKET_DEPTH);
      entry.centerHoleSize = optionalShapeNumber(source.centerHoleSize, fallbackEntry?.centerHoleSize, 1, 100);
    }
    if (kind === "shelfConnector") {
      entry.shelfConnectorType = source.shelfConnectorType !== undefined ? normalizeShelfConnectorType(source.shelfConnectorType) : fallbackEntry?.shelfConnectorType;
      entry.shelfConnectorBoardThickness = optionalShapeNumber(source.shelfConnectorBoardThickness, fallbackEntry?.shelfConnectorBoardThickness, SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD);
      entry.shelfConnectorPerArm = typeof source.shelfConnectorPerArm === "boolean" ? source.shelfConnectorPerArm : fallbackEntry?.shelfConnectorPerArm;
      entry.shelfConnectorBoardRight = optionalShapeNumber(source.shelfConnectorBoardRight, fallbackEntry?.shelfConnectorBoardRight, SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD);
      entry.shelfConnectorBoardLeft = optionalShapeNumber(source.shelfConnectorBoardLeft, fallbackEntry?.shelfConnectorBoardLeft, SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD);
      entry.shelfConnectorBoardFront = optionalShapeNumber(source.shelfConnectorBoardFront, fallbackEntry?.shelfConnectorBoardFront, SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD);
      entry.shelfConnectorBoardBack = optionalShapeNumber(source.shelfConnectorBoardBack, fallbackEntry?.shelfConnectorBoardBack, SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD);
      entry.shelfConnectorBoardBottom = optionalShapeNumber(source.shelfConnectorBoardBottom, fallbackEntry?.shelfConnectorBoardBottom, SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD);
      entry.shelfConnectorBoardSide = optionalShapeNumber(source.shelfConnectorBoardSide, fallbackEntry?.shelfConnectorBoardSide, SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD);
      entry.shelfConnectorAlign = source.shelfConnectorAlign !== undefined ? normalizeShelfConnectorAlign(source.shelfConnectorAlign) : fallbackEntry?.shelfConnectorAlign;
      entry.shelfConnectorClearance = optionalShapeNumber(source.shelfConnectorClearance, fallbackEntry?.shelfConnectorClearance, SHELF_CONNECTOR_MIN_CLEARANCE, SHELF_CONNECTOR_MAX_CLEARANCE);
      entry.shelfConnectorArmLength = optionalShapeNumber(source.shelfConnectorArmLength, fallbackEntry?.shelfConnectorArmLength, SHELF_CONNECTOR_MIN_ARM_LENGTH, SHELF_CONNECTOR_MAX_ARM_LENGTH);
      entry.shelfConnectorGripDepth = optionalShapeNumber(source.shelfConnectorGripDepth, fallbackEntry?.shelfConnectorGripDepth, SHELF_CONNECTOR_MIN_GRIP_DEPTH, SHELF_CONNECTOR_MAX_GRIP_DEPTH);
      entry.shelfConnectorWall = optionalShapeNumber(source.shelfConnectorWall, fallbackEntry?.shelfConnectorWall, SHELF_CONNECTOR_MIN_WALL, SHELF_CONNECTOR_MAX_WALL);
      entry.shelfConnectorBase = optionalShapeNumber(source.shelfConnectorBase, fallbackEntry?.shelfConnectorBase, SHELF_CONNECTOR_MIN_BASE, SHELF_CONNECTOR_MAX_BASE);
      entry.shelfConnectorBrace = source.shelfConnectorBrace !== undefined ? normalizeShelfConnectorBrace(source.shelfConnectorBrace) : fallbackEntry?.shelfConnectorBrace;
      entry.shelfConnectorBraceSize = optionalShapeNumber(source.shelfConnectorBraceSize, fallbackEntry?.shelfConnectorBraceSize, SHELF_CONNECTOR_MIN_BRACE_SIZE, SHELF_CONNECTOR_MAX_ARM_LENGTH);
      entry.shelfConnectorBaseScrews = typeof source.shelfConnectorBaseScrews === "boolean" ? source.shelfConnectorBaseScrews : fallbackEntry?.shelfConnectorBaseScrews;
      entry.shelfConnectorSideScrews = typeof source.shelfConnectorSideScrews === "boolean" ? source.shelfConnectorSideScrews : fallbackEntry?.shelfConnectorSideScrews;
      entry.shelfConnectorCountersinkInside = typeof source.shelfConnectorCountersinkInside === "boolean" ? source.shelfConnectorCountersinkInside : fallbackEntry?.shelfConnectorCountersinkInside;
      entry.shelfConnectorScrewHole = optionalShapeNumber(source.shelfConnectorScrewHole, fallbackEntry?.shelfConnectorScrewHole, SHELF_CONNECTOR_MIN_SCREW_HOLE, SHELF_CONNECTOR_MAX_SCREW_HOLE);
      entry.shelfConnectorScrewHead = optionalShapeNumber(source.shelfConnectorScrewHead, fallbackEntry?.shelfConnectorScrewHead, SHELF_CONNECTOR_MIN_SCREW_HOLE, SHELF_CONNECTOR_MAX_SCREW_HEAD);
      entry.shelfConnectorStandOnCorner = typeof source.shelfConnectorStandOnCorner === "boolean" ? source.shelfConnectorStandOnCorner : fallbackEntry?.shelfConnectorStandOnCorner;
    }
    if (kind === "pipeFitting") {
      entry.pipeFittingType = source.pipeFittingType !== undefined ? normalizePipeFittingType(source.pipeFittingType) : fallbackEntry?.pipeFittingType;
      entry.pipeFittingCurvedBranch = typeof source.pipeFittingCurvedBranch === "boolean" ? source.pipeFittingCurvedBranch : fallbackEntry?.pipeFittingCurvedBranch;
      entry.pipeFittingAngle = optionalShapeNumber(source.pipeFittingAngle, fallbackEntry?.pipeFittingAngle, PIPE_FITTING_ELBOW_MIN_ANGLE, PIPE_FITTING_ELBOW_MAX_ANGLE);
      entry.pipeFittingBendRadius = optionalShapeNumber(source.pipeFittingBendRadius, fallbackEntry?.pipeFittingBendRadius, 1, 2000);
      entry.pipeFittingMiddleLength = optionalShapeNumber(source.pipeFittingMiddleLength, fallbackEntry?.pipeFittingMiddleLength, PIPE_FITTING_MIN_MIDDLE_LENGTH, PIPE_FITTING_MAX_MIDDLE_LENGTH);
      entry.pipeFittingWall = optionalShapeNumber(source.pipeFittingWall, fallbackEntry?.pipeFittingWall, PIPE_FITTING_MIN_WALL, PIPE_FITTING_MAX_WALL);
      entry.pipeFittingClearance = optionalShapeNumber(source.pipeFittingClearance, fallbackEntry?.pipeFittingClearance, PIPE_FITTING_MIN_CLEARANCE, PIPE_FITTING_MAX_CLEARANCE);
      entry.pipeFittingEndAConnection = source.pipeFittingEndAConnection !== undefined ? normalizePipeFittingConnection(source.pipeFittingEndAConnection) : fallbackEntry?.pipeFittingEndAConnection;
      entry.pipeFittingEndADiameter = optionalShapeNumber(source.pipeFittingEndADiameter, fallbackEntry?.pipeFittingEndADiameter, PIPE_FITTING_MIN_DIAMETER, PIPE_FITTING_MAX_DIAMETER);
      entry.pipeFittingEndALength = optionalShapeNumber(source.pipeFittingEndALength, fallbackEntry?.pipeFittingEndALength, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      entry.pipeFittingEndACentre = optionalShapeNumber(source.pipeFittingEndACentre, fallbackEntry?.pipeFittingEndACentre, 1, 10000);
      entry.pipeFittingEndBConnection = source.pipeFittingEndBConnection !== undefined ? normalizePipeFittingConnection(source.pipeFittingEndBConnection) : fallbackEntry?.pipeFittingEndBConnection;
      entry.pipeFittingEndBDiameter = optionalShapeNumber(source.pipeFittingEndBDiameter, fallbackEntry?.pipeFittingEndBDiameter, PIPE_FITTING_MIN_DIAMETER, PIPE_FITTING_MAX_DIAMETER);
      entry.pipeFittingEndBLength = optionalShapeNumber(source.pipeFittingEndBLength, fallbackEntry?.pipeFittingEndBLength, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      entry.pipeFittingEndBCentre = optionalShapeNumber(source.pipeFittingEndBCentre, fallbackEntry?.pipeFittingEndBCentre, 1, 10000);
      entry.pipeFittingEndCConnection = source.pipeFittingEndCConnection !== undefined ? normalizePipeFittingConnection(source.pipeFittingEndCConnection) : fallbackEntry?.pipeFittingEndCConnection;
      entry.pipeFittingEndCDiameter = optionalShapeNumber(source.pipeFittingEndCDiameter, fallbackEntry?.pipeFittingEndCDiameter, PIPE_FITTING_MIN_DIAMETER, PIPE_FITTING_MAX_DIAMETER);
      entry.pipeFittingEndCLength = optionalShapeNumber(source.pipeFittingEndCLength, fallbackEntry?.pipeFittingEndCLength, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      entry.pipeFittingEndDConnection = source.pipeFittingEndDConnection !== undefined ? normalizePipeFittingConnection(source.pipeFittingEndDConnection) : fallbackEntry?.pipeFittingEndDConnection;
      entry.pipeFittingEndDDiameter = optionalShapeNumber(source.pipeFittingEndDDiameter, fallbackEntry?.pipeFittingEndDDiameter, PIPE_FITTING_MIN_DIAMETER, PIPE_FITTING_MAX_DIAMETER);
      entry.pipeFittingEndDLength = optionalShapeNumber(source.pipeFittingEndDLength, fallbackEntry?.pipeFittingEndDLength, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
    }
    if (kind === "tube" || kind === "ring") {
      entry.bevel = optionalShapeNumber(source.bevel, fallbackEntry?.bevel, 0.1, 250);
      const profiles = ["round", "square", "hexagon", "octagon"];
      entry.bentTubeProfile = source.bentTubeProfile === undefined
        ? fallbackEntry?.bentTubeProfile
        : profiles.includes(source.bentTubeProfile)
          ? source.bentTubeProfile
          : fallbackEntry?.bentTubeProfile;
      entry.bentTubeInnerProfile = source.bentTubeInnerProfile === undefined
        ? fallbackEntry?.bentTubeInnerProfile
        : source.bentTubeInnerProfile === "none" || profiles.includes(source.bentTubeInnerProfile)
          ? source.bentTubeInnerProfile
          : fallbackEntry?.bentTubeInnerProfile;
    }
    // The switch came only from the panel: the AI bridge's tubeBoreHole fell away here and the bore never cut (#1067).
    if (kind === "tube" || kind === "ring" || kind === "bentTube") {
      entry.tubeBoreHole = typeof source.tubeBoreHole === "boolean" ? source.tubeBoreHole : fallbackEntry?.tubeBoreHole;
      const bellEnd = source.bellEnd === undefined
        ? fallbackEntry?.bellEnd
        : isBellEndMode(source.bellEnd)
          ? source.bellEnd === "none" ? undefined : source.bellEnd
          : fallbackEntry?.bellEnd;
      entry.bellEnd = bellEnd;
      entry.bellDepth = optionalShapeNumber(source.bellDepth, fallbackEntry?.bellDepth, MIN_BELL_DEPTH, MAX_BELL_DEPTH);
      entry.bellClearance = optionalShapeNumber(source.bellClearance, fallbackEntry?.bellClearance, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE);
    }
    if (kind === "star") {
      entry.starPoints = optionalShapeNumber(source.starPoints, fallbackEntry?.starPoints, 3, 32, true);
      entry.starInnerSize = optionalShapeNumber(source.starInnerSize, fallbackEntry?.starInnerSize, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.starOuterFillet = optionalShapeNumber(source.starOuterFillet, fallbackEntry?.starOuterFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.starInnerFillet = optionalShapeNumber(source.starInnerFillet, fallbackEntry?.starInnerFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.starQuality = optionalShapeNumber(source.starQuality, fallbackEntry?.starQuality, 4, 48, true);
    }
    if (kind === "heart") {
      entry.heartTipFillet = optionalShapeNumber(source.heartTipFillet, fallbackEntry?.heartTipFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.heartQuality = optionalShapeNumber(source.heartQuality, fallbackEntry?.heartQuality, 16, 64, true);
    }
    // A capsule's smaller end and a cove's radius and edge thickness: "Save as default" kept them, and they were dropped here.
    if (kind === "slot") {
      entry.slotEndRatio = optionalShapeNumber(source.slotEndRatio, fallbackEntry?.slotEndRatio, MIN_SLOT_END_RATIO, 1);
    }
    if (kind === "cove") {
      // In mm; makeShapeFromAsset fits them to the sides the new strip gets.
      entry.coveRadius = optionalShapeNumber(source.coveRadius, fallbackEntry?.coveRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.coveLand = optionalShapeNumber(source.coveLand, fallbackEntry?.coveLand, 0, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "corrugatedSheet") {
      // In mm; the sheet is built with what its section takes (lib/corrugatedSheet, not imported here for the same reason as the bar's).
      const type = [source.corrugatedType, fallbackEntry?.corrugatedType].find((value) => value === "wave" || value === "trapezoid" || value === "rib" || value === "rPanel" || value === "agPanel" || value === "seam");
      entry.corrugatedType = type as ShapeCustomization["corrugatedType"];
      entry.corrugatedThickness = optionalShapeNumber(source.corrugatedThickness, fallbackEntry?.corrugatedThickness, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.corrugatedPitch = optionalShapeNumber(source.corrugatedPitch, fallbackEntry?.corrugatedPitch, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "gemstone") {
      const cut = [source.gemCut, fallbackEntry?.gemCut].find((value) => value === "round" || value === "emerald" || value === "princess" || value === "pear" || value === "marquise" || value === "cabochon");
      entry.gemCut = cut as ShapeCustomization["gemCut"];
      entry.gemTable = optionalShapeNumber(source.gemTable, fallbackEntry?.gemTable, 0.25, 0.75);
      entry.gemCrown = optionalShapeNumber(source.gemCrown, fallbackEntry?.gemCrown, 0.15, 0.6);
      entry.gemGirdle = optionalShapeNumber(source.gemGirdle, fallbackEntry?.gemGirdle, 0.2, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gemFlatBack = typeof source.gemFlatBack === "boolean" ? source.gemFlatBack : fallbackEntry?.gemFlatBack;
    }
    if (kind === "profileBar") {
      // In mm; the bar is built with what its section takes (lib/profileBar, which pulls in three.js and so is not imported here).
      const type = [source.profileBarType, fallbackEntry?.profileBarType].find((value) => value === "i" || value === "t" || value === "u" || value === "c" || value === "z" || value === "l" || value === "omega" || value === "slotted" || value === "insert");
      entry.profileBarType = type as ShapeCustomization["profileBarType"];
      entry.profileBarWeb = optionalShapeNumber(source.profileBarWeb, fallbackEntry?.profileBarWeb, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.profileBarFlange = optionalShapeNumber(source.profileBarFlange, fallbackEntry?.profileBarFlange, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.profileBarRadius = optionalShapeNumber(source.profileBarRadius, fallbackEntry?.profileBarRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.profileBarSlot = optionalShapeNumber(source.profileBarSlot, fallbackEntry?.profileBarSlot, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.profileBarBore = optionalShapeNumber(source.profileBarBore, fallbackEntry?.profileBarBore, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.profileBarDouble = typeof source.profileBarDouble === "boolean" ? source.profileBarDouble : fallbackEntry?.profileBarDouble;
      entry.profileBarClearance = optionalShapeNumber(source.profileBarClearance, fallbackEntry?.profileBarClearance, 0, 2);
    }
    if (kind === "sector") {
      entry.sectorAngle = optionalShapeNumber(source.sectorAngle, fallbackEntry?.sectorAngle, 1, 360);
      entry.sectorInnerDiameter = optionalShapeNumber(source.sectorInnerDiameter, fallbackEntry?.sectorInnerDiameter, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.sectorEndRadius = optionalShapeNumber(source.sectorEndRadius, fallbackEntry?.sectorEndRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.sides = optionalShapeNumber(source.sides, fallbackEntry?.sides, 3, 64, true);
    }
    if (kind === "crescent") {
      entry.crescentThickness = optionalShapeNumber(source.crescentThickness, fallbackEntry?.crescentThickness, 1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.crescentTipFillet = optionalShapeNumber(source.crescentTipFillet, fallbackEntry?.crescentTipFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.crescentQuality = optionalShapeNumber(source.crescentQuality, fallbackEntry?.crescentQuality, 16, 64, true);
    }
    if (kind === "honeycomb") {
      entry.honeycombCellSize = optionalShapeNumber(source.honeycombCellSize, fallbackEntry?.honeycombCellSize, 2, 100);
      entry.honeycombWallThickness = optionalShapeNumber(source.honeycombWallThickness, fallbackEntry?.honeycombWallThickness, 0.4, 50);
      entry.honeycombFrameWidth = optionalShapeNumber(source.honeycombFrameWidth, fallbackEntry?.honeycombFrameWidth, 0, 100);
    }
    if (kind === "vesaPlate") {
      // Limits as MIN_VESA_HOLE and MAX_VESA_HOLE (lib/vesaPlate, which pulls in three.js and so is not imported here).
      // The pattern (75 or 100) is a setting of the one library card since it took the place of the two (Discussion #2590), kept
      // like the hole and the corner (Antigravity round 39, point 27); those two are brought within the plate when it is built.
      // The one place every saved default passes (loading, saving, inserting, resetting): a size saved by an earlier version belongs to one card's
      // pattern (95 or 120 mm), and the plate follows its pattern, so none is kept.
      entry.width = undefined;
      entry.depth = undefined;
      entry.vesaSpacing = source.vesaSpacing === 75 || source.vesaSpacing === 100 ? source.vesaSpacing : fallbackEntry?.vesaSpacing;
      entry.vesaHole = optionalShapeNumber(source.vesaHole, fallbackEntry?.vesaHole, 2, 10);
      entry.vesaCorner = optionalShapeNumber(source.vesaCorner, fallbackEntry?.vesaCorner, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
    }
    if (kind === "windowFrame") {
      entry.windowFrameColumns = optionalShapeNumber(source.windowFrameColumns, fallbackEntry?.windowFrameColumns, 1, WINDOW_FRAME_MAX_CELLS, true);
      entry.windowFrameRows = optionalShapeNumber(source.windowFrameRows, fallbackEntry?.windowFrameRows, 1, WINDOW_FRAME_MAX_CELLS, true);
      entry.windowFrameBorder = optionalShapeNumber(source.windowFrameBorder, fallbackEntry?.windowFrameBorder, WINDOW_FRAME_MIN_BAR, WINDOW_FRAME_MAX_BAR);
      entry.windowFrameDivider = optionalShapeNumber(source.windowFrameDivider, fallbackEntry?.windowFrameDivider, WINDOW_FRAME_MIN_BAR, WINDOW_FRAME_MAX_BAR);
    }
    if (kind === "cagedLadder") {
      // Discussion #2571: each measure within its limits (lib/cagedLadder), the cage on or off.
      for (const key of CAGED_LADDER_KEYS) {
        if (key === "ladderCage") entry.ladderCage = typeof source.ladderCage === "boolean" ? source.ladderCage : fallbackEntry?.ladderCage;
        else entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], CAGED_LADDER_LIMITS[key].min, CAGED_LADDER_LIMITS[key].max, CAGED_LADDER_LIMITS[key].whole);
      }
    }
    if (kind === "houseRoof") {
      // Discussion #2924: each number within its limits (lib/houseRoof), a type it knows.
      for (const key of HOUSE_ROOF_KEYS) {
        if (key === "houseRoofType") entry.houseRoofType = HOUSE_ROOF_TYPES.includes(source.houseRoofType as never) ? source.houseRoofType : fallbackEntry?.houseRoofType;
        else entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], HOUSE_ROOF_LIMITS[key].min, HOUSE_ROOF_LIMITS[key].max);
      }
    }
    if (kind === "entryStairs") {
      // Discussion #2602: each measure within its limits (lib/entryStairs), a style and a railing it knows.
      for (const key of ENTRY_STAIRS_KEYS) {
        if (key === "stairsStyle") entry.stairsStyle = ENTRY_STAIRS_STYLES.includes(source.stairsStyle as never) ? source.stairsStyle : fallbackEntry?.stairsStyle;
        else if (key === "stairsRailing") entry.stairsRailing = ENTRY_STAIRS_RAILINGS.includes(source.stairsRailing as never) ? source.stairsRailing : fallbackEntry?.stairsRailing;
        else entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], ENTRY_STAIRS_LIMITS[key].min, ENTRY_STAIRS_LIMITS[key].max, ENTRY_STAIRS_LIMITS[key].whole);
      }
    }
    if (kind === "marbleTrack") {
      // Discussion #2919: each measure within its limits (lib/marbleTrack), the choices it knows, solid or not.
      for (const key of MARBLE_TRACK_KEYS) {
        if (isMarbleTrackChoice(key)) Object.assign(entry, { [key]: (MARBLE_TRACK_CHOICES[key] as readonly unknown[]).includes(source[key]) ? source[key] : fallbackEntry?.[key] });
        else if (key === "marbleTrackSolid") entry[key] = typeof source[key] === "boolean" ? source[key] : fallbackEntry?.[key];
        else entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], MARBLE_TRACK_LIMITS[key].min, MARBLE_TRACK_LIMITS[key].max);
      }
    }
    if (kind === "latticeTower") {
      // Discussion #3211: each measure within its limits (lib/latticeTower) and the choices it knows.
      for (const key of LATTICE_TOWER_KEYS) {
        if (isLatticeTowerChoice(key)) Object.assign(entry, { [key]: (LATTICE_TOWER_CHOICES[key] as readonly unknown[]).includes(source[key]) ? source[key] : fallbackEntry?.[key] });
        else entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], LATTICE_TOWER_LIMITS[key].min, LATTICE_TOWER_LIMITS[key].max);
      }
    }
    if (kind === "panelScale") {
      // Discussion #2731: each measure within its limits (lib/panelScale), the choices and switch it knows.
      for (const key of PANEL_SCALE_KEYS) {
        if (isPanelScaleChoice(key)) Object.assign(entry, { [key]: (PANEL_SCALE_CHOICES[key] as readonly unknown[]).includes(source[key]) ? source[key] : fallbackEntry?.[key] });
        else if (isPanelScaleSwitch(key)) entry[key] = typeof source[key] === "boolean" ? source[key] : fallbackEntry?.[key];
        else if (isPanelScaleText(key)) entry[key] = normalizePanelScaleLabels(source[key]) ?? fallbackEntry?.[key];
        else entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], PANEL_SCALE_LIMITS[key].min, PANEL_SCALE_LIMITS[key].max, key === "panelScaleSteps" || key === "panelScaleMinor");
      }
    }
    if (kind === "tyre" || kind === "rim") {
      // Discussion #2875: each measure within its limits (lib/modelWheel), the choices and switches it knows, each line of text as it is kept.
      for (const key of wheelKeysOf(kind)) {
        if (isWheelChoice(key)) Object.assign(entry, { [key]: (WHEEL_CHOICES[key] as readonly unknown[]).includes(source[key]) ? source[key] : fallbackEntry?.[key] });
        else if (isWheelSwitch(key)) entry[key] = typeof source[key] === "boolean" ? source[key] : fallbackEntry?.[key];
        else if (isWheelText(key)) entry[key] = typeof source[key] === "string" ? normalizeWheelText(key, source[key]) : fallbackEntry?.[key];
        else entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], WHEEL_LIMITS[key as WheelNumberKey].min, WHEEL_LIMITS[key as WheelNumberKey].max, isWheelCount(key));
      }
    }
    if (kind === "gratingPlatform") {
      // Discussion #2637: each measure within its limits (lib/gratingPlatform), the switches on or off, a grating, bar direction and opening it knows.
      for (const key of GRATING_PLATFORM_KEYS) {
        if (key === "platformGrating") entry.platformGrating = GRATING_PLATFORM_GRATINGS.includes(source.platformGrating as never) ? source.platformGrating : fallbackEntry?.platformGrating;
        else if (key === "platformBarsAlong") entry.platformBarsAlong = GRATING_PLATFORM_BARS_ALONG.includes(source.platformBarsAlong as never) ? source.platformBarsAlong : fallbackEntry?.platformBarsAlong;
        else if (key === "platformOpening") entry.platformOpening = GRATING_PLATFORM_OPENINGS.includes(source.platformOpening as never) ? source.platformOpening : fallbackEntry?.platformOpening;
        else if ((GRATING_PLATFORM_SWITCHES as readonly string[]).includes(key)) {
          const name = key as GratingPlatformSwitchKey;
          entry[name] = typeof source[name] === "boolean" ? source[name] : fallbackEntry?.[name];
        } else {
          const name = key as GratingPlatformNumberKey;
          entry[name] = optionalShapeNumber(source[name], fallbackEntry?.[name], GRATING_PLATFORM_LIMITS[name].min, GRATING_PLATFORM_LIMITS[name].max);
        }
      }
    }
    if (kind === "brick") {
      // A building brick (lib/brick): each number within its limits (whole where it counts studs or plates), a type, studs and scale it knows.
      for (const key of BRICK_KEYS) {
        if (key === "brickType") entry.brickType = BRICK_ALL_TYPES.includes(source.brickType as never) ? source.brickType : fallbackEntry?.brickType;
        else if (key === "brickStuds") entry.brickStuds = BRICK_STUDS.includes(source.brickStuds as never) ? source.brickStuds : fallbackEntry?.brickStuds;
        else if (key === "brickScale") entry.brickScale = BRICK_SCALE_CHOICES.includes(source.brickScale as never) ? source.brickScale : fallbackEntry?.brickScale;
        else if (key === "brickHollow") entry.brickHollow = typeof source.brickHollow === "boolean" ? source.brickHollow : fallbackEntry?.brickHollow;
        else {
          const name = key as BrickNumberKey;
          entry[name] = optionalShapeNumber(source[name], fallbackEntry?.[name], BRICK_LIMITS[name].min, BRICK_LIMITS[name].max, BRICK_LIMITS[name].whole);
        }
      }
      // The free scale's distance between studs (Discussion #3095); the other scales leave it out when they are built.
      entry.brickPitch = optionalShapeNumber(source.brickPitch, fallbackEntry?.brickPitch, BRICK_PITCH_LIMITS.min, BRICK_PITCH_LIMITS.max);
      // The turn of a gear's cross hole (Discussion #2891); the other types leave it out when they are built (brickSettings).
      const turned = typeof source.boreRotation === "number" && Number.isFinite(source.boreRotation) ? normalizeBoreRotation(source.boreRotation) : fallbackEntry?.boreRotation;
      entry.boreRotation = turned || undefined;
      // The underside's own fit (Discussion #1865); null takes it away, so the underside follows the fit again.
      entry.brickPlayUnder = source.brickPlayUnder === null ? undefined : optionalShapeNumber(source.brickPlayUnder, fallbackEntry?.brickPlayUnder, BRICK_LIMITS.brickPlay.min, BRICK_LIMITS.brickPlay.max);
      // The pins' own fit, that of the holes in the tubes and the wall thickness are taken away by null in the same way.
      entry.brickPlayPins = source.brickPlayPins === null ? undefined : optionalShapeNumber(source.brickPlayPins, fallbackEntry?.brickPlayPins, BRICK_LIMITS.brickPlay.min, BRICK_LIMITS.brickPlay.max);
      entry.brickPlayBore = source.brickPlayBore === null ? undefined : optionalShapeNumber(source.brickPlayBore, fallbackEntry?.brickPlayBore, BRICK_LIMITS.brickPlay.min, BRICK_LIMITS.brickPlay.max);
      entry.brickWall = source.brickWall === null ? undefined : optionalShapeNumber(source.brickWall, fallbackEntry?.brickWall, BRICK_WALL_LIMITS.min, BRICK_WALL_LIMITS.max);
    }
    if (kind === "braille") {
      for (const key of BRAILLE_KEYS) {
        if (key === "brailleCells") continue;
        if (key === "brailleText") entry.brailleText = typeof source.brailleText === "string" ? normalizeBrailleText(source.brailleText) : fallbackEntry?.brailleText;
        else if (key === "brailleGrade") entry.brailleGrade = source.brailleGrade === "grade1" || source.brailleGrade === "grade2" || source.brailleGrade === "ascii" ? source.brailleGrade : fallbackEntry?.brailleGrade;
        else if (key === "braillePlate") entry.braillePlate = typeof source.braillePlate === "boolean" ? source.braillePlate : fallbackEntry?.braillePlate;
        else if (key === "braillePlateWidth" || key === "braillePlateDepth") {
          const parsed = optionalShapeNumber(source[key], fallbackEntry?.[key], 0, BRAILLE_PLATE_MAX_SIZE);
          entry[key] = normalizeBraillePlateSize(parsed);
        } else {
          const name = key as BrailleNumberKey;
          entry[name] = optionalShapeNumber(source[name], fallbackEntry?.[name], BRAILLE_LIMITS[name].min, BRAILLE_LIMITS[name].max);
        }
      }
    }
    if (kind === "pipeClamp") {
      entry.pipeClampDiameter = optionalShapeNumber(source.pipeClampDiameter, fallbackEntry?.pipeClampDiameter, MIN_PIPE_CLAMP_DIAMETER, MAX_PIPE_CLAMP_DIAMETER);
      entry.pipeClampPlay = optionalShapeNumber(source.pipeClampPlay, fallbackEntry?.pipeClampPlay, MIN_PIPE_CLAMP_PLAY, MAX_PIPE_CLAMP_PLAY);
      entry.pipeClampWall = optionalShapeNumber(source.pipeClampWall, fallbackEntry?.pipeClampWall, MIN_PIPE_CLAMP_WALL, MAX_PIPE_CLAMP_WALL);
      entry.pipeClampGap = optionalShapeNumber(source.pipeClampGap, fallbackEntry?.pipeClampGap, MIN_PIPE_CLAMP_GAP, MAX_PIPE_CLAMP_GAP);
      entry.pipeClampEarLength = optionalShapeNumber(source.pipeClampEarLength, fallbackEntry?.pipeClampEarLength, 0, MAX_PIPE_CLAMP_EAR_LENGTH);
      entry.pipeClampScrewSize = isPipeClampScrewSize(source.pipeClampScrewSize) ? source.pipeClampScrewSize : fallbackEntry?.pipeClampScrewSize;
      entry.pipeClampSinkHead = typeof source.pipeClampSinkHead === "boolean" ? source.pipeClampSinkHead : fallbackEntry?.pipeClampSinkHead;
      entry.pipeClampNutPocket = typeof source.pipeClampNutPocket === "boolean" ? source.pipeClampNutPocket : fallbackEntry?.pipeClampNutPocket;
      entry.pipeClampParts = source.pipeClampParts === "onePiece" || source.pipeClampParts === "twoHalves" || source.pipeClampParts === "strap" || source.pipeClampParts === "pClip" ? source.pipeClampParts : fallbackEntry?.pipeClampParts;
      entry.pipeClampSingleEar = typeof source.pipeClampSingleEar === "boolean" ? source.pipeClampSingleEar : fallbackEntry?.pipeClampSingleEar;
      entry.pipeClampSpacer = typeof source.pipeClampSpacer === "boolean" ? source.pipeClampSpacer : fallbackEntry?.pipeClampSpacer;
      entry.pipeClampSpacerThickness = optionalShapeNumber(source.pipeClampSpacerThickness, fallbackEntry?.pipeClampSpacerThickness, MIN_PIPE_CLAMP_SPACER_THICKNESS, MAX_PIPE_CLAMP_SPACER_THICKNESS);
      entry.pipeClampSlots = typeof source.pipeClampSlots === "boolean" ? source.pipeClampSlots : fallbackEntry?.pipeClampSlots;
      entry.pipeClampSlotWidth = optionalShapeNumber(source.pipeClampSlotWidth, fallbackEntry?.pipeClampSlotWidth, MIN_PIPE_CLAMP_SLOT_WIDTH, MAX_PIPE_CLAMP_SLOT_WIDTH);
      entry.pipeClampSlotPitch = optionalShapeNumber(source.pipeClampSlotPitch, fallbackEntry?.pipeClampSlotPitch, MIN_PIPE_CLAMP_SLOT_PITCH, MAX_PIPE_CLAMP_SLOT_PITCH);
      entry.pipeClampSlotDepth = optionalShapeNumber(source.pipeClampSlotDepth, fallbackEntry?.pipeClampSlotDepth, MIN_PIPE_CLAMP_SLOT_DEPTH, MAX_PIPE_CLAMP_SLOT_DEPTH);
      entry.pipeClampDiameter2 = optionalShapeNumber(source.pipeClampDiameter2, fallbackEntry?.pipeClampDiameter2, 0, MAX_PIPE_CLAMP_DIAMETER);
      entry.pipeClampScrewRows = optionalShapeNumber(source.pipeClampScrewRows, fallbackEntry?.pipeClampScrewRows, MIN_PIPE_CLAMP_SCREW_ROWS, MAX_PIPE_CLAMP_SCREW_ROWS, true);
    }
    if (kind === "counterbore" || kind === "countersink" || kind === "doubleCountersink" || kind === "finishingWasher") {
      entry.screwHoleShaft = optionalShapeNumber(source.screwHoleShaft, fallbackEntry?.screwHoleShaft, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.screwHoleHeadDepth = optionalShapeNumber(source.screwHoleHeadDepth, fallbackEntry?.screwHoleHeadDepth, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.screwHoleAngle = optionalShapeNumber(source.screwHoleAngle, fallbackEntry?.screwHoleAngle, 30, 150);
    }
    if (kind === "counterbore" || kind === "countersink" || kind === "doubleCountersink") {
      // A slotted hole and a recessed head (Discussion #1531), so a shape made through the AI bridge keeps them.
      entry.screwHoleSlot = typeof source.screwHoleSlot === "boolean" ? source.screwHoleSlot : fallbackEntry?.screwHoleSlot;
    }
    if (kind === "countersink" || kind === "doubleCountersink") {
      entry.screwHoleRecess = optionalShapeNumber(source.screwHoleRecess, fallbackEntry?.screwHoleRecess, 0, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "counterbore") {
      // A chamfer at the rim of the pocket (Discussion #1632), so a counterbore made through the AI bridge keeps it.
      entry.screwHoleChamfer = optionalShapeNumber(source.screwHoleChamfer, fallbackEntry?.screwHoleChamfer, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      // And a bridge layer between the pocket and the shaft (Discussion #3327).
      entry.screwHoleBridge = optionalShapeNumber(source.screwHoleBridge, fallbackEntry?.screwHoleBridge, 0, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "cylinder" || kind === "counterbore" || kind === "countersink") {
      // A drill point at the bottom of a blind hole (Discussion #621); 0 or less stands for a flat bottom, so a patch can switch it back.
      entry.drillPointAngle = typeof source.drillPointAngle === "number" && source.drillPointAngle <= 0
        ? 0
        : optionalShapeNumber(source.drillPointAngle, fallbackEntry?.drillPointAngle, MIN_DRILL_POINT_ANGLE, MAX_DRILL_POINT_ANGLE);
    }
    if (kind === "cylinder") {
      // A slice, from twelve o'clock clockwise (cylinderAngle.ts).
      entry.cylinderAngle = optionalShapeNumber(source.cylinderAngle, fallbackEntry?.cylinderAngle, 1, 360);
    }
    if (kind === "box" || kind === "roundedBox") {
      // An open frame (boxFrame.ts); a Rounded box's corners round it.
      entry.boxFrame = typeof source.boxFrame === "boolean" ? source.boxFrame : fallbackEntry?.boxFrame;
      entry.boxFrameX = optionalShapeNumber(source.boxFrameX, fallbackEntry?.boxFrameX, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.boxFrameY = optionalShapeNumber(source.boxFrameY, fallbackEntry?.boxFrameY, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.boxFrameZ = optionalShapeNumber(source.boxFrameZ, fallbackEntry?.boxFrameZ, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.boxFrameEven = typeof source.boxFrameEven === "boolean" ? source.boxFrameEven : fallbackEntry?.boxFrameEven;
      // The opening's corners: following the outside unless rounded on their own.
      entry.boxFrameInnerOwn = typeof source.boxFrameInnerOwn === "boolean" ? source.boxFrameInnerOwn : fallbackEntry?.boxFrameInnerOwn;
      entry.boxFrameInnerRadius = optionalShapeNumber(source.boxFrameInnerRadius, fallbackEntry?.boxFrameInnerRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      entry.boxFrameInnerEach = typeof source.boxFrameInnerEach === "boolean" ? source.boxFrameInnerEach : fallbackEntry?.boxFrameInnerEach;
      entry.boxFrameInnerTop = optionalShapeNumber(source.boxFrameInnerTop, fallbackEntry?.boxFrameInnerTop, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      entry.boxFrameInnerFront = optionalShapeNumber(source.boxFrameInnerFront, fallbackEntry?.boxFrameInnerFront, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      entry.boxFrameInnerSide = optionalShapeNumber(source.boxFrameInnerSide, fallbackEntry?.boxFrameInnerSide, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      // An opening of 0 is kept: no cut that way (a square tube with z at 0).
    }
    if (kind === "box") {
      // Corner relief on a box hole (Discussion #2296); 0 or less stands for none, so a patch can switch it off.
      entry.cornerRelief = typeof source.cornerRelief === "number" && source.cornerRelief <= 0
        ? 0
        : optionalShapeNumber(source.cornerRelief, fallbackEntry?.cornerRelief, MIN_CORNER_RELIEF, MAX_CORNER_RELIEF);
    }
    if (FLARE_KINDS.has(kind)) {
      // A flare at the foot or top (#2486); 0 or less stands for none, so a patch can switch it off.
      for (const key of ["flareBottom", "flareTop"] as const) {
        entry[key] = typeof source[key] === "number" && source[key] <= 0
          ? 0
          : optionalShapeNumber(source[key], fallbackEntry?.[key], MIN_SHAPE_FLARE, MAX_SHAPE_FLARE);
      }
      entry.flareChamfer = typeof source.flareChamfer === "boolean" ? source.flareChamfer : fallbackEntry?.flareChamfer;
    }
    if (kind === "hinge") {
      entry.hingeKnuckles = optionalShapeNumber(source.hingeKnuckles, fallbackEntry?.hingeKnuckles, 3, 15, true);
      entry.hingeKnuckleWidth = source.hingeKnuckleWidth === 0
        ? undefined
        : optionalShapeNumber(source.hingeKnuckleWidth, fallbackEntry?.hingeKnuckleWidth, 1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.hingePinDiameter = optionalShapeNumber(source.hingePinDiameter, fallbackEntry?.hingePinDiameter, 0.2, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.hingeLeafThickness = optionalShapeNumber(source.hingeLeafThickness, fallbackEntry?.hingeLeafThickness, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.hingeClearance = optionalShapeNumber(source.hingeClearance, fallbackEntry?.hingeClearance, 0.1, 1);
      entry.hingeAngle = optionalShapeNumber(source.hingeAngle, fallbackEntry?.hingeAngle, -180, 180);
      entry.hingePinless = typeof source.hingePinless === "boolean" ? source.hingePinless : fallbackEntry?.hingePinless;
      entry.hingeStyle = source.hingeStyle === "cone" || source.hingeStyle === "pinless" || source.hingeStyle === "pin" || source.hingeStyle === "liftOff" || source.hingeStyle === "snap" ? source.hingeStyle : fallbackEntry?.hingeStyle;
      entry.hingeConeSize = optionalShapeNumber(source.hingeConeSize, fallbackEntry?.hingeConeSize, 0.6, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.hingeSnapGrip = optionalShapeNumber(source.hingeSnapGrip, fallbackEntry?.hingeSnapGrip, 0.05, 1.5);
      entry.hingeTeardrop = typeof source.hingeTeardrop === "boolean" ? source.hingeTeardrop : fallbackEntry?.hingeTeardrop;
      entry.hingePinTight = typeof source.hingePinTight === "boolean" ? source.hingePinTight : fallbackEntry?.hingePinTight;
      entry.hingeScrewHoles = optionalShapeNumber(source.hingeScrewHoles, fallbackEntry?.hingeScrewHoles, 0, 6, true);
      entry.hingeScrewDiameter = optionalShapeNumber(source.hingeScrewDiameter, fallbackEntry?.hingeScrewDiameter, 1, 12);
      entry.hingeScrewSpacing = optionalShapeNumber(source.hingeScrewSpacing, fallbackEntry?.hingeScrewSpacing, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.hingeScrewAcross = optionalShapeNumber(source.hingeScrewAcross, fallbackEntry?.hingeScrewAcross, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.hingeScrewCountersink = typeof source.hingeScrewCountersink === "boolean" ? source.hingeScrewCountersink : fallbackEntry?.hingeScrewCountersink;
      entry.hingeCornerRadius = optionalShapeNumber(source.hingeCornerRadius, fallbackEntry?.hingeCornerRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.hingeLeafStyle = source.hingeLeafStyle === "fingers" || source.hingeLeafStyle === "plate" || source.hingeLeafStyle === "raised" ? source.hingeLeafStyle : fallbackEntry?.hingeLeafStyle;
      entry.hingeScrewHead = source.hingeScrewHead === "countersunk" || source.hingeScrewHead === "straight" || source.hingeScrewHead === "nut" || source.hingeScrewHead === "countersunkNut" ? source.hingeScrewHead : fallbackEntry?.hingeScrewHead;
      entry.hingeNutWidth = optionalShapeNumber(source.hingeNutWidth, fallbackEntry?.hingeNutWidth, 0, 40);
    }
    if (kind === "gridfinity") {
      entry.gridfinityType = source.gridfinityType === "bin" || source.gridfinityType === "baseplate" || source.gridfinityType === "tray" ? source.gridfinityType : fallbackEntry?.gridfinityType;
      entry.gridfinityLip = typeof source.gridfinityLip === "boolean" ? source.gridfinityLip : fallbackEntry?.gridfinityLip;
      entry.gridfinityMagnets = typeof source.gridfinityMagnets === "boolean" ? source.gridfinityMagnets : fallbackEntry?.gridfinityMagnets;
      entry.gridfinityMagnetDiameter = optionalShapeNumber(source.gridfinityMagnetDiameter, fallbackEntry?.gridfinityMagnetDiameter, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityMagnetHeight = optionalShapeNumber(source.gridfinityMagnetHeight, fallbackEntry?.gridfinityMagnetHeight, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityMagnetGap = optionalShapeNumber(source.gridfinityMagnetGap, fallbackEntry?.gridfinityMagnetGap, MIN_MAGNET_POCKET_GAP, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityMagnetShape = source.gridfinityMagnetShape === "hex" || source.gridfinityMagnetShape === "round" ? source.gridfinityMagnetShape : fallbackEntry?.gridfinityMagnetShape;
      entry.gridfinityHalfGrid = typeof source.gridfinityHalfGrid === "boolean" ? source.gridfinityHalfGrid : fallbackEntry?.gridfinityHalfGrid;
      entry.gridfinityHalfAtEdge = typeof source.gridfinityHalfAtEdge === "boolean" ? source.gridfinityHalfAtEdge : fallbackEntry?.gridfinityHalfAtEdge;
      entry.gridfinityHalfAtEdgeX = source.gridfinityHalfAtEdgeX === "left" || source.gridfinityHalfAtEdgeX === "right" ? source.gridfinityHalfAtEdgeX : fallbackEntry?.gridfinityHalfAtEdgeX;
      entry.gridfinityHalfAtEdgeZ = source.gridfinityHalfAtEdgeZ === "back" || source.gridfinityHalfAtEdgeZ === "front" ? source.gridfinityHalfAtEdgeZ : fallbackEntry?.gridfinityHalfAtEdgeZ;
      entry.gridfinityLargePlate = typeof source.gridfinityLargePlate === "boolean" ? source.gridfinityLargePlate : fallbackEntry?.gridfinityLargePlate;
      entry.gridfinitySwallowtail = typeof source.gridfinitySwallowtail === "boolean" ? source.gridfinitySwallowtail : fallbackEntry?.gridfinitySwallowtail;
      entry.gridfinityClipNotches = typeof source.gridfinityClipNotches === "boolean" ? source.gridfinityClipNotches : fallbackEntry?.gridfinityClipNotches;
      entry.gridfinityHalfCells = typeof source.gridfinityHalfCells === "boolean" ? source.gridfinityHalfCells : fallbackEntry?.gridfinityHalfCells;
      entry.gridfinityPuzzle = typeof source.gridfinityPuzzle === "boolean" ? source.gridfinityPuzzle : fallbackEntry?.gridfinityPuzzle;
      entry.gridfinityPuzzleFit = typeof source.gridfinityPuzzleFit === "number" && Number.isFinite(source.gridfinityPuzzleFit) ? Math.min(1, Math.max(0, source.gridfinityPuzzleFit)) : fallbackEntry?.gridfinityPuzzleFit;
      entry.gridfinityClipCount = optionalShapeNumber(source.gridfinityClipCount, fallbackEntry?.gridfinityClipCount, 1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinitySwallowtailClearance = optionalShapeNumber(source.gridfinitySwallowtailClearance, fallbackEntry?.gridfinitySwallowtailClearance, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinitySwallowtailCorners = typeof source.gridfinitySwallowtailCorners === "boolean" ? source.gridfinitySwallowtailCorners : fallbackEntry?.gridfinitySwallowtailCorners;
      entry.gridfinityTrayRim = typeof source.gridfinityTrayRim === "boolean" ? source.gridfinityTrayRim : fallbackEntry?.gridfinityTrayRim;
      entry.gridfinityLabelBack = typeof source.gridfinityLabelBack === "boolean" ? source.gridfinityLabelBack : fallbackEntry?.gridfinityLabelBack;
      entry.gridfinityLabelFront = typeof source.gridfinityLabelFront === "boolean" ? source.gridfinityLabelFront : fallbackEntry?.gridfinityLabelFront;
      entry.gridfinityLabelLeft = typeof source.gridfinityLabelLeft === "boolean" ? source.gridfinityLabelLeft : fallbackEntry?.gridfinityLabelLeft;
      entry.gridfinityLabelRight = typeof source.gridfinityLabelRight === "boolean" ? source.gridfinityLabelRight : fallbackEntry?.gridfinityLabelRight;
      entry.gridfinityLabelBackWidth = optionalShapeNumber(source.gridfinityLabelBackWidth, fallbackEntry?.gridfinityLabelBackWidth, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelBackLength = optionalShapeNumber(source.gridfinityLabelBackLength, fallbackEntry?.gridfinityLabelBackLength, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelBackOffset = optionalShapeNumber(source.gridfinityLabelBackOffset, fallbackEntry?.gridfinityLabelBackOffset, -MAX_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelFrontWidth = optionalShapeNumber(source.gridfinityLabelFrontWidth, fallbackEntry?.gridfinityLabelFrontWidth, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelFrontLength = optionalShapeNumber(source.gridfinityLabelFrontLength, fallbackEntry?.gridfinityLabelFrontLength, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelFrontOffset = optionalShapeNumber(source.gridfinityLabelFrontOffset, fallbackEntry?.gridfinityLabelFrontOffset, -MAX_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelLeftWidth = optionalShapeNumber(source.gridfinityLabelLeftWidth, fallbackEntry?.gridfinityLabelLeftWidth, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelLeftLength = optionalShapeNumber(source.gridfinityLabelLeftLength, fallbackEntry?.gridfinityLabelLeftLength, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelLeftOffset = optionalShapeNumber(source.gridfinityLabelLeftOffset, fallbackEntry?.gridfinityLabelLeftOffset, -MAX_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelRightWidth = optionalShapeNumber(source.gridfinityLabelRightWidth, fallbackEntry?.gridfinityLabelRightWidth, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelRightLength = optionalShapeNumber(source.gridfinityLabelRightLength, fallbackEntry?.gridfinityLabelRightLength, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelRightOffset = optionalShapeNumber(source.gridfinityLabelRightOffset, fallbackEntry?.gridfinityLabelRightOffset, -MAX_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelCorner = source.gridfinityLabelCorner === "round" || source.gridfinityLabelCorner === "chamfer" ? source.gridfinityLabelCorner : fallbackEntry?.gridfinityLabelCorner;
      entry.gridfinityLabelCornerSize = optionalShapeNumber(source.gridfinityLabelCornerSize, fallbackEntry?.gridfinityLabelCornerSize, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelSwap = typeof source.gridfinityLabelSwap === "boolean" ? source.gridfinityLabelSwap : fallbackEntry?.gridfinityLabelSwap;
      entry.gridfinityLabelCatch = typeof source.gridfinityLabelCatch === "boolean" ? source.gridfinityLabelCatch : fallbackEntry?.gridfinityLabelCatch;
      entry.gridfinityLabelCatchShelf = normalizeGridfinityLabelCatchHeight(source.gridfinityLabelCatchShelf) ?? fallbackEntry?.gridfinityLabelCatchShelf;
      entry.gridfinityLabelCatchWall = normalizeGridfinityLabelCatchHeight(source.gridfinityLabelCatchWall) ?? fallbackEntry?.gridfinityLabelCatchWall;
      entry.gridfinityLabelOutsideBack = source.gridfinityLabelOutsideBack === "wall" || source.gridfinityLabelOutsideBack === "wedge" ? source.gridfinityLabelOutsideBack : fallbackEntry?.gridfinityLabelOutsideBack;
      entry.gridfinityLabelOutsideFront = source.gridfinityLabelOutsideFront === "wall" || source.gridfinityLabelOutsideFront === "wedge" ? source.gridfinityLabelOutsideFront : fallbackEntry?.gridfinityLabelOutsideFront;
      entry.gridfinityLabelOutsideLeft = source.gridfinityLabelOutsideLeft === "wall" || source.gridfinityLabelOutsideLeft === "wedge" ? source.gridfinityLabelOutsideLeft : fallbackEntry?.gridfinityLabelOutsideLeft;
      entry.gridfinityLabelOutsideRight = source.gridfinityLabelOutsideRight === "wall" || source.gridfinityLabelOutsideRight === "wedge" ? source.gridfinityLabelOutsideRight : fallbackEntry?.gridfinityLabelOutsideRight;
      entry.gridfinityLabelWedgeAngle = optionalShapeNumber(source.gridfinityLabelWedgeAngle, fallbackEntry?.gridfinityLabelWedgeAngle, MIN_GRIDFINITY_LABEL_WEDGE_ANGLE, MAX_GRIDFINITY_LABEL_WEDGE_ANGLE);
      // A pull's height, 0 for none (Discussion #2509); MCP comes through here too, so 0 is kept to clear a pull.
      entry.gridfinityLabelWedgePullBack = typeof source.gridfinityLabelWedgePullBack === "number" ? normalizeGridfinityLabelWedgePull(source.gridfinityLabelWedgePullBack) : fallbackEntry?.gridfinityLabelWedgePullBack;
      entry.gridfinityLabelWedgePullFront = typeof source.gridfinityLabelWedgePullFront === "number" ? normalizeGridfinityLabelWedgePull(source.gridfinityLabelWedgePullFront) : fallbackEntry?.gridfinityLabelWedgePullFront;
      entry.gridfinityLabelWedgePullLeft = typeof source.gridfinityLabelWedgePullLeft === "number" ? normalizeGridfinityLabelWedgePull(source.gridfinityLabelWedgePullLeft) : fallbackEntry?.gridfinityLabelWedgePullLeft;
      entry.gridfinityLabelWedgePullRight = typeof source.gridfinityLabelWedgePullRight === "number" ? normalizeGridfinityLabelWedgePull(source.gridfinityLabelWedgePullRight) : fallbackEntry?.gridfinityLabelWedgePullRight;
      // A wall label's own length and width (Discussion #2509), as the geometry and canonicalizeShape read them.
      entry.gridfinityLabelOutsideLengthBack = typeof source.gridfinityLabelOutsideLengthBack === "number" ? normalizeGridfinityLabelOutsideLength(source.gridfinityLabelOutsideLengthBack) : fallbackEntry?.gridfinityLabelOutsideLengthBack;
      entry.gridfinityLabelOutsideLengthFront = typeof source.gridfinityLabelOutsideLengthFront === "number" ? normalizeGridfinityLabelOutsideLength(source.gridfinityLabelOutsideLengthFront) : fallbackEntry?.gridfinityLabelOutsideLengthFront;
      entry.gridfinityLabelOutsideLengthLeft = typeof source.gridfinityLabelOutsideLengthLeft === "number" ? normalizeGridfinityLabelOutsideLength(source.gridfinityLabelOutsideLengthLeft) : fallbackEntry?.gridfinityLabelOutsideLengthLeft;
      entry.gridfinityLabelOutsideLengthRight = typeof source.gridfinityLabelOutsideLengthRight === "number" ? normalizeGridfinityLabelOutsideLength(source.gridfinityLabelOutsideLengthRight) : fallbackEntry?.gridfinityLabelOutsideLengthRight;
      entry.gridfinityLabelOutsideWidthBack = typeof source.gridfinityLabelOutsideWidthBack === "number" ? normalizeGridfinityLabelOutsideWidth(source.gridfinityLabelOutsideWidthBack) : fallbackEntry?.gridfinityLabelOutsideWidthBack;
      entry.gridfinityLabelOutsideWidthFront = typeof source.gridfinityLabelOutsideWidthFront === "number" ? normalizeGridfinityLabelOutsideWidth(source.gridfinityLabelOutsideWidthFront) : fallbackEntry?.gridfinityLabelOutsideWidthFront;
      entry.gridfinityLabelOutsideWidthLeft = typeof source.gridfinityLabelOutsideWidthLeft === "number" ? normalizeGridfinityLabelOutsideWidth(source.gridfinityLabelOutsideWidthLeft) : fallbackEntry?.gridfinityLabelOutsideWidthLeft;
      entry.gridfinityLabelOutsideWidthRight = typeof source.gridfinityLabelOutsideWidthRight === "number" ? normalizeGridfinityLabelOutsideWidth(source.gridfinityLabelOutsideWidthRight) : fallbackEntry?.gridfinityLabelOutsideWidthRight;
      entry.gridfinityLabelFont = typeof source.gridfinityLabelFont === "string" && GRIDFINITY_LABEL_FONTS.includes(source.gridfinityLabelFont) ? source.gridfinityLabelFont : fallbackEntry?.gridfinityLabelFont;
      entry.gridfinityLabelColor = normalizeHexColor(typeof source.gridfinityLabelColor === "string" ? source.gridfinityLabelColor : undefined) ?? fallbackEntry?.gridfinityLabelColor;
      // A letter size under 3 mm is stored as 3, as the settings row stores it (#1308); MCP comes through here too.
      const letterSize = optionalShapeNumber(source.gridfinityLabelTextSize, fallbackEntry?.gridfinityLabelTextSize, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLabelTextSize = letterSize ? Math.max(letterSize, MIN_GRIDFINITY_LABEL_TEXT_SIZE) : letterSize;
      entry.gridfinityScoopBack = typeof source.gridfinityScoopBack === "boolean" ? source.gridfinityScoopBack : fallbackEntry?.gridfinityScoopBack;
      entry.gridfinityScoopFront = typeof source.gridfinityScoopFront === "boolean" ? source.gridfinityScoopFront : fallbackEntry?.gridfinityScoopFront;
      entry.gridfinityScoopLeft = typeof source.gridfinityScoopLeft === "boolean" ? source.gridfinityScoopLeft : fallbackEntry?.gridfinityScoopLeft;
      entry.gridfinityScoopRight = typeof source.gridfinityScoopRight === "boolean" ? source.gridfinityScoopRight : fallbackEntry?.gridfinityScoopRight;
      entry.gridfinityScoopRadius = optionalShapeNumber(source.gridfinityScoopRadius, fallbackEntry?.gridfinityScoopRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityFloorHeight = optionalShapeNumber(source.gridfinityFloorHeight, fallbackEntry?.gridfinityFloorHeight, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOpenBack = typeof source.gridfinityOpenBack === "boolean" ? source.gridfinityOpenBack : fallbackEntry?.gridfinityOpenBack;
      entry.gridfinityOpenFront = typeof source.gridfinityOpenFront === "boolean" ? source.gridfinityOpenFront : fallbackEntry?.gridfinityOpenFront;
      entry.gridfinityOpenLeft = typeof source.gridfinityOpenLeft === "boolean" ? source.gridfinityOpenLeft : fallbackEntry?.gridfinityOpenLeft;
      entry.gridfinityOpenRight = typeof source.gridfinityOpenRight === "boolean" ? source.gridfinityOpenRight : fallbackEntry?.gridfinityOpenRight;
      entry.gridfinityLipChamfer = optionalShapeNumber(source.gridfinityLipChamfer, fallbackEntry?.gridfinityLipChamfer, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityLipStoppers = typeof source.gridfinityLipStoppers === "boolean" ? source.gridfinityLipStoppers : fallbackEntry?.gridfinityLipStoppers;
      entry.gridfinityWallThickness = optionalShapeNumber(source.gridfinityWallThickness, fallbackEntry?.gridfinityWallThickness, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOpeningCorner = source.gridfinityOpeningCorner === "round" || source.gridfinityOpeningCorner === "chamfer" ? source.gridfinityOpeningCorner : fallbackEntry?.gridfinityOpeningCorner;
      entry.gridfinityOpeningCornerSize = optionalShapeNumber(source.gridfinityOpeningCornerSize, fallbackEntry?.gridfinityOpeningCornerSize, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityPaddingBack = optionalShapeNumber(source.gridfinityPaddingBack, fallbackEntry?.gridfinityPaddingBack, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityPaddingFront = optionalShapeNumber(source.gridfinityPaddingFront, fallbackEntry?.gridfinityPaddingFront, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityPaddingLeft = optionalShapeNumber(source.gridfinityPaddingLeft, fallbackEntry?.gridfinityPaddingLeft, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityPaddingRight = optionalShapeNumber(source.gridfinityPaddingRight, fallbackEntry?.gridfinityPaddingRight, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOverhangBack = optionalShapeNumber(source.gridfinityOverhangBack, fallbackEntry?.gridfinityOverhangBack, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOverhangFront = optionalShapeNumber(source.gridfinityOverhangFront, fallbackEntry?.gridfinityOverhangFront, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOverhangLeft = optionalShapeNumber(source.gridfinityOverhangLeft, fallbackEntry?.gridfinityOverhangLeft, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOverhangRight = optionalShapeNumber(source.gridfinityOverhangRight, fallbackEntry?.gridfinityOverhangRight, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOverhangChamfer = optionalShapeNumber(source.gridfinityOverhangChamfer, fallbackEntry?.gridfinityOverhangChamfer, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityOverhangSolid = typeof source.gridfinityOverhangSolid === "boolean" ? source.gridfinityOverhangSolid : fallbackEntry?.gridfinityOverhangSolid;
      entry.gridfinityOverhangLipOnGrid = typeof source.gridfinityOverhangLipOnGrid === "boolean" ? source.gridfinityOverhangLipOnGrid : fallbackEntry?.gridfinityOverhangLipOnGrid;
      entry.gridfinityCornerRadius = optionalShapeNumber(source.gridfinityCornerRadius, fallbackEntry?.gridfinityCornerRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityBinCornerRadius = optionalShapeNumber(source.gridfinityBinCornerRadius, fallbackEntry?.gridfinityBinCornerRadius, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityCompartmentsX = optionalShapeNumber(source.gridfinityCompartmentsX, fallbackEntry?.gridfinityCompartmentsX, 1, MAX_CUSTOM_SHAPE_DIMENSION, true);
      entry.gridfinityCompartmentsZ = optionalShapeNumber(source.gridfinityCompartmentsZ, fallbackEntry?.gridfinityCompartmentsZ, 1, MAX_CUSTOM_SHAPE_DIMENSION, true);
      entry.gridfinityDividerThickness = optionalShapeNumber(source.gridfinityDividerThickness, fallbackEntry?.gridfinityDividerThickness, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gridfinityDividerHeight = optionalShapeNumber(source.gridfinityDividerHeight, fallbackEntry?.gridfinityDividerHeight, 0, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "knurl") {
      entry.knurlPattern = source.knurlPattern === "straight" || source.knurlPattern === "diamond" || source.knurlPattern === "round" ? source.knurlPattern : fallbackEntry?.knurlPattern;
      entry.knurlCount = optionalShapeNumber(source.knurlCount, fallbackEntry?.knurlCount, 6, 180, true);
      entry.knurlDepth = optionalShapeNumber(source.knurlDepth, fallbackEntry?.knurlDepth, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.knurlAngle = optionalShapeNumber(source.knurlAngle, fallbackEntry?.knurlAngle, 10, 60);
      entry.knurlChamfer = optionalShapeNumber(source.knurlChamfer, fallbackEntry?.knurlChamfer, 0, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "loft") {
      const outline = (value: unknown, fallback: "round" | "rectangle" | "polygon" | undefined) =>
        value === "round" || value === "rectangle" || value === "polygon" ? value : fallback;
      entry.loftBottomOutline = outline(source.loftBottomOutline, fallbackEntry?.loftBottomOutline);
      entry.loftTopOutline = outline(source.loftTopOutline, fallbackEntry?.loftTopOutline);
      for (const key of ["loftBottomWidth", "loftBottomDepth", "loftTopWidth", "loftTopDepth"] as const) {
        entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], 1, MAX_CUSTOM_SHAPE_DIMENSION);
      }
      for (const key of ["loftBottomCorner", "loftTopCorner", "loftWall", "loftTopWall", "loftBottomLip", "loftTopLip"] as const) {
        entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      }
      entry.loftTwist = optionalShapeNumber(source.loftTwist, fallbackEntry?.loftTwist, -360, 360);
      entry.loftSmooth = optionalShapeNumber(source.loftSmooth, fallbackEntry?.loftSmooth, 0, 1);
      entry.loftSegments = optionalShapeNumber(source.loftSegments, fallbackEntry?.loftSegments, 16, 360, true);
      entry.loftTiltX = optionalShapeNumber(source.loftTiltX, fallbackEntry?.loftTiltX, -45, 45);
      entry.loftTiltZ = optionalShapeNumber(source.loftTiltZ, fallbackEntry?.loftTiltZ, -45, 45);
      for (const key of ["loftBottomSides", "loftTopSides"] as const) {
        entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], 3, 24, true);
      }
      for (const key of ["loftOffsetX", "loftOffsetZ"] as const) {
        entry[key] = optionalShapeNumber(source[key], fallbackEntry?.[key], -MAX_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
      }
    }
    if (kind === "screwBoss") {
      entry.screwBossFastener = source.screwBossFastener === "insert" || source.screwBossFastener === "selfTapping" || source.screwBossFastener === "custom" ? source.screwBossFastener : fallbackEntry?.screwBossFastener;
      entry.screwBossSize = typeof source.screwBossSize === "string" && source.screwBossSize.length <= 16 ? source.screwBossSize : fallbackEntry?.screwBossSize;
      entry.screwBossHole = optionalShapeNumber(source.screwBossHole, fallbackEntry?.screwBossHole, 0.4, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.screwBossHoleDepth = optionalShapeNumber(source.screwBossHoleDepth, fallbackEntry?.screwBossHoleDepth, 0.2, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.screwBossDiameter = optionalShapeNumber(source.screwBossDiameter, fallbackEntry?.screwBossDiameter, 1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.screwBossGussets = optionalShapeNumber(source.screwBossGussets, fallbackEntry?.screwBossGussets, 0, 6, true);
      entry.screwBossGussetHeight = optionalShapeNumber(source.screwBossGussetHeight, fallbackEntry?.screwBossGussetHeight, 0.5, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.screwBossGussetThickness = optionalShapeNumber(source.screwBossGussetThickness, fallbackEntry?.screwBossGussetThickness, 0.4, 20);
    }
    if (kind === "snapFit") {
      entry.snapFitPart = source.snapFitPart === "both" || source.snapFitPart === "hook" || source.snapFitPart === "catch" ? source.snapFitPart : fallbackEntry?.snapFitPart;
      entry.snapFitThickness = optionalShapeNumber(source.snapFitThickness, fallbackEntry?.snapFitThickness, 0.4, 20);
      entry.snapFitUndercut = optionalShapeNumber(source.snapFitUndercut, fallbackEntry?.snapFitUndercut, 0.2, 10);
      entry.snapFitClearance = optionalShapeNumber(source.snapFitClearance, fallbackEntry?.snapFitClearance, 0, 2);
      entry.snapFitLeadAngle = optionalShapeNumber(source.snapFitLeadAngle, fallbackEntry?.snapFitLeadAngle, 10, 60);
      entry.snapFitRetainAngle = optionalShapeNumber(source.snapFitRetainAngle, fallbackEntry?.snapFitRetainAngle, 30, 90);
      entry.snapFitFoot = optionalShapeNumber(source.snapFitFoot, fallbackEntry?.snapFitFoot, 0, 20);
    }
    if (kind === "latch") {
      entry.latchPart = source.latchPart === "both" || source.latchPart === "pins" || source.latchPart === "clip" ? source.latchPart : fallbackEntry?.latchPart;
      entry.latchWidth = optionalShapeNumber(source.latchWidth, fallbackEntry?.latchWidth, MIN_LATCH_WIDTH, MAX_LATCH_WIDTH);
      entry.latchGrip = optionalShapeNumber(source.latchGrip, fallbackEntry?.latchGrip, MIN_LATCH_GRIP, MAX_LATCH_GRIP);
      // The pins are never nearer than this width and grip allow: a smaller spacing kept would be reported, not built.
      const latchSpacing = optionalShapeNumber(source.latchSpacing, fallbackEntry?.latchSpacing, 1, MAX_LATCH_SPACING);
      entry.latchSpacing = latchSpacing === undefined ? undefined : Math.max(latchSpacing, latchShapeMeasures(entry.latchWidth, entry.latchGrip).spacing);
    }
    if (kind === "rib") {
      entry.ribStyle = source.ribStyle === "straight" || source.ribStyle === "gusset" ? source.ribStyle : fallbackEntry?.ribStyle;
      entry.ribTop = source.ribTop === "flat" || source.ribTop === "round" || source.ribTop === "chamfer" ? source.ribTop : fallbackEntry?.ribTop;
      // The foot (Discussion #1307): false is kept, so a command can switch it off again.
      entry.ribFoot = typeof source.ribFoot === "boolean" ? source.ribFoot : fallbackEntry?.ribFoot;
      entry.ribThickness = optionalShapeNumber(source.ribThickness, fallbackEntry?.ribThickness, 0.2, 50);
      entry.ribFootThickness = optionalShapeNumber(source.ribFootThickness, fallbackEntry?.ribFootThickness, 0.2, 50);
      entry.ribFootShape = source.ribFootShape === "square" || source.ribFootShape === "oval" ? source.ribFootShape : fallbackEntry?.ribFootShape;
    }
    if (kind === "dovetail") {
      entry.dovetailNeckWidth = optionalShapeNumber(source.dovetailNeckWidth, fallbackEntry?.dovetailNeckWidth, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.dovetailClearance = optionalShapeNumber(source.dovetailClearance, fallbackEntry?.dovetailClearance, 0, 2);
    }
    if (kind === "skadis") {
      entry.skadisClearance = optionalShapeNumber(source.skadisClearance, fallbackEntry?.skadisClearance, 0, 1);
      entry.skadisFillet = optionalShapeNumber(source.skadisFillet, fallbackEntry?.skadisFillet, 0, MAX_SKADIS_FILLET);
      entry.skadisRound = optionalShapeNumber(source.skadisRound, fallbackEntry?.skadisRound, 0, MAX_SKADIS_ROUND);
      entry.skadisArm = optionalShapeNumber(source.skadisArm, fallbackEntry?.skadisArm, MIN_SKADIS_ARM, MAX_SKADIS_ARM);
      entry.skadisArmThickness = optionalShapeNumber(source.skadisArmThickness, fallbackEntry?.skadisArmThickness, MIN_SKADIS_ARM_THICKNESS, MAX_SKADIS_ARM_THICKNESS);
      entry.skadisTip = optionalShapeNumber(source.skadisTip, fallbackEntry?.skadisTip, 0, MAX_SKADIS_TIP);
      entry.skadisOpening = optionalShapeNumber(source.skadisOpening, fallbackEntry?.skadisOpening, MIN_SKADIS_OPENING, MAX_SKADIS_OPENING);
      entry.skadisForkGap = optionalShapeNumber(source.skadisForkGap, fallbackEntry?.skadisForkGap, MIN_SKADIS_FORK_GAP, MAX_SKADIS_FORK_GAP);
      // The bin's, cup's and board's walls; the part itself comes from the library entry.
      entry.skadisWall = optionalShapeNumber(source.skadisWall, fallbackEntry?.skadisWall, 0.8, 10);
      entry.skadisFloor = optionalShapeNumber(source.skadisFloor, fallbackEntry?.skadisFloor, 0, 20);
      entry.skadisCornerRadius = optionalShapeNumber(source.skadisCornerRadius, fallbackEntry?.skadisCornerRadius, 0, 50);
      entry.skadisBoard = optionalShapeNumber(source.skadisBoard, fallbackEntry?.skadisBoard, 3, 10);
      // A T-Clip seat cutting its own hole when grouped (Discussion #2482), and how thick the wall is that it cuts through.
      entry.tubeBoreHole = typeof source.tubeBoreHole === "boolean" ? source.tubeBoreHole : fallbackEntry?.tubeBoreHole;
      entry.tClipSeatWall = optionalShapeNumber(source.tClipSeatWall, fallbackEntry?.tClipSeatWall, T_CLIP_SEAT_THICKNESS, MAX_T_CLIP_SEAT_WALL);
      const screwHoles = source.skadisScrewHoles ?? fallbackEntry?.skadisScrewHoles;
      entry.skadisScrewHoles = typeof screwHoles === "boolean" ? screwHoles : undefined;
      // The bin's label holder, the bin's and cup's grip notches and the hook's snap lock: off and their defaults unless set.
      for (const key of ["skadisLabel", "skadisNotchLeft", "skadisNotchFront", "skadisNotchRight", "skadisDividerInsert", "skadisHookEveryRow", "skadisSnapLock", "skadisPieceScrews", "skadisBoardHooks"] as const) {
        const value = source[key] ?? fallbackEntry?.[key];
        entry[key] = typeof value === "boolean" ? value : undefined;
      }
      entry.skadisLabelWidth = optionalShapeNumber(source.skadisLabelWidth, fallbackEntry?.skadisLabelWidth, MIN_SKADIS_LABEL, MAX_SKADIS_LABEL);
      entry.skadisLabelHeight = optionalShapeNumber(source.skadisLabelHeight, fallbackEntry?.skadisLabelHeight, MIN_SKADIS_LABEL, MAX_SKADIS_LABEL);
      entry.skadisLabelThickness = optionalShapeNumber(source.skadisLabelThickness, fallbackEntry?.skadisLabelThickness, MIN_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL_THICKNESS);
      entry.skadisNotchWidth = optionalShapeNumber(source.skadisNotchWidth, fallbackEntry?.skadisNotchWidth, MIN_SKADIS_NOTCH_WIDTH, MAX_SKADIS_NOTCH_WIDTH);
      entry.skadisNotchDepth = optionalShapeNumber(source.skadisNotchDepth, fallbackEntry?.skadisNotchDepth, MIN_SKADIS_NOTCH_DEPTH, MAX_SKADIS_NOTCH_DEPTH);
      // The Nordic Box's dividers (Discussion #2751): counts held to whole numbers in range, thickness and height to theirs.
      for (const key of ["skadisDividersX", "skadisDividersZ"] as const) {
        const count = optionalShapeNumber(source[key], fallbackEntry?.[key], 0, MAX_SKADIS_DIVIDERS);
        entry[key] = count === undefined ? undefined : Math.round(count);
      }
      entry.skadisDividerThickness = optionalShapeNumber(source.skadisDividerThickness, fallbackEntry?.skadisDividerThickness, MIN_SKADIS_DIVIDER_THICKNESS, MAX_SKADIS_DIVIDER_THICKNESS);
      entry.skadisDividerHeight = optionalShapeNumber(source.skadisDividerHeight, fallbackEntry?.skadisDividerHeight, MIN_SKADIS_DIVIDER_HEIGHT, MAX_CUSTOM_SHAPE_DIMENSION);
      // Widths of their own for the compartments (Discussion #3303); a text that is no widths is left out. The dividers
      // across follow them, and saved widths give way to another number of dividers asked for.
      const widths = normalizeSkadisCompartmentWidths(source.skadisCompartmentWidths ?? (source.skadisDividersX === undefined ? fallbackEntry?.skadisCompartmentWidths : undefined)) ?? undefined;
      entry.skadisCompartmentWidths = widths;
      if (widths) entry.skadisDividersX = widths.split(" ").length - 1;
      // The board's slot chamfer and its split for a print bed (Discussion #2478): 0 is none and not split.
      entry.skadisSlotChamfer = optionalShapeNumber(source.skadisSlotChamfer, fallbackEntry?.skadisSlotChamfer, 0, MAX_SKADIS_SLOT_CHAMFER);
      entry.skadisSplitBed = optionalShapeNumber(source.skadisSplitBed, fallbackEntry?.skadisSplitBed, 0, MAX_SKADIS_SPLIT_BED);
      // 0 or less stands for the four corners only, so a patch can switch the added screw holes off again; any other
      // spacing is held to the range the board is built with.
      entry.skadisScrewSpacing = typeof source.skadisScrewSpacing === "number" && source.skadisScrewSpacing <= 0
        ? 0
        : optionalShapeNumber(source.skadisScrewSpacing, fallbackEntry?.skadisScrewSpacing, MIN_SKADIS_SCREW_SPACING, MAX_SKADIS_SCREW_SPACING);
      // The screw the holes are made for (Discussion #2674), held to the sizes the board offers.
      entry.skadisScrewSize = optionalShapeNumber(source.skadisScrewSize, fallbackEntry?.skadisScrewSize, MIN_SKADIS_SCREW_SIZE, MAX_SKADIS_SCREW_SIZE);
      // The board's open edges (Discussion #1427): a list such as "left,top", kept in a fixed order; closed when unset.
      const open = source.skadisOpenEdges ?? fallbackEntry?.skadisOpenEdges;
      // Read here without the geometry module, which this file stays clear of; the same order skadisOpenEdgesValue keeps.
      const edges = typeof open === "string" ? ["left", "right", "top", "bottom"].filter((edge) => open.toLowerCase().split(/[\s,]+/).includes(edge)) : [];
      entry.skadisOpenEdges = edges.length > 0 ? edges.join(",") : undefined;
      // Hooks and pegs placed by hand on the back of a hook, bin or cup; a text that is no marks is left out.
      entry.skadisHookMarks = normalizeSkadisHookMarks(source.skadisHookMarks ?? fallbackEntry?.skadisHookMarks) ?? undefined;
      // How many hooks side by side (Discussion #3172); 0 is one at every slot and is left out.
      entry.skadisHookCount = normalizeSkadisHookCount(source.skadisHookCount ?? fallbackEntry?.skadisHookCount) || undefined;
      // The slot back's eight-sided slots (Discussion #2844); anything else is the round slot, which is left out.
      entry.skadisRailSlot = (source.skadisRailSlot ?? fallbackEntry?.skadisRailSlot) === "octagon" ? "octagon" : undefined;
      // The board's open pattern; anything else is the solid board, which is left out. Its rib held to the widths offered.
      const pattern = source.skadisBoardPattern ?? fallbackEntry?.skadisBoardPattern;
      entry.skadisBoardPattern = pattern === "mesh" || pattern === "octagon" || pattern === "voronoi" ? pattern : undefined;
      entry.skadisPatternRib = optionalShapeNumber(source.skadisPatternRib, fallbackEntry?.skadisPatternRib, MIN_SKADIS_PATTERN_RIB, MAX_SKADIS_PATTERN_RIB);
    }
    if (kind === "port") {
      entry.cornerFillet = optionalShapeNumber(source.cornerFillet, fallbackEntry?.cornerFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      const profile = source.portProfile ?? fallbackEntry?.portProfile;
      if (PORT_PROFILES.includes(profile as PortProfile)) entry.portProfile = profile as PortProfile;
      entry.portClearance = optionalShapeNumber(source.portClearance, fallbackEntry?.portClearance, 0, 2);
    }
    if (kind === "roundedBox") {
      entry.cornerFillet = optionalShapeNumber(source.cornerFillet, fallbackEntry?.cornerFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      entry.topBottomFillet = optionalShapeNumber(source.topBottomFillet, fallbackEntry?.topBottomFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      entry.bottomFillet = optionalShapeNumber(source.bottomFillet, fallbackEntry?.bottomFillet, 0, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      // Own radii for the four corners (Discussion #1470); "Save as default" dropped them here.
      entry.cornerFillets = source.cornerFillets === undefined ? fallbackEntry?.cornerFillets : shapeCornerFillets(source.cornerFillets) ?? fallbackEntry?.cornerFillets;
      entry.roundedBoxQuality = optionalShapeNumber(source.roundedBoxQuality, fallbackEntry?.roundedBoxQuality, 1, 32, true);
    }
    if (kind === "bentTube") {
      // The rectangle (Discussion #2525) and the U channel (#2929) are outer profiles only: an opening keeps a regular one.
      const profiles = ["round", "square", "hexagon", "octagon"];
      entry.bentTubeProfile = source.bentTubeProfile === undefined
        ? fallbackEntry?.bentTubeProfile
        : [...profiles, "rectangle", "uChannel"].includes(source.bentTubeProfile)
          ? source.bentTubeProfile
          : fallbackEntry?.bentTubeProfile;
      entry.bentTubeInnerProfile = source.bentTubeInnerProfile === undefined
        ? fallbackEntry?.bentTubeInnerProfile
        : source.bentTubeInnerProfile === "none" || profiles.includes(source.bentTubeInnerProfile)
          ? source.bentTubeInnerProfile
          : fallbackEntry?.bentTubeInnerProfile;
      entry.bentTubeSize = optionalShapeNumber(source.bentTubeSize, fallbackEntry?.bentTubeSize, 1, 500);
      entry.bentTubeProfileWidth = optionalShapeNumber(source.bentTubeProfileWidth, fallbackEntry?.bentTubeProfileWidth, 1, 500);
      entry.bentTubeWall = optionalShapeNumber(source.bentTubeWall, fallbackEntry?.bentTubeWall, 0.2, 250);
      entry.bentTubeQuality = optionalShapeNumber(source.bentTubeQuality, fallbackEntry?.bentTubeQuality, 12, 96, true);
      const dovetail = isChannelDovetailMode(source.channelDovetail) ? source.channelDovetail : fallbackEntry?.channelDovetail;
      entry.channelDovetail = dovetail === "none" ? undefined : dovetail;
      entry.channelDovetailGap = optionalShapeNumber(source.channelDovetailGap, fallbackEntry?.channelDovetailGap, MIN_CHANNEL_DOVETAIL_GAP, MAX_CHANNEL_DOVETAIL_GAP);
      entry.channelBranch = normalizeChannelBranch(source.channelBranch) ?? (source.channelBranch === undefined ? fallbackEntry?.channelBranch : undefined);
      entry.channelBranchLength = optionalShapeNumber(source.channelBranchLength, fallbackEntry?.channelBranchLength, 0, MAX_CHANNEL_BRANCH_LENGTH);
    }
    if (kind === "text") {
      entry.text = optionalShapeText(source.text, fallbackEntry?.text, MAX_TEXT_LENGTH);
      entry.font = source.font === undefined
        ? fallbackEntry?.font
        : isTextFontName(source.font)
          ? source.font
          : fallbackEntry?.font;
      entry.bevel = optionalShapeNumber(source.bevel, fallbackEntry?.bevel, 0, 8);
      entry.segments = optionalShapeNumber(source.segments, fallbackEntry?.segments, 0, 24, true);
      entry.textCurved = typeof source.textCurved === "boolean" ? source.textCurved : fallbackEntry?.textCurved;
      entry.textInward = typeof source.textInward === "boolean" ? source.textInward : fallbackEntry?.textInward;
      entry.textFlipped = typeof source.textFlipped === "boolean" ? source.textFlipped : fallbackEntry?.textFlipped;
      // Kerning (#1297): new texts have it on, so only an "off" saved as a default means anything; true and false are both kept.
      entry.textKerning = typeof source.textKerning === "boolean" ? source.textKerning : fallbackEntry?.textKerning;
      // Spacing, letter width, column, full circle, stretch and letter edge: left out by "Save as default" until Antigravity round 37.
      // The ranges are the ones a .lyl file is checked against (lylProject.ts).
      entry.textSpacing = optionalShapeNumber(source.textSpacing, fallbackEntry?.textSpacing, -50, 300);
      entry.textLetterWidth = optionalShapeNumber(source.textLetterWidth, fallbackEntry?.textLetterWidth, 25, 400);
      entry.textVertical = typeof source.textVertical === "boolean" ? source.textVertical : fallbackEntry?.textVertical;
      entry.textFullCircle = typeof source.textFullCircle === "boolean" ? source.textFullCircle : fallbackEntry?.textFullCircle;
      entry.textStretch = typeof source.textStretch === "boolean" ? source.textStretch : fallbackEntry?.textStretch;
      entry.textEdge = source.textEdge === undefined ? fallbackEntry?.textEdge : normalizeTextEdge(source.textEdge) ?? fallbackEntry?.textEdge;
      entry.textRadius = optionalShapeNumber(source.textRadius, fallbackEntry?.textRadius, MIN_TEXT_RADIUS, MAX_TEXT_RADIUS);
      entry.textSize = optionalShapeNumber(source.textSize, fallbackEntry?.textSize, 0.5, MAX_LETTER_SIZE);
    }
    if (kind === "spring") {
      entry.springTurns = optionalShapeNumber(source.springTurns, fallbackEntry?.springTurns, 1, 60, true);
      entry.springWire = optionalShapeNumber(source.springWire, fallbackEntry?.springWire, 0.3, 120);
      entry.springQuality = optionalShapeNumber(source.springQuality, fallbackEntry?.springQuality, 12, 96, true);
      entry.springHand = source.springHand === undefined
        ? fallbackEntry?.springHand
        : source.springHand === "right" || source.springHand === "left"
          ? source.springHand
          : fallbackEntry?.springHand;
      entry.springForm = source.springForm === "coil" || source.springForm === "flat" ? source.springForm : fallbackEntry?.springForm;
      entry.springPattern = source.springPattern === "round" || source.springPattern === "zigzag" || source.springPattern === "square" || source.springPattern === "spiral" ? source.springPattern : fallbackEntry?.springPattern;
      entry.springInner = optionalShapeNumber(source.springInner, fallbackEntry?.springInner, 0.4, 480);
      entry.springEnds = source.springEnds === "eye" || source.springEnds === "tab" || source.springEnds === "none" ? source.springEnds : fallbackEntry?.springEnds;
    }
    if (kind === "thread") {
      entry.threadRole = source.threadRole === undefined
        ? fallbackEntry?.threadRole
        : ["rod", "screw", "nut", "bore"].includes(source.threadRole)
          ? source.threadRole
          : fallbackEntry?.threadRole;
      entry.threadHead = source.threadHead === undefined
        ? fallbackEntry?.threadHead
        : ["cylinder", "countersunk", "hex", "square", "flange", "wing", "knob", "round", "hammer"].includes(source.threadHead)
          ? source.threadHead
          : fallbackEntry?.threadHead;
      entry.threadHand = source.threadHand === undefined
        ? fallbackEntry?.threadHand
        : source.threadHand === "right" || source.threadHand === "left"
          ? source.threadHand
          : fallbackEntry?.threadHand;
      entry.threadProfile = source.threadProfile === undefined
        ? fallbackEntry?.threadProfile
        : isThreadProfile(source.threadProfile)
          ? source.threadProfile
          : fallbackEntry?.threadProfile;
      entry.threadDiameter = optionalShapeNumber(source.threadDiameter, fallbackEntry?.threadDiameter, MIN_THREAD_DIAMETER, MAX_THREAD_DIAMETER);
      entry.threadPitch = optionalShapeNumber(source.threadPitch, fallbackEntry?.threadPitch, 0.2, 12);
      entry.threadClearance = optionalShapeNumber(source.threadClearance, fallbackEntry?.threadClearance, 0, 1.5);
      entry.threadBoltClearance = optionalShapeNumber(source.threadBoltClearance, fallbackEntry?.threadBoltClearance, 0, 1);
      entry.threadAxialClearance = optionalShapeNumber(source.threadAxialClearance, fallbackEntry?.threadAxialClearance, 0, 1);
      entry.threadStarts = optionalShapeNumber(source.threadStarts, fallbackEntry?.threadStarts, 1, 8, true);
      entry.threadStartAngle = typeof source.threadStartAngle === "number" && Number.isFinite(source.threadStartAngle)
        ? ((Math.round(((((source.threadStartAngle % 360) + 360) % 360)) * 100) / 100) % 360)
        : fallbackEntry?.threadStartAngle;
      entry.threadDepth = optionalShapeNumber(source.threadDepth, fallbackEntry?.threadDepth, 0.01, 3 * MAX_THREAD_DIAMETER);
      entry.threadFlankAngle = optionalShapeNumber(source.threadFlankAngle, fallbackEntry?.threadFlankAngle, 10, 90);
      entry.threadQuality = optionalShapeNumber(source.threadQuality, fallbackEntry?.threadQuality, MIN_THREAD_QUALITY, MAX_THREAD_QUALITY, true);
      entry.threadChamfer = optionalShapeNumber(source.threadChamfer, fallbackEntry?.threadChamfer, 0, 3 * MAX_THREAD_DIAMETER);
      entry.threadChamferBottom = optionalShapeNumber(source.threadChamferBottom, fallbackEntry?.threadChamferBottom, 0, 3 * MAX_THREAD_DIAMETER);
      entry.threadHeadChamfer = optionalShapeNumber(source.threadHeadChamfer, fallbackEntry?.threadHeadChamfer, 0, 3 * MAX_THREAD_DIAMETER);
      entry.threadDrive = source.threadDrive === undefined
        ? fallbackEntry?.threadDrive
        : ["hex", "torx", "phillips", "slot", "robertson", "none"].includes(source.threadDrive)
          ? source.threadDrive
          : fallbackEntry?.threadDrive;
      // makeShapeFromAsset reads these too, but they were dropped here, so the AI bridge and the shape defaults never
      // got a tapered thread, a head of its own size, a drive or a collar through (same ranges as the .lyl check).
      // false is kept, so a change through the AI bridge can switch the taper off again.
      entry.threadTaper = typeof source.threadTaper === "boolean" ? source.threadTaper : fallbackEntry?.threadTaper;
      entry.threadHeadHeight = optionalShapeNumber(source.threadHeadHeight, fallbackEntry?.threadHeadHeight, 0, 3 * MAX_THREAD_DIAMETER);
      entry.threadHeadDiameter = optionalShapeNumber(source.threadHeadDiameter, fallbackEntry?.threadHeadDiameter, 0, 8 * MAX_THREAD_DIAMETER);
      entry.threadNutSize = optionalShapeNumber(source.threadNutSize, fallbackEntry?.threadNutSize, 0, 8 * MAX_THREAD_DIAMETER);
      entry.threadWingWidth = optionalShapeNumber(source.threadWingWidth, fallbackEntry?.threadWingWidth, 0, 8 * MAX_THREAD_DIAMETER);
      entry.threadKnobLobes = optionalShapeNumber(source.threadKnobLobes, fallbackEntry?.threadKnobLobes, 3, 12, true);
      entry.threadKnobNotch = optionalShapeNumber(source.threadKnobNotch, fallbackEntry?.threadKnobNotch, 0, 8 * MAX_THREAD_DIAMETER);
      entry.threadDriveSize = optionalShapeNumber(source.threadDriveSize, fallbackEntry?.threadDriveSize, 0, 8 * MAX_THREAD_DIAMETER);
      entry.threadDriveDepth = optionalShapeNumber(source.threadDriveDepth, fallbackEntry?.threadDriveDepth, 0, 8 * MAX_THREAD_DIAMETER);
      entry.threadCollarHeight = optionalShapeNumber(source.threadCollarHeight, fallbackEntry?.threadCollarHeight, 0, 8 * MAX_THREAD_DIAMETER);
      entry.threadCollarDiameter = optionalShapeNumber(source.threadCollarDiameter, fallbackEntry?.threadCollarDiameter, 0, 8 * MAX_THREAD_DIAMETER);
    }
    if (kind === "gear") {
      entry.teeth = optionalShapeNumber(source.teeth, fallbackEntry?.teeth, MIN_GEAR_TEETH, MAX_GEAR_TEETH, true);
      entry.toothSize = optionalShapeNumber(source.toothSize, fallbackEntry?.toothSize, 0.2, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      entry.toothWidth = optionalShapeNumber(source.toothWidth, fallbackEntry?.toothWidth, MIN_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.centerHoleSize = optionalShapeNumber(source.centerHoleSize, fallbackEntry?.centerHoleSize, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.gearType = source.gearType === undefined
        ? fallbackEntry?.gearType
        : source.gearType === "spur" || source.gearType === "helical" || source.gearType === "herringbone" || source.gearType === "bevel" || source.gearType === "internal" || source.gearType === "rack" || source.gearType === "worm" || source.gearType === "wormWheel" || source.gearType === "ratchet"
          ? source.gearType
          : fallbackEntry?.gearType;
      entry.helixAngle = optionalShapeNumber(source.helixAngle, fallbackEntry?.helixAngle, -45, 45);
      entry.helixQuality = optionalShapeNumber(source.helixQuality, fallbackEntry?.helixQuality, 4, 32, true);
      entry.gearProfile = source.gearProfile === "involute" || source.gearProfile === "round" || source.gearProfile === "simple" ? source.gearProfile : fallbackEntry?.gearProfile;
      entry.gearPressureAngle = optionalShapeNumber(source.gearPressureAngle, fallbackEntry?.gearPressureAngle, 14.5, 30);
      entry.gearBacklash = optionalShapeNumber(source.gearBacklash, fallbackEntry?.gearBacklash, 0, 2);
      entry.gearRim = optionalShapeNumber(source.gearRim, fallbackEntry?.gearRim, 0.5, 60);
      entry.wormStarts = optionalShapeNumber(source.wormStarts, fallbackEntry?.wormStarts, 1, 4, true);
      entry.wormDiameterFactor = optionalShapeNumber(source.wormDiameterFactor, fallbackEntry?.wormDiameterFactor, 6, 24);
      entry.wormHand = source.wormHand === "right" || source.wormHand === "left" ? source.wormHand : fallbackEntry?.wormHand;
      entry.wormThroated = typeof source.wormThroated === "boolean" ? source.wormThroated : fallbackEntry?.wormThroated;
      entry.ratchetToothDepth = optionalShapeNumber(source.ratchetToothDepth, fallbackEntry?.ratchetToothDepth, MIN_RATCHET_TOOTH_DEPTH, MAX_RATCHET_TOOTH_DEPTH);
      entry.ratchetDirection = ratchetDirectionOf(source.ratchetDirection) ?? fallbackEntry?.ratchetDirection;
      // Slanted teeth on a ring gear or a rack (Discussion #1627).
      entry.ringRackHelixAngle = optionalShapeNumber(source.ringRackHelixAngle, fallbackEntry?.ringRackHelixAngle, -45, 45);
      // false is kept, so a change through the AI bridge can switch the herringbone teeth off again.
      entry.ringRackHerringbone = typeof source.ringRackHerringbone === "boolean" ? source.ringRackHerringbone : fallbackEntry?.ringRackHerringbone;
      // A spiral bevel gear's angle, as the inspector and the .lyl check take it.
      entry.bevelHelixAngle = optionalShapeNumber(source.bevelHelixAngle, fallbackEntry?.bevelHelixAngle, -45, 45);
    }
    if (kind === "hirth") {
      entry.teeth = optionalShapeNumber(source.teeth, fallbackEntry?.teeth, MIN_HIRTH_TEETH, MAX_HIRTH_TEETH, true);
      entry.toothSize = optionalShapeNumber(source.toothSize, fallbackEntry?.toothSize, MIN_HIRTH_TOOTH_HEIGHT, MAX_CUSTOM_SHAPE_DIMENSION / 2);
      entry.centerHoleSize = optionalShapeNumber(source.centerHoleSize, fallbackEntry?.centerHoleSize, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      // Saw teeth (Discussion #1320); 0 or less stands for symmetric teeth, so a patch can switch them back.
      entry.hirthSteepFlank = typeof source.hirthSteepFlank === "number" && source.hirthSteepFlank <= 0
        ? 0
        : optionalShapeNumber(source.hirthSteepFlank, fallbackEntry?.hirthSteepFlank, MIN_HIRTH_STEEP_FLANK, MAX_HIRTH_STEEP_FLANK);
      entry.hirthReverse = typeof source.hirthReverse === "boolean" ? source.hirthReverse || undefined : fallbackEntry?.hirthReverse;
    }
    if (kind === "gear" || kind === "hirth" || kind === "pulley" || kind === "turningKnob") {
      // The bore for a motor shaft (Discussion #2436); a round one keeps nothing.
      if (source.boreForm === "round" || source.boreForm === "d" || source.boreForm === "doubleD" || source.boreForm === "spline" || source.boreForm === "keyway") entry.boreForm = source.boreForm === "round" ? undefined : source.boreForm;
      else entry.boreForm = fallbackEntry?.boreForm;
      // A width across a flat belongs to its form: a new form given without one starts from its own.
      const formChanged = source.boreForm !== undefined && entry.boreForm !== fallbackEntry?.boreForm;
      entry.boreFlat = optionalShapeNumber(source.boreFlat, formChanged ? undefined : fallbackEntry?.boreFlat, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.boreTeeth = optionalShapeNumber(source.boreTeeth, formChanged ? undefined : fallbackEntry?.boreTeeth, MIN_BORE_TEETH, MAX_BORE_TEETH, true);
      entry.boreKeyWidth = optionalShapeNumber(source.boreKeyWidth, formChanged ? undefined : fallbackEntry?.boreKeyWidth, 0.1, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.boreClearance = optionalShapeNumber(source.boreClearance, fallbackEntry?.boreClearance, 0, MAX_BORE_CLEARANCE);
      if (!entry.boreForm) {
        entry.boreRotation = undefined;
      } else if (typeof source.boreRotation === "number" && Number.isFinite(source.boreRotation)) {
        const rot = normalizeBoreRotation(source.boreRotation);
        entry.boreRotation = rot !== 0 ? rot : undefined;
      } else if (fallbackEntry?.boreRotation !== undefined) {
        entry.boreRotation = fallbackEntry.boreRotation;
      }
    }
    if (kind === "patties") {
      // The pattern plate's settings travel as one object; what is given is laid over what was there, and every
      // setting comes out within its range.
      const given = pattiesSettingsInput(source.patties);
      entry.patties = given ? normalizePatties({ ...fallbackEntry?.patties, ...given }) : fallbackEntry?.patties;
    }
    if (kind === "pulley") {
      if (typeof source.pulleyGroove === "string" && (PULLEY_GROOVES as readonly string[]).includes(source.pulleyGroove)) {
        entry.pulleyGroove = source.pulleyGroove === "gt2" ? undefined : (source.pulleyGroove as ShapeCustomization["pulleyGroove"]);
      } else if (fallbackEntry?.pulleyGroove !== undefined) {
        entry.pulleyGroove = fallbackEntry.pulleyGroove;
      }
      entry.teeth = optionalShapeNumber(source.teeth, fallbackEntry?.teeth, MIN_PULLEY_TEETH, MAX_PULLEY_TEETH, true);
      entry.centerHoleSize = optionalShapeNumber(source.centerHoleSize, fallbackEntry?.centerHoleSize, 0, MAX_CUSTOM_SHAPE_DIMENSION);
      entry.pulleyDiameter = optionalShapeNumber(source.pulleyDiameter, fallbackEntry?.pulleyDiameter, MIN_PULLEY_DIAMETER, MAX_PULLEY_DIAMETER);
      entry.pulleyGrooveAngle = optionalShapeNumber(source.pulleyGrooveAngle, fallbackEntry?.pulleyGrooveAngle, MIN_PULLEY_GROOVE_ANGLE, MAX_PULLEY_GROOVE_ANGLE);
      entry.pulleyGrooveDepth = optionalShapeNumber(source.pulleyGrooveDepth, fallbackEntry?.pulleyGrooveDepth, MIN_PULLEY_GROOVE_DEPTH, MAX_PULLEY_GROOVE_DEPTH);
      entry.pulleyGrooveWidth = optionalShapeNumber(source.pulleyGrooveWidth, fallbackEntry?.pulleyGrooveWidth, MIN_PULLEY_GROOVE_WIDTH, MAX_PULLEY_GROOVE_WIDTH);
      entry.pulleyRopeDiameter = optionalShapeNumber(source.pulleyRopeDiameter, fallbackEntry?.pulleyRopeDiameter, MIN_PULLEY_ROPE_DIAMETER, MAX_PULLEY_ROPE_DIAMETER);
      entry.pulleyThrustRing = typeof source.pulleyThrustRing === "boolean" ? source.pulleyThrustRing || undefined : fallbackEntry?.pulleyThrustRing;
      entry.pulleyThrustRingHeight = optionalShapeNumber(source.pulleyThrustRingHeight, fallbackEntry?.pulleyThrustRingHeight, MIN_PULLEY_THRUST_RING_HEIGHT, MAX_PULLEY_THRUST_RING_HEIGHT);
      entry.pulleyThrustRingDiameter = optionalShapeNumber(source.pulleyThrustRingDiameter, fallbackEntry?.pulleyThrustRingDiameter, MIN_PULLEY_THRUST_RING_DIAMETER, MAX_PULLEY_THRUST_RING_DIAMETER);
      if (typeof source.pulleyBearing === "string" && (PULLEY_BEARINGS as readonly string[]).includes(source.pulleyBearing)) {
        entry.pulleyBearing = source.pulleyBearing === "none" ? undefined : (source.pulleyBearing as ShapeCustomization["pulleyBearing"]);
      } else if (fallbackEntry?.pulleyBearing !== undefined) {
        entry.pulleyBearing = fallbackEntry.pulleyBearing;
      }
      if (source.pulleyBearingCount === 1 || source.pulleyBearingCount === 2) {
        entry.pulleyBearingCount = source.pulleyBearingCount === 1 ? undefined : 2;
      } else if (fallbackEntry?.pulleyBearingCount !== undefined) {
        entry.pulleyBearingCount = fallbackEntry.pulleyBearingCount;
      }
      entry.pulleyBeltWidth = optionalShapeNumber(source.pulleyBeltWidth, fallbackEntry?.pulleyBeltWidth, MIN_PULLEY_BELT_WIDTH, MAX_PULLEY_BELT_WIDTH);
      entry.pulleyFlange = optionalShapeNumber(source.pulleyFlange, fallbackEntry?.pulleyFlange, 0, MAX_PULLEY_FLANGE);
      entry.pulleyFlangeRise = optionalShapeNumber(source.pulleyFlangeRise, fallbackEntry?.pulleyFlangeRise, MIN_PULLEY_FLANGE_RISE, MAX_PULLEY_FLANGE_RISE);
      entry.pulleyHubHeight = optionalShapeNumber(source.pulleyHubHeight, fallbackEntry?.pulleyHubHeight, 0, MAX_PULLEY_HUB_HEIGHT);
      entry.pulleyHubDiameter = optionalShapeNumber(source.pulleyHubDiameter, fallbackEntry?.pulleyHubDiameter, MIN_CUSTOM_SHAPE_DIMENSION, MAX_CUSTOM_SHAPE_DIMENSION);
    }
    if (kind === "egg") {
      entry.sides = normalizeEggSides(optionalShapeNumber(source.sides, fallbackEntry?.sides, MIN_EGG_SIDES, MAX_EGG_SIDES, true));
      entry.eggParts = isEggParts(source.eggParts) ? source.eggParts : fallbackEntry?.eggParts;
      entry.eggWidth = optionalShapeNumber(source.eggWidth, fallbackEntry?.eggWidth, MIN_EGG_SIZE, MAX_EGG_SIZE);
      entry.eggHeight = optionalShapeNumber(source.eggHeight, fallbackEntry?.eggHeight, MIN_EGG_SIZE, MAX_EGG_SIZE);
      entry.eggWidest = optionalShapeNumber(source.eggWidest, fallbackEntry?.eggWidest, MIN_EGG_WIDEST, MAX_EGG_WIDEST);
      entry.eggBase = optionalShapeNumber(source.eggBase, fallbackEntry?.eggBase, 0, MAX_EGG_BASE);
      entry.eggHole = optionalShapeNumber(source.eggHole, fallbackEntry?.eggHole, 0, MAX_EGG_HOLE);
      entry.eggWall = optionalShapeNumber(source.eggWall, fallbackEntry?.eggWall, MIN_EGG_WALL, MAX_EGG_WALL);
      entry.eggPointedCeiling = typeof source.eggPointedCeiling === "boolean" ? source.eggPointedCeiling : fallbackEntry?.eggPointedCeiling;
      entry.eggGap = optionalShapeNumber(source.eggGap, fallbackEntry?.eggGap, MIN_EGG_GAP, MAX_EGG_GAP);
      entry.eggNeck = optionalShapeNumber(source.eggNeck, fallbackEntry?.eggNeck, MIN_EGG_NECK, MAX_EGG_NECK);
      entry.eggPitch = optionalShapeNumber(source.eggPitch, fallbackEntry?.eggPitch, MIN_EGG_PITCH, MAX_EGG_PITCH);
      entry.eggBead = optionalShapeNumber(source.eggBead, fallbackEntry?.eggBead, MIN_EGG_BEAD, MAX_EGG_BEAD);
      entry.eggOpenWall = typeof source.eggOpenWall === "boolean" ? source.eggOpenWall : fallbackEntry?.eggOpenWall;
      entry.eggOpenWallCell = optionalShapeNumber(source.eggOpenWallCell, fallbackEntry?.eggOpenWallCell, EGG_OPEN_WALL_MIN_CELL, EGG_OPEN_WALL_MAX_CELL);
      entry.eggOpenWallWeb = optionalShapeNumber(source.eggOpenWallWeb, fallbackEntry?.eggOpenWallWeb, EGG_OPEN_WALL_MIN_WEB, EGG_OPEN_WALL_MAX_WEB);
      entry.eggOpenWallSeed = optionalShapeNumber(source.eggOpenWallSeed, fallbackEntry?.eggOpenWallSeed, 1, EGG_OPEN_WALL_MAX_SEED, true);
      entry.eggOpenWallSupportFree = typeof source.eggOpenWallSupportFree === "boolean" ? source.eggOpenWallSupportFree : fallbackEntry?.eggOpenWallSupportFree;
      entry.eggTeeth = optionalShapeNumber(source.eggTeeth, fallbackEntry?.eggTeeth, MIN_EGG_TEETH, MAX_EGG_TEETH);
      entry.eggToothHeight = optionalShapeNumber(source.eggToothHeight, fallbackEntry?.eggToothHeight, MIN_EGG_TOOTH_HEIGHT, MAX_EGG_TOOTH_HEIGHT);
      entry.eggCrackAt = optionalShapeNumber(source.eggCrackAt, fallbackEntry?.eggCrackAt, MIN_EGG_CRACK_AT, MAX_EGG_CRACK_AT);
      entry.eggCrackWidth = optionalShapeNumber(source.eggCrackWidth, fallbackEntry?.eggCrackWidth, MIN_EGG_CRACK_WIDTH, MAX_EGG_CRACK_WIDTH);
      entry.eggCrackDepth = optionalShapeNumber(source.eggCrackDepth, fallbackEntry?.eggCrackDepth, MIN_EGG_CRACK_DEPTH, MAX_EGG_CRACK_DEPTH);
    }
    if (kind === "bearing") {
      entry.bearingBore = optionalShapeNumber(source.bearingBore, fallbackEntry?.bearingBore, MIN_BEARING_BORE, MAX_BEARING_BORE);
      entry.bearingOuterDiameter = optionalShapeNumber(source.bearingOuterDiameter, fallbackEntry?.bearingOuterDiameter, MIN_BEARING_OUTER_DIAMETER, MAX_BEARING_OUTER_DIAMETER);
      entry.bearingWidth = optionalShapeNumber(source.bearingWidth, fallbackEntry?.bearingWidth, MIN_BEARING_WIDTH, MAX_BEARING_WIDTH);
      entry.bearingClearance = optionalShapeNumber(source.bearingClearance, fallbackEntry?.bearingClearance, MIN_BEARING_CLEARANCE, MAX_BEARING_CLEARANCE);
      entry.bearingRidgeDepth = optionalShapeNumber(source.bearingRidgeDepth, fallbackEntry?.bearingRidgeDepth, MIN_BEARING_RIDGE_DEPTH, MAX_BEARING_RIDGE_DEPTH);
    }
    const compact = Object.fromEntries(Object.entries(entry).filter(([, entryValue]) => entryValue !== undefined)) as ShapeCustomization;
    if (Object.keys(compact).length > 0) normalized[kind] = compact;
  });
  return normalized;
}

/**
 * Groesstes Mass, das eine Kante annehmen darf, solange der Arbeitsbereich fuer
 * die Art keins vorgibt. Das Merkmalsfeld und die MCP-Bruecke rechnen mit
 * derselben Zahl - haetten sie je eine eigene, liesse sich ueber die Bruecke
 * etwas bauen, das der Regler daneben nicht mehr einstellen kann.
 */
export const DEFAULT_TAPER_DIMENSION_MAX = 480;

export function shapeDimensionLimit(workspace: WorkplaneWorkspaceSettings, kind: ShapeKind, appDefault: number) {
  return workspace.shapeCustomizations[kind]?.maxDimension ?? appDefault;
}

/**
 * The most a position can be typed in, in mm (100 m): far beyond any plate, only a guard against a typo
 * such as 1e9 (#425). The sliders and handles reach as far as the plate does, see `positionReach`.
 */
export const POSITION_TYPED_LIMIT = 100_000;

/**
 * How far the sliders of a position reach, along the plate and up: a plate and a half across, up to the
 * printer's height, never less than the 220 mm they always had. A number can be typed beyond it.
 */
export function positionReach(workspace: Pick<WorkplaneWorkspaceSettings, "width" | "depth">, printerHeight?: number | null) {
  return Math.max(220, Math.max(workspace.width, workspace.depth) * 1.5, printerHeight ?? 0);
}

/** The longest a ruler gets: what its Length slider reaches, and how far its handles pull it (#500). */
export const RULER_MAX_LENGTH = 500;

/**
 * How far a handle may pull a body (#181). The fixed ceilings (220 mm across, 180 mm high) date
 * from the fixed 200 mm plate; a larger plate or printer lets the handles go as far as it reaches,
 * and a body already larger - typed in - never shrinks the moment it is grabbed. A custom size
 * limit for the shape still wins over the plate.
 */
export function handleDimensionLimit(
  workspace: Pick<WorkplaneWorkspaceSettings, "width" | "depth" | "shapeCustomizations">,
  kind: ShapeKind,
  appDefault: number,
  axis: "across" | "height",
  currentSize: number,
  printerHeight?: number | null,
) {
  const custom = workspace.shapeCustomizations[kind]?.maxDimension;
  const current = Number.isFinite(currentSize) ? currentSize : 0;
  if (custom !== undefined) return Math.max(custom, current);
  // A ruler only measures and is never printed, so the plate is no limit for it: the handles go as far as its slider (#500).
  if (kind === "ruler" && axis === "across") return Math.max(RULER_MAX_LENGTH, workspace.width, workspace.depth, current);
  const plate = axis === "across"
    ? Math.max(workspace.width, workspace.depth)
    : printerHeight ?? Math.max(workspace.width, workspace.depth);
  return Math.max(appDefault, plate, current);
}

/**
 * How far the height handle pulls a body (Discussion #1558). The printer's height holds only while the body's height stands
 * upright; a box laid on its side by placing it on the face of a lying rail has its height along the plate, and stopped at
 * the printer's 200 mm while it was pulled along a rail twice as long. Tilted, it reaches as far as the plate does too.
 */
export function heightHandleLimit(
  workspace: Pick<WorkplaneWorkspaceSettings, "width" | "depth" | "shapeCustomizations">,
  kind: ShapeKind,
  currentHeight: number,
  printerHeight: number | null | undefined,
  upright: boolean,
) {
  const height = handleDimensionLimit(workspace, kind, 180, "height", currentHeight, printerHeight);
  return upright ? height : Math.max(height, handleDimensionLimit(workspace, kind, 220, "across", currentHeight));
}

/**
 * How large a typed width, depth or height may make a body (Discussion #1444). Only the handles
 * stop at the plate; a number typed in is taken as it is, for several bodies at once as for one,
 * so a part larger than the plate (36 in for a bench) is a matter of typing it. A custom size
 * limit for the shape still holds, but never shrinks a body that is already larger.
 */
export function typedDimensionLimit(
  workspace: Pick<WorkplaneWorkspaceSettings, "shapeCustomizations">,
  kind: ShapeKind,
  currentSize: number,
) {
  const custom = workspace.shapeCustomizations[kind]?.maxDimension;
  if (custom === undefined) return Number.POSITIVE_INFINITY;
  return Math.max(custom, Number.isFinite(currentSize) ? currentSize : 0);
}

export function normalizeSnapGrid(value: unknown, fallback: GridSize = DEFAULT_SNAP_GRID): GridSize {
  if (parseCustomSnapGrid(value)) return value as GridSize;
  return fixedSnapGrids.includes(value as GridSize) ? (value as GridSize) : fallback;
}

/** Step the snap grid setting represents, in millimetres. "Off" yields 0. */
export function snapGridStep(size: GridSize) {
  if (size === "Off") {
    return 0;
  }
  if (size === "Brick") {
    return BRICK_SNAP_STEP;
  }
  const custom = parseCustomSnapGrid(size);
  if (custom) return custom.size / custom.divisor;
  const inch = /^(\d+)(?:\/(\d+))? in$/.exec(size);
  if (inch) return (Number(inch[1]) / Number(inch[2] ?? 1)) * 25.4;
  return Number.parseFloat(size) || 1;
}

/**
 * Distance one arrow-key press moves the selection.
 *
 * Pointer dragging has always snapped to the snap grid, while the keyboard
 * moved a hard-coded millimetre. With the grid at 5mm a drag landed on the
 * 5mm lattice and the very next arrow press pushed the shape off it again.
 * Following the grid keeps an aligned shape aligned; Shift keeps its former
 * meaning of a coarser step. With the grid off an arrow moves 0.01 mm.
 * Alt is the opposite of Shift (#749): a fifth of the step; with both, Shift wins.
 */
export function keyboardNudgeStep(size: GridSize, coarse: boolean, coarseFactor = KEYBOARD_NUDGE_COARSE_FACTOR, fine = false) {
  const grid = snapGridStep(size);
  const base = grid > 0 ? grid : KEYBOARD_NUDGE_FALLBACK_STEP;
  if (coarse) return base * coarseFactor;
  return fine ? base / KEYBOARD_NUDGE_FINE_DIVISOR : base;
}

/**
 * How many steps Shift and an arrow key move (#222): as many as the darker grid line is apart,
 * the "Darker grid line every" setting - 5 by default, and 10 as in similar tools. In inches the
 * setting is not offered, so it stays at 5.
 */
export function keyboardNudgeCoarseFactor(workspace: Pick<WorkplaneWorkspaceSettings, "units" | "gridMajorInterval">) {
  return workspace.units === "Imperial" ? KEYBOARD_NUDGE_COARSE_FACTOR : workspace.gridMajorInterval === 10 ? 10 : KEYBOARD_NUDGE_COARSE_FACTOR;
}

// Projects saved before the workplane turned ochre still carry the turquoise
// grid and its cool background. Anyone who never picked a colour of their own
// gets the current default; a deliberate choice is left alone.
const LEGACY_GRID_COLOR = "#28b4de";
const LEGACY_BACKGROUND = "#f8fbfc";

function migratedLegacyColor(value: string, legacy: string, current: string) {
  return value.trim().toLowerCase() === legacy ? current : value;
}

function normalizeWorkspaceWithHabits(value: unknown, fallback: WorkplaneWorkspaceSettings, habits: ViewHabits): WorkplaneWorkspaceSettings {
  const candidate = value && typeof value === "object" ? (value as Partial<WorkplaneWorkspaceSettings>) : {};
  const units = stringOrDefault(candidate.units, fallback.units);
  return {
    width: Math.min(MAX_WORKSPACE_SIZE, Math.max(MIN_WORKSPACE_SIZE, numberOrDefault(candidate.width, fallback.width))),
    depth: Math.min(MAX_WORKSPACE_SIZE, Math.max(MIN_WORKSPACE_SIZE, numberOrDefault(candidate.depth, fallback.depth))),
    sizePreset: stringOrDefault(candidate.sizePreset, fallback.sizePreset),
    // Older settings have no printer; that is "none", not the fallback's choice.
    printer: typeof candidate.printer === "string" ? candidate.printer : candidate.sizePreset === undefined ? fallback.printer : "",
    // The plates belong to the design: they come only from its own settings, never from a fallback (#456).
    ...(normalizePlateNames(candidate.plates) ? { plates: normalizePlateNames(candidate.plates) } : {}),
    ...(normalizePlatesPerRow(candidate.platesPerRow) ? { platesPerRow: normalizePlatesPerRow(candidate.platesPerRow) } : {}),
    // The filament numbers of the 3MF are the design's own too (#2636).
    ...(normalizeFilamentNumbers(candidate.filaments) ? { filaments: normalizeFilamentNumbers(candidate.filaments) } : {}),
    ...gridBlockForUnits(
      units,
      stringOrDefault(candidate.gridBlockPreset, fallback.gridBlockPreset),
      Math.min(MAX_GRID_BLOCK_SIZE, Math.max(MIN_GRID_BLOCK_SIZE, numberOrDefault(candidate.gridBlockSize, fallback.gridBlockSize))),
    ),
    gridBlockOtherUnits: typeof candidate.gridBlockOtherUnits === "string" && candidate.gridBlockOtherUnits.trim() ? candidate.gridBlockOtherUnits : fallback.gridBlockOtherUnits,
    gridColor: migratedLegacyColor(colorOrDefault(candidate.gridColor, fallback.gridColor), LEGACY_GRID_COLOR, fallback.gridColor),
    gridMajorInterval: candidate.gridMajorInterval === 10 ? 10 : candidate.gridMajorInterval === 5 ? 5 : fallback.gridMajorInterval,
    gridMajorColor: candidate.gridMajorColor === "" ? "" : colorOrDefault(candidate.gridMajorColor, fallback.gridMajorColor),
    background: migratedLegacyColor(colorOrDefault(candidate.background, fallback.background), LEGACY_BACKGROUND, fallback.background),
    surfaceColor: colorOrDefault(candidate.surfaceColor, fallback.surfaceColor),
    surfaceOpacityBelow: Math.round(Math.max(0, Math.min(100, numberOrDefault(candidate.surfaceOpacityBelow, fallback.surfaceOpacityBelow)))),
    showAxes: booleanOrDefault(candidate.showAxes, fallback.showAxes),
    showPlateLabels: booleanOrDefault(candidate.showPlateLabels, fallback.showPlateLabels),
    warnBedOverhang: booleanOrDefault(candidate.warnBedOverhang, fallback.warnBedOverhang),
    gridLinesGrow: booleanOrDefault(candidate.gridLinesGrow, fallback.gridLinesGrow),
    edgeLines: booleanOrDefault(candidate.edgeLines, fallback.edgeLines),
    edgeColor: colorOrDefault(candidate.edgeColor, fallback.edgeColor),
    strongHoles: booleanOrDefault(candidate.strongHoles, fallback.strongHoles),
    holeOpacity: holeOpacityOrAuto(candidate.holeOpacity, fallback.holeOpacity),
    holeColorMode: normalizeHoleColorMode(candidate.holeColorMode, fallback.holeColorMode),
    holeColor: colorOrDefault(candidate.holeColor, fallback.holeColor),
    flushFaces: habits.flushFaces ?? normalizeFlushFaces(
      candidate.flushFaces,
      (candidate as Record<string, unknown>).flushFlicker,
      (candidate as Record<string, unknown>).flushHatch,
      fallback.flushFaces,
    ),
    showShadows: booleanOrDefault(candidate.showShadows, fallback.showShadows),
    cameraInertia: booleanOrDefault(candidate.cameraInertia, fallback.cameraInertia),
    fastMode: booleanOrDefault(candidate.fastMode, fallback.fastMode),
    shadeContrast: Math.round(Math.max(-100, Math.min(100, numberOrDefault(candidate.shadeContrast, fallback.shadeContrast)))),
    softLighting: booleanOrDefault(candidate.softLighting, fallback.softLighting),
    shadowStrength: Math.round(Math.max(0, Math.min(100, numberOrDefault(candidate.shadowStrength, fallback.shadowStrength)))),
    shadowSoftness: Math.round(Math.max(0, Math.min(100, numberOrDefault(candidate.shadowSoftness, fallback.shadowSoftness)))),
    lightAzimuth: Math.round(Math.max(-180, Math.min(180, numberOrDefault(candidate.lightAzimuth, fallback.lightAzimuth)))),
    lightElevation: Math.round(Math.max(10, Math.min(90, numberOrDefault(candidate.lightElevation, fallback.lightElevation)))),
    sketchBackground: colorOrDefault(candidate.sketchBackground, fallback.sketchBackground),
    sketchGridColor: colorOrDefault(candidate.sketchGridColor, fallback.sketchGridColor),
    sketchGridMajorColor: candidate.sketchGridMajorColor === "" ? "" : colorOrDefault(candidate.sketchGridMajorColor, fallback.sketchGridMajorColor),
    sketchPlateColor: colorOrDefault(candidate.sketchPlateColor, fallback.sketchPlateColor),
    overhangAngle: normalizeOverhangAngle(candidate.overhangAngle, fallback.overhangAngle),
    showGrid: booleanOrDefault(candidate.showGrid, fallback.showGrid),
    // "gridFromOrigin" (1.34.0) switched the grid back to the plate's corner;
    // it went again in 1.34.1 and is ignored: the grid always meets the axes.
    // Earlier names are ignored on purpose: "cruiseShapes" (until 1.18.6) was on
    // but did nothing, and "placeShapesByClick" (1.18.7) was off by default -
    // with 1.18.8 click placement is on for everyone unless switched off again.
    clickToPlaceShapes: booleanOrDefault(candidate.clickToPlaceShapes, fallback.clickToPlaceShapes),
    selectBeforeMove: booleanOrDefault(candidate.selectBeforeMove, fallback.selectBeforeMove),
    frameByDirection: booleanOrDefault(candidate.frameByDirection, fallback.frameByDirection),
    pasteCentered: booleanOrDefault(candidate.pasteCentered, fallback.pasteCentered),
    moveAlongShapeAxes: booleanOrDefault(candidate.moveAlongShapeAxes, fallback.moveAlongShapeAxes),
    showShapeWorkplaneWhileMoving: booleanOrDefault(candidate.showShapeWorkplaneWhileMoving, fallback.showShapeWorkplaneWhileMoving),
    doubleClickOpensSketch: booleanOrDefault(candidate.doubleClickOpensSketch, fallback.doubleClickOpensSketch),
    doubleClickOpensGroup: booleanOrDefault(candidate.doubleClickOpensGroup, fallback.doubleClickOpensGroup),
    doubleClickCentersView: booleanOrDefault(candidate.doubleClickCentersView, fallback.doubleClickCentersView),
    objectSnap: booleanOrDefault(candidate.objectSnap, fallback.objectSnap),
    snapHighlight: booleanOrDefault(candidate.snapHighlight, fallback.snapHighlight),
    stlAsDownload: booleanOrDefault(candidate.stlAsDownload, fallback.stlAsDownload),
    lylAsDownload: booleanOrDefault(candidate.lylAsDownload, fallback.lylAsDownload),
    confirmTabClose: booleanOrDefault(candidate.confirmTabClose, fallback.confirmTabClose),
    dimensionsAlwaysVisible: booleanOrDefault(candidate.dimensionsAlwaysVisible, fallback.dimensionsAlwaysVisible),
    dimensionAxisColors: booleanOrDefault(candidate.dimensionAxisColors, fallback.dimensionAxisColors),
    showRotationAngles: booleanOrDefault(candidate.showRotationAngles, fallback.showRotationAngles),
    rotationArrowsOnPlate: booleanOrDefault(candidate.rotationArrowsOnPlate, fallback.rotationArrowsOnPlate),
    showSlideArrows: booleanOrDefault(candidate.showSlideArrows, fallback.showSlideArrows),
    showHoverHints: booleanOrDefault(candidate.showHoverHints, fallback.showHoverHints),
    hoverHintsOffOnWorkplaneOnly: booleanOrDefault(candidate.hoverHintsOffOnWorkplaneOnly, fallback.hoverHintsOffOnWorkplaneOnly),
    showToolCards: booleanOrDefault(candidate.showToolCards, fallback.showToolCards),
    startWithScrollbars: booleanOrDefault(candidate.startWithScrollbars, fallback.startWithScrollbars),
    viewBarOpensOnHover: booleanOrDefault(candidate.viewBarOpensOnHover, fallback.viewBarOpensOnHover),
    showStepNotices: booleanOrDefault(candidate.showStepNotices, fallback.showStepNotices),
    viewCubeKeepsTurn: booleanOrDefault(candidate.viewCubeKeepsTurn, fallback.viewCubeKeepsTurn),
    viewCubeSideLock: habits.viewCubeSideLock ?? booleanOrDefault(candidate.viewCubeSideLock, fallback.viewCubeSideLock),
    viewCentredOnOpenArea: habits.viewCentredOnOpenArea ?? booleanOrDefault(candidate.viewCentredOnOpenArea, fallback.viewCentredOnOpenArea),
    zoomSpeed: Math.min(ZOOM_SPEED_SLIDER_MAX, Math.max(ZOOM_SPEED_SLIDER_MIN, numberOrDefault(candidate.zoomSpeed, fallback.zoomSpeed))),
    showFieldStepButtons: booleanOrDefault(candidate.showFieldStepButtons, fallback.showFieldStepButtons),
    wheelFieldStep: normalizeWheelStep(candidate.wheelFieldStep, fallback.wheelFieldStep, true),
    wheelDragStep: normalizeWheelStep(candidate.wheelDragStep, fallback.wheelDragStep),
    wheelTurnStep: normalizeWheelStep(candidate.wheelTurnStep, fallback.wheelTurnStep),
    panSpeed: Math.min(PAN_SPEED_SLIDER_MAX, Math.max(PAN_SPEED_SLIDER_MIN, numberOrDefault(candidate.panSpeed, fallback.panSpeed))),
    mouseScheme: normalizeMouseScheme(candidate.mouseScheme, fallback.mouseScheme),
    units,
    inchFormat: candidate.inchFormat === "decimal" || candidate.inchFormat === "fraction" ? candidate.inchFormat : fallback.inchFormat,
    scale: normalizeScaleForUnits(units, stringOrDefault(candidate.scale, fallback.scale)),
    accuracy: accuracyOrDefault(candidate.accuracy, fallback.accuracy),
    historyLimit: historyLimitOrDefault(candidate.historyLimit, fallback.historyLimit),
    booleanTriangleLimit: booleanTriangleLimitOrDefault(candidate.booleanTriangleLimit, fallback.booleanTriangleLimit),
    customSnapGrids: normalizeCustomSnapGrids(candidate.customSnapGrids, fallback.customSnapGrids),
    shapeCustomizations: normalizeShapeCustomizations(candidate.shapeCustomizations, fallback.shapeCustomizations),
  };
}

export function normalizeWorkspaceSettings(value: unknown, fallback: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE): WorkplaneWorkspaceSettings {
  // What this browser chose for itself wins over what a design or file carries (#2902).
  return normalizeWorkspaceWithHabits(value, fallback, readViewHabits());
}

export function canBeginShapeDrag(selectBeforeMove: boolean, alreadySelected: boolean) {
  return !selectBeforeMove || alreadySelected;
}

export function workplaneSettingsFingerprint(workspace: WorkplaneWorkspaceSettings, snapGrid: GridSize) {
  return JSON.stringify({ workspace, snapGrid });
}

export function workspaceHydrationSyncDecision(pendingFingerprint: string | null, currentFingerprint: string) {
  if (pendingFingerprint === null) {
    return { shouldSync: true, pendingFingerprint: null };
  }
  return {
    shouldSync: false,
    pendingFingerprint: currentFingerprint === pendingFingerprint ? null : pendingFingerprint,
  };
}

/**
 * "Make default" is meant for every design created afterwards, so it lives
 * under one key for the whole browser. It used to be filed under the id of
 * the project it was pressed in, which a new project never looks up - a new
 * design fell back to the built-in settings, shadows and zoom speed included.
 */
export const WORKSPACE_DEFAULT_STORAGE_KEY = "layerling.workspaceDefault.global";
/** Fired on the window when this browser's default has just been saved. */
export const WORKSPACE_DEFAULT_SAVED_EVENT = "layerling:workspace-default-saved";

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * The grid as the app starts it - visibility, colours, spacing and line weight - for "Reset grid" on the
 * Workplane page (#503: a grid colour that matched the plate hid every line, and a new design started from
 * the same saved default). Inch grids go back to their own standard spacing; the size of the plate and the
 * printer are not touched.
 */
export function standardGridSettings(units: string) {
  const inches = units === "Imperial";
  return {
    showGrid: DEFAULT_WORKPLANE_WORKSPACE.showGrid,
    gridColor: DEFAULT_WORKPLANE_WORKSPACE.gridColor,
    gridMajorColor: DEFAULT_WORKPLANE_WORKSPACE.gridMajorColor,
    gridMajorInterval: DEFAULT_WORKPLANE_WORKSPACE.gridMajorInterval,
    gridLinesGrow: DEFAULT_WORKPLANE_WORKSPACE.gridLinesGrow,
    gridBlockPreset: inches ? DEFAULT_IMPERIAL_GRID_BLOCK_PRESET : DEFAULT_METRIC_GRID_BLOCK_PRESET,
    gridBlockSize: inches ? (inchGridPresetMm(DEFAULT_IMPERIAL_GRID_BLOCK_PRESET) ?? DEFAULT_WORKPLANE_WORKSPACE.gridBlockSize) : DEFAULT_WORKPLANE_WORKSPACE.gridBlockSize,
  };
}

/**
 * Puts the grid of the default saved with "Make default" back to the standard, leaving everything else of it
 * as it is, so that new designs start with a visible grid too. False when there is no saved default.
 */
export function resetGridInSavedDefault(storage: Storage | null = browserStorage()) {
  const saved = readWorkspaceDefault(storage);
  if (!saved || !storage) return false;
  return saveWorkspaceDefault({ ...saved.workspace, ...standardGridSettings(saved.workspace.units) }, saved.snap, storage);
}

/**
 * "Use my default" (#754): the look the user saved with "Make default" - colours, grid, shadows, camera, shape
 * starts - put on the design that is open, which a file brings with its own. A printer in the saved default comes
 * along with its plate, since that is the printer the user prints on (#850); without one the design keeps its plate
 * and printer. Units, inch format and scale stay with the design. Accuracy and grid spacing come along when the saved
 * default counts in the same units (Discussion #2541), and stay with the design when it counts in other units.
 */
export function workspaceWithSavedDefault(current: WorkplaneWorkspaceSettings, saved: WorkplaneWorkspaceSettings): WorkplaneWorkspaceSettings {
  const sameUnits = saved.units === current.units;
  const plate = saved.printer ? saved : current;
  return {
    ...saved,
    width: plate.width,
    depth: plate.depth,
    sizePreset: plate.sizePreset,
    printer: plate.printer,
    // The design keeps its plates (#456).
    plates: current.plates,
    platesPerRow: current.platesPerRow,
    filaments: current.filaments,
    units: current.units,
    inchFormat: current.inchFormat,
    scale: current.scale,
    ...(sameUnits ? {} : { accuracy: current.accuracy, gridBlockPreset: current.gridBlockPreset, gridBlockSize: current.gridBlockSize }),
  };
}

export function readWorkspaceDefault(storage: Storage | null = browserStorage()) {
  if (!storage) {
    return null;
  }
  try {
    const parsed = JSON.parse(storage.getItem(WORKSPACE_DEFAULT_STORAGE_KEY) ?? "null") as {
      workspace?: unknown;
      snap?: unknown;
    } | null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return {
      workspace: normalizeWorkspaceWithHabits(parsed.workspace, DEFAULT_WORKPLANE_WORKSPACE, readViewHabits(storage)),
      snap: normalizeSnapGrid(parsed.snap, DEFAULT_SNAP_GRID),
    };
  } catch {
    return null;
  }
}

/**
 * "Save as default" on a shape (#483): the values of its kind also go into the browser's default workspace, so a new
 * design starts with them, not only the design that is open. Only that kind's entry changes, whatever else the
 * default holds; with no entry (Reset defaults) the kind goes back to what the app starts it with.
 */
export function saveShapeDefaultsForNewDesigns(
  kind: ShapeKind,
  entry: ShapeCustomization | null,
  storage: Storage | null = browserStorage(),
) {
  const stored = readWorkspaceDefault(storage);
  const base = stored?.workspace ?? normalizeWorkspaceWithHabits(undefined, DEFAULT_WORKPLANE_WORKSPACE, readViewHabits(storage));
  const shapeCustomizations = { ...base.shapeCustomizations };
  if (entry) shapeCustomizations[kind] = entry;
  else delete shapeCustomizations[kind];
  return saveWorkspaceDefault({ ...base, shapeCustomizations }, stored?.snap ?? DEFAULT_SNAP_GRID, storage);
}

/**
 * "Don't warn again" in the build volume warning (Discussion #3273): new designs start with the warning off too.
 * Only that setting changes, whatever else the saved default holds.
 */
export function saveBedOverhangWarningOffForNewDesigns(storage: Storage | null = browserStorage()) {
  const stored = readWorkspaceDefault(storage);
  const base = stored?.workspace ?? normalizeWorkspaceWithHabits(undefined, DEFAULT_WORKPLANE_WORKSPACE, readViewHabits(storage));
  return saveWorkspaceDefault({ ...base, warnBedOverhang: false }, stored?.snap ?? DEFAULT_SNAP_GRID, storage);
}

export function saveWorkspaceDefault(
  workspace: WorkplaneWorkspaceSettings,
  snap: GridSize,
  storage: Storage | null = browserStorage(),
) {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(WORKSPACE_DEFAULT_STORAGE_KEY, JSON.stringify({
      // A design's plates are its own: the default workplane has one plate (#456).
      // Keep the view habits passed in (e.g. resetting to default or saving to another store) instead of overwriting with stale defaults (#2902).
      workspace: { ...normalizeWorkspaceSettings(workspace), ...viewHabitsIn(workspace), plates: undefined, platesPerRow: undefined, filaments: undefined },
      snap: normalizeSnapGrid(snap, DEFAULT_SNAP_GRID),
    }));
    // The server store keeps a copy for every browser (serverWorkspaceDefault.ts).
    if (typeof window !== "undefined" && storage === browserStorage()) window.dispatchEvent(new Event(WORKSPACE_DEFAULT_SAVED_EVENT));
    return true;
  } catch {
    return false;
  }
}

/**
 * The view settings as they take effect: fast mode switches shadows, edge lines on all bodies and
 * camera inertia off, whatever they are set to, and keeps their own values for when it goes off.
 */
export function effectiveViewSettings<T extends Pick<WorkplaneWorkspaceSettings, "showShadows" | "edgeLines" | "cameraInertia" | "fastMode">>(workspace: T): T {
  if (!workspace.fastMode) return workspace;
  return { ...workspace, showShadows: false, edgeLines: false, cameraInertia: false };
}

/** How many pixels the view draws per screen pixel: fast mode draws no more than the screen has. */
export function viewPixelRatio(workspace: Pick<WorkplaneWorkspaceSettings, "fastMode">, devicePixelRatio: number) {
  return workspace.fastMode ? 1 : Math.min(Math.max(1, devicePixelRatio || 1), 2);
}
