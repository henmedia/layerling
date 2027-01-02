import { FAN_LABEL_KEYS, FAN_NAMES, FAN_ORDER } from "@/lib/fans";
import { LINEAR_CARRIAGE_TYPES, LINEAR_RAIL_LABELS, LINEAR_RAIL_ORDER, linearCarriageLabel, linearCarriageName, linearRailName } from "@/lib/linearRails";
import { STEPPER_MOTOR_LABEL_KEYS, STEPPER_MOTOR_NAMES, STEPPER_MOTOR_ORDER } from "@/lib/stepperMotors";
import { shaftBoreCustomization } from "@/lib/shaftBore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { curvedTextPatch } from "@/lib/textGeometry";
import { availableTextFont, textFontsLoaded } from "@/lib/textFonts";
import { polygonFlatAngle, regularPolygonAspect } from "@/lib/regularPolygonFootprint";
import { normalizePolygonCornerRadius } from "@/lib/roundedPolygonGeometry";
import { normalizePyramidTop, pyramidDefaultDimensions } from "@/lib/pyramidGeometry";
import {
  DEFAULT_TRAPEZOHEDRON_FLAT,
  DEFAULT_TRAPEZOHEDRON_SIDES,
  normalizeTrapezohedronFlat,
  normalizeTrapezohedronSides,
  trapezohedronDefaultDimensions,
} from "@/lib/trapezohedronShape";
import { createLocalId } from "@/lib/localIds";
import { normalizeShapedBottomMode, normalizeShapedBulge, normalizeShapedFullness, normalizeShapedRim, normalizeShapedSide, normalizeShapedWall, normalizeShapedWidest, SHAPED_CYLINDER_DEFAULTS } from "@/lib/shapedCylinderSettings";
import {
  DEFAULT_TURNING_KNOB_ARM_TIP_WIDTH,
  DEFAULT_TURNING_KNOB_ARM_WIDTH,
  DEFAULT_TURNING_KNOB_CENTER,
  DEFAULT_TURNING_KNOB_CHAMFER,
  DEFAULT_TURNING_KNOB_COLLAR_DIAMETER,
  DEFAULT_TURNING_KNOB_COLLAR_HEIGHT,
  DEFAULT_TURNING_KNOB_DIAMETER,
  DEFAULT_TURNING_KNOB_FLUTE_DEPTH,
  DEFAULT_TURNING_KNOB_FLUTES,
  DEFAULT_TURNING_KNOB_GRIP,
  DEFAULT_TURNING_KNOB_HEX_SIZE,
  DEFAULT_TURNING_KNOB_HOLE_DEPTH,
  DEFAULT_TURNING_KNOB_HOLE_DIAMETER,
  DEFAULT_TURNING_KNOB_HUB_DIAMETER,
  DEFAULT_TURNING_KNOB_INSERT_SIZE,
  DEFAULT_TURNING_KNOB_LOBES,
  DEFAULT_TURNING_KNOB_NOTCH_DEPTH,
  DEFAULT_TURNING_KNOB_POCKET_ROOM,
  DEFAULT_TURNING_KNOB_POCKET_SIDE,
  DEFAULT_TURNING_KNOB_TIP_RADIUS,
  normalizeTurningKnobGrip,
  turningKnobPlan,
} from "@/lib/turningKnob";
import {
  DEFAULT_SHELF_CONNECTOR_ALIGN,
  DEFAULT_SHELF_CONNECTOR_ARM_LENGTH,
  DEFAULT_SHELF_CONNECTOR_BASE,
  DEFAULT_SHELF_CONNECTOR_BASE_SCREWS,
  DEFAULT_SHELF_CONNECTOR_BOARD,
  DEFAULT_SHELF_CONNECTOR_BRACE,
  DEFAULT_SHELF_CONNECTOR_BRACE_SIZE,
  DEFAULT_SHELF_CONNECTOR_CLEARANCE,
  DEFAULT_SHELF_CONNECTOR_GRIP_DEPTH,
  DEFAULT_SHELF_CONNECTOR_PER_ARM,
  DEFAULT_SHELF_CONNECTOR_SCREW_HEAD,
  DEFAULT_SHELF_CONNECTOR_SCREW_HOLE,
  DEFAULT_SHELF_CONNECTOR_SIDE_SCREWS,
  DEFAULT_SHELF_CONNECTOR_STAND_ON_CORNER,
  DEFAULT_SHELF_CONNECTOR_TYPE,
  DEFAULT_SHELF_CONNECTOR_WALL,
  shelfConnectorPlan,
  shelfConnectorSizedPatch,
} from "@/lib/shelfConnector";
import {
  DEFAULT_PIPE_FITTING_CLEARANCE,
  DEFAULT_PIPE_FITTING_CONNECTION,
  DEFAULT_PIPE_FITTING_DIAMETER,
  DEFAULT_PIPE_FITTING_ELBOW_ANGLE,
  DEFAULT_PIPE_FITTING_LENGTH,
  DEFAULT_PIPE_FITTING_MIDDLE_LENGTH,
  DEFAULT_PIPE_FITTING_TYPE,
  DEFAULT_PIPE_FITTING_WALL,
  pipeFittingHasAngle,
  pipeFittingHasBendRadius,
  pipeFittingHasEndC,
  pipeFittingHasEndD,
  pipeFittingPlan,
  pipeFittingSizedPatch,
  pipeFittingSupportsCurvedBranch,
  elbowCentreFields,
} from "@/lib/pipeFittingPlan";
import { normalizeBellEnd } from "@/lib/pipeSocketMath";
import { tubeBellTogglePatch } from "@/lib/tubeBell";
import { DEFAULT_CURVED_CONE_BEND, DEFAULT_CURVED_CONE_TOP, normalizeCurvedConeBend, normalizeCurvedConeTop } from "@/lib/curvedCone";
import { DEFAULT_EGG_CRACK_AT, DEFAULT_EGG_CRACK_DEPTH, DEFAULT_EGG_CRACK_WIDTH, DEFAULT_EGG_TEETH, DEFAULT_EGG_TOOTH_HEIGHT } from "@/lib/eggCrack";
import { DEFAULT_EGG_BASE, DEFAULT_EGG_BEAD, DEFAULT_EGG_GAP, DEFAULT_EGG_HEIGHT, DEFAULT_EGG_HOLE, DEFAULT_EGG_NECK, DEFAULT_EGG_OPEN_WALL, DEFAULT_EGG_OPEN_WALL_CELL, DEFAULT_EGG_OPEN_WALL_SEED, DEFAULT_EGG_OPEN_WALL_SUPPORT_FREE, DEFAULT_EGG_OPEN_WALL_WEB, DEFAULT_EGG_PARTS, DEFAULT_EGG_PITCH, DEFAULT_EGG_POINTED_CEILING, DEFAULT_EGG_WALL, DEFAULT_EGG_WIDEST, DEFAULT_EGG_WIDTH, eggFootprint, eggSettings, normalizeEggSides } from "@/lib/eggPlan";
import { DEFAULT_HEAD_CROWN, DEFAULT_HEAD_JAW, DEFAULT_HEAD_NECK, DEFAULT_HEAD_TOP, normalizeHeadCrown, normalizeHeadJaw, normalizeHeadNeck, normalizeHeadTop } from "@/lib/headShape";
import { DEFAULT_SCREW_BOSS_FASTENER, DEFAULT_SCREW_BOSS_SIZE, normalizeScrewBossFastener } from "@/lib/screwBoss";
import { DEFAULT_LATCH_GRIP, DEFAULT_LATCH_WIDTH, latchBox, normalizeLatchPart } from "@/lib/latchShape";
import { DEFAULT_SNAP_FIT_CLEARANCE, DEFAULT_SNAP_FIT_FOOT, DEFAULT_SNAP_FIT_LEAD_ANGLE, DEFAULT_SNAP_FIT_RETAIN_ANGLE, DEFAULT_SNAP_FIT_THICKNESS, DEFAULT_SNAP_FIT_UNDERCUT, normalizeSnapFitPart } from "@/lib/snapFit";
import { DEFAULT_RIB_THICKNESS, normalizeRibStyle, normalizeRibTop, ribBoxWidth, ribFootWidthFor } from "@/lib/rib";
import {
  DEFAULT_GEAR_BACKLASH,
  DEFAULT_GEAR_CENTER_HOLE_SIZE,
  DEFAULT_GEAR_HELIX_ANGLE,
  DEFAULT_GEAR_HELIX_QUALITY,
  DEFAULT_GEAR_MODULE,
  DEFAULT_GEAR_PRESSURE_ANGLE,
  DEFAULT_GEAR_RIM,
  DEFAULT_GEAR_TEETH,
  DEFAULT_GEAR_TOOTH_SIZE,
  DEFAULT_GEAR_TYPE,
  MAX_GEAR_BACKLASH,
  gearSizeForModule,
  gearToothProfile,
  gearTypeIsRingOrRack,
  gearTypeIsWorm,
  gearUsesModule,
  involuteGearDiameter,
  normalizeGearCenterHoleSize,
  normalizeGearHelixAngle,
  normalizeGearHelixQuality,
  normalizeGearPressureAngle,
  normalizeGearRim,
  normalizeGearTeeth,
  normalizeGearToothSize,
  normalizeGearToothWidth,
  normalizeGearType,
  normalizeRingRackHelixAngle,
  normalizeBevelHelixAngle,
  normalizeWormDiameterFactor,
  normalizeWormHand,
  normalizeWormStarts,
  normalizeWormThroated,
  normalizeRatchetDirection,
  normalizeRatchetToothDepth,
  rackToothHeight,
} from "@/lib/gearGeometry";
import {
  DEFAULT_THREAD_CLEARANCE,
  DEFAULT_THREAD_DIAMETER,
  DEFAULT_THREAD_HAND,
  DEFAULT_THREAD_HEAD,
  DEFAULT_THREAD_PITCH,
  DEFAULT_THREAD_PROFILE,
  DEFAULT_THREAD_QUALITY,
  DEFAULT_THREAD_ROLE,
  normalizeThreadClearance,
  normalizeThreadBoltClearance,
  normalizeThreadAxialClearance,
  normalizeThreadStarts,
  normalizeThreadStartAngle,
  DEFAULT_THREAD_BOLT_CLEARANCE,
  DEFAULT_THREAD_AXIAL_CLEARANCE,
  normalizeThreadDiameter,
  normalizeThreadHand,
  normalizeThreadHead,
  normalizeThreadPitch,
  normalizeThreadProfile,
  normalizeThreadRole,
  defaultThreadChamfer,
  threadNaturalFootprint,
  threadNaturalHeight,
  threadSettings,
  threadCollarFields,
  threadGripFields, threadDriveFields,
} from "@/lib/threadGeometry";
import {
  DEFAULT_SPRING_QUALITY,
  DEFAULT_SPRING_TURNS,
  DEFAULT_SPRING_HAND,
  DEFAULT_SPRING_WIRE,
  normalizeSpringQuality,
  normalizeSpringTurns,
  normalizeSpringHand,
  normalizeSpringWire,
} from "@/lib/springGeometry";
import { spiralSpringDimensions } from "@/lib/spiralSpringGeometry";
import { FLAT_SPRING_DIMENSIONS, flatSpringSettings } from "@/lib/flatSpringGeometry";
import {
  DEFAULT_STAR_HEIGHT,
  DEFAULT_STAR_INNER_FILLET,
  DEFAULT_STAR_INNER_SIZE,
  DEFAULT_STAR_OUTER_FILLET,
  DEFAULT_STAR_OUTER_SIZE,
  DEFAULT_STAR_POINTS,
  DEFAULT_STAR_QUALITY,
  normalizeStarFillet,
  normalizeStarInnerSize,
  normalizeStarPoints,
  normalizeStarQuality,
} from "@/lib/starGeometry";
import {
  DEFAULT_HEART_DEPTH,
  DEFAULT_HEART_HEIGHT,
  DEFAULT_HEART_QUALITY,
  DEFAULT_HEART_TIP_FILLET,
  DEFAULT_HEART_WIDTH,
  normalizeHeartQuality,
  normalizeHeartTipFillet,
} from "@/lib/heartGeometry";
import {
  DEFAULT_CRESCENT_DEPTH,
  DEFAULT_CRESCENT_HEIGHT,
  DEFAULT_CRESCENT_QUALITY,
  DEFAULT_CRESCENT_THICKNESS,
  DEFAULT_CRESCENT_TIP_FILLET,
  DEFAULT_CRESCENT_WIDTH,
  normalizeCrescentQuality,
  normalizeCrescentThickness,
  normalizeCrescentTipFillet,
} from "@/lib/crescentGeometry";
import { normalizeSectorSides, DEFAULT_SECTOR_ANGLE, DEFAULT_SECTOR_DIAMETER, DEFAULT_SECTOR_END_RADIUS, DEFAULT_SECTOR_HEIGHT, DEFAULT_SECTOR_INNER_DIAMETER, normalizeSectorAngle, normalizeSectorEndRadius, normalizeSectorInnerDiameter } from "@/lib/sectorGeometry";
import {
  DEFAULT_SLOT_WIDTH,
  DEFAULT_SLOT_DEPTH,
  DEFAULT_SLOT_HEIGHT,
  normalizeSlotEndRatio,
} from "@/lib/slotGeometry";
import { normalizeCoveLand, normalizeCoveRadius } from "@/lib/coveGeometry";
import {
  DEFAULT_COUNTERBORE_HEIGHT,
  DEFAULT_COUNTERBORE_WIDTH,
  DEFAULT_COUNTERSINK_HEIGHT,
  DEFAULT_COUNTERSINK_WIDTH,
  DEFAULT_DOUBLE_COUNTERSINK_HEIGHT,
  DEFAULT_DOUBLE_COUNTERSINK_WIDTH,
  DEFAULT_SCREW_HOLE_ANGLE,
  DEFAULT_SCREW_HOLE_HEAD_DEPTH,
  DEFAULT_SCREW_HOLE_SHAFT,
  normalizeScrewHoleAngle,
  normalizeScrewHoleHeadDepth,
  normalizeScrewHoleShaft,
} from "@/lib/screwHoleGeometry";
import { normalizeDrillPointAngle } from "@/lib/drillPoint";
import { normalizeCornerRelief } from "@/lib/cornerRelief";
import { FLARE_KINDS, normalizeShapeFlare } from "@/lib/shapeFlare";
import {
  DEFAULT_FINISHING_WASHER_HEIGHT,
  DEFAULT_FINISHING_WASHER_SEAT_DEPTH,
  DEFAULT_FINISHING_WASHER_SHAFT,
  DEFAULT_FINISHING_WASHER_WIDTH,
} from "@/lib/finishingWasherGeometry";
import {
  DEFAULT_TEARDROP_DEPTH,
  DEFAULT_TEARDROP_TIP_ANGLE,
  DEFAULT_TEARDROP_WIDTH,
  teardropHeightForTipAngle,
} from "@/lib/teardropGeometry";
import { DEFAULT_KEYHOLE_DEPTH, DEFAULT_KEYHOLE_HEAD, DEFAULT_KEYHOLE_LENGTH, DEFAULT_KEYHOLE_LIP, DEFAULT_KEYHOLE_SHANK, normalizeKeyholeLip, normalizeKeyholeShank } from "@/lib/keyholeShape";
import { DEFAULT_ARROW_ANGLE, DEFAULT_ARROW_DIAMETER, DEFAULT_ARROW_HEAD, DEFAULT_ARROW_HEAD_WIDTH, DEFAULT_ARROW_HEIGHT, DEFAULT_ARROW_LENGTH, DEFAULT_ARROW_SHAFT, DEFAULT_ARROW_WIDTH, normalizeArrowAngle, normalizeArrowStyle } from "@/lib/arrowShape";
import { DEFAULT_PORT_DEPTH, DEFAULT_PORT_PRESET, normalizePortClearance, normalizePortCorner, normalizePortProfile, PORT_PRESETS } from "@/lib/portGeometry";
import { DEFAULT_LOFT, loftFieldsFromMeasures, loftFrameSize, normalizeLoftMeasures } from "@/lib/loftGeometry";
import { DEFAULT_VASE_SIZE, normalizeVaseSettings, vasePurposeChoice } from "@/lib/vaseSettings";
import {
  DEFAULT_DOVETAIL_CLEARANCE,
  DEFAULT_DOVETAIL_DEPTH,
  DEFAULT_DOVETAIL_HEIGHT,
  DEFAULT_DOVETAIL_NECK_RATIO,
  DEFAULT_DOVETAIL_WIDTH,
  normalizeDovetailClearance,
  normalizeDovetailNeckWidth,
} from "@/lib/dovetailGeometry";
import { DEFAULT_SKADIS_PATTERN_RIB, normalizeSkadisBoardPattern, normalizeSkadisPatternRib, type SkadisBoardPattern } from "@/lib/skadisBoardPattern";
import { skadisBoardHookedDepth, skadisTakesSnapLock, normalizeSkadisRailSlot, normalizeSkadisHookMarks, normalizeSkadisHookCount, normalizeSkadisDividers, normalizeSkadisDividerThickness, skadisCompartmentShares, skadisCompartmentWidthsPatch, normalizeSkadisCompartmentWidths, MIN_SKADIS_DIVIDER_HEIGHT, normalizeTClipSeatWall, DEFAULT_SKADIS_CLEARANCE, DEFAULT_SKADIS_FILLET, DEFAULT_SKADIS_JOINER_PLATE, skadisEdgeJoinerDepth, skadisPartWithoutHooks, normalizeSkadisArm, normalizeSkadisArmThickness, normalizeSkadisForkGap, normalizeSkadisOpening, normalizeSkadisTip, normalizeSkadisFillet, normalizeSkadisRound, DEFAULT_SKADIS_HEIGHT, DEFAULT_SKADIS_PLATE, DEFAULT_SKADIS_WIDTH, normalizeSkadisBoard, normalizeSkadisClearance, normalizeSkadisCornerRadius, normalizeSkadisFloor, normalizeSkadisPart, normalizeSkadisHookStyle, skadisArmReach, normalizeSkadisWall, normalizeSkadisNotchWidth, normalizeSkadisNotchDepth, normalizeSkadisSlotChamfer, normalizeSkadisSplitBed, normalizeSkadisScrewSpacing, normalizeSkadisScrewSize, DEFAULT_SKADIS_SCREW_SIZE, normalizeSkadisOpenEdges, skadisOpenEdgesValue, MIN_SKADIS_LABEL, MAX_SKADIS_LABEL, MIN_SKADIS_LABEL_THICKNESS, MAX_SKADIS_LABEL_THICKNESS, SKADIS_PART_START, skadisDepthForHolder, skadisDepthForPlate, skadisSnapLockBox, snapPegSize, type SkadisPart } from "@/lib/skadisGeometry";
import {
  DEFAULT_HINGE_CLEARANCE,
  DEFAULT_HINGE_DEPTH,
  DEFAULT_HINGE_HEIGHT,
  DEFAULT_HINGE_KNUCKLES,
  DEFAULT_HINGE_LEAF_THICKNESS,
  DEFAULT_HINGE_PIN_DIAMETER,
  DEFAULT_HINGE_WIDTH,
  normalizeHingeClearance,
  normalizeHingeKnuckles,
  normalizeHingeKnuckleWidth,
  normalizeHingeLeafThickness,
  normalizeHingePinDiameter,
  normalizeHingeScrewDiameter,
  normalizeHingeScrewHoles,
  normalizeHingeSnapGrip,
} from "@/lib/hingeGeometry";
import { DEFAULT_GRIDFINITY_LIP, DEFAULT_GRIDFINITY_MAGNETS, DEFAULT_GRIDFINITY_TRAY_SIZE, DEFAULT_GRIDFINITY_TYPE, DEFAULT_GRIDFINITY_UNITS, gridfinityFootprintPatch, gridfinityGrowth, gridfinitySize, normalizeGridfinityType } from "@/lib/gridfinityGeometry";
import {
  DEFAULT_KNURL_ANGLE,
  DEFAULT_KNURL_CHAMFER,
  DEFAULT_KNURL_COUNT,
  DEFAULT_KNURL_DEPTH,
  DEFAULT_KNURL_DIAMETER,
  DEFAULT_KNURL_HEIGHT,
  DEFAULT_KNURL_PATTERN,
  normalizeKnurlAngle,
  normalizeKnurlChamfer,
  normalizeKnurlCount,
  normalizeKnurlDepth,
  normalizeKnurlPattern,
} from "@/lib/knurlGeometry";
import {
  DEFAULT_HONEYCOMB_WIDTH,
  DEFAULT_HONEYCOMB_DEPTH,
  DEFAULT_HONEYCOMB_HEIGHT,
  DEFAULT_HONEYCOMB_CELL_SIZE,
  DEFAULT_HONEYCOMB_WALL_THICKNESS,
  DEFAULT_HONEYCOMB_FRAME_WIDTH,
  normalizeHoneycombCellSize,
  normalizeHoneycombWallThickness,
  normalizeHoneycombFrameWidth,
} from "@/lib/honeycombGeometry";
import {
  DEFAULT_ROUNDED_BOX_WIDTH,
  DEFAULT_ROUNDED_BOX_DEPTH,
  DEFAULT_ROUNDED_BOX_HEIGHT,
  DEFAULT_ROUNDED_BOX_CORNER_FILLET,
  DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET,
  DEFAULT_ROUNDED_BOX_QUALITY,
  normalizeCornerFillet,
  normalizeCornerFillets,
  normalizeEndFillets,
  normalizeRoundedBoxQuality,
} from "@/lib/roundedBoxGeometry";
import {
  bentTubeNaturalDimensions,
  DEFAULT_BENT_TUBE_INNER_PROFILE,
  DEFAULT_BENT_TUBE_PROFILE,
  DEFAULT_BENT_TUBE_QUALITY,
  DEFAULT_BENT_TUBE_SIZE,
  DEFAULT_BENT_TUBE_WALL,
  normalizeBentTubeInnerProfile,
  normalizeBentTubeProfile,
  normalizedBentTubeFields,
  normalizeBentTubeProfileWidth,
  normalizeBentTubeSize,
  bentTubeSettings,
  type BentTubeShapeFields,
} from "@/lib/bentTubeGeometry";
import { channelBranchPlan, DEFAULT_CHANNEL_BRANCH_LENGTH } from "@/lib/uChannelDovetail";
import { DEFAULT_WASHER_SIZE, washerTubeFields } from "@/lib/washerSizes";
import { getLanguage, t, translate, type MessageKey } from "@/lib/i18n";
import type { Language } from "@/lib/languages";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { corrugatedStartFields, DEFAULT_CORRUGATED_SIZE, heldCorrugatedMeasures, normalizeCorrugatedType } from "@/lib/corrugatedSheet";
import { gemstoneDefaultDimensions, gemstoneDefaultFields, normalizeGemCrown, normalizeGemCut, normalizeGemFlatBack, normalizeGemGirdle, normalizeGemTable } from "@/lib/gemstone";
import { DEFAULT_PROFILE_BAR_CLEARANCE, normalizeProfileBarClearance, normalizeProfileBarType, profileBarStartFields, profileBarStartSize } from "@/lib/profileBar";
import { DEFAULT_VESA_CORNER, DEFAULT_VESA_HOLE, DEFAULT_VESA_THICKNESS, normalizeVesaHole, normalizeVesaSpacing, vesaDefaultSize, normalizeVesaCorner } from "@/lib/vesaPlate";
import { cagedLadderNaturalSize, cagedLadderSettings, DEFAULT_CAGED_LADDER_HEIGHT } from "@/lib/cagedLadder";
import { entryStairsNaturalSize, entryStairsSettings } from "@/lib/entryStairs";
import { houseRoofSettings, houseRoofStartSize } from "@/lib/houseRoof";
import { marbleTrackNaturalSize, marbleTrackSettings } from "@/lib/marbleTrack";
import { latticeTowerNaturalSize, latticeTowerSettings } from "@/lib/latticeTower";
import { DEFAULT_PANEL_SCALE_HEIGHT, panelScaleSettings } from "@/lib/panelScale";
import { panelScaleResolvedSize } from "@/lib/panelScaleText";
import { isWheelKind, WHEEL_KEYS, wheelStartFields, type WheelFields } from "@/lib/modelWheel";
import { wheelNaturalSize } from "@/lib/modelWheelPlan";
import { gratingPlatformNaturalSize, gratingPlatformSettings } from "@/lib/gratingPlatform";
import { BRICK_LIBRARY_ENTRIES, brickEntrySettings, brickIsCutter, brickNaturalSize } from "@/lib/brick";
import { brailleNaturalSize, brailleSettings, translateGrade2SyncIfLoaded } from "@/lib/braille";

function brailleInitialSettings(customization?: ShapeCustomization) {
  const settings = brailleSettings(customization);
  if (settings.brailleGrade === "grade2" && settings.brailleCells === undefined) {
    const live = translateGrade2SyncIfLoaded(settings.brailleText);
    if (live) return { ...settings, brailleCells: live.cells };
  }
  return settings;
}
import { DEFAULT_WINDOW_FRAME_BORDER, DEFAULT_WINDOW_FRAME_COLUMNS, DEFAULT_WINDOW_FRAME_DIVIDER, DEFAULT_WINDOW_FRAME_ROWS, DEFAULT_WINDOW_FRAME_SIZE, normalizeWindowFrameBar, normalizeWindowFrameCount } from "@/lib/windowFrameLayout";
import { DEFAULT_PIPE_CLAMP_DIAMETER, DEFAULT_PIPE_CLAMP_EAR_LENGTH, DEFAULT_PIPE_CLAMP_GAP, DEFAULT_PIPE_CLAMP_NUT_POCKET, DEFAULT_PIPE_CLAMP_PARTS, DEFAULT_PIPE_CLAMP_PLAY, DEFAULT_PIPE_CLAMP_SCREW_ROWS, DEFAULT_PIPE_CLAMP_SCREW_SIZE, DEFAULT_PIPE_CLAMP_SINGLE_EAR, DEFAULT_PIPE_CLAMP_SINK_HEAD, DEFAULT_PIPE_CLAMP_SPACER, DEFAULT_PIPE_CLAMP_SPACER_THICKNESS, normalizePipeClampEarLength, normalizePipeClampSpacer, normalizePipeClampSpacerThickness, DEFAULT_PIPE_CLAMP_SLOTS, DEFAULT_PIPE_CLAMP_SLOT_DEPTH, DEFAULT_PIPE_CLAMP_SLOT_PITCH, DEFAULT_PIPE_CLAMP_SLOT_WIDTH, DEFAULT_PIPE_CLAMP_WALL, NO_PIPE_CLAMP_SECOND_PIPE, normalizePipeClampDiameter, normalizePipeClampDiameter2, normalizePipeClampScrewRows, normalizePipeClampGap, normalizePipeClampNutPocket, normalizePipeClampParts, normalizePipeClampPlay, normalizePipeClampScrewSize, normalizePipeClampSingleEar, normalizePipeClampSinkHead, normalizePipeClampSlotDepth, normalizePipeClampSlotPitch, normalizePipeClampSlots, normalizePipeClampSlotWidth, normalizePipeClampWall, pipeClampNaturalSize } from "@/lib/pipeClampPlan";
import { normalizePictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { lithophaneStartSize, normalizeLithophaneSettings } from "@/lib/lithophane/settings";
import { lithophaneStandStart, normalizeLithophaneStandSettings } from "@/lib/lithophane/stand";
import { ARCH_PART_LIBRARY_ENTRIES, ARCH_PART_MODELS, archPartEntryModel, archPartEntryPartCount, archPartModelOf, archPartModelText, archPartNaturalSize, normalizeArchPartScale } from "@/lib/archPartShape";
import { MAX_TORUS_ANGLE, normalizeTorusAngle, torusTubeRatio } from "@/lib/torusShape";
import type { ShapeAsset, ShapeCustomization, ShapeKind, WorkplaneShape } from "@/types/layerling";
import { DEFAULT_PATTIES, DEFAULT_PATTIES_DEPTH, DEFAULT_PATTIES_HEIGHT, DEFAULT_PATTIES_WIDTH, normalizePatties } from "@/lib/pattiesSettings";
import {
  DEFAULT_BEARING_BORE,
  DEFAULT_BEARING_CLEARANCE,
  DEFAULT_BEARING_OUTER_DIAMETER,
  DEFAULT_BEARING_RIDGE_DEPTH,
  DEFAULT_BEARING_WIDTH,
  bearingFootprint,
  bearingMeasures,
} from "@/lib/bearingGeometry";
import {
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
  DEFAULT_PULLEY_THRUST_RING_HEIGHT,
  defaultRoundFlangeRise,
  normalizePulleyBearing,
  normalizePulleyBearingCount,
  normalizePulleyGroove,
  normalizePulleyTeeth,
  pulleyFootprint,
  pulleyFromSize,
} from "@/lib/pulleyGeometry";
import { isToothedPulleyGroove } from "@/lib/pulleyBelts";
import { DEFAULT_HIRTH_BORE, DEFAULT_HIRTH_DIAMETER, DEFAULT_HIRTH_HEIGHT, DEFAULT_HIRTH_TEETH, hirthRightAngleToothHeight, normalizeHirthBore, normalizeHirthSteepFlank, normalizeHirthTeeth, normalizeHirthToothHeight } from "@/lib/hirthGeometry";
import { SHAPE_LABEL_KEYS, SHAPE_MENU_LABEL_KEYS, shapeLibraryIcon } from "@/lib/shapeLibraryData";

/** `colorIcon`: the picture in the parts' own colours, for a shape of several; the others take the one colour they land in. */
export type ToolbarShapeAsset = ShapeAsset & { menuIcon: string; colorIcon?: string };

export const toolbarShapeAssets: ToolbarShapeAsset[] = [
  { id: "box", name: "Box", src: "assets/editor/shape-icons-gray/box.png", menuIcon: "assets/editor/shape-icons-gray/box.png", kind: "box", color: "#d41721" },
  { id: "roundedBox", name: "Rounded Box", src: "assets/editor/shape-icons-gray/roundedBox.png", menuIcon: "assets/editor/shape-icons-gray/roundedBox.png", kind: "roundedBox", color: "#e74c3c" },
  { id: "cylinder", name: "Cylinder", src: "assets/editor/shape-icons-gray/cylinder.png", menuIcon: "assets/editor/shape-icons-gray/cylinder.png", kind: "cylinder", color: "#d97813" },
  { id: "slot", name: "Capsule", src: "assets/editor/shape-icons-gray/slot.png", menuIcon: "assets/editor/shape-icons-gray/slot.png", kind: "slot", color: "#e67e22" },
  { id: "ellipse", name: "Ellipse", src: "assets/editor/shape-icons-gray/ellipse.png", menuIcon: "assets/editor/shape-icons-gray/ellipse.png", kind: "ellipse", color: "#e0a324" },
  { id: "polygon", name: "Polygon", src: "assets/editor/shape-icons-gray/polygon.png", menuIcon: "assets/editor/shape-icons-gray/polygon.png", kind: "polygon", color: "#5b5ce2" },
  { id: "sphere", name: "Sphere", src: "assets/editor/shape-icons-gray/sphere.png", menuIcon: "assets/editor/shape-icons-gray/sphere.png", kind: "sphere", color: "#0098c7" },
  { id: "cone", name: "Cone", src: "assets/editor/shape-icons-gray/cone.png", menuIcon: "assets/editor/shape-icons-gray/cone.png", kind: "cone", color: "#6e2786" },
  { id: "pyramid", name: "Pyramid", src: "assets/editor/shape-icons-gray/pyramid.png", menuIcon: "assets/editor/shape-icons-gray/pyramid.png", kind: "pyramid", color: "#f2cf10" },
  { id: "trapezohedron", name: "Trapezohedron", src: "assets/editor/shape-icons-gray/trapezohedron.png", menuIcon: "assets/editor/shape-icons-gray/trapezohedron.png", kind: "trapezohedron", color: "#e6a817" },
  { id: "wedge", name: "Wedge", src: "assets/editor/shape-icons-gray/wedge.png", menuIcon: "assets/editor/shape-icons-gray/wedge.png", kind: "wedge", color: "#33983d" },
  { id: "cove", name: "Cove", src: "assets/editor/shape-icons-gray/cove.png", menuIcon: "assets/editor/shape-icons-gray/cove.png", kind: "cove", color: "#2f8f83" },
  { id: "round-roof", name: "Round Roof", src: "assets/editor/shape-icons-gray/round-roof.png", menuIcon: "assets/editor/shape-icons-gray/round-roof.png", kind: "roundRoof", color: "#67c4ce" },
  { id: "half-sphere", name: "Half Sphere", src: "assets/editor/shape-icons-gray/half-sphere.png", menuIcon: "assets/editor/shape-icons-gray/half-sphere.png", kind: "halfSphere", color: "#c9009a" },
  { id: "paraboloid", name: "Paraboloid", src: "assets/editor/shape-icons-gray/paraboloid.png", menuIcon: "assets/editor/shape-icons-gray/paraboloid.png", kind: "paraboloid", color: "#8fdc5a" },
  { id: "shapedCylinder", name: "Shaped Cylinder", src: "assets/editor/shape-icons-gray/shapedCylinder.png", menuIcon: "assets/editor/shape-icons-gray/shapedCylinder.png", kind: "shapedCylinder", color: "#1f9d8f" },
  { id: "curvedCone", name: "Curved Cone", src: "assets/editor/shape-icons-gray/curvedCone.png", menuIcon: "assets/editor/shape-icons-gray/curvedCone.png", kind: "curvedCone", color: "#9b59b6" },
  { id: "egg", name: "Egg", src: "assets/editor/shape-icons-gray/egg.png", menuIcon: "assets/editor/shape-icons-gray/egg.png", kind: "egg", color: "#f2b84b" },
  { id: "head", name: "Head", src: "assets/editor/shape-icons-gray/head.png", menuIcon: "assets/editor/shape-icons-gray/head.png", kind: "head", color: "#d9a066" },
  { id: "torus", name: "Torus", src: "assets/editor/shape-icons-gray/torus.png", menuIcon: "assets/editor/shape-icons-gray/torus.png", kind: "torus", color: "#0098c7" },
  { id: "sector", name: "Sector", src: "assets/editor/shape-icons-gray/sector.png", menuIcon: "assets/editor/shape-icons-gray/sector.png", kind: "sector", color: "#2f9e6e" },
  { id: "arrow", name: "Arrow", src: "assets/editor/shape-icons-gray/arrow.png", menuIcon: "assets/editor/shape-icons-gray/arrow.png", kind: "arrow", color: "#d0602a" },
  { id: "loft", name: "Loft", src: "assets/editor/shape-icons-gray/loft.png", menuIcon: "assets/editor/shape-icons-gray/loft.png", kind: "loft", color: "#c0703a" },
  { id: "vase", name: "Vase", src: "assets/editor/shape-icons-gray/vase.png", menuIcon: "assets/editor/shape-icons-gray/vase.png", kind: "vase", color: "#2e8b8b" },
  { id: "tube", name: "Tube", src: "assets/editor/shape-icons-gray/tube.png", menuIcon: "assets/editor/shape-icons-gray/tube.png", kind: "tube", color: "#ce7013" },
  { id: "bentTube", name: "Bent Tube", src: "assets/editor/shape-icons-gray/bentTube.png", menuIcon: "assets/editor/shape-icons-gray/bentTube.png", kind: "bentTube", color: "#b5651d" },
  { id: "counterbore", name: "Counterbore", src: "assets/editor/shape-icons-gray/counterbore.png", menuIcon: "assets/editor/shape-icons-gray/counterbore.png", kind: "counterbore", color: "#5f7a8a", hole: true },
  { id: "countersink", name: "Countersink", src: "assets/editor/shape-icons-gray/countersink.png", menuIcon: "assets/editor/shape-icons-gray/countersink.png", kind: "countersink", color: "#6b8a7a", hole: true },
  { id: "doubleCountersink", name: "Double Countersink", src: "assets/editor/shape-icons-gray/doubleCountersink.png", menuIcon: "assets/editor/shape-icons-gray/doubleCountersink.png", kind: "doubleCountersink", color: "#6b8a8a", hole: true },
  { id: "teardrop", name: "Teardrop", src: "assets/editor/shape-icons-gray/teardrop.png", menuIcon: "assets/editor/shape-icons-gray/teardrop.png", kind: "teardrop", color: "#7d6a9c" },
  { id: "port", name: "Port opening", src: "assets/editor/shape-icons-gray/port.png", menuIcon: "assets/editor/shape-icons-gray/port.png", kind: "port", color: "#5b7d99", hole: true },
  { id: "keyhole", name: "Keyhole hanger", src: "assets/editor/shape-icons-gray/keyhole.png", menuIcon: "assets/editor/shape-icons-gray/keyhole.png", kind: "keyhole", color: "#8a6f5a", hole: true },
  { id: "text", name: "Text", src: "assets/editor/shape-icons-gray/text.png", menuIcon: "assets/editor/shape-icons-gray/text.png", kind: "text", color: "#cf101b" },
  { id: "braille", name: "Braille", src: "assets/editor/shape-icons-gray/braille.png", menuIcon: "assets/editor/shape-icons-gray/braille.png", kind: "braille", color: "#2d6ea3" },
  { id: "thread", name: "Thread", src: "assets/editor/shape-icons-gray/thread.png", menuIcon: "assets/editor/shape-icons-gray/thread.png", kind: "thread", color: "#8a98a6" },
  { id: "finishingWasher", name: "Finishing Washer", src: "assets/editor/shape-icons-gray/finishingWasher.png", menuIcon: "assets/editor/shape-icons-gray/finishingWasher.png", kind: "finishingWasher", color: "#9aa4ae" },
  { id: "turningKnob", name: "Turning Knob", src: "assets/editor/shape-icons-gray/turningKnob.png", menuIcon: "assets/editor/shape-icons-gray/turningKnob.png", kind: "turningKnob", color: "#52606d" },
  { id: "shelfConnector", name: "Shelf Connector", src: "assets/editor/shape-icons-gray/shelfConnector.png", menuIcon: "assets/editor/shape-icons-gray/shelfConnector.png", kind: "shelfConnector", color: "#4a6fa5" },
  { id: "pipeFitting", name: "Pipe fitting", src: "assets/editor/shape-icons-gray/pipeFitting.png", menuIcon: "assets/editor/shape-icons-gray/pipeFitting.png", kind: "pipeFitting", color: "#5b7c99" },
  { id: "spring", name: "Spring", src: "assets/editor/shape-icons-gray/spring.png", menuIcon: "assets/editor/shape-icons-gray/spring.png", kind: "spring", color: "#18b99a" },
  { id: "gridfinity", name: "Gridfinity", src: "assets/editor/shape-icons-gray/gridfinity.png", menuIcon: "assets/editor/shape-icons-gray/gridfinity.png", kind: "gridfinity", color: "#4f7fa8" },
  { id: "skadis", name: "Nordic Hook", src: "assets/editor/shape-icons-gray/skadis.png", menuIcon: "assets/editor/shape-icons-gray/skadis.png", kind: "skadis", color: "#5f7f9a" },
  { id: "archPart", name: "Building part", src: "assets/editor/shape-icons-gray/archPart.png", menuIcon: "assets/editor/shape-icons-gray/archPart.png", kind: "archPart", color: "#c8b8a0" },
  { id: "gear", name: "Gear", src: shapeLibraryIcon("gear"), menuIcon: shapeLibraryIcon("gear"), kind: "gear", color: "#6f7f8d" },
  { id: "hirth", name: "Hirth Joint", src: "assets/editor/shape-icons-gray/hirth.png", menuIcon: "assets/editor/shape-icons-gray/hirth.png", kind: "hirth", color: "#7d8f9e" },
  { id: "pulley", name: "GT2 Pulley", src: "assets/editor/shape-icons-gray/pulley.png", menuIcon: "assets/editor/shape-icons-gray/pulley.png", kind: "pulley", color: "#8a96a3" },
  { id: "bearing", name: "Bearing", src: "assets/editor/shape-icons-gray/bearing.png", menuIcon: "assets/editor/shape-icons-gray/bearing.png", kind: "bearing", color: "#7f8f9e" },
  { id: "knurl", name: "Knurl", src: "assets/editor/shape-icons-gray/knurl.png", menuIcon: "assets/editor/shape-icons-gray/knurl.png", kind: "knurl", color: "#7a8a99" },
  { id: "hinge", name: "Hinge", src: "assets/editor/shape-icons-gray/hinge.png", menuIcon: "assets/editor/shape-icons-gray/hinge.png", kind: "hinge", color: "#3f8f6b" },
  { id: "dovetail", name: "Dovetail", src: "assets/editor/shape-icons-gray/dovetail.png", menuIcon: "assets/editor/shape-icons-gray/dovetail.png", kind: "dovetail", color: "#a0522d" },
  { id: "screwBoss", name: "Screw boss", src: "assets/editor/shape-icons-gray/screwBoss.png", menuIcon: "assets/editor/shape-icons-gray/screwBoss.png", kind: "screwBoss", color: "#8c7b6b" },
  { id: "snapFit", name: "Snap-fit", src: "assets/editor/shape-icons-gray/snapFit.png", menuIcon: "assets/editor/shape-icons-gray/snapFit.png", kind: "snapFit", color: "#4f8f7a" },
  { id: "latch", name: "Latch", src: "assets/editor/shape-icons-gray/latch.png", menuIcon: "assets/editor/shape-icons-gray/latch.png", kind: "latch", color: "#5c8aa8" },
  { id: "rib", name: "Rib", src: "assets/editor/shape-icons-gray/rib.png", menuIcon: "assets/editor/shape-icons-gray/rib.png", kind: "rib", color: "#7b8794" },
  { id: "star", name: "Star", src: "assets/editor/shape-icons-gray/star.png", menuIcon: "assets/editor/shape-icons-gray/star.png", kind: "star", color: "#f5a623" },
  { id: "heart", name: "Heart", src: "assets/editor/shape-icons-gray/heart.png", menuIcon: "assets/editor/shape-icons-gray/heart.png", kind: "heart", color: "#e0245e" },
  { id: "crescent", name: "Crescent", src: "assets/editor/shape-icons-gray/crescent.png", menuIcon: "assets/editor/shape-icons-gray/crescent.png", kind: "crescent", color: "#f5c518" },
  { id: "patties", name: "Patties", src: "assets/editor/shape-icons-gray/patties.png", menuIcon: "assets/editor/shape-icons-gray/patties.png", kind: "patties", color: "#c9682e" },
  { id: "pictureFrame", name: "Picture frame", src: "assets/editor/shape-icons-gray/pictureFrame.png", menuIcon: "assets/editor/shape-icons-gray/pictureFrame.png", kind: "pictureFrame", color: "#a0713f" },
  { id: "lithophane", name: "Lithophane", src: "assets/editor/shape-icons-gray/lithophane.png", menuIcon: "assets/editor/shape-icons-gray/lithophane.png", colorIcon: "assets/editor/shape-icons-color/lithophane.png", kind: "lithophane", color: "#e9e4d9" },
  { id: "lithophaneStand", name: "Lithophane stand", src: "assets/editor/shape-icons-gray/lithophaneStand.png", menuIcon: "assets/editor/shape-icons-gray/lithophaneStand.png", kind: "lithophaneStand", color: "#8a6f55" },
  { id: "windowFrame", name: "Window frame", src: "assets/editor/shape-icons-gray/windowFrame.png", menuIcon: "assets/editor/shape-icons-gray/windowFrame.png", kind: "windowFrame", color: "#e8e4da" },
  { id: "pipeClamp", name: "Pipe clamp", src: "assets/editor/shape-icons-gray/pipeClamp.png", menuIcon: "assets/editor/shape-icons-gray/pipeClamp.png", kind: "pipeClamp", color: "#5f8a96" },
  { id: "cagedLadder", name: "Caged ladder", src: "assets/editor/shape-icons-gray/cagedLadder.png", menuIcon: "assets/editor/shape-icons-gray/cagedLadder.png", kind: "cagedLadder", color: "#9aa3ab" },
  { id: "entryStairs", name: "Entry stairs", src: "assets/editor/shape-icons-gray/entryStairs.png", menuIcon: "assets/editor/shape-icons-gray/entryStairs.png", kind: "entryStairs", color: "#a9a49b" },
  { id: "gratingPlatform", name: "Grating platform", src: "assets/editor/shape-icons-gray/gratingPlatform.png", menuIcon: "assets/editor/shape-icons-gray/gratingPlatform.png", kind: "gratingPlatform", color: "#8f969c" },
  { id: "vesaPlate75", name: "VESA plate", src: shapeLibraryIcon("vesaPlate75"), menuIcon: shapeLibraryIcon("vesaPlate75"), kind: "vesaPlate", color: "#7d8a96" },
  { id: "brick", name: "Building brick", src: "assets/editor/shape-icons-gray/brick.png", menuIcon: "assets/editor/shape-icons-gray/brick.png", kind: "brick", color: "#c9302c" },
  { id: "houseRoof", name: "House roof", src: "assets/editor/shape-icons-gray/houseRoof.png", menuIcon: "assets/editor/shape-icons-gray/houseRoof.png", kind: "houseRoof", color: "#a65a42" },
  { id: "profileBar", name: "Profile bar", src: "assets/editor/shape-icons-gray/profileBar.png", menuIcon: "assets/editor/shape-icons-gray/profileBar.png", kind: "profileBar", color: "#8794a0" },
  { id: "marbleTrack", name: "Marble track", src: "assets/editor/shape-icons-gray/marbleTrack.png", menuIcon: "assets/editor/shape-icons-gray/marbleTrack.png", kind: "marbleTrack", color: "#3f8fd2" },
  { id: "latticeTower", name: "Lattice tower", src: "assets/editor/shape-icons-gray/latticeTower.png", menuIcon: "assets/editor/shape-icons-gray/latticeTower.png", kind: "latticeTower", color: "#98a2ab" },
  { id: "corrugatedSheet", name: "Corrugated sheet", src: "assets/editor/shape-icons-gray/corrugatedSheet.png", menuIcon: "assets/editor/shape-icons-gray/corrugatedSheet.png", kind: "corrugatedSheet", color: "#a3adb5" },
  { id: "gemstone", name: "Gemstone", src: "assets/editor/shape-icons-gray/gemstone.png", menuIcon: "assets/editor/shape-icons-gray/gemstone.png", kind: "gemstone", color: "#4da6ff" },
  { id: "panelScale", name: "Panel scale", src: "assets/editor/shape-icons-gray/panelScale.png", menuIcon: "assets/editor/shape-icons-gray/panelScale.png", kind: "panelScale", color: "#f0f4f8" },
  // A tyre and the rim it fits on (Discussion #2875): two shapes that share their size settings.
  { id: "tyre", name: "Tyre", src: "assets/editor/shape-icons-gray/tyre.png", menuIcon: "assets/editor/shape-icons-gray/tyre.png", kind: "tyre", color: "#5b6068" },
  { id: "rim", name: "Rim", src: "assets/editor/shape-icons-gray/rim.png", menuIcon: "assets/editor/shape-icons-gray/rim.png", kind: "rim", color: "#c3c9d1" },
  { id: "ruler", name: "Ruler", src: "assets/editor/shape-icons-gray/ruler.png", menuIcon: "assets/editor/shape-icons-gray/ruler.png", kind: "ruler", color: "#f2e4b8" },
];
/**
 * The name tag (#215): a text the editor splits into coloured layers as it places it. Its own
 * entry in the library, right after Text, so a beginner finds it; it is a text, not a kind of
 * its own, so the catalogue of kinds above stays one entry per kind.
 */
export const nameTagAsset: ToolbarShapeAsset = {
  id: "nameTag",
  name: "Name tag",
  src: "assets/editor/shape-icons-gray/nameTag.png",
  menuIcon: "assets/editor/shape-icons-gray/nameTag.png",
  kind: "text",
  color: "#ffffff",
};

/**
 * The icon tag: an SVG icon split into the name tag's layers. The library entry opens a small
 * window for the file and the width instead of a shape to place; the kind only names its picture.
 */
export const iconTagAsset: ToolbarShapeAsset = {
  id: "iconTag",
  name: "Icon tag",
  src: "assets/editor/shape-icons-gray/iconTag.png",
  menuIcon: "assets/editor/shape-icons-gray/iconTag.png",
  kind: "text",
  color: "#ffffff",
};

/**
 * The tool insert: a tray with a pocket for every tool, from a photo of the tools on a sheet of paper or
 * from a drawing. Like the icon tag, the library entry opens a window instead of a shape to place; the
 * kind only names its picture.
 */
export const toolInsertAsset: ToolbarShapeAsset = {
  id: "toolInsert",
  name: "Tool insert",
  src: "assets/editor/shape-icons-gray/toolInsert.png",
  menuIcon: "assets/editor/shape-icons-gray/toolInsert.png",
  kind: "gridfinity",
  color: "#5f6b76",
};

/**
 * The QR code (#553): a text or an address as a code to print. Like the icon tag, the library
 * entry opens a window for the text and the choices; the kind only names its picture.
 */
export const qrCodeAsset: ToolbarShapeAsset = {
  id: "qrCode",
  name: "QR code",
  src: "assets/editor/shape-icons-gray/qrCode.png",
  menuIcon: "assets/editor/shape-icons-gray/qrCode.png",
  kind: "text",
  color: "#1f1f1f",
};

/**
 * Light letters: the parts of a glowing sign, a housing for an LED strip and a light cover for every letter. Like the QR
 * code, the library entry opens a window for the text and the choices; the kind only names its picture.
 */
export const lightLettersAsset: ToolbarShapeAsset = {
  id: "lightLetters",
  name: "Light letters",
  src: "assets/editor/shape-icons-gray/lightLetters.png",
  menuIcon: "assets/editor/shape-icons-gray/lightLetters.png",
  kind: "text",
  color: "#2f3640",
};

/**
 * LED tube holder: an open channel for an LED tube - neon flex - along an outline, a drawn line or the letters of a word. The
 * entry opens the light letters window with channels chosen.
 */
export const tubeHolderAsset: ToolbarShapeAsset = {
  id: "tubeHolder",
  name: "LED tube holder",
  src: "assets/editor/shape-icons-gray/tubeHolder.png",
  menuIcon: "assets/editor/shape-icons-gray/tubeHolder.png",
  kind: "text",
  color: "#2f3640",
};

/**
 * The SBC board (#1098): a single-board computer true to size, to build a case around. The library
 * entry places the default board; the kind only names its picture.
 */
export const sbcBoardAsset: ToolbarShapeAsset = {
  id: "sbcBoard",
  name: "SBC board",
  src: "assets/editor/shape-icons-gray/sbcBoard.png",
  menuIcon: "assets/editor/shape-icons-gray/sbcBoard.png",
  kind: "box",
  color: "#1f7a3a",
};

/**
 * The fan (Discussion #1962): a 5015 blower or an axial fan true to size, whose air openings and screw
 * holes can reach out through a wall. The library entry places the default fan; the kind only names its picture.
 */
export const fanAsset: ToolbarShapeAsset = {
  id: "fan",
  name: "Fan",
  src: "assets/editor/shape-icons-gray/fan.png",
  menuIcon: "assets/editor/shape-icons-gray/fan.png",
  kind: "box",
  color: "#4f7fb8",
};

/**
 * The stepper motor: a NEMA 17 true to size, whose pilot, screw holes and connector can reach out through a wall.
 * The library entry places the default motor; the kind only names its picture.
 */
export const stepperMotorAsset: ToolbarShapeAsset = {
  id: "stepperMotor",
  name: "Stepper motor",
  src: "assets/editor/shape-icons-gray/stepperMotor.png",
  menuIcon: "assets/editor/shape-icons-gray/stepperMotor.png",
  colorIcon: "assets/editor/shape-icons-color/stepperMotor.png",
  kind: "box",
  color: "#2b2c30",
};

/** The linear rail (MGN9, MGN12) true to size, with its screw holes and its carriage on it; the kind only names its picture. */
export const linearRailAsset: ToolbarShapeAsset = {
  id: "linearRail",
  name: "Linear rail",
  src: "assets/editor/shape-icons-gray/linearRail.png",
  menuIcon: "assets/editor/shape-icons-gray/linearRail.png",
  colorIcon: "assets/editor/shape-icons-color/linearRail.png",
  kind: "box",
  color: "#c4c8cd",
};

/**
 * The folding handle (Discussion #1897): a carry handle that folds flat, printed in place with its lugs and pins,
 * on a face or in a tray of its own. The library entry places the default handle; the kind only names its picture.
 */
export const foldingHandleAsset: ToolbarShapeAsset = {
  id: "foldingHandle",
  name: "Folding handle",
  src: "assets/editor/shape-icons-gray/foldingHandle.png",
  menuIcon: "assets/editor/shape-icons-gray/foldingHandle.png",
  kind: "box",
  color: "#3d7fbf",
};

/**
 * The French cleat (Discussion #1625): a rail for the wall and one for what hangs on it, hooked together by their
 * bevels. The library entry places the default pair; the kind only names its picture.
 */
export const frenchCleatAsset: ToolbarShapeAsset = {
  id: "frenchCleat",
  name: "French cleat",
  src: "assets/editor/shape-icons-gray/frenchCleat.png",
  menuIcon: "assets/editor/shape-icons-gray/frenchCleat.png",
  kind: "box",
  color: "#b07a45",
};

/**
 * The energy chain (cable chain): closed links printed in one piece, lying on their side in a spiral with no supports,
 * with its end pieces and their doors. The library entry places the default 10 x 15 chain; the kind only names its picture.
 */
export const energyChainAsset: ToolbarShapeAsset = {
  id: "energyChain",
  name: "Energy chain",
  src: shapeLibraryIcon("energyChain"),
  menuIcon: shapeLibraryIcon("energyChain"),
  kind: "box",
  color: "#ff9a1f",
};

/**
 * The roof (#1931): the three-sided polygon, put in lying on one flat side like Tinkercad's Roof, so a
 * triangle lying on the plate is found by looking. People turned a wedge until it looked like one and then
 * had no handle for the triangle's height; the polygon tile shows a hexagon. Underneath it is a polygon with
 * `polygonRoof`, so its exact body and edges are the polygon's; the mark keeps its three sides and takes the side
 * count out of its panel. `libraryAssetTurnX` lays it down as it is put in.
 */
export const roofAsset: ToolbarShapeAsset = {
  id: "roof",
  name: "Roof",
  src: "assets/editor/shape-icons-gray/roof.png",
  menuIcon: "assets/editor/shape-icons-gray/roof.png",
  kind: "polygon",
  color: "#3f9b8a",
};

/**
 * The saved polygon defaults as the roof takes them: always three sides, a corner on top, and 20 mm each way
 * as Tinkercad's Roof, so the triangle is as high as its base is wide (the regular triangle would be narrower).
 */
export function roofCustomization(customization: ShapeCustomization = {}): ShapeCustomization {
  return { ...customization, sides: 3, polygonFlat: false, polygonRoof: true, width: ROOF_SIZE, depth: ROOF_SIZE, height: ROOF_SIZE };
}

const ROOF_SIZE = 20;

/** The saved defaults a library entry starts from: the roof's are the polygon's, with three sides. */
export function libraryAssetCustomization(asset: ShapeAsset, customization: ShapeCustomization = {}): ShapeCustomization {
  return asset.id === roofAsset.id ? roofCustomization(customization) : customization;
}

/**
 * The turn about its own X axis a library entry is set down with, in degrees (placementPatchForNewShape):
 * the roof lies on one flat side with the corner on top, the rest stand as they are.
 */
export function libraryAssetTurnX(asset: ShapeAsset): number {
  return asset.id === roofAsset.id ? 270 : 0;
}

/**
 * What the shape library lists: the catalogue, with the name tag, the icon tag and the QR code after the text,
 * the roof before the round roof, the plant pot and the lampshade after the vase, and the SBC board and the fan after the port opening.
 * The double countersink is not listed on its own: it is the countersink with "Both sides" switched on (#621). The
 * kind stays in the catalogue, so bodies that already are one, and the MCP, keep working.
 */
export const threadInsertLibraryAsset: ToolbarShapeAsset = {
  id: "threadInsert",
  name: "Thread insert",
  src: "assets/editor/shape-icons-gray/threadInsert.png",
  menuIcon: "assets/editor/shape-icons-gray/threadInsert.png",
  kind: "counterbore",
  color: "#b69b46",
};

/**
 * A plant pot and a lampshade: the vase with another use (its settings' `purpose`), each an entry of its own in the
 * library right after the vase, so they are found by what one wants to make. They are vases, not kinds of their own:
 * the body shapes, the drain holes and the socket's carrier come from the vase's panel.
 */
export const planterAsset: ToolbarShapeAsset = {
  id: "planter",
  name: "Plant pot",
  src: "assets/editor/shape-icons-gray/planter.png",
  menuIcon: "assets/editor/shape-icons-gray/planter.png",
  kind: "vase",
  color: "#b5673c",
};
export const lampshadeAsset: ToolbarShapeAsset = {
  id: "lampshade",
  name: "Lampshade",
  src: "assets/editor/shape-icons-gray/lampshade.png",
  menuIcon: "assets/editor/shape-icons-gray/lampshade.png",
  kind: "vase",
  color: "#e9dfc8",
};
/**
 * A T piece for cable and LED channels: the bent tube as a straight U channel with a side branch and dovetail ends,
 * an entry of its own right after the bent tube, so it is found by what one wants to make.
 */
export const channelTeeAsset: ToolbarShapeAsset = {
  id: "channelTee",
  name: "Channel T piece",
  src: "assets/editor/shape-icons-gray/channelTee.png",
  menuIcon: "assets/editor/shape-icons-gray/channelTee.png",
  kind: "bentTube",
  color: "#b5651d",
};
/** What the entry starts with; the size and the wall are those saved for a U channel, so that it fits one's own channels. */
function channelTeeStart(saved: ShapeCustomization): BentTubeShapeFields {
  const own = saved.bentTubeProfile === "uChannel" ? saved : {};
  const width = normalizeBentTubeProfileWidth(own.bentTubeProfileWidth, normalizeBentTubeSize(own.bentTubeSize));
  // A thick wall takes wider roundings inside the corners, so more length too.
  const { minBranchLength } = channelBranchPlan(bentTubeSettings({
    bentTubeProfile: "uChannel", bentTubeSize: own.bentTubeSize, bentTubeProfileWidth: own.bentTubeProfileWidth, bentTubeWall: own.bentTubeWall, bentTubeQuality: saved.bentTubeQuality,
  }));
  const reach = Math.max(DEFAULT_CHANNEL_BRANCH_LENGTH, Math.ceil(width / 2 + 15), Math.ceil(minBranchLength));
  return {
    bentTubeProfile: "uChannel", bentTubeSize: own.bentTubeSize, bentTubeProfileWidth: own.bentTubeProfileWidth, bentTubeWall: own.bentTubeWall,
    bentTubeQuality: saved.bentTubeQuality, channelDovetailGap: own.channelDovetailGap,
    // Its ends as a T piece saved as default had them; a plain channel saved so says nothing about them.
    channelDovetail: own.channelBranch ? own.channelDovetail : "both",
    channelBranch: own.channelBranch ?? "tail", channelBranchLength: own.channelBranchLength ?? reach, bentTubeSegments: [{ length: 2 * reach, bendAngle: 0, bendRadius: 0, roll: 0 }],
  };
}
/**
 * A flat washer to ISO 7089 (Discussion #2556): a straight tube started in M6 measures and marked as a washer,
 * shown in Connections beside the finishing washer so users looking for a washer find it there.
 */
export const washerAsset: ToolbarShapeAsset = {
  id: "washer",
  name: "Washer",
  src: "assets/editor/shape-icons-gray/washer.png",
  menuIcon: "assets/editor/shape-icons-gray/washer.png",
  kind: "tube",
  color: "#9aa4ae",
};
/**
 * A rope pulley / sheave (Discussion #2603): the pulley shape started with a round rope groove,
 * shown in Mechanics beside the GT2 pulley so users looking for a rope or V pulley find it there.
 */
export const ropePulleyAsset: ToolbarShapeAsset = {
  id: "ropePulley",
  name: "Rope Pulley",
  src: "assets/editor/shape-icons-gray/ropePulley.png",
  menuIcon: "assets/editor/shape-icons-gray/ropePulley.png",
  kind: "pulley",
  color: "#8a96a3",
};
/**
 * Worm gear set (Discussion #2603): inserts a matching worm and throated worm wheel already in mesh
 * at the calculated centre distance with crossed axes, both selected so the centre distance shows at once.
 */
export const wormGearSetAsset: ToolbarShapeAsset = {
  id: "wormGearSet",
  name: "Worm Gear Set",
  src: "assets/editor/shape-icons-gray/wormGearSet.png",
  menuIcon: "assets/editor/shape-icons-gray/wormGearSet.png",
  kind: "gear",
  color: "#6f7f8d",
};
/**
 * The VESA plate for 100 x 100 mm (Discussion #2590): the same shape as the library's one card, started with the larger
 * pattern. It has no card of its own any more (the pattern is a setting of the plate); the asset stays for a saved plate of
 * that pattern, whose size, hole and thickness defaults are held to it.
 */
export const vesaPlate100Asset: ToolbarShapeAsset = {
  id: "vesaPlate100",
  name: "VESA plate",
  src: shapeLibraryIcon("vesaPlate100"),
  menuIcon: shapeLibraryIcon("vesaPlate100"),
  kind: "vesaPlate",
  color: "#7d8a96",
};
/** A new profile bar's settings: those asked for or saved, the rest what its type and size start with. */
function profileBarNewFields(customization: ShapeCustomization, width: number, height: number): Partial<WorkplaneShape> {
  const start = profileBarStartFields(normalizeProfileBarType(customization.profileBarType), width, height, { double: customization.profileBarDouble, clearance: customization.profileBarClearance });
  return {
    profileBarType: start.profileBarType,
    profileBarWeb: customization.profileBarWeb ?? start.profileBarWeb,
    profileBarFlange: customization.profileBarFlange ?? start.profileBarFlange,
    profileBarRadius: customization.profileBarRadius ?? start.profileBarRadius,
    profileBarSlot: start.profileBarSlot === undefined ? undefined : customization.profileBarSlot ?? start.profileBarSlot,
    profileBarBore: start.profileBarBore === undefined ? undefined : customization.profileBarBore ?? start.profileBarBore,
    profileBarDouble: start.profileBarDouble,
    profileBarClearance: normalizeProfileBarClearance(customization.profileBarClearance),
  };
}
/** A new corrugated sheet's settings: those asked for or saved, the rest what its type and height start with. */
function corrugatedNewFields(customization: ShapeCustomization, height: number): Partial<WorkplaneShape> {
  return { ...corrugatedStartFields(normalizeCorrugatedType(customization.corrugatedType), height), ...heldCorrugatedMeasures(customization) };
}
/** The pattern a VESA plate of this library entry starts with: an asked-for one wins (an MCP request names it). */
function vesaAssetSpacing(asset: Pick<ShapeAsset, "id">, customization: ShapeCustomization) {
  return customization.vesaSpacing !== undefined ? normalizeVesaSpacing(customization.vesaSpacing) : asset.id === "vesaPlate100" ? 100 : 75;
}
/** The use a vase's library entry starts it with. */
const VASE_ASSET_PURPOSES: Record<string, string> = { planter: "topf", lampshade: "lampe" };

/**
 * A bin, a round cup and the pegboard for IKEA Skådis: the Skådis hook as another part (its
 * `skadisPart`), each an entry of its own right after the hook. The bin and the cup carry the hook's hooks on their back
 * and get more of them when drawn bigger; the board is the pegboard itself, in any size.
 */
export const skadisBinAsset: ToolbarShapeAsset = {
  id: "skadisBin",
  name: "Nordic Box",
  src: "assets/editor/shape-icons-gray/skadisBin.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisBin.png",
  kind: "skadis",
  color: "#5f7f9a",
};
export const skadisCupAsset: ToolbarShapeAsset = {
  id: "skadisCup",
  name: "Nordic Cup",
  src: "assets/editor/shape-icons-gray/skadisCup.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisCup.png",
  kind: "skadis",
  color: "#5f7f9a",
};
export const skadisBoardAsset: ToolbarShapeAsset = {
  id: "skadisBoard",
  name: "Nordic Board",
  src: "assets/editor/shape-icons-gray/skadisBoard.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisBoard.png",
  kind: "skadis",
  color: "#d9d4c7",
};
/**
 * The slot back and its peg (Discussion #2449): a plate with upright slots on a 25 mm grid that slides down onto round
 * pegs, and the peg to screw to a wall. They are parts of the same kind, after the board.
 */
export const skadisRailAsset: ToolbarShapeAsset = {
  id: "skadisRail",
  name: "Slot Back",
  src: "assets/editor/shape-icons-gray/skadisRail.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisRail.png",
  kind: "skadis",
  color: "#5f7f9a",
};
export const skadisRailPegAsset: ToolbarShapeAsset = {
  id: "skadisRailPeg",
  name: "Slot Peg",
  src: "assets/editor/shape-icons-gray/skadisRailPeg.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisRailPeg.png",
  kind: "skadis",
  color: "#5f7f9a",
};
/**
 * The openGrid board and snap (Discussion #2492): the open wall system by David D (CC BY 4.0) with 28 mm cells, after
 * the slot peg.
 */
export const skadisOpenGridAsset: ToolbarShapeAsset = {
  id: "skadisOpenGrid",
  name: "openGrid Board",
  src: "assets/editor/shape-icons-gray/skadisOpenGrid.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisOpenGrid.png",
  kind: "skadis",
  color: "#4f6f5a",
};
export const skadisOpenGridSnapAsset: ToolbarShapeAsset = {
  id: "skadisOpenGridSnap",
  name: "openGrid Snap",
  src: "assets/editor/shape-icons-gray/skadisOpenGridSnap.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisOpenGridSnap.png",
  kind: "skadis",
  color: "#4f6f5a",
};
/** The openGrid connector (Discussion #2714): joins two openGrid boards in the pockets of their edges, after the snap. */
export const skadisOpenGridConnectorAsset: ToolbarShapeAsset = {
  id: "skadisOpenGridConnector",
  name: "openGrid Connector",
  src: "assets/editor/shape-icons-gray/skadisOpenGridConnector.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisOpenGridConnector.png",
  kind: "skadis",
  color: "#4f6f5a",
};
/**
 * The T-Clip and its seat (Discussion #2482): a part held on a Nordic board by a clip turned a quarter, after the
 * Skådis T-Clip System by Line Arc Line (CC BY 4.0) and tchoupshop's flush clips (CC BY-SA 4.0), after openGrid's snap.
 */
export const skadisTClipAsset: ToolbarShapeAsset = {
  id: "skadisTClip",
  name: "Nordic T-Clip",
  src: "assets/editor/shape-icons-gray/skadisTClip.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisTClip.png",
  kind: "skadis",
  color: "#5f7f9a",
};
export const skadisTClipSeatAsset: ToolbarShapeAsset = {
  id: "skadisTClipSeat",
  name: "Nordic T-Clip Seat",
  src: "assets/editor/shape-icons-gray/skadisTClipSeat.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisTClipSeat.png",
  kind: "skadis",
  color: "#5f7f9a",
};
/** The joiner (Discussion #2533): a plate behind the seam of two boards, its pegs in the slots of both. */
export const skadisJoinerAsset: ToolbarShapeAsset = {
  id: "skadisJoiner",
  name: "Nordic Joiner",
  src: "assets/editor/shape-icons-gray/skadisJoiner.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisJoiner.png",
  kind: "skadis",
  color: "#7a6a4f",
};
/** The edge joiner (Discussion #2533): a clip over the outer edge of two boards that takes none of their slots. */
export const skadisEdgeJoinerAsset: ToolbarShapeAsset = {
  id: "skadisEdgeJoiner",
  name: "Nordic Edge Joiner",
  src: "assets/editor/shape-icons-gray/skadisEdgeJoiner.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisEdgeJoiner.png",
  kind: "skadis",
  color: "#7a6a4f",
};
/** The snap peg (Discussion #2921): a peg to hang things on that clicks into a slot, printed lying flat. */
export const skadisSnapPegAsset: ToolbarShapeAsset = {
  id: "skadisSnapPeg",
  name: "Nordic Snap Peg",
  src: "assets/editor/shape-icons-gray/skadisSnapPeg.png",
  menuIcon: "assets/editor/shape-icons-gray/skadisSnapPeg.png",
  kind: "skadis",
  color: "#5f7f9a",
};
/** The part a Skådis library entry starts as. */
const SKADIS_ASSET_PARTS: Record<string, Exclude<SkadisPart, "hook">> = { skadisBin: "bin", skadisCup: "cup", skadisBoard: "board", skadisRail: "rail", skadisRailPeg: "railPeg", skadisOpenGrid: "openGrid", skadisOpenGridSnap: "openGridSnap", skadisOpenGridConnector: "openGridConnector", skadisTClip: "tClip", skadisTClipSeat: "tClipSeat", skadisJoiner: "joiner", skadisEdgeJoiner: "edgeJoiner", skadisSnapPeg: "snapPeg" };

/** The part a Skådis shape made from this library entry is, or from what the MCP asked for. */
function skadisAssetPart(asset: ShapeAsset, customization: ShapeCustomization): SkadisPart {
  return SKADIS_ASSET_PARTS[asset.id] ?? normalizeSkadisPart(customization.skadisPart);
}

/** The magnet pocket tool beside it: a pocket with a glue well for a round magnet (magnetPocket.ts). */
export const magnetPocketLibraryAsset: ToolbarShapeAsset = {
  id: "magnetPocket",
  name: "Magnet pocket",
  src: "assets/editor/shape-icons-gray/magnetPocket.png",
  menuIcon: "assets/editor/shape-icons-gray/magnetPocket.png",
  kind: "counterbore",
  color: "#b04a4a",
};

/** The drilling jig tool beside them: a printed plate that guides the drill, from the same spots or a face's own holes (drillJig.ts). */
export const drillJigLibraryAsset: ToolbarShapeAsset = {
  id: "drillJig",
  name: "Drilling jig",
  src: "assets/editor/shape-icons-gray/drillJig.png",
  menuIcon: "assets/editor/shape-icons-gray/drillJig.png",
  kind: "box",
  color: "#f2a33a",
};

/**
 * The building parts (archPartShape.ts) in the library: an entry per style of the catalogue, each putting in a part of
 * that style; the panel offers all of them. The classic one is the kind's own entry above.
 */
export const archPartLibraryAssets: ToolbarShapeAsset[] = ARCH_PART_LIBRARY_ENTRIES.filter((entry) => entry.id !== "archPart").map((entry) => ({
  id: entry.id,
  name: "Building part",
  src: `assets/editor/shape-icons-gray/${entry.id}.png`,
  menuIcon: `assets/editor/shape-icons-gray/${entry.id}.png`,
  kind: "archPart",
  color: entry.color,
}));

/** The English names the building bricks' library entries put on their parts (the label is translated, shapeAssetLabel). */
const BRICK_ENTRY_NAMES: Record<string, string> = {
  "brick-plate": "Plate", "brick-tile": "Tile", "brick-jumper": "Jumper plate", "brick-baseplate": "Baseplate", "brick-corner": "Corner plate",
  "brick-slope": "Slope brick", "brick-slopeFlat": "Low slope brick", "brick-slopeSteep": "Steep slope brick", "brick-slopeInverted": "Inverted slope brick",
  "brick-ridge": "Ridge brick", "brick-round": "Round brick", "brick-roundPlate": "Round plate", "brick-cone": "Cone brick", "brick-pinHole": "Brick with holes",
  "brick-arch": "Arch brick", "brick-large": "Large brick", "brick-mini": "Mini brick",
  "brick-window": "Window frame", "brick-windowWide": "Wide window frame", "brick-door": "Door frame", "brick-fence": "Fence",
  "brick-gear": "Gear, 16 teeth", "brick-gearMedium": "Gear, 24 teeth", "brick-gearLarge": "Gear, 40 teeth", "brick-wheel": "Wheel",
  "brick-hinge": "Hinge plate", "brick-hingeWide": "Wide hinge plate",
  "brick-axleHole": "Plate with axle hole",
  "brick-gutter": "Gutter", "brick-steps": "Steps", "brick-figure": "Figure", "brick-movingFigure": "Movable figure",
  "brick-studHoles": "Stud holes", "brick-undersideHole": "Underside hollow", "brick-looseStuds": "Studs only",
};

/** The building bricks (brick.ts) in the library: an entry per type in a common size; the panel makes any size of it. */
export const brickLibraryAssets: ToolbarShapeAsset[] = BRICK_LIBRARY_ENTRIES.filter((entry) => entry.id !== "brick").map((entry) => ({
  id: entry.id,
  name: BRICK_ENTRY_NAMES[entry.id] ?? "Building brick",
  src: `assets/editor/shape-icons-gray/${entry.id}.png`,
  menuIcon: `assets/editor/shape-icons-gray/${entry.id}.png`,
  kind: "brick",
  color: entry.color,
  // The adapters that are taken out of a shape start as holes.
  ...(brickIsCutter(brickEntrySettings(entry.id).brickType) ? { hole: true } : {}),
}));

export const libraryShapeAssets: ToolbarShapeAsset[] = [threadInsertLibraryAsset, magnetPocketLibraryAsset, drillJigLibraryAsset, ...toolbarShapeAssets.flatMap((asset) => (asset.id === "text" ? [asset, nameTagAsset, iconTagAsset, qrCodeAsset, lightLettersAsset, tubeHolderAsset] : asset.id === "gridfinity" ? [asset, toolInsertAsset] : asset.id === "port" ? [asset, sbcBoardAsset, fanAsset, stepperMotorAsset, linearRailAsset, energyChainAsset] : asset.id === "hinge" ? [asset, foldingHandleAsset] : asset.id === "finishingWasher" ? [washerAsset, asset] : asset.id === "gear" ? [asset, wormGearSetAsset] : asset.id === "pulley" ? [asset, ropePulleyAsset] : asset.id === "vase" ? [asset, planterAsset, lampshadeAsset] : asset.id === "bentTube" ? [asset, channelTeeAsset] : asset.id === "skadis" ? [asset, skadisBinAsset, skadisCupAsset, skadisBoardAsset, skadisRailAsset, skadisRailPegAsset, skadisOpenGridAsset, skadisOpenGridSnapAsset, skadisOpenGridConnectorAsset, skadisTClipAsset, skadisTClipSeatAsset, skadisJoinerAsset, skadisEdgeJoinerAsset, skadisSnapPegAsset, frenchCleatAsset] : asset.id === "round-roof" ? [roofAsset, asset] : asset.id === "archPart" ? [asset, ...archPartLibraryAssets] : asset.id === "brick" ? [asset, ...brickLibraryAssets] : asset.id === "doubleCountersink" ? [] : [asset]))];

/**
 * The colour a new shape of this asset starts with: the asset's own, unless the shape
 * defaults saved for its kind name another. The library shows the same colour beside each
 * entry, so the list tells what will land on the workplane.
 */
export function shapeAssetColor(asset: ShapeAsset, customization: ShapeCustomization = {}): string {
  return customization.color ?? asset.color;
}

/**
 * Kinds a shape dragged from the library may have. Taken from the library
 * itself: a hand-kept list here missed the rounded box and the ruler, and
 * dragging them onto the workplane silently did nothing (#100).
 */
const DROPPABLE_SHAPE_KINDS = new Set<ShapeKind>(toolbarShapeAssets.map((asset) => asset.kind));

/** The library shape carried by a drag, or null when the data is not one. */
export function parseDroppedShapeAsset(raw: string): ShapeAsset | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const asset = value as Partial<ShapeAsset>;
    if (
      typeof asset.id !== "string" ||
      typeof asset.name !== "string" ||
      typeof asset.src !== "string" ||
      typeof asset.color !== "string" ||
      !DROPPABLE_SHAPE_KINDS.has(asset.kind as ShapeKind) ||
      (asset.hole !== undefined && typeof asset.hole !== "boolean")
    ) {
      return null;
    }
    return { id: asset.id, name: asset.name, src: asset.src, kind: asset.kind as ShapeKind, color: asset.color, hole: asset.hole };
  } catch {
    return null;
  }
}


/** Feste Kreuzausdehnung und Dicke des Lineals - nur die Laenge (width) ist einstellbar. */
export const RULER_DEPTH = 25;
export const RULER_HEIGHT = 3;

/** A spring's own settings for a new shape: a coil's against its round footprint, a flat spring's (#1076) against its length and reach. */
function springFields(customization: ShapeCustomization, width: number, depth: number, height: number) {
  const quality = normalizeSpringQuality(customization.springQuality ?? DEFAULT_SPRING_QUALITY);
  if (customization.springForm === "flat") {
    const flat = flatSpringSettings(customization, width, depth);
    return { springForm: "flat" as const, springPattern: flat.pattern, springEnds: flat.ends, springTurns: flat.turns, springWire: flat.wire, springQuality: quality, ...("inner" in flat ? { springInner: flat.inner, springHand: flat.hand } : {}) };
  }
  return {
    springTurns: normalizeSpringTurns(customization.springTurns ?? DEFAULT_SPRING_TURNS, Math.max(width, depth), height, customization.springWire),
    springWire: normalizeSpringWire(customization.springWire ?? DEFAULT_SPRING_WIRE, Math.max(width, depth), height),
    springQuality: quality,
    springHand: normalizeSpringHand(customization.springHand ?? DEFAULT_SPRING_HAND),
  };
}

/** A hexagonal tube or ring at its kind's size: that size across the flats, its corners further out along the width. */
function hexagonTubeStart(base: { width: number; depth: number; height: number }) {
  return { width: base.depth / Math.cos(Math.PI / 6), depth: base.depth, height: base.height };
}

export function shapeAssetDefaultDimensions(kind: ShapeKind) {
  if (kind === "thread") {
    const settings = threadSettings({});
    const footprint = threadNaturalFootprint(settings);
    return { width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings) };
  }
  if (kind === "spring") {
    return { width: 20, depth: 20, height: 30 };
  }
  if (kind === "archPart") {
    // A building part's box is its own size, which its settings give (archPartShape.ts).
    return archPartNaturalSize({});
  }
  if (kind === "pictureFrame") {
    // A picture frame's box is the frame's own size, which its settings give (pictureFrameShape.ts).
    return pictureFrameNaturalSize(undefined);
  }
  // A lithophane starts as wide as a postcard and as high as its photo makes it (lithophane/edit.ts).
  if (kind === "lithophane") return lithophaneStartSize({});
  if (kind === "lithophaneStand") return lithophaneStandStart({});
  if (kind === "windowFrame") {
    // The N-scale office window of Discussion #2490: 18 x 8 mm with three openings, 1.2 mm thick.
    return { ...DEFAULT_WINDOW_FRAME_SIZE };
  }
  if (kind === "vesaPlate") {
    // The 75 x 75 plate of Discussion #2590, 95 x 95 mm and 5 mm thick; the 100 x 100 one starts at 120 x 120 (makeShapeFromAsset).
    return { ...vesaDefaultSize(75), height: DEFAULT_VESA_THICKNESS };
  }
  if (kind === "cagedLadder") {
    // The N-scale silo ladder of Discussion #2571: 45 mm high, its width and depth those its settings give.
    return { ...cagedLadderNaturalSize({}), height: DEFAULT_CAGED_LADDER_HEIGHT };
  }
  if (kind === "houseRoof") {
    // Discussion #2924: over a house of 80 x 56 mm, as high as its pitch makes it.
    return houseRoofStartSize({});
  }
  if (kind === "marbleTrack") return marbleTrackNaturalSize({});
  if (kind === "entryStairs") {
    // The N-scale stairs of Discussion #2602: the box is what the settings give, handrails included.
    return entryStairsNaturalSize({});
  }
  if (kind === "latticeTower") return latticeTowerNaturalSize({});
  if (kind === "panelScale") return panelScaleResolvedSize({}, DEFAULT_PANEL_SCALE_HEIGHT);
  // A tyre and a rim (Discussion #2875): as large as their settings make them, lying flat.
  if (isWheelKind(kind)) return wheelNaturalSize(kind, wheelStartFields(kind, {}));
  if (kind === "gratingPlatform") {
    // The N-scale landing of Discussion #2637: 12 x 8 mm, the box what the settings give, railings included.
    return gratingPlatformNaturalSize({});
  }
  if (kind === "brick") {
    // A 2 x 4 brick, studs included.
    return brickNaturalSize({});
  }
  if (kind === "braille") {
    return brailleNaturalSize({});
  }
  if (kind === "pipeClamp") {
    // Default 25 mm pipe clamp with M4 screw and 12 mm width along the pipe (Discussion #2523).
    return pipeClampNaturalSize();
  }
  if (kind === "cove") {
    // A strip for an inside corner: both sides 10 mm, so the hollow is a quarter circle, and 40 mm long.
    return { width: 10, depth: 40, height: 10 };
  }
  if (kind === "profileBar") {
    // An I beam of 20 x 20 mm, 60 mm long (Discussion #3039).
    return profileBarStartSize({});
  }
  if (kind === "corrugatedSheet") {
    // A sheet of 60 x 60 mm, its corrugations 3 mm high (Discussion #2824).
    return { ...DEFAULT_CORRUGATED_SIZE };
  }
  if (kind === "polygon") {
    // Breite und Tiefe im Verhaeltnis des Vielecks, damit der Sechskant beim
    // Einfuegen wirklich gleichseitig ist und nicht gestaucht.
    const aspect = regularPolygonAspect(6);
    const longest = Math.max(aspect.width, aspect.depth);
    return { width: (20 * aspect.width) / longest, depth: (20 * aspect.depth) / longest, height: 20 };
  }
  if (kind === "trapezohedron") {
    return trapezohedronDefaultDimensions();
  }
  if (kind === "gemstone") {
    return gemstoneDefaultDimensions();
  }
  if (kind === "ruler") {
    return { width: 150, depth: RULER_DEPTH, height: RULER_HEIGHT };
  }
  if (kind === "star") {
    return { width: DEFAULT_STAR_OUTER_SIZE, depth: DEFAULT_STAR_OUTER_SIZE, height: DEFAULT_STAR_HEIGHT };
  }
  if (kind === "heart") {
    return { width: DEFAULT_HEART_WIDTH, depth: DEFAULT_HEART_DEPTH, height: DEFAULT_HEART_HEIGHT };
  }
  if (kind === "sector") {
    return { width: DEFAULT_SECTOR_DIAMETER, depth: DEFAULT_SECTOR_DIAMETER, height: DEFAULT_SECTOR_HEIGHT };
  }
  if (kind === "crescent") {
    return { width: DEFAULT_CRESCENT_WIDTH, depth: DEFAULT_CRESCENT_DEPTH, height: DEFAULT_CRESCENT_HEIGHT };
  }
  if (kind === "slot") {
    return { width: DEFAULT_SLOT_WIDTH, depth: DEFAULT_SLOT_DEPTH, height: DEFAULT_SLOT_HEIGHT };
  }
  if (kind === "counterbore") {
    return { width: DEFAULT_COUNTERBORE_WIDTH, depth: DEFAULT_COUNTERBORE_WIDTH, height: DEFAULT_COUNTERBORE_HEIGHT };
  }
  if (kind === "countersink") {
    return { width: DEFAULT_COUNTERSINK_WIDTH, depth: DEFAULT_COUNTERSINK_WIDTH, height: DEFAULT_COUNTERSINK_HEIGHT };
  }
  if (kind === "doubleCountersink") {
    return { width: DEFAULT_DOUBLE_COUNTERSINK_WIDTH, depth: DEFAULT_DOUBLE_COUNTERSINK_WIDTH, height: DEFAULT_DOUBLE_COUNTERSINK_HEIGHT };
  }
  if (kind === "finishingWasher") {
    return { width: DEFAULT_FINISHING_WASHER_WIDTH, depth: DEFAULT_FINISHING_WASHER_WIDTH, height: DEFAULT_FINISHING_WASHER_HEIGHT };
  }
  if (kind === "teardrop") {
    return { width: DEFAULT_TEARDROP_WIDTH, depth: DEFAULT_TEARDROP_DEPTH, height: Math.round(teardropHeightForTipAngle(DEFAULT_TEARDROP_WIDTH, DEFAULT_TEARDROP_TIP_ANGLE) * 100) / 100 };
  }
  if (kind === "arrow") return { width: DEFAULT_ARROW_LENGTH, depth: DEFAULT_ARROW_WIDTH, height: DEFAULT_ARROW_HEIGHT };
  // The picture frame's keyhole (Discussion #2788): an 8.5 mm head hole, 6 mm for the head to slide, a 2 mm lip over a 3.5 mm chamber.
  if (kind === "keyhole") return { width: DEFAULT_KEYHOLE_HEAD, depth: DEFAULT_KEYHOLE_LENGTH, height: DEFAULT_KEYHOLE_DEPTH };
  if (kind === "port") {
    const preset = PORT_PRESETS[DEFAULT_PORT_PRESET];
    return { width: preset.width, depth: DEFAULT_PORT_DEPTH, height: preset.height };
  }
  if (kind === "dovetail") {
    return { width: DEFAULT_DOVETAIL_WIDTH, depth: DEFAULT_DOVETAIL_DEPTH, height: DEFAULT_DOVETAIL_HEIGHT };
  }
  if (kind === "skadis") {
    return { width: DEFAULT_SKADIS_WIDTH, depth: skadisDepthForPlate(DEFAULT_SKADIS_PLATE, DEFAULT_SKADIS_CLEARANCE), height: DEFAULT_SKADIS_HEIGHT };
  }
  if (kind === "loft") {
    const frame = loftFrameSize(normalizeLoftMeasures(DEFAULT_LOFT));
    return { width: frame.width, depth: frame.depth, height: DEFAULT_LOFT.height };
  }
  if (kind === "hinge") {
    return { width: DEFAULT_HINGE_WIDTH, depth: DEFAULT_HINGE_DEPTH, height: DEFAULT_HINGE_HEIGHT };
  }
  if (kind === "gridfinity") {
    return gridfinitySize(DEFAULT_GRIDFINITY_TYPE, DEFAULT_GRIDFINITY_UNITS);
  }
  if (kind === "knurl") {
    return { width: DEFAULT_KNURL_DIAMETER, depth: DEFAULT_KNURL_DIAMETER, height: DEFAULT_KNURL_HEIGHT };
  }
  if (kind === "vase") {
    return { ...DEFAULT_VASE_SIZE };
  }
  if (kind === "honeycomb") {
    return { width: DEFAULT_HONEYCOMB_WIDTH, depth: DEFAULT_HONEYCOMB_DEPTH, height: DEFAULT_HONEYCOMB_HEIGHT };
  }
  if (kind === "bentTube") {
    // Die Groesse ergibt sich aus Profil und Segmenten, nicht umgekehrt.
    const natural = bentTubeNaturalDimensions({});
    return { width: natural.width, depth: natural.depth, height: natural.height };
  }
  if (kind === "roundedBox") {
    return { width: DEFAULT_ROUNDED_BOX_WIDTH, depth: DEFAULT_ROUNDED_BOX_DEPTH, height: DEFAULT_ROUNDED_BOX_HEIGHT };
  }
  if (kind === "ellipse") {
    // Bewusst ungleiche Vorgabe, damit sich die Ellipse beim Einfuegen sofort
    // vom kreisrunden Zylinder unterscheidet.
    return { width: 26, depth: 16, height: 20 };
  }
  if (kind === "hirth") return { width: DEFAULT_HIRTH_DIAMETER, depth: DEFAULT_HIRTH_DIAMETER, height: DEFAULT_HIRTH_HEIGHT };
  if (kind === "patties") return { width: DEFAULT_PATTIES_WIDTH, depth: DEFAULT_PATTIES_DEPTH, height: DEFAULT_PATTIES_HEIGHT };
  // A GT2 pulley (Discussion #1319): its measures set its box, 20 teeth for a 6 mm belt by default.
  if (kind === "pulley") {
    const { width, depth, height } = pulleyFootprint({});
    return { width, depth, height };
  }
  if (kind === "bearing") return bearingFootprint({});
  if (kind === "curvedCone") return { width: 30, depth: 30, height: 30 };
  // A wall of 10 mm under a bulge of 4.
  if (kind === "shapedCylinder") return { width: 40, depth: 40, height: 14 };
  if (kind === "turningKnob") {
    const plan = turningKnobPlan({});
    return { width: plan.width, depth: plan.depth, height: plan.totalHeight };
  }
  if (kind === "shelfConnector") {
    const plan = shelfConnectorPlan({});
    return { width: plan.width, depth: plan.depth, height: plan.totalHeight };
  }
  if (kind === "pipeFitting") {
    const plan = pipeFittingPlan({});
    return { width: plan.width, depth: plan.depth, height: plan.height };
  }
  // A blank head, life size: 150 mm wide, 190 mm long, 230 mm from the neck to the crown.
  // About a goose egg: room for sweets once it is in halves.
  if (kind === "egg") return eggFootprint({});
  if (kind === "head") return { width: 150, depth: 190, height: 230 };
  // An M3 heat-set insert's boss, a hook with its catch that bends about 1.6 %, a rib 1.6 mm (four lines) thick.
  if (kind === "screwBoss") return { width: 8, depth: 8, height: 10 };
  if (kind === "snapFit") return { width: 8, depth: 9, height: 16 };
  // The lid tool's 12 mm clip on its two pins.
  if (kind === "latch") return latchBox({});
  if (kind === "rib") return { width: 40, depth: DEFAULT_RIB_THICKNESS, height: 8 };
  const roundProfile = kind === "sphere" || kind === "torus" || kind === "ring" || kind === "halfSphere" || kind === "paraboloid";
  const flatProfile = kind === "torus" || kind === "ring" || kind === "text" || kind === "gear";
  // A gear starts as 12 involute teeth of module 2 (#201).
  const size = kind === "gear" ? involuteGearDiameter(DEFAULT_GEAR_MODULE, DEFAULT_GEAR_TEETH) : roundProfile ? 22 : 20;
  return {
    width: kind === "text" ? 86 : size,
    depth: kind === "text" ? 28 : size,
    height: kind === "sphere" ? size : kind === "gear" ? 6 : kind === "text" ? 10 : kind === "roundRoof" ? 10 : kind === "halfSphere" ? 11 : kind === "paraboloid" ? 20 : flatProfile ? 5 : 20,
  };
}

export function shapeAssetSpecialDefaults(kind: ShapeKind, dimensions = shapeAssetDefaultDimensions(kind)): ShapeCustomization {
  // Ohne Seitenzahl folgt sie der Groesse; eine eingetragene haelt sie fest.
  if (kind === "cylinder" || kind === "ellipse" || kind === "slot") return {};
  if (kind === "roundedBox") {
    return {
      cornerFillet: DEFAULT_ROUNDED_BOX_CORNER_FILLET,
      topBottomFillet: DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET,
      roundedBoxQuality: DEFAULT_ROUNDED_BOX_QUALITY,
    };
  }
  if (kind === "bentTube") {
    return {
      bentTubeProfile: DEFAULT_BENT_TUBE_PROFILE,
      bentTubeInnerProfile: DEFAULT_BENT_TUBE_INNER_PROFILE,
      bentTubeSize: DEFAULT_BENT_TUBE_SIZE,
      bentTubeWall: DEFAULT_BENT_TUBE_WALL,
      bentTubeQuality: DEFAULT_BENT_TUBE_QUALITY,
    };
  }
  if (kind === "sphere") return { steps: 24 };
  if (kind === "halfSphere" || kind === "paraboloid") return { steps: 32 };
  if (kind === "cone") return { topRadius: 0, baseRadius: dimensions.width / 2 };
  if (kind === "curvedCone") return { curvedConeTop: DEFAULT_CURVED_CONE_TOP, curvedConeBend: DEFAULT_CURVED_CONE_BEND };
  if (kind === "shapedCylinder") return { ...SHAPED_CYLINDER_DEFAULTS };
  if (kind === "turningKnob") {
    return {
      turningKnobGrip: DEFAULT_TURNING_KNOB_GRIP,
      turningKnobDiameter: DEFAULT_TURNING_KNOB_DIAMETER,
      turningKnobLobes: DEFAULT_TURNING_KNOB_LOBES,
      turningKnobNotchDepth: DEFAULT_TURNING_KNOB_NOTCH_DEPTH,
      turningKnobTipRadius: DEFAULT_TURNING_KNOB_TIP_RADIUS,
      turningKnobHubDiameter: DEFAULT_TURNING_KNOB_HUB_DIAMETER,
      turningKnobArmWidth: DEFAULT_TURNING_KNOB_ARM_WIDTH,
      turningKnobArmTipWidth: DEFAULT_TURNING_KNOB_ARM_TIP_WIDTH,
      turningKnobFlutes: DEFAULT_TURNING_KNOB_FLUTES,
      turningKnobFluteDepth: DEFAULT_TURNING_KNOB_FLUTE_DEPTH,
      turningKnobCollarHeight: DEFAULT_TURNING_KNOB_COLLAR_HEIGHT,
      turningKnobCollarDiameter: DEFAULT_TURNING_KNOB_COLLAR_DIAMETER,
      turningKnobChamfer: DEFAULT_TURNING_KNOB_CHAMFER,
      turningKnobCenter: DEFAULT_TURNING_KNOB_CENTER,
      turningKnobHexSize: DEFAULT_TURNING_KNOB_HEX_SIZE,
      turningKnobPocketSide: DEFAULT_TURNING_KNOB_POCKET_SIDE,
      turningKnobPocketRoom: DEFAULT_TURNING_KNOB_POCKET_ROOM,
      turningKnobInsertSize: DEFAULT_TURNING_KNOB_INSERT_SIZE,
      turningKnobHoleDepth: DEFAULT_TURNING_KNOB_HOLE_DEPTH,
      centerHoleSize: DEFAULT_TURNING_KNOB_HOLE_DIAMETER,
    };
  }
  if (kind === "shelfConnector") {
    return {
      shelfConnectorType: DEFAULT_SHELF_CONNECTOR_TYPE,
      shelfConnectorBoardThickness: DEFAULT_SHELF_CONNECTOR_BOARD,
      shelfConnectorPerArm: DEFAULT_SHELF_CONNECTOR_PER_ARM,
      shelfConnectorAlign: DEFAULT_SHELF_CONNECTOR_ALIGN,
      shelfConnectorClearance: DEFAULT_SHELF_CONNECTOR_CLEARANCE,
      shelfConnectorArmLength: DEFAULT_SHELF_CONNECTOR_ARM_LENGTH,
      shelfConnectorGripDepth: DEFAULT_SHELF_CONNECTOR_GRIP_DEPTH,
      shelfConnectorWall: DEFAULT_SHELF_CONNECTOR_WALL,
      shelfConnectorBase: DEFAULT_SHELF_CONNECTOR_BASE,
      shelfConnectorBrace: DEFAULT_SHELF_CONNECTOR_BRACE,
      shelfConnectorBraceSize: DEFAULT_SHELF_CONNECTOR_BRACE_SIZE,
      shelfConnectorBaseScrews: DEFAULT_SHELF_CONNECTOR_BASE_SCREWS,
      shelfConnectorSideScrews: DEFAULT_SHELF_CONNECTOR_SIDE_SCREWS,
      shelfConnectorCountersinkInside: false,
      shelfConnectorScrewHole: DEFAULT_SHELF_CONNECTOR_SCREW_HOLE,
      shelfConnectorScrewHead: DEFAULT_SHELF_CONNECTOR_SCREW_HEAD,
      shelfConnectorStandOnCorner: DEFAULT_SHELF_CONNECTOR_STAND_ON_CORNER,
    };
  }
  if (kind === "pipeFitting") {
    const plan = pipeFittingPlan({});
    return {
      pipeFittingType: DEFAULT_PIPE_FITTING_TYPE,
      pipeFittingCurvedBranch: false,
      pipeFittingAngle: DEFAULT_PIPE_FITTING_ELBOW_ANGLE,
      pipeFittingBendRadius: plan.bendRadius,
      pipeFittingMiddleLength: DEFAULT_PIPE_FITTING_MIDDLE_LENGTH,
      pipeFittingWall: DEFAULT_PIPE_FITTING_WALL,
      pipeFittingClearance: DEFAULT_PIPE_FITTING_CLEARANCE,
      pipeFittingEndAConnection: DEFAULT_PIPE_FITTING_CONNECTION,
      pipeFittingEndADiameter: DEFAULT_PIPE_FITTING_DIAMETER,
      pipeFittingEndALength: DEFAULT_PIPE_FITTING_LENGTH,
      pipeFittingEndBConnection: DEFAULT_PIPE_FITTING_CONNECTION,
      pipeFittingEndBDiameter: DEFAULT_PIPE_FITTING_DIAMETER,
      pipeFittingEndBLength: DEFAULT_PIPE_FITTING_LENGTH,
      pipeFittingEndCConnection: DEFAULT_PIPE_FITTING_CONNECTION,
      pipeFittingEndCDiameter: DEFAULT_PIPE_FITTING_DIAMETER,
      pipeFittingEndCLength: DEFAULT_PIPE_FITTING_LENGTH,
      pipeFittingEndDConnection: DEFAULT_PIPE_FITTING_CONNECTION,
      pipeFittingEndDDiameter: DEFAULT_PIPE_FITTING_DIAMETER,
      pipeFittingEndDLength: DEFAULT_PIPE_FITTING_LENGTH,
    };
  }
  if (kind === "keyhole") return { keyholeShank: DEFAULT_KEYHOLE_SHANK, keyholeLip: DEFAULT_KEYHOLE_LIP };
  if (kind === "arrow") return { arrowStyle: "straight", arrowShaft: DEFAULT_ARROW_SHAFT, arrowHead: DEFAULT_ARROW_HEAD, arrowHeadWidth: DEFAULT_ARROW_HEAD_WIDTH, arrowAngle: DEFAULT_ARROW_ANGLE, arrowDouble: false, arrowReverse: false };
  if (kind === "egg") {
    return {
      eggParts: DEFAULT_EGG_PARTS, eggWidth: DEFAULT_EGG_WIDTH, eggHeight: DEFAULT_EGG_HEIGHT, eggWidest: DEFAULT_EGG_WIDEST, eggBase: DEFAULT_EGG_BASE,
      eggHole: DEFAULT_EGG_HOLE, eggWall: DEFAULT_EGG_WALL, eggPointedCeiling: DEFAULT_EGG_POINTED_CEILING, eggGap: DEFAULT_EGG_GAP, eggNeck: DEFAULT_EGG_NECK, eggPitch: DEFAULT_EGG_PITCH, eggBead: DEFAULT_EGG_BEAD,
      eggOpenWall: DEFAULT_EGG_OPEN_WALL, eggOpenWallCell: DEFAULT_EGG_OPEN_WALL_CELL, eggOpenWallWeb: DEFAULT_EGG_OPEN_WALL_WEB, eggOpenWallSeed: DEFAULT_EGG_OPEN_WALL_SEED, eggOpenWallSupportFree: DEFAULT_EGG_OPEN_WALL_SUPPORT_FREE,
      eggTeeth: DEFAULT_EGG_TEETH, eggToothHeight: DEFAULT_EGG_TOOTH_HEIGHT, eggCrackAt: DEFAULT_EGG_CRACK_AT, eggCrackWidth: DEFAULT_EGG_CRACK_WIDTH, eggCrackDepth: DEFAULT_EGG_CRACK_DEPTH,
    };
  }
  if (kind === "head") return { headCrown: DEFAULT_HEAD_CROWN, headJaw: DEFAULT_HEAD_JAW, headNeck: DEFAULT_HEAD_NECK, headTop: DEFAULT_HEAD_TOP };
  if (kind === "screwBoss") return { screwBossFastener: DEFAULT_SCREW_BOSS_FASTENER, screwBossSize: DEFAULT_SCREW_BOSS_SIZE };
  if (kind === "snapFit") {
    return {
      snapFitPart: "both",
      snapFitThickness: DEFAULT_SNAP_FIT_THICKNESS,
      snapFitUndercut: DEFAULT_SNAP_FIT_UNDERCUT,
      snapFitClearance: DEFAULT_SNAP_FIT_CLEARANCE,
      snapFitLeadAngle: DEFAULT_SNAP_FIT_LEAD_ANGLE,
      snapFitRetainAngle: DEFAULT_SNAP_FIT_RETAIN_ANGLE,
      snapFitFoot: DEFAULT_SNAP_FIT_FOOT,
    };
  }
  if (kind === "rib") return { ribStyle: "straight", ribTop: "flat" };
  if (kind === "latch") return { latchPart: "both", latchWidth: DEFAULT_LATCH_WIDTH, latchGrip: DEFAULT_LATCH_GRIP };
  if (kind === "pyramid") return { sides: 4, topWidth: 0, topDepth: 0 };
  if (kind === "trapezohedron") {
    return {
      sides: DEFAULT_TRAPEZOHEDRON_SIDES,
      trapezohedronTopFlat: DEFAULT_TRAPEZOHEDRON_FLAT,
      trapezohedronBottomFlat: DEFAULT_TRAPEZOHEDRON_FLAT,
    };
  }
  if (kind === "polygon") return { sides: 6 };
  if (kind === "roundRoof") return { sides: 64 };
  if (kind === "tube" || kind === "ring") return { bevel: 4 };
  if (kind === "star") {
    return {
      starPoints: DEFAULT_STAR_POINTS,
      starInnerSize: DEFAULT_STAR_INNER_SIZE,
      starOuterFillet: DEFAULT_STAR_OUTER_FILLET,
      starInnerFillet: DEFAULT_STAR_INNER_FILLET,
      starQuality: DEFAULT_STAR_QUALITY,
    };
  }
  if (kind === "heart") {
    return {
      heartTipFillet: DEFAULT_HEART_TIP_FILLET,
      heartQuality: DEFAULT_HEART_QUALITY,
    };
  }
  if (kind === "sector") {
    return { sectorAngle: DEFAULT_SECTOR_ANGLE, sectorInnerDiameter: DEFAULT_SECTOR_INNER_DIAMETER, sectorEndRadius: DEFAULT_SECTOR_END_RADIUS };
  }
  if (kind === "crescent") {
    return {
      crescentThickness: DEFAULT_CRESCENT_THICKNESS,
      crescentTipFillet: DEFAULT_CRESCENT_TIP_FILLET,
      crescentQuality: DEFAULT_CRESCENT_QUALITY,
    };
  }
  if (kind === "counterbore") {
    return { screwHoleShaft: DEFAULT_SCREW_HOLE_SHAFT, screwHoleHeadDepth: DEFAULT_SCREW_HOLE_HEAD_DEPTH };
  }
  if (kind === "countersink" || kind === "doubleCountersink") {
    return { screwHoleShaft: DEFAULT_SCREW_HOLE_SHAFT, screwHoleAngle: DEFAULT_SCREW_HOLE_ANGLE };
  }
  if (kind === "finishingWasher") {
    return { screwHoleShaft: DEFAULT_FINISHING_WASHER_SHAFT, screwHoleHeadDepth: DEFAULT_FINISHING_WASHER_SEAT_DEPTH, screwHoleAngle: DEFAULT_SCREW_HOLE_ANGLE };
  }
  if (kind === "knurl") {
    return { knurlPattern: DEFAULT_KNURL_PATTERN, knurlCount: DEFAULT_KNURL_COUNT, knurlDepth: DEFAULT_KNURL_DEPTH, knurlAngle: DEFAULT_KNURL_ANGLE, knurlChamfer: DEFAULT_KNURL_CHAMFER };
  }
  if (kind === "gridfinity") {
    return { gridfinityType: DEFAULT_GRIDFINITY_TYPE, gridfinityLip: DEFAULT_GRIDFINITY_LIP, gridfinityMagnets: DEFAULT_GRIDFINITY_MAGNETS };
  }
  if (kind === "hinge") {
    return {
      hingeKnuckles: DEFAULT_HINGE_KNUCKLES,
      hingePinDiameter: DEFAULT_HINGE_PIN_DIAMETER,
      hingeLeafThickness: DEFAULT_HINGE_LEAF_THICKNESS,
      hingeClearance: DEFAULT_HINGE_CLEARANCE,
    };
  }
  if (kind === "loft") {
    return loftFieldsFromMeasures(normalizeLoftMeasures(DEFAULT_LOFT));
  }
  if (kind === "dovetail") {
    return {
      dovetailNeckWidth: dimensions.width * DEFAULT_DOVETAIL_NECK_RATIO,
      dovetailClearance: DEFAULT_DOVETAIL_CLEARANCE,
    };
  }
  if (kind === "skadis") {
    return { skadisClearance: DEFAULT_SKADIS_CLEARANCE, skadisFillet: DEFAULT_SKADIS_FILLET, skadisRound: 0 };
  }
  if (kind === "honeycomb") {
    return {
      honeycombCellSize: DEFAULT_HONEYCOMB_CELL_SIZE,
      honeycombWallThickness: DEFAULT_HONEYCOMB_WALL_THICKNESS,
      honeycombFrameWidth: DEFAULT_HONEYCOMB_FRAME_WIDTH,
    };
  }
  if (kind === "corrugatedSheet") return corrugatedStartFields("wave", dimensions.height);
  if (kind === "gemstone") return gemstoneDefaultFields();
  if (kind === "profileBar") {
    return { ...profileBarStartFields("i", dimensions.width, dimensions.height), profileBarClearance: DEFAULT_PROFILE_BAR_CLEARANCE };
  }
  if (kind === "vesaPlate") {
    return { vesaHole: DEFAULT_VESA_HOLE, vesaCorner: DEFAULT_VESA_CORNER };
  }
  if (kind === "windowFrame") {
    return {
      windowFrameColumns: DEFAULT_WINDOW_FRAME_COLUMNS,
      windowFrameRows: DEFAULT_WINDOW_FRAME_ROWS,
      windowFrameBorder: DEFAULT_WINDOW_FRAME_BORDER,
      windowFrameDivider: DEFAULT_WINDOW_FRAME_DIVIDER,
    };
  }
  if (kind === "pipeClamp") {
    return {
      pipeClampDiameter: DEFAULT_PIPE_CLAMP_DIAMETER,
      pipeClampPlay: DEFAULT_PIPE_CLAMP_PLAY,
      pipeClampWall: DEFAULT_PIPE_CLAMP_WALL,
      pipeClampGap: DEFAULT_PIPE_CLAMP_GAP,
      pipeClampEarLength: DEFAULT_PIPE_CLAMP_EAR_LENGTH,
      pipeClampScrewSize: DEFAULT_PIPE_CLAMP_SCREW_SIZE,
      pipeClampSinkHead: DEFAULT_PIPE_CLAMP_SINK_HEAD,
      pipeClampNutPocket: DEFAULT_PIPE_CLAMP_NUT_POCKET,
      pipeClampParts: DEFAULT_PIPE_CLAMP_PARTS,
      pipeClampSingleEar: DEFAULT_PIPE_CLAMP_SINGLE_EAR,
      pipeClampSpacer: DEFAULT_PIPE_CLAMP_SPACER,
      pipeClampSpacerThickness: DEFAULT_PIPE_CLAMP_SPACER_THICKNESS,
      pipeClampSlots: DEFAULT_PIPE_CLAMP_SLOTS,
      pipeClampSlotWidth: DEFAULT_PIPE_CLAMP_SLOT_WIDTH,
      pipeClampSlotPitch: DEFAULT_PIPE_CLAMP_SLOT_PITCH,
      pipeClampSlotDepth: DEFAULT_PIPE_CLAMP_SLOT_DEPTH,
      pipeClampDiameter2: NO_PIPE_CLAMP_SECOND_PIPE,
      pipeClampScrewRows: DEFAULT_PIPE_CLAMP_SCREW_ROWS,
    };
  }
  // New text starts in Sans: Multilanguage lacks umlauts, ß and €. Texts saved
  // without a font keep reading as Multilanguage, so their look never changes.
  if (kind === "text") return { text: "TEXT", font: "Sans", bevel: 0, segments: 0 };
  if (kind === "spring") {
    return {
      springTurns: DEFAULT_SPRING_TURNS,
      springWire: DEFAULT_SPRING_WIRE,
      springQuality: DEFAULT_SPRING_QUALITY,
      springHand: DEFAULT_SPRING_HAND,
    };
  }
  if (kind === "thread") {
    return {
      threadRole: DEFAULT_THREAD_ROLE,
      threadHead: DEFAULT_THREAD_HEAD,
      threadHand: DEFAULT_THREAD_HAND,
      threadProfile: DEFAULT_THREAD_PROFILE,
      threadDiameter: DEFAULT_THREAD_DIAMETER,
      threadPitch: DEFAULT_THREAD_PITCH,
      threadClearance: DEFAULT_THREAD_CLEARANCE,
      threadBoltClearance: DEFAULT_THREAD_BOLT_CLEARANCE,
      threadAxialClearance: DEFAULT_THREAD_AXIAL_CLEARANCE,
      threadQuality: DEFAULT_THREAD_QUALITY,
      threadChamfer: defaultThreadChamfer(DEFAULT_THREAD_PITCH, DEFAULT_THREAD_PROFILE, DEFAULT_THREAD_ROLE),
      threadHeadChamfer: 0,
    };
  }
  if (kind === "pulley") {
    return {
      teeth: DEFAULT_PULLEY_TEETH,
      centerHoleSize: DEFAULT_PULLEY_BORE,
      pulleyBeltWidth: DEFAULT_PULLEY_BELT_WIDTH,
      pulleyFlange: DEFAULT_PULLEY_FLANGE,
      pulleyFlangeRise: DEFAULT_PULLEY_FLANGE_RISE,
      pulleyHubHeight: DEFAULT_PULLEY_HUB_HEIGHT,
      pulleyHubDiameter: DEFAULT_PULLEY_HUB_DIAMETER,
    };
  }
  if (kind === "bearing") {
    return {
      bearingBore: DEFAULT_BEARING_BORE,
      bearingOuterDiameter: DEFAULT_BEARING_OUTER_DIAMETER,
      bearingWidth: DEFAULT_BEARING_WIDTH,
      bearingClearance: DEFAULT_BEARING_CLEARANCE,
      bearingRidgeDepth: DEFAULT_BEARING_RIDGE_DEPTH,
    };
  }
  if (kind === "patties") return { patties: { ...DEFAULT_PATTIES } };
  if (kind === "hirth") {
    const teeth = DEFAULT_HIRTH_TEETH;
    return {
      teeth,
      toothSize: hirthRightAngleToothHeight(dimensions.width, dimensions.depth, teeth),
      centerHoleSize: normalizeHirthBore(DEFAULT_HIRTH_BORE, dimensions.width, dimensions.depth),
    };
  }
  if (kind === "gear") {
    const teeth = DEFAULT_GEAR_TEETH;
    const toothSize = normalizeGearToothSize(DEFAULT_GEAR_TOOTH_SIZE, dimensions.width, dimensions.depth);
    return {
      teeth,
      toothSize,
      toothWidth: normalizeGearToothWidth(undefined, dimensions.width, dimensions.depth, teeth),
      centerHoleSize: normalizeGearCenterHoleSize(DEFAULT_GEAR_CENTER_HOLE_SIZE, dimensions.width, dimensions.depth, toothSize, { teeth, gearProfile: "involute" }),
      gearType: DEFAULT_GEAR_TYPE,
      helixAngle: DEFAULT_GEAR_HELIX_ANGLE,
      helixQuality: DEFAULT_GEAR_HELIX_QUALITY,
      gearProfile: "involute",
      gearPressureAngle: DEFAULT_GEAR_PRESSURE_ANGLE,
      gearBacklash: DEFAULT_GEAR_BACKLASH,
      gearRim: DEFAULT_GEAR_RIM,
    };
  }
  return {};
}

/**
 * A shape of only the fields that are set, in the order they are written in `parts`, a later part writing over an
 * earlier one as in `{ ...a, ...b }`. The two makers below name every field a shape can have, most of them `undefined`
 * for any one kind, and an object of over two hundred keys is one the engine keeps as a dictionary: making it took
 * half a millisecond where it was written with objects spread into it, and every copy of it (`{ ...shape }`,
 * canonicalizeShape) was slow as well. A hole pattern makes each of its holes that way and copies it several times.
 * A design read from a file never had those keys, JSON leaves them out.
 *
 * A few stay as keys though unset, so that what is written to them next keeps its place among the others and a design
 * is stored with its fields in the order it always had: `hole`, and what is filled in right after (a thread's measures
 * and a torus's tube by canonicalizeShape, the Roof's three sides, a curved text's circle).
 */
function setFieldsOnly(...parts: Array<Partial<WorkplaneShape> | null>): WorkplaneShape {
  const shape: Record<string, unknown> = {};
  const kind = parts[0]?.kind;
  for (const part of parts) {
    const fields = part as Record<string, unknown> | null;
    for (const key in fields) {
      const value = fields[key];
      if (value !== undefined || key === "hole" || ((kind === "thread" || kind === "text") && key.startsWith(kind)) || (kind === "torus" && key === "torusTubeRatio") || (kind === "polygon" && key === "sides")) shape[key] = value;
      else if (key in shape) delete shape[key];
    }
  }
  return shape as unknown as WorkplaneShape;
}

export function sceneShape(shape: Partial<WorkplaneShape> & Pick<WorkplaneShape, "name" | "kind" | "color">): WorkplaneShape {
  const width = shape.width ?? shape.size ?? 20;
  const depth = shape.depth ?? shape.size ?? 20;
  const height = shape.height ?? 20;
  return canonicalizeShape(setFieldsOnly({
    id: shape.id ?? createLocalId("shape"),
    name: shape.name,
    kind: shape.kind,
    color: shape.color,
    hole: shape.hole,
    x: shape.x ?? 0,
    z: shape.z ?? 0,
    elevation: shape.elevation ?? 0,
    size: shape.size ?? Math.max(width, depth),
    width,
    depth,
    height,
    rotation: shape.rotation ?? 0,
    rotationX: shape.rotationX ?? 0,
    rotationZ: shape.rotationZ ?? 0,
    radius: shape.radius,
    steps: shape.steps,
    sides: shape.sides,
    bevel: shape.bevel,
    segments: shape.segments,
    topRadius: shape.topRadius,
    baseRadius: shape.baseRadius,
    curvedConeTop: shape.curvedConeTop,
    curvedConeBend: shape.curvedConeBend,
    trapezohedronTopFlat: shape.trapezohedronTopFlat,
    trapezohedronBottomFlat: shape.trapezohedronBottomFlat,
    shapedTop: shape.shapedTop,
    shapedBottom: shape.shapedBottom,
    shapedBottomMode: shape.shapedBottomMode,
    shapedTopRim: shape.shapedTopRim,
    shapedBottomRim: shape.shapedBottomRim,
    shapedWall: shape.shapedWall,
    shapedSide: shape.shapedSide,
    shapedWidest: shape.shapedWidest,
    shapedFullness: shape.shapedFullness,
    keyholeShank: shape.keyholeShank,
    keyholeLip: shape.keyholeLip,
    arrowStyle: shape.arrowStyle,
    arrowShaft: shape.arrowShaft,
    arrowHead: shape.arrowHead,
    arrowHeadWidth: shape.arrowHeadWidth,
    arrowAngle: shape.arrowAngle,
    arrowDouble: shape.arrowDouble,
    arrowReverse: shape.arrowReverse,
    headCrown: shape.headCrown,
    eggParts: shape.eggParts,
    eggWidth: shape.eggWidth,
    eggHeight: shape.eggHeight,
    eggWidest: shape.eggWidest,
    eggBase: shape.eggBase,
    eggHole: shape.eggHole,
    eggWall: shape.eggWall,
    eggPointedCeiling: shape.eggPointedCeiling,
    eggGap: shape.eggGap,
    eggNeck: shape.eggNeck,
    eggPitch: shape.eggPitch,
    eggBead: shape.eggBead,
    eggOpenWall: shape.eggOpenWall,
    eggOpenWallCell: shape.eggOpenWallCell,
    eggOpenWallWeb: shape.eggOpenWallWeb,
    eggOpenWallSeed: shape.eggOpenWallSeed,
    eggOpenWallSupportFree: shape.eggOpenWallSupportFree,
    eggV2: shape.eggV2 === true ? true : undefined,
    eggTeeth: shape.eggTeeth,
    eggToothHeight: shape.eggToothHeight,
    eggCrackAt: shape.eggCrackAt,
    eggCrackWidth: shape.eggCrackWidth,
    eggCrackDepth: shape.eggCrackDepth,
    headJaw: shape.headJaw,
    headNeck: shape.headNeck,
    headTop: shape.headTop,
    headNeckStraight: shape.headNeckStraight,
    screwBossFastener: shape.screwBossFastener,
    screwBossSize: shape.screwBossSize,
    screwBossHole: shape.screwBossHole,
    screwBossHoleDepth: shape.screwBossHoleDepth,
    screwBossDiameter: shape.screwBossDiameter,
    screwBossGussets: shape.screwBossGussets,
    screwBossGussetHeight: shape.screwBossGussetHeight,
    screwBossGussetThickness: shape.screwBossGussetThickness,
    snapFitPart: shape.snapFitPart,
    snapFitThickness: shape.snapFitThickness,
    snapFitUndercut: shape.snapFitUndercut,
    snapFitClearance: shape.snapFitClearance,
    snapFitLeadAngle: shape.snapFitLeadAngle,
    snapFitRetainAngle: shape.snapFitRetainAngle,
    snapFitFoot: shape.snapFitFoot,
    latchPart: shape.latchPart,
    latchWidth: shape.latchWidth,
    latchGrip: shape.latchGrip,
    latchSpacing: shape.latchSpacing,
    latchPinsFitBox: shape.latchPinsFitBox,
    ribStyle: shape.ribStyle,
    ribTop: shape.ribTop,
    ribFoot: shape.ribFoot,
    ribThickness: shape.ribThickness,
    ribFootThickness: shape.ribFootThickness,
    ribFootShape: shape.ribFootShape,
    topWidth: shape.topWidth,
    topDepth: shape.topDepth,
    pyramidCentred: shape.pyramidCentred,
    taperTopWidth: shape.taperTopWidth,
    taperTopDepth: shape.taperTopDepth,
    taperBottomWidth: shape.taperBottomWidth,
    taperBottomDepth: shape.taperBottomDepth,
    taperTopScale: shape.taperTopScale,
    taperBottomScale: shape.taperBottomScale,
    taperKeepProportions: shape.taperKeepProportions,
    taperAngleWidth: shape.taperAngleWidth,
    taperAngleDepth: shape.taperAngleDepth,
    teeth: shape.teeth,
    toothSize: shape.toothSize,
    toothWidth: shape.toothWidth,
    centerHoleSize: shape.centerHoleSize,
    boreForm: shape.boreForm,
    boreFlat: shape.boreFlat,
    boreTeeth: shape.boreTeeth,
    boreKeyWidth: shape.boreKeyWidth,
    boreClearance: shape.boreClearance,
    boreRotation: shape.boreRotation,
    hirthSteepFlank: shape.hirthSteepFlank,
    hirthReverse: shape.hirthReverse,
    patties: shape.patties,
    pulleyGroove: shape.pulleyGroove,
    pulleyDiameter: shape.pulleyDiameter,
    pulleyGrooveAngle: shape.pulleyGrooveAngle,
    pulleyGrooveDepth: shape.pulleyGrooveDepth,
    pulleyGrooveWidth: shape.pulleyGrooveWidth,
    pulleyRopeDiameter: shape.pulleyRopeDiameter,
    pulleyThrustRing: shape.pulleyThrustRing,
    pulleyThrustRingHeight: shape.pulleyThrustRingHeight,
    pulleyThrustRingDiameter: shape.pulleyThrustRingDiameter,
    pulleyBearing: shape.pulleyBearing,
    pulleyBearingCount: shape.pulleyBearingCount,
    pulleyBeltWidth: shape.pulleyBeltWidth,
    pulleyFlange: shape.pulleyFlange,
    pulleyFlangeRise: shape.pulleyFlangeRise,
    pulleyHubHeight: shape.pulleyHubHeight,
    pulleyHubDiameter: shape.pulleyHubDiameter,
    pulleyV2: shape.pulleyV2 === true ? true : undefined,
    bearingBore: shape.bearingBore,
    bearingOuterDiameter: shape.bearingOuterDiameter,
    bearingWidth: shape.bearingWidth,
    bearingClearance: shape.bearingClearance,
    bearingRidgeDepth: shape.bearingRidgeDepth,
    bearingV2: shape.bearingV2 === true ? true : undefined,
    gearType: shape.gearType,
    gearRim: shape.gearRim,
    wormStarts: shape.wormStarts,
    wormDiameterFactor: shape.wormDiameterFactor,
    wormHand: shape.wormHand,
    wormThroated: shape.wormThroated,
    ratchetToothDepth: shape.ratchetToothDepth,
    ratchetDirection: shape.ratchetDirection,
    helixAngle: shape.helixAngle,
    bevelHelixAngle: shape.bevelHelixAngle,
    ringRackHelixAngle: shape.ringRackHelixAngle,
    ringRackHerringbone: shape.ringRackHerringbone,
    helixQuality: shape.helixQuality,
    gearProfile: shape.gearProfile,
    gearPressureAngle: shape.gearPressureAngle,
    gearBacklash: shape.gearBacklash,
    threadRole: shape.threadRole,
    threadHead: shape.threadHead,
    threadHand: shape.threadHand,
    threadProfile: shape.threadProfile,
    threadTaper: shape.threadTaper,
    threadDiameter: shape.threadDiameter,
    threadPitch: shape.threadPitch,
    threadClearance: shape.threadClearance,
    threadBoltClearance: shape.threadBoltClearance,
    threadAxialClearance: shape.threadAxialClearance,
    threadStarts: shape.threadStarts,
    threadStartAngle: shape.threadStartAngle,
    threadDepth: shape.threadDepth,
    threadFlankAngle: shape.threadFlankAngle,
    threadQuality: shape.threadQuality,
    threadQualityAuto: shape.threadQualityAuto,
    threadHeadHeight: shape.threadHeadHeight,
    threadChamfer: shape.threadChamfer,
    threadChamferBottom: shape.threadChamferBottom,
    threadHeadChamfer: shape.threadHeadChamfer,
    threadHeadDiameter: shape.threadHeadDiameter,
    threadNutSize: shape.threadNutSize,
    threadWingWidth: shape.threadWingWidth,
    threadKnobLobes: shape.threadKnobLobes,
    threadKnobNotch: shape.threadKnobNotch,
    threadDrive: shape.threadDrive,
    threadDriveSize: shape.threadDriveSize,
    threadDriveDepth: shape.threadDriveDepth,
    threadCollarHeight: shape.threadCollarHeight,
    threadCollarDiameter: shape.threadCollarDiameter,
    springTurns: shape.springTurns,
    springWire: shape.springWire,
    springHand: shape.springHand,
    springQuality: shape.springQuality,
    springForm: shape.springForm,
    springPattern: shape.springPattern,
    springEnds: shape.springEnds,
    springInner: shape.springInner,
    starPoints: shape.starPoints,
    starInnerSize: shape.starInnerSize,
    starOuterFillet: shape.starOuterFillet,
    starInnerFillet: shape.starInnerFillet,
    starQuality: shape.starQuality,
    heartTipFillet: shape.heartTipFillet,
    heartQuality: shape.heartQuality,
    heartTipFront: shape.heartTipFront,
    crescentThickness: shape.crescentThickness,
    crescentTipFillet: shape.crescentTipFillet,
    crescentQuality: shape.crescentQuality,
    sectorAngle: shape.sectorAngle,
    sectorInnerDiameter: shape.sectorInnerDiameter,
    sectorEndRadius: shape.sectorEndRadius,
    honeycombCellSize: shape.honeycombCellSize,
    honeycombWallThickness: shape.honeycombWallThickness,
    honeycombFrameWidth: shape.honeycombFrameWidth,
    windowFrameColumns: shape.windowFrameColumns,
    windowFrameRows: shape.windowFrameRows,
    windowFrameBorder: shape.windowFrameBorder,
    windowFrameDivider: shape.windowFrameDivider,
    vesaSpacing: shape.vesaSpacing,
    vesaHole: shape.vesaHole,
    vesaCorner: shape.vesaCorner,
    profileBarType: shape.profileBarType,
    profileBarWeb: shape.profileBarWeb,
    profileBarFlange: shape.profileBarFlange,
    profileBarRadius: shape.profileBarRadius,
    profileBarSlot: shape.profileBarSlot,
    profileBarBore: shape.profileBarBore,
    profileBarDouble: shape.profileBarDouble,
    profileBarClearance: shape.profileBarClearance,
    profileBarFill: shape.profileBarFill,
    corrugatedType: shape.corrugatedType,
    corrugatedThickness: shape.corrugatedThickness,
    corrugatedPitch: shape.corrugatedPitch,
    gemCut: shape.gemCut,
    gemTable: shape.gemTable,
    gemCrown: shape.gemCrown,
    gemGirdle: shape.gemGirdle,
    gemFlatBack: shape.gemFlatBack,
    pipeClampDiameter: shape.pipeClampDiameter,
    pipeClampPlay: shape.pipeClampPlay,
    pipeClampWall: shape.pipeClampWall,
    pipeClampGap: shape.pipeClampGap,
    pipeClampEarLength: shape.pipeClampEarLength,
    pipeClampScrewSize: shape.pipeClampScrewSize,
    pipeClampSinkHead: shape.pipeClampSinkHead,
    pipeClampNutPocket: shape.pipeClampNutPocket,
    pipeClampParts: shape.pipeClampParts,
    pipeClampSingleEar: shape.pipeClampSingleEar,
    pipeClampSpacer: shape.pipeClampSpacer,
    pipeClampSpacerThickness: shape.pipeClampSpacerThickness,
    pipeClampSlots: shape.pipeClampSlots,
    pipeClampSlotWidth: shape.pipeClampSlotWidth,
    pipeClampSlotPitch: shape.pipeClampSlotPitch,
    pipeClampSlotDepth: shape.pipeClampSlotDepth,
    pipeClampDiameter2: shape.pipeClampDiameter2,
    pipeClampScrewRows: shape.pipeClampScrewRows,
    ladderWidth: shape.ladderWidth,
    ladderRail: shape.ladderRail,
    ladderRung: shape.ladderRung,
    ladderRungSpacing: shape.ladderRungSpacing,
    ladderFirstRung: shape.ladderFirstRung,
    ladderBrackets: shape.ladderBrackets,
    ladderBracketSetback: shape.ladderBracketSetback,
    ladderBracketThickness: shape.ladderBracketThickness,
    ladderBracketBottom: shape.ladderBracketBottom,
    ladderBracketTop: shape.ladderBracketTop,
    ladderCage: shape.ladderCage,
    ladderCageStart: shape.ladderCageStart,
    ladderCageEnd: shape.ladderCageEnd,
    ladderCageWidth: shape.ladderCageWidth,
    ladderCageDepth: shape.ladderCageDepth,
    ladderHoopSpacing: shape.ladderHoopSpacing,
    ladderHoopThickness: shape.ladderHoopThickness,
    ladderCageBars: shape.ladderCageBars,
    ladderBarThickness: shape.ladderBarThickness,
    houseRoofType: shape.houseRoofType,
    houseRoofPitch: shape.houseRoofPitch,
    houseRoofLowerPitch: shape.houseRoofLowerPitch,
    houseRoofBreak: shape.houseRoofBreak,
    houseRoofHip: shape.houseRoofHip,
    houseRoofOverhang: shape.houseRoofOverhang,
    houseRoofEdge: shape.houseRoofEdge,
    stairsRise: shape.stairsRise,
    stairsRisers: shape.stairsRisers,
    stairsWidth: shape.stairsWidth,
    stairsTread: shape.stairsTread,
    stairsLanding: shape.stairsLanding,
    stairsStyle: shape.stairsStyle,
    stairsPlank: shape.stairsPlank,
    stairsStringer: shape.stairsStringer,
    stairsRailing: shape.stairsRailing,
    stairsRailHeight: shape.stairsRailHeight,
    stairsRailThickness: shape.stairsRailThickness,
    marbleTrackType: shape.marbleTrackType,
    marbleTrackFloor: shape.marbleTrackFloor,
    marbleTrackMarble: shape.marbleTrackMarble,
    marbleTrackPlay: shape.marbleTrackPlay,
    marbleTrackWall: shape.marbleTrackWall,
    marbleTrackLength: shape.marbleTrackLength,
    marbleTrackRadius: shape.marbleTrackRadius,
    marbleTrackAngle: shape.marbleTrackAngle,
    marbleTrackTurn: shape.marbleTrackTurn,
    marbleTrackSlope: shape.marbleTrackSlope,
    marbleTrackSolid: shape.marbleTrackSolid,
    marbleTrackPinHole: shape.marbleTrackPinHole,
    towerPart: shape.towerPart,
    towerPlan: shape.towerPlan,
    towerBracing: shape.towerBracing,
    towerFace: shape.towerFace,
    towerFaceTop: shape.towerFaceTop,
    towerLeg: shape.towerLeg,
    towerBrace: shape.towerBrace,
    towerHeight: shape.towerHeight,
    towerBay: shape.towerBay,
    towerEnd: shape.towerEnd,
    towerTaper: shape.towerTaper,
    towerPlate: shape.towerPlate,
    towerMargin: shape.towerMargin,
    towerBolt: shape.towerBolt,
    towerPipe: shape.towerPipe,
    towerPipeWall: shape.towerPipeWall,
    towerPipeLength: shape.towerPipeLength,
    towerPin: shape.towerPin,
    towerPinLength: shape.towerPinLength,
    towerPlay: shape.towerPlay,
    towerReach: shape.towerReach,
    towerBracketHeight: shape.towerBracketHeight,
    towerScale: shape.towerScale,
    towerMinRod: shape.towerMinRod,
    panelScaleType: shape.panelScaleType,
    panelScaleDiameter: shape.panelScaleDiameter,
    panelScaleAngle: shape.panelScaleAngle,
    panelScaleLength: shape.panelScaleLength,
    panelScaleFrom: shape.panelScaleFrom,
    panelScaleTo: shape.panelScaleTo,
    panelScaleSteps: shape.panelScaleSteps,
    panelScaleMinor: shape.panelScaleMinor,
    panelScaleTickLength: shape.panelScaleTickLength,
    panelScaleTickWidth: shape.panelScaleTickWidth,
    panelScaleTextSize: shape.panelScaleTextSize,
    panelScaleNumbers: shape.panelScaleNumbers,
    panelScaleArc: shape.panelScaleArc,
    panelScaleRotation: shape.panelScaleRotation,
    panelScaleLabels: shape.panelScaleLabels,
    platformLength: shape.platformLength,
    platformWidth: shape.platformWidth,
    platformThickness: shape.platformThickness,
    platformFrame: shape.platformFrame,
    platformGrating: shape.platformGrating,
    platformBarsAlong: shape.platformBarsAlong,
    platformBar: shape.platformBar,
    platformGap: shape.platformGap,
    platformCrossBar: shape.platformCrossBar,
    platformCrossSpacing: shape.platformCrossSpacing,
    platformReliefDepth: shape.platformReliefDepth,
    platformMinimum: shape.platformMinimum,
    platformRailFront: shape.platformRailFront,
    platformRailBack: shape.platformRailBack,
    platformRailLeft: shape.platformRailLeft,
    platformRailRight: shape.platformRailRight,
    platformRailHeight: shape.platformRailHeight,
    platformRailThickness: shape.platformRailThickness,
    platformPostSpacing: shape.platformPostSpacing,
    platformMidrail: shape.platformMidrail,
    platformToePlate: shape.platformToePlate,
    platformToeHeight: shape.platformToeHeight,
    platformOpening: shape.platformOpening,
    platformOpeningWidth: shape.platformOpeningWidth,
    platformOpeningOffset: shape.platformOpeningOffset,
    platformV2: shape.platformV2 === true ? true : undefined,
    brickType: shape.brickType,
    brickLength: shape.brickLength,
    brickWidth: shape.brickWidth,
    brickPlates: shape.brickPlates,
    brickStuds: shape.brickStuds,
    brickHollow: shape.brickHollow,
    brickScale: shape.brickScale,
    brickPitch: shape.brickPitch,
    brickPlay: shape.brickPlay,
    brickPlayUnder: shape.brickPlayUnder,
    brickPlayPins: shape.brickPlayPins,
    brickPlayBore: shape.brickPlayBore,
    brickWall: shape.brickWall,
    brickArm: shape.brickArm,
    brickV2: shape.brickV2 === true ? true : undefined,
    brailleText: shape.brailleText,
    brailleGrade: shape.brailleGrade,
    brailleCells: shape.brailleCells,
    brailleDotDiameter: shape.brailleDotDiameter,
    brailleDotHeight: shape.brailleDotHeight,
    brailleDotSpacing: shape.brailleDotSpacing,
    brailleCellSpacing: shape.brailleCellSpacing,
    brailleLineSpacing: shape.brailleLineSpacing,
    braillePlate: shape.braillePlate,
    braillePlateThickness: shape.braillePlateThickness,
    brailleMargin: shape.brailleMargin,
    braillePlateWidth: shape.braillePlateWidth,
    braillePlateDepth: shape.braillePlateDepth,
    hingeKnuckles: shape.hingeKnuckles,
    hingeKnuckleWidth: shape.hingeKnuckleWidth,
    hingeConeSize: shape.hingeConeSize,
    hingeStyle: shape.hingeStyle,
    hingeSnapGrip: shape.hingeSnapGrip,
    hingeTeardrop: shape.hingeTeardrop,
    hingePinTight: shape.hingePinTight,
    hingePinDiameter: shape.hingePinDiameter,
    hingeLeafThickness: shape.hingeLeafThickness,
    hingeClearance: shape.hingeClearance,
    hingePinless: shape.hingePinless,
    hingeAngle: shape.hingeAngle,
    hingeScrewHoles: shape.hingeScrewHoles,
    hingeScrewDiameter: shape.hingeScrewDiameter,
    hingeScrewSpacing: shape.hingeScrewSpacing,
    hingeScrewAcross: shape.hingeScrewAcross,
    hingeScrewCountersink: shape.hingeScrewCountersink,
    hingeCornerRadius: shape.hingeCornerRadius,
    hingeLeafStyle: shape.hingeLeafStyle,
    hingeScrewHead: shape.hingeScrewHead,
    hingeNutWidth: shape.hingeNutWidth,
    gridfinityType: shape.gridfinityType,
    gridfinityLip: shape.gridfinityLip,
    gridfinityMagnets: shape.gridfinityMagnets,
    gridfinityMagnetDiameter: shape.gridfinityMagnetDiameter,
    gridfinityMagnetHeight: shape.gridfinityMagnetHeight,
    gridfinityMagnetGap: shape.gridfinityMagnetGap,
    gridfinityMagnetShape: shape.gridfinityMagnetShape,
    gridfinityHalfGrid: shape.gridfinityHalfGrid,
    gridfinityHalfAtEdge: shape.gridfinityHalfAtEdge,
    gridfinityHalfAtEdgeX: shape.gridfinityHalfAtEdgeX,
    gridfinityHalfAtEdgeZ: shape.gridfinityHalfAtEdgeZ,
    gridfinityLargePlate: shape.gridfinityLargePlate,
    gridfinitySwallowtail: shape.gridfinitySwallowtail,
    gridfinityClipNotches: shape.gridfinityClipNotches,
    gridfinityHalfCells: shape.gridfinityHalfCells,
    gridfinityPuzzle: shape.gridfinityPuzzle,
    gridfinityPuzzleSides: shape.gridfinityPuzzleSides,
    gridfinityPuzzleFit: shape.gridfinityPuzzleFit,
    gridfinityStrip: shape.gridfinityStrip,
    gridfinityClipCount: shape.gridfinityClipCount,
    gridfinitySwallowtailClearance: shape.gridfinitySwallowtailClearance,
    gridfinitySwallowtailCorners: shape.gridfinitySwallowtailCorners,
    gridfinityTrayRim: shape.gridfinityTrayRim,
    gridfinityLabelBack: shape.gridfinityLabelBack,
    gridfinityLabelFront: shape.gridfinityLabelFront,
    gridfinityLabelLeft: shape.gridfinityLabelLeft,
    gridfinityLabelRight: shape.gridfinityLabelRight,
    gridfinityLabelBackWidth: shape.gridfinityLabelBackWidth,
    gridfinityLabelBackLength: shape.gridfinityLabelBackLength,
    gridfinityLabelBackOffset: shape.gridfinityLabelBackOffset,
    gridfinityLabelFrontWidth: shape.gridfinityLabelFrontWidth,
    gridfinityLabelFrontLength: shape.gridfinityLabelFrontLength,
    gridfinityLabelFrontOffset: shape.gridfinityLabelFrontOffset,
    gridfinityLabelLeftWidth: shape.gridfinityLabelLeftWidth,
    gridfinityLabelLeftLength: shape.gridfinityLabelLeftLength,
    gridfinityLabelLeftOffset: shape.gridfinityLabelLeftOffset,
    gridfinityLabelRightWidth: shape.gridfinityLabelRightWidth,
    gridfinityLabelRightLength: shape.gridfinityLabelRightLength,
    gridfinityLabelRightOffset: shape.gridfinityLabelRightOffset,
    gridfinityLabelCorner: shape.gridfinityLabelCorner,
    gridfinityLabelCornerSize: shape.gridfinityLabelCornerSize,
    gridfinityLabelSwap: shape.gridfinityLabelSwap,
    gridfinityLabelCatch: shape.gridfinityLabelCatch,
    gridfinityLabelCatchShelf: shape.gridfinityLabelCatchShelf,
    gridfinityLabelCatchWall: shape.gridfinityLabelCatchWall,
    gridfinityLabelOutsideBack: shape.gridfinityLabelOutsideBack,
    gridfinityLabelOutsideFront: shape.gridfinityLabelOutsideFront,
    gridfinityLabelOutsideLeft: shape.gridfinityLabelOutsideLeft,
    gridfinityLabelOutsideRight: shape.gridfinityLabelOutsideRight,
    gridfinityLabelWedgeAngle: shape.gridfinityLabelWedgeAngle,
    gridfinityLabelWedgePullBack: shape.gridfinityLabelWedgePullBack,
    gridfinityLabelWedgePullFront: shape.gridfinityLabelWedgePullFront,
    gridfinityLabelWedgePullLeft: shape.gridfinityLabelWedgePullLeft,
    gridfinityLabelWedgePullRight: shape.gridfinityLabelWedgePullRight,
    gridfinityLabelOutsideLengthBack: shape.gridfinityLabelOutsideLengthBack,
    gridfinityLabelOutsideLengthFront: shape.gridfinityLabelOutsideLengthFront,
    gridfinityLabelOutsideLengthLeft: shape.gridfinityLabelOutsideLengthLeft,
    gridfinityLabelOutsideLengthRight: shape.gridfinityLabelOutsideLengthRight,
    gridfinityLabelOutsideWidthBack: shape.gridfinityLabelOutsideWidthBack,
    gridfinityLabelOutsideWidthFront: shape.gridfinityLabelOutsideWidthFront,
    gridfinityLabelOutsideWidthLeft: shape.gridfinityLabelOutsideWidthLeft,
    gridfinityLabelOutsideWidthRight: shape.gridfinityLabelOutsideWidthRight,
    gridfinityLabelBackText: shape.gridfinityLabelBackText,
    gridfinityLabelFrontText: shape.gridfinityLabelFrontText,
    gridfinityLabelLeftText: shape.gridfinityLabelLeftText,
    gridfinityLabelRightText: shape.gridfinityLabelRightText,
    gridfinityLabelFont: shape.gridfinityLabelFont,
    gridfinityLabelColor: shape.gridfinityLabelColor,
    gridfinityLabelTextSize: shape.gridfinityLabelTextSize,
    gridfinityScoopBack: shape.gridfinityScoopBack,
    gridfinityScoopFront: shape.gridfinityScoopFront,
    gridfinityScoopLeft: shape.gridfinityScoopLeft,
    gridfinityScoopRight: shape.gridfinityScoopRight,
    gridfinityScoopRadius: shape.gridfinityScoopRadius,
    gridfinityFloorHeight: shape.gridfinityFloorHeight,
    gridfinityOpenBack: shape.gridfinityOpenBack,
    gridfinityOpenFront: shape.gridfinityOpenFront,
    gridfinityOpenLeft: shape.gridfinityOpenLeft,
    gridfinityOpenRight: shape.gridfinityOpenRight,
    gridfinityLipChamfer: shape.gridfinityLipChamfer,
    gridfinityLipStoppers: shape.gridfinityLipStoppers,
    gridfinityWallThickness: shape.gridfinityWallThickness,
    gridfinityPaddingBack: shape.gridfinityPaddingBack,
    gridfinityPaddingFront: shape.gridfinityPaddingFront,
    gridfinityPaddingLeft: shape.gridfinityPaddingLeft,
    gridfinityPaddingRight: shape.gridfinityPaddingRight,
    gridfinityOverhangBack: shape.gridfinityOverhangBack,
    gridfinityOverhangFront: shape.gridfinityOverhangFront,
    gridfinityOverhangLeft: shape.gridfinityOverhangLeft,
    gridfinityOverhangRight: shape.gridfinityOverhangRight,
    gridfinityOverhangChamfer: shape.gridfinityOverhangChamfer,
    gridfinityOverhangSolid: shape.gridfinityOverhangSolid,
    gridfinityOverhangLipOnGrid: shape.gridfinityOverhangLipOnGrid,
    gridfinityCornerRadius: shape.gridfinityCornerRadius,
    gridfinityBinCornerRadius: shape.gridfinityBinCornerRadius,
    gridfinityCompartmentsX: shape.gridfinityCompartmentsX,
    gridfinityCompartmentsZ: shape.gridfinityCompartmentsZ,
    gridfinityDividerThickness: shape.gridfinityDividerThickness,
    gridfinityDividerHeight: shape.gridfinityDividerHeight,
    gridfinityDividerPositionsX: shape.gridfinityDividerPositionsX,
    gridfinityDividerPositionsZ: shape.gridfinityDividerPositionsZ,
    gridfinityCompartmentLabels: shape.gridfinityCompartmentLabels,
    gridfinityCompartmentSplits: shape.gridfinityCompartmentSplits,
    gridfinityOpenings: shape.gridfinityOpenings,
    gridfinityOpeningCorner: shape.gridfinityOpeningCorner,
    gridfinityOpeningCornerSize: shape.gridfinityOpeningCornerSize,
    gridfinityOutline: shape.gridfinityOutline,
    knurlPattern: shape.knurlPattern,
    knurlCount: shape.knurlCount,
    knurlDepth: shape.knurlDepth,
    knurlAngle: shape.knurlAngle,
    knurlChamfer: shape.knurlChamfer,
    dovetailNeckWidth: shape.dovetailNeckWidth,
    dovetailClearance: shape.dovetailClearance,
    skadisClearance: shape.skadisClearance,
    skadisFillet: shape.skadisFillet,
    skadisRound: shape.skadisRound,
    skadisHookStyle: shape.skadisHookStyle,
    skadisPart: shape.skadisPart,
    skadisArm: shape.skadisArm,
    skadisArmThickness: shape.skadisArmThickness,
    skadisTip: shape.skadisTip,
    skadisOpening: shape.skadisOpening,
    skadisForkGap: shape.skadisForkGap,
    skadisSnapLock: shape.skadisSnapLock,
    skadisWall: shape.skadisWall,
    skadisFloor: shape.skadisFloor,
    skadisCornerRadius: shape.skadisCornerRadius,
    skadisBoard: shape.skadisBoard,
    skadisScrewHoles: shape.skadisScrewHoles,
    skadisLabel: shape.skadisLabel,
    skadisLabelWidth: shape.skadisLabelWidth,
    skadisLabelHeight: shape.skadisLabelHeight,
    skadisLabelThickness: shape.skadisLabelThickness,
    skadisNotchLeft: shape.skadisNotchLeft,
    skadisNotchFront: shape.skadisNotchFront,
    skadisNotchRight: shape.skadisNotchRight,
    skadisHookEveryRow: shape.skadisHookEveryRow,
    skadisHookMarks: shape.skadisHookMarks,
    skadisHookCount: shape.skadisHookCount,
    skadisNotchWidth: shape.skadisNotchWidth,
    skadisNotchDepth: shape.skadisNotchDepth,
    skadisSlotChamfer: shape.skadisSlotChamfer,
    skadisSplitBed: shape.skadisSplitBed,
    skadisScrewSpacing: shape.skadisScrewSpacing,
    skadisScrewSize: shape.skadisScrewSize,
    skadisPieceScrews: shape.skadisPieceScrews,
    skadisBoardHooks: shape.skadisBoardHooks,
    skadisDividersX: shape.skadisDividersX,
    skadisDividersZ: shape.skadisDividersZ,
    skadisDividerThickness: shape.skadisDividerThickness,
    skadisDividerHeight: shape.skadisDividerHeight,
    skadisDividerInsert: shape.skadisDividerInsert,
    skadisCompartmentWidths: shape.skadisCompartmentWidths,
    skadisOpenEdges: shape.skadisOpenEdges,
    skadisRailSlot: shape.skadisRailSlot,
    skadisBoardPattern: shape.skadisBoardPattern,
    skadisPatternRib: shape.skadisPatternRib,
    loftBottomOutline: shape.loftBottomOutline,
    loftTopOutline: shape.loftTopOutline,
    loftBottomWidth: shape.loftBottomWidth,
    loftBottomDepth: shape.loftBottomDepth,
    loftTopWidth: shape.loftTopWidth,
    loftTopDepth: shape.loftTopDepth,
    loftBottomCorner: shape.loftBottomCorner,
    loftTopCorner: shape.loftTopCorner,
    loftBottomSides: shape.loftBottomSides,
    loftTopSides: shape.loftTopSides,
    loftOffsetX: shape.loftOffsetX,
    loftOffsetZ: shape.loftOffsetZ,
    loftWall: shape.loftWall,
    loftTopWall: shape.loftTopWall,
    loftBottomLip: shape.loftBottomLip,
    loftTopLip: shape.loftTopLip,
    loftTwist: shape.loftTwist,
    loftSmooth: shape.loftSmooth,
    loftSegments: shape.loftSegments,
    slotEndRatio: shape.slotEndRatio,
    coveRadius: shape.coveRadius,
    coveLand: shape.coveLand,
    archPartModel: shape.archPartModel,
    archPartWidth: shape.archPartWidth,
    archPartHeight: shape.archPartHeight,
    archPartRelief: shape.archPartRelief,
    archPartScale: shape.archPartScale,
    archPartPanes: shape.archPartPanes,
    archPartArch: shape.archPartArch,
    archPartOpenPanes: shape.archPartOpenPanes,
    archPartLightHole: shape.archPartLightHole,
    archPartHollow: shape.archPartHollow,
    archPartPotUpright: shape.archPartPotUpright === true ? true : undefined,
    archPartSmokeDia: shape.archPartSmokeDia,
    archPartBarWidth: shape.archPartBarWidth,
    archPartText: shape.archPartText,
    archPartTextBothSides: shape.archPartTextBothSides,
    archPartRoofAngle: shape.archPartRoofAngle,
    archPartWall: shape.archPartWall,
    archPartClearance: shape.archPartClearance,
    archPartBevel: shape.archPartBevel,
    archPartPose: shape.archPartPose,
    archPartCutout: shape.archPartCutout,
    archPartSmoothTexture: shape.archPartSmoothTexture,
    torusTubeRatio: shape.torusTubeRatio,
    torusAngle: shape.torusAngle,
    torusRingAngle: shape.torusRingAngle,
    cylinderAngle: shape.cylinderAngle,
    boxFrame: shape.boxFrame,
    boxFrameX: shape.boxFrameX,
    boxFrameY: shape.boxFrameY,
    boxFrameZ: shape.boxFrameZ,
    boxFrameEven: shape.boxFrameEven,
    boxFrameInnerOwn: shape.boxFrameInnerOwn,
    boxFrameInnerRadius: shape.boxFrameInnerRadius,
    boxFrameInnerEach: shape.boxFrameInnerEach,
    boxFrameInnerTop: shape.boxFrameInnerTop,
    boxFrameInnerFront: shape.boxFrameInnerFront,
    boxFrameInnerSide: shape.boxFrameInnerSide,
    torusHollow: shape.torusHollow,
    torusWall: shape.torusWall,
    loftTiltX: shape.loftTiltX,
    loftTiltZ: shape.loftTiltZ,
    screwHoleShaft: shape.screwHoleShaft,
    screwHoleHeadDepth: shape.screwHoleHeadDepth,
    screwHoleAngle: shape.screwHoleAngle,
    drillPointAngle: shape.drillPointAngle,
    cornerRelief: shape.cornerRelief,
    flareBottom: shape.flareBottom,
    flareTop: shape.flareTop,
    flareChamfer: shape.flareChamfer,
    screwHoleSlot: shape.screwHoleSlot,
    screwHoleRecess: shape.screwHoleRecess,
    screwHoleChamfer: shape.screwHoleChamfer,
    screwHoleBridge: shape.screwHoleBridge,
    portProfile: shape.portProfile,
    portClearance: shape.portClearance,
    cornerFillet: shape.cornerFillet,
    polygonFlat: shape.polygonFlat,
    polygonRoof: shape.polygonRoof,
    cornerFillets: shape.cornerFillets,
    topBottomFillet: shape.topBottomFillet,
    bottomFillet: shape.bottomFillet,
    roundedBoxQuality: shape.roundedBoxQuality,
    bentTubeProfile: shape.bentTubeProfile,
    bentTubeInnerProfile: shape.bentTubeInnerProfile,
    bentTubeSize: shape.bentTubeSize,
    bentTubeProfileWidth: shape.bentTubeProfileWidth,
    bentTubeWall: shape.bentTubeWall,
    bentTubeQuality: shape.bentTubeQuality,
    bentTubeSegments: shape.bentTubeSegments,
    bentTubeLid: shape.bentTubeLid,
    text: shape.text,
    font: shape.font,
    textCurved: shape.textCurved,
    textRadius: shape.textRadius,
    textPath: shape.textPath,
    textSize: shape.textSize,
    textInward: shape.textInward,
    textFlipped: shape.textFlipped,
    textArcTight: shape.textArcTight,
    cylinderWrap: shape.cylinderWrap,
    surfaceTexture: shape.surfaceTexture,
    surfaceTextureLayers: shape.surfaceTextureLayers,
    surfaceTextureMask: shape.surfaceTextureMask,
    keepShapeZone: shape.keepShapeZone,
    surfaceFillOf: shape.surfaceFillOf,
    paint: shape.paint,
    vase: shape.vase,
    pictureFrame: shape.pictureFrame,
    lithophane: shape.lithophane,
    lithophaneStand: shape.lithophaneStand,
    vasePartOf: shape.vasePartOf,
    vaseAssembled: shape.vaseAssembled,
    gridfinityKeyOf: shape.gridfinityKeyOf,
    gridfinityClipOf: shape.gridfinityClipOf,
    gridfinityLabelOf: shape.gridfinityLabelOf,
    gridfinityLabelShelf: shape.gridfinityLabelShelf,
    gridfinityLabelOwnText: shape.gridfinityLabelOwnText,
    importedMesh: shape.importedMesh,
    imagePlate: shape.imagePlate,
    sketchProfile: shape.sketchProfile,
    sketchOperation: shape.sketchOperation,
    sketchRevolve: shape.sketchRevolve,
    groupedShapes: shape.groupedShapes,
    groupedBaseWidth: shape.groupedBaseWidth,
    groupedBaseDepth: shape.groupedBaseDepth,
    groupedBaseHeight: shape.groupedBaseHeight,
    groupOperation: shape.groupOperation,
    locked: shape.locked ?? false,
    hidden: shape.hidden ?? false,
  },
  // A tyre's and a rim's settings (lib/modelWheel.ts), every one of them: apart, because a spread inside the list above
  // makes building it several times slower for every shape.
  isWheelKind(shape.kind) ? Object.fromEntries(WHEEL_KEYS.map((key) => [key, shape[key]])) as WheelFields : null));
}

/**
 * A shape read back from a clipboard. `sceneShape` fills the defaults, but it names only the fields
 * it knows, so on its own it dropped everything else a copy carries: see-through, edge treatments,
 * mirroring, a text's stroke and spacing, the exact CAD body. Within one design the tab kept the
 * copy and nothing showed; pasted into another design all of it was gone (#642). The fields of
 * the copy now go on top of the defaults. Anything without a name, kind and colour is not a shape.
 */
export function clipboardShape(entry: unknown): WorkplaneShape | null {
  if (!entry || typeof entry !== "object") return null;
  const shape = entry as Partial<WorkplaneShape>;
  const { name, kind, color } = shape;
  if (typeof name !== "string" || typeof kind !== "string" || typeof color !== "string") return null;
  // Text from the system clipboard may come from anywhere (LAYERLING/1). A kind the editor does not know, no colour or a
  // size that is no size would sit in the scene and make the design's file unreadable when it is opened again, as the
  // file's check refuses it (Antigravity, round 34). Copies the editor made pass as before.
  if (!KNOWN_SHAPE_KINDS[kind as ShapeKind] || !color.trim()) return null;
  const read = canonicalizeShape({ ...sceneShape({ ...shape, name, kind, color }), ...shape, name, kind, color });
  const sizes = [read.width ?? read.size, read.depth ?? read.size, read.height];
  if (!sizes.every((value) => Number.isFinite(value) && value > 0 && value <= 1e9)) return null;
  if (![read.x, read.z, read.size, read.rotation].every((value) => Number.isFinite(value))) return null;
  return read;
}

/** Every kind of body the editor builds; a Record so the compiler names any kind left out or added. */
const KNOWN_SHAPE_KINDS: Record<ShapeKind, true> = {
  box: true, roundedBox: true, cylinder: true, slot: true, ellipse: true, sphere: true, sketch: true, scribble: true, cone: true, pyramid: true, trapezohedron: true,
  roof: true, text: true, roundRoof: true, halfSphere: true, paraboloid: true, curvedCone: true, shapedCylinder: true, head: true, egg: true, torus: true, tube: true, bentTube: true,
  star: true, heart: true, crescent: true, sector: true, gear: true, hirth: true, pulley: true, bearing: true, patties: true, honeycomb: true, hinge: true,
  knurl: true, dovetail: true, skadis: true, screwBoss: true, snapFit: true, latch: true, rib: true, counterbore: true, countersink: true,
  doubleCountersink: true, finishingWasher: true, turningKnob: true, shelfConnector: true, pipeFitting: true, teardrop: true, keyhole: true, arrow: true, port: true, loft: true, vase: true, thread: true, spring: true,
  gridfinity: true, ring: true, wedge: true, cove: true, profileBar: true, corrugatedSheet: true, gemstone: true, archPart: true, pictureFrame: true, lithophane: true, lithophaneStand: true, windowFrame: true, vesaPlate: true, pipeClamp: true, cagedLadder: true, entryStairs: true, houseRoof: true, marbleTrack: true, gratingPlatform: true, latticeTower: true, panelScale: true, tyre: true, rim: true, brick: true, braille: true,
  polygon: true, icosahedron: true, ruler: true, mesh: true,
};

/**
 * A new Polygon with a flat side in front (Discussion #1787) starts regular too: the hexagon's default footprint
 * with its corners turned by half a side, so length and width change places.
 */
function flatPolygonDefaultDimensions(sides: number | undefined) {
  const count = Math.max(3, Math.round(sides ?? 6));
  const aspect = regularPolygonAspect(count, polygonFlatAngle(count, true));
  const longest = Math.max(aspect.width, aspect.depth);
  return { width: (20 * aspect.width) / longest, depth: (20 * aspect.depth) / longest, height: 20 };
}

function curvedArrowStart(customization: ShapeCustomization) {
  const diameter = customization.width ?? customization.depth ?? DEFAULT_ARROW_DIAMETER;
  return { width: diameter, depth: diameter, height: DEFAULT_ARROW_HEIGHT };
}

export function makeShapeFromAsset(
  asset: ShapeAsset,
  point?: { x: number; z: number; elevation?: number },
  customization: ShapeCustomization = {},
): WorkplaneShape {
  // A flat spring (#1076) starts as a strip on the plate, not in the coil's upright box.
  // A plant pot or a lampshade: the vase with that use, in the size and with the settings the use starts with.
  const vasePurpose = asset.kind === "vase" ? VASE_ASSET_PURPOSES[asset.id] : undefined;
  const vaseStart = vasePurpose ? vasePurposeChoice(normalizeVaseSettings(undefined), vasePurpose, DEFAULT_VASE_SIZE) : null;
  // A Skådis bin, cup or board starts in its own size; its depth is the holder and the hooks behind it, or the board and its bosses.
  const skadisPart = asset.kind === "skadis" ? skadisAssetPart(asset, customization) : undefined;
  const skadisStart = skadisPart && skadisPart !== "hook" ? SKADIS_PART_START[skadisPart] : undefined;
  // Compartment widths given without a number of dividers bring as many as they need (Discussion #3303).
  const skadisDividersAcross = normalizeSkadisDividers(customization.skadisDividersX ?? skadisCompartmentWidthsPatch(normalizeSkadisCompartmentWidths(customization.skadisCompartmentWidths) ?? undefined).skadisDividersX);
  const skadisSnapPegBox = skadisPart === "snapPeg" ? snapPegSize(customization) : null;
  // A hook with a holder (a request names the style; a saved default never does) starts as deep as the holder needs.
  const skadisStyle = skadisPart === "hook" ? normalizeSkadisHookStyle(customization.skadisHookStyle) : "standard";
  const isWasherAsset = asset.kind === "tube" && asset.id === "washer";
  const washerStart = isWasherAsset ? washerTubeFields(DEFAULT_WASHER_SIZE) : null;
  const tubeProfile = (asset.kind === "tube" || asset.kind === "ring") && !isWasherAsset
    ? normalizeBentTubeProfile(customization.bentTubeProfile)
    : undefined;
  const tubeInnerProfile = (asset.kind === "tube" || asset.kind === "ring") && !isWasherAsset
    ? normalizeBentTubeInnerProfile(customization.bentTubeInnerProfile)
    : undefined;
  const defaults = asset.kind === "spring" && customization.springForm === "flat" ? (customization.springPattern === "spiral" ? spiralSpringDimensions(customization) : FLAT_SPRING_DIMENSIONS)
    : asset.kind === "polygon" && customization.polygonFlat ? flatPolygonDefaultDimensions(customization.sides)
    // All sides alike for the side count it starts with, whether saved as default or asked for over MCP.
    : asset.kind === "trapezohedron" ? trapezohedronDefaultDimensions(customization.sides)
    : asset.kind === "gemstone" ? gemstoneDefaultDimensions(normalizeGemCut(customization.gemCut))
    : asset.kind === "pyramid" ? pyramidDefaultDimensions(customization.sides)
      : washerStart ? { width: washerStart.width, depth: washerStart.depth, height: washerStart.height }
        // A hexagonal tube starts at its kind's size across the flats and its kind's height (Antigravity, round 34).
        : tubeProfile === "hexagon" ? hexagonTubeStart(shapeAssetDefaultDimensions(asset.kind))
          : vaseStart?.size ? { width: vaseStart.size.width, depth: vaseStart.size.width, height: vaseStart.size.height }
        : skadisStyle !== "standard" ? { width: DEFAULT_SKADIS_WIDTH, height: DEFAULT_SKADIS_HEIGHT, depth: skadisDepthForPlate(DEFAULT_SKADIS_PLATE, normalizeSkadisClearance(customization.skadisClearance), skadisArmReach({ skadisHookStyle: skadisStyle, skadisArm: customization.skadisArm })) }
        // A board without screw holes has no bosses behind it (skadisSpacer): it is only as deep as the board itself, or
        // as the board and the hooks on its back.
        : skadisStart ? { width: skadisStart.width, height: skadisStart.height, depth: skadisPart === "board" && customization.skadisBoardHooks === true ? skadisBoardHookedDepth({ ...customization, width: skadisStart.width, height: skadisStart.height, skadisPart }) : skadisPart === "board" && customization.skadisScrewHoles === false ? normalizeSkadisBoard(customization.skadisBoard) : skadisPart === "joiner" ? DEFAULT_SKADIS_JOINER_PLATE + normalizeSkadisBoard(customization.skadisBoard) : skadisPart === "edgeJoiner" ? skadisEdgeJoinerDepth(DEFAULT_SKADIS_JOINER_PLATE, customization.skadisBoard, customization.skadisClearance) : skadisPartWithoutHooks(skadisPart) ? skadisStart.holder : skadisDepthForHolder(skadisStart.holder, normalizeSkadisClearance(customization.skadisClearance)) }
        // A latch's box follows its width, grip and spacing: one saved as default starts in the box those give.
        : asset.kind === "latch" ? latchBox({ ...customization, latchPinsFitBox: true })
          // A building part starts as the part of its library entry, at its own size in the scale asked for (Discussion #2855).
          : asset.kind === "archPart" ? archPartNaturalSize({ archPartModel: archPartEntryModel(asset.id), archPartScale: normalizeArchPartScale(customization.archPartScale) })
          // A picture frame starts at the size of a frame with the default settings.
          : asset.kind === "pictureFrame" ? pictureFrameNaturalSize(undefined)
          // A VESA plate starts as large as its pattern asks, 5 mm thick.
          : asset.kind === "vesaPlate" ? { ...vesaDefaultSize(vesaAssetSpacing(asset, customization)), height: DEFAULT_VESA_THICKNESS }
          // A profile bar starts at its type's size; a slotted one is square, or two squares high (Discussion #3039).
          : asset.kind === "profileBar" ? profileBarStartSize(customization)
          // A caged ladder starts as wide and deep as its settings make it.
          : asset.kind === "cagedLadder" ? { ...cagedLadderNaturalSize(customization), height: DEFAULT_CAGED_LADDER_HEIGHT }
          // A house roof starts as high as its pitch makes it over the ground plan asked for.
          : asset.kind === "houseRoof" ? houseRoofStartSize(customization)
          // Entry stairs start as large as their settings make them.
          : asset.kind === "entryStairs" ? entryStairsNaturalSize(customization)
          // A marble track, too.
          : asset.kind === "marbleTrack" ? marbleTrackNaturalSize(customization)
          // So does a grating platform.
          : asset.kind === "gratingPlatform" ? gratingPlatformNaturalSize(customization)
          // And a part of a lattice tower.
          : asset.kind === "latticeTower" ? latticeTowerNaturalSize(customization)
          // And a front-panel scale (Discussion #2731).
          : asset.kind === "panelScale" ? panelScaleResolvedSize(customization, customization.height ?? DEFAULT_PANEL_SCALE_HEIGHT)
          // A tyre and a rim (Discussion #2875) lie flat, as large as their settings make them.
          : isWheelKind(asset.kind) ? wheelNaturalSize(asset.kind, wheelStartFields(asset.kind, customization))
          // A building brick starts as its library entry's part, as large as its studs and plates make it.
          : asset.kind === "brick" ? brickNaturalSize(brickEntrySettings(asset.id, customization))
          // Braille starts at the exact ISO 17049 layout box for its text and settings (with Grade 2 cells populated when liblouis is loaded).
          : asset.kind === "braille" ? brailleNaturalSize(brailleInitialSettings(customization))
          // A pipe clamp with a second pipe or several screws, as saved in the defaults, starts as large as they make it.
          : asset.kind === "pipeClamp" ? pipeClampNaturalSize(customization)
          // A curved arrow is a circle: one size asked for is its diameter.
          : asset.kind === "arrow" && customization.arrowStyle === "curved" ? curvedArrowStart(customization)
          : shapeAssetDefaultDimensions(asset.kind);
  // Ein Gewinde bekommt seinen Platzbedarf aus Durchmesser und Art. Eine
  // eingetragene Breite waere hier nicht nur ueberfluessig, sondern falsch:
  // sie wuerde spaeter als Zug am Anfasser gelesen und den Durchmesser
  // verstellen.
  const threadDefaults = asset.kind === "thread" ? threadSettings({
    threadRole: customization.threadRole,
    threadHead: customization.threadHead,
    threadHand: customization.threadHand,
    threadProfile: customization.threadProfile,
    threadTaper: customization.threadTaper,
    threadDiameter: customization.threadDiameter,
    threadPitch: customization.threadPitch,
    threadClearance: customization.threadClearance,
    threadBoltClearance: customization.threadBoltClearance,
    threadAxialClearance: customization.threadAxialClearance,
    threadStarts: customization.threadStarts,
    threadStartAngle: customization.threadStartAngle,
    threadDepth: customization.threadDepth,
    threadFlankAngle: customization.threadFlankAngle,
    threadQuality: customization.threadQuality,
    threadQualityAuto: customization.threadQuality === undefined,
    // Diese drei fehlten hier: die Bruecke und die Formvorgaben boten sie an,
    // angekommen ist beim Anlegen aber immer nur das Normmass.
    threadHeadHeight: customization.threadHeadHeight,
    threadChamfer: customization.threadChamfer,
    threadChamferBottom: customization.threadChamferBottom,
    threadHeadChamfer: customization.threadHeadChamfer,
    threadHeadDiameter: customization.threadHeadDiameter,
    threadNutSize: customization.threadNutSize,
    threadWingWidth: customization.threadWingWidth,
    threadKnobLobes: customization.threadKnobLobes,
    threadKnobNotch: customization.threadKnobNotch,
    threadDrive: customization.threadDrive,
    threadDriveSize: customization.threadDriveSize,
    threadDriveDepth: customization.threadDriveDepth,
    threadCollarHeight: customization.threadCollarHeight,
    threadCollarDiameter: customization.threadCollarDiameter,
  }) : null;
  const threadFootprint = threadDefaults ? threadNaturalFootprint(threadDefaults) : null;
  // Ein gebogenes Rohr bekommt seinen Rahmen aus Profil und Segmenten. Ein
  // vorgegebenes Mass wuerde es nur verzerren.
  const bentTube = asset.id === channelTeeAsset.id ? normalizedBentTubeFields(channelTeeStart(customization)) : asset.kind === "bentTube" ? normalizedBentTubeFields({
    bentTubeProfile: customization.bentTubeProfile,
    bentTubeInnerProfile: customization.bentTubeInnerProfile,
    bentTubeSize: customization.bentTubeSize,
    bentTubeProfileWidth: customization.bentTubeProfileWidth,
    bentTubeWall: customization.bentTubeWall,
    bentTubeQuality: customization.bentTubeQuality,
    bellEnd: customization.bellEnd,
    bellDepth: customization.bellDepth,
    bellClearance: customization.bellClearance,
    channelDovetail: customization.channelDovetail,
    channelDovetailGap: customization.channelDovetailGap,
    // Not the branch: a branch saved as default is that of the T piece's own entry, and the bent tube starts with a bend.
  }) : null;
  const bentTubeFootprint = bentTube ? bentTubeNaturalDimensions(bentTube) : null;
  // A transition's frame is what its two ends need together (#188).
  const loftMeasures = asset.kind === "loft" ? normalizeLoftMeasures({
    ...DEFAULT_LOFT,
    bottomOutline: customization.loftBottomOutline,
    topOutline: customization.loftTopOutline,
    bottomWidth: customization.loftBottomWidth,
    bottomDepth: customization.loftBottomDepth,
    topWidth: customization.loftTopWidth,
    topDepth: customization.loftTopDepth,
    bottomCorner: customization.loftBottomCorner,
    topCorner: customization.loftTopCorner,
    bottomSides: customization.loftBottomSides,
    topSides: customization.loftTopSides,
    offsetX: customization.loftOffsetX,
    offsetZ: customization.loftOffsetZ,
    wall: customization.loftWall,
    topWall: customization.loftTopWall,
    bottomLip: customization.loftBottomLip,
    topLip: customization.loftTopLip,
    twist: customization.loftTwist,
    smooth: customization.loftSmooth,
    segments: customization.loftSegments,
    tiltX: customization.loftTiltX,
    tiltZ: customization.loftTiltZ,
  }) : null;
  const loftFootprint = loftMeasures ? loftFrameSize(loftMeasures) : null;
  // A Gridfinity bin or baseplate is whole grid units: an asked-for size is rounded to them.
  // A baseplate's padding without an asked-for size is added to the default one, so it keeps its units (#455).
  const gridfinityFootprint = asset.kind === "gridfinity" ? (() => {
    const gridfinityPaddingFields = {
      gridfinityType: customization.gridfinityType,
      gridfinityPaddingBack: customization.gridfinityPaddingBack,
      gridfinityPaddingFront: customization.gridfinityPaddingFront,
      gridfinityPaddingLeft: customization.gridfinityPaddingLeft,
      gridfinityPaddingRight: customization.gridfinityPaddingRight,
      gridfinityOverhangBack: customization.gridfinityOverhangBack,
      gridfinityOverhangFront: customization.gridfinityOverhangFront,
      gridfinityOverhangLeft: customization.gridfinityOverhangLeft,
      gridfinityOverhangRight: customization.gridfinityOverhangRight,
      gridfinityOverhangChamfer: customization.gridfinityOverhangChamfer,
      gridfinityOverhangSolid: customization.gridfinityOverhangSolid,
      gridfinityOverhangLipOnGrid: customization.gridfinityOverhangLipOnGrid,
      gridfinityLabelOutsideBack: customization.gridfinityLabelOutsideBack,
      gridfinityLabelOutsideFront: customization.gridfinityLabelOutsideFront,
      gridfinityLabelOutsideLeft: customization.gridfinityLabelOutsideLeft,
      gridfinityLabelOutsideRight: customization.gridfinityLabelOutsideRight,
      gridfinityLabelWedgeAngle: customization.gridfinityLabelWedgeAngle,
      gridfinityLabelOutsideWidthBack: customization.gridfinityLabelOutsideWidthBack,
      gridfinityLabelOutsideWidthFront: customization.gridfinityLabelOutsideWidthFront,
      gridfinityLabelOutsideWidthLeft: customization.gridfinityLabelOutsideWidthLeft,
      gridfinityLabelOutsideWidthRight: customization.gridfinityLabelOutsideWidthRight,
      gridfinityOpenBack: customization.gridfinityOpenBack,
      gridfinityOpenFront: customization.gridfinityOpenFront,
      gridfinityOpenLeft: customization.gridfinityOpenLeft,
      gridfinityOpenRight: customization.gridfinityOpenRight,
    };
    // An overhung bin's overhang likewise, and a wall label's wedge where its side is not open (gridfinityGrowth).
    const gridfinityPaddingSize = gridfinityGrowth(gridfinityPaddingFields);
    // A new tray (#837) has a tray's size, not the bin's.
    const gridfinityDefaults = normalizeGridfinityType(customization.gridfinityType) === "tray" ? DEFAULT_GRIDFINITY_TRAY_SIZE : defaults;
    return gridfinityFootprintPatch({
      width: customization.width ?? gridfinityDefaults.width + gridfinityPaddingSize.left + gridfinityPaddingSize.right,
      depth: customization.depth ?? gridfinityDefaults.depth + gridfinityPaddingSize.back + gridfinityPaddingSize.front,
      height: customization.height ?? gridfinityDefaults.height,
      gridfinityLip: customization.gridfinityLip,
      gridfinityMagnets: customization.gridfinityMagnets,
      gridfinityMagnetDiameter: customization.gridfinityMagnetDiameter,
      gridfinityMagnetHeight: customization.gridfinityMagnetHeight,
      gridfinityMagnetGap: customization.gridfinityMagnetGap,
      gridfinityMagnetShape: customization.gridfinityMagnetShape,
      gridfinityHalfGrid: customization.gridfinityHalfGrid,
      gridfinityHalfAtEdge: customization.gridfinityHalfAtEdge,
      gridfinityHalfAtEdgeX: customization.gridfinityHalfAtEdgeX,
      gridfinityHalfAtEdgeZ: customization.gridfinityHalfAtEdgeZ,
      gridfinityLargePlate: customization.gridfinityLargePlate,
      gridfinitySwallowtail: customization.gridfinitySwallowtail,
      gridfinityClipNotches: customization.gridfinityClipNotches,
      gridfinityHalfCells: customization.gridfinityHalfCells,
      gridfinityPuzzle: customization.gridfinityPuzzle,
      gridfinityPuzzleFit: customization.gridfinityPuzzleFit,
      ...gridfinityPaddingFields,
    });
  })() : null;
  // New gears get involute teeth (#201); their size follows the module, so other teeth keep module 2.
  const gearType = asset.kind === "gear" ? normalizeGearType(customization.gearType ?? DEFAULT_GEAR_TYPE) : undefined;
  const gearRim = asset.kind === "gear" ? normalizeGearRim(customization.gearRim ?? DEFAULT_GEAR_RIM) : undefined;
  // A ring gear and a rack (#201) have no straight teeth: "simple" counts as involute there.
  const gearProfile = asset.kind === "gear" ? gearToothProfile({ gearType, gearProfile: customization.gearProfile ?? "involute" }) : undefined;
  // Its size follows module 2 and the teeth unless a width (or depth on a round modular gear) was asked for; a new rack keeps a 3 mm bar behind its teeth.
  const gearWidthAsked = asset.kind === "gear" && gearType !== "rack" && gearUsesModule(gearProfile)
    ? (customization.width ?? customization.depth)
    : customization.width;
  const gearSize = asset.kind === "gear" && gearUsesModule(gearProfile) && gearWidthAsked === undefined
    ? gearSizeForModule(DEFAULT_GEAR_MODULE, {
      gearType,
      gearProfile,
      gearRim,
      wormStarts: customization.wormStarts,
      wormDiameterFactor: customization.wormDiameterFactor,
      wormThroated: customization.wormThroated,
      teeth: customization.teeth ?? DEFAULT_GEAR_TEETH,
      width: 0,
      depth: gearType === "rack" ? customization.depth ?? rackToothHeight(DEFAULT_GEAR_MODULE, gearProfile) + DEFAULT_GEAR_RIM : 0,
    })
    : null;
  // A pulley (Discussions #1319 and #2603): the measures set the box; a width or height asked for picks the groove size.
  const pulleyFields = asset.kind === "pulley" ? (() => {
    const isRopeAsset = asset.id === "ropePulley";
    const groove = customization.pulleyGroove !== undefined ? normalizePulleyGroove(customization.pulleyGroove) : isRopeAsset ? "round" : "gt2";
    const bearing = normalizePulleyBearing(customization.pulleyBearing);
    const bearingCount = normalizePulleyBearingCount(customization.pulleyBearingCount);
    const ropeDiameter = customization.pulleyRopeDiameter ?? DEFAULT_PULLEY_ROPE_DIAMETER;
    const fields = {
      pulleyGroove: groove === "gt2" ? undefined : groove,
      teeth: normalizePulleyTeeth(customization.teeth, groove),
      centerHoleSize: customization.centerHoleSize ?? DEFAULT_PULLEY_BORE,
      pulleyDiameter: !isToothedPulleyGroove(groove) ? (customization.pulleyDiameter ?? DEFAULT_PULLEY_DIAMETER) : customization.pulleyDiameter,
      pulleyGrooveAngle: groove === "v" ? (customization.pulleyGrooveAngle ?? DEFAULT_PULLEY_GROOVE_ANGLE) : customization.pulleyGrooveAngle,
      pulleyGrooveDepth: groove === "v" ? (customization.pulleyGrooveDepth ?? DEFAULT_PULLEY_GROOVE_DEPTH) : customization.pulleyGrooveDepth,
      pulleyGrooveWidth: groove === "v" ? (customization.pulleyGrooveWidth ?? DEFAULT_PULLEY_GROOVE_WIDTH) : customization.pulleyGrooveWidth,
      pulleyRopeDiameter: groove === "round" ? ropeDiameter : customization.pulleyRopeDiameter,
      pulleyThrustRing: customization.pulleyThrustRing ? true : undefined,
      pulleyThrustRingHeight: customization.pulleyThrustRing ? (customization.pulleyThrustRingHeight ?? DEFAULT_PULLEY_THRUST_RING_HEIGHT) : customization.pulleyThrustRingHeight,
      pulleyThrustRingDiameter: customization.pulleyThrustRingDiameter,
      pulleyBearing: bearing === "none" ? undefined : bearing,
      pulleyBearingCount: bearing !== "none" && bearingCount === 2 ? (2 as const) : undefined,
      pulleyBeltWidth: customization.pulleyBeltWidth ?? DEFAULT_PULLEY_BELT_WIDTH,
      pulleyFlange: customization.pulleyFlange ?? (isRopeAsset ? 1.5 : DEFAULT_PULLEY_FLANGE),
      pulleyFlangeRise: customization.pulleyFlangeRise ?? (groove === "round" ? defaultRoundFlangeRise(ropeDiameter) : DEFAULT_PULLEY_FLANGE_RISE),
      pulleyHubHeight: customization.pulleyHubHeight ?? (isRopeAsset ? 0 : DEFAULT_PULLEY_HUB_HEIGHT),
      pulleyHubDiameter: customization.pulleyHubDiameter ?? DEFAULT_PULLEY_HUB_DIAMETER,
      pulleyV2: true as const,
    };
    const acrossAsked = customization.width ?? customization.depth;
    const widthAsked = isToothedPulleyGroove(groove) ? (customization.teeth === undefined ? acrossAsked : undefined) : (customization.pulleyDiameter === undefined ? acrossAsked : undefined);
    const heightAsked = isToothedPulleyGroove(groove)
      ? (customization.pulleyBeltWidth === undefined ? customization.height : undefined)
      : groove === "v"
        ? (customization.pulleyGrooveWidth === undefined ? customization.height : undefined)
        : (customization.pulleyRopeDiameter === undefined ? customization.height : undefined);
    const sized = { ...fields, ...pulleyFromSize(fields, { width: widthAsked, height: heightAsked }) };
    return { ...sized, ...pulleyFootprint(sized) };
  })() : null;
  // A print-in-place bearing (Discussion #2894): outer diameter and axial width set its box.
  const bearingFields = asset.kind === "bearing" ? (() => {
    const resolved = bearingMeasures({
      bearingBore: customization.bearingBore,
      bearingOuterDiameter: customization.bearingOuterDiameter ?? customization.width ?? customization.depth,
      bearingWidth: customization.bearingWidth ?? customization.height,
      bearingClearance: customization.bearingClearance,
      bearingRidgeDepth: customization.bearingRidgeDepth,
    });
    return {
      bearingBore: resolved.bore,
      bearingOuterDiameter: resolved.outerDiameter,
      bearingWidth: resolved.width,
      bearingClearance: resolved.clearance,
      bearingRidgeDepth: resolved.ridgeDepth,
      width: resolved.outerDiameter,
      depth: resolved.outerDiameter,
      height: resolved.width,
    };
  })() : null;
  // An egg (Discussion #3018): its own width and height set its box. A width or height alone (MCP, scripts) is the egg's.
  const eggPatch = asset.kind === "egg" ? (() => {
    const fields = eggSettings({ ...customization, eggWidth: customization.eggWidth ?? customization.width ?? customization.depth, eggHeight: customization.eggHeight ?? customization.height });
    return { ...fields, ...eggFootprint(fields) };
  })() : null;
  // A cone's width is its bottom circle's diameter (2 * baseRadius), or its top's when it stands on its tip.
  // An explicit positive baseRadius keeps baseRadius === width / 2 (matching the settings panel), and keeps the
  // cone round unless a distinct depth was asked for an oval base.
  const coneBase = asset.kind === "cone" ? customization.baseRadius : undefined;
  const coneDiameter = coneBase === undefined ? undefined : coneBase > 0 ? coneBase * 2 : (customization.topRadius ?? 0) > 0 ? (customization.topRadius as number) * 2 : undefined;
  const coneExplicitBase = coneBase !== undefined && coneBase > 0 ? coneBase * 2 : undefined;
  const coneRoundCustom = coneExplicitBase !== undefined && (customization.depth === undefined || (customization.width !== undefined && Math.abs(customization.width - customization.depth) < 1e-6));
  const turningKnobStart = asset.kind === "turningKnob" ? (() => {
    const grip = normalizeTurningKnobGrip(customization.turningKnobGrip);
    const isRoundGrip = grip === "star" || grip === "fluted";
    return turningKnobPlan({
      ...customization,
      ...(isRoundGrip
        ? {
          turningKnobDiameter: customization.turningKnobDiameter ?? customization.width ?? customization.depth,
        }
        : {
          turningKnobLength: customization.turningKnobLength ?? customization.width,
          turningKnobHubDiameter: customization.turningKnobHubDiameter ?? customization.depth,
        }),
    });
  })() : null;
  const shelfConnectorStart = asset.kind === "shelfConnector" ? (() => {
    const hasPerArm =
      customization.shelfConnectorPerArm === true
      || customization.shelfConnectorBoardRight !== undefined
      || customization.shelfConnectorBoardLeft !== undefined
      || customization.shelfConnectorBoardFront !== undefined
      || customization.shelfConnectorBoardBack !== undefined
      || customization.shelfConnectorBoardBottom !== undefined
      || customization.shelfConnectorBoardSide !== undefined;
    const baseFields = {
      ...customization,
      ...(hasPerArm ? { shelfConnectorPerArm: customization.shelfConnectorPerArm ?? true } : {}),
    };
    const basePlan = shelfConnectorPlan(baseFields);
    // If width/depth/height were supplied without explicit armLength/gripDepth (e.g. MCP create), honour them.
    let armLength = customization.shelfConnectorArmLength;
    let gripDepth = customization.shelfConnectorGripDepth;
    if (basePlan.type === "corner3d") {
      if (armLength === undefined) {
        const boxReq: Partial<WorkplaneShape> = {};
        if (typeof customization.width === "number" && Number.isFinite(customization.width) && Math.abs(customization.width - basePlan.width) > 1e-4) boxReq.width = customization.width;
        if (typeof customization.depth === "number" && Number.isFinite(customization.depth) && Math.abs(customization.depth - basePlan.depth) > 1e-4) boxReq.depth = customization.depth;
        if (typeof customization.height === "number" && Number.isFinite(customization.height) && Math.abs(customization.height - basePlan.totalHeight) > 1e-4) boxReq.height = customization.height;
        if (boxReq.width !== undefined || boxReq.depth !== undefined || boxReq.height !== undefined) {
          armLength = shelfConnectorSizedPatch({ kind: "shelfConnector", ...baseFields } as WorkplaneShape, boxReq).shelfConnectorArmLength;
        }
      }
    } else {
      if (armLength === undefined) {
        const xArms = basePlan.type === "corner" ? 1 : 2;
        const zArms = basePlan.type === "straight" ? 0 : basePlan.type === "cross" ? 2 : 1;
        if (typeof customization.width === "number" && Number.isFinite(customization.width) && Math.abs(customization.width - basePlan.width) > 1e-4) {
          armLength = (customization.width - basePlan.nodeSpanX) / xArms;
        } else if (zArms > 0 && typeof customization.depth === "number" && Number.isFinite(customization.depth) && Math.abs(customization.depth - basePlan.depth) > 1e-4) {
          armLength = (customization.depth - basePlan.nodeSpanZ) / zArms;
        }
      }
      if (gripDepth === undefined && typeof customization.height === "number" && Number.isFinite(customization.height) && Math.abs(customization.height - basePlan.totalHeight) > 1e-4) {
        gripDepth = customization.height - basePlan.base;
      }
    }
    return shelfConnectorPlan({
      ...baseFields,
      ...(armLength !== undefined ? { shelfConnectorArmLength: armLength } : {}),
      ...(gripDepth !== undefined ? { shelfConnectorGripDepth: gripDepth } : {}),
    });
  })() : null;
  const pipeFittingStart = asset.kind === "pipeFitting" ? (() => {
    const basePlan = pipeFittingPlan(customization);
    const boxReq: Partial<WorkplaneShape> = {};
    // On an elbow, pipeFittingSizedPatch leaves alone the ends and the bend that are given.
    const elbow = basePlan.type === "elbow";
    const doubleElbow = basePlan.type === "doubleElbow";
    const hasEndD = pipeFittingHasEndD(basePlan.type);
    const allowWidth = basePlan.type !== "coupler" && (
      elbow
      || (doubleElbow && (customization.pipeFittingEndBLength === undefined || customization.pipeFittingEndCLength === undefined))
      || (hasEndD && (customization.pipeFittingEndCLength === undefined || customization.pipeFittingEndDLength === undefined))
      || (!doubleElbow && !hasEndD && customization.pipeFittingEndCLength === undefined)
    );
    const allowHeight = elbow
      || (doubleElbow && customization.pipeFittingEndALength === undefined)
      || (!doubleElbow && customization.pipeFittingEndALength === undefined && customization.pipeFittingEndBLength === undefined);
    if (allowWidth && typeof customization.width === "number" && Number.isFinite(customization.width) && Math.abs(customization.width - basePlan.width) > 1e-4) {
      boxReq.width = customization.width;
    }
    if (allowHeight && typeof customization.height === "number" && Number.isFinite(customization.height) && Math.abs(customization.height - basePlan.height) > 1e-4) {
      boxReq.height = customization.height;
    }
    if (boxReq.width !== undefined || boxReq.height !== undefined) {
      const sized = pipeFittingSizedPatch({ kind: "pipeFitting", ...customization } as WorkplaneShape, boxReq, customization);
      return pipeFittingPlan({ ...customization, ...sized });
    }
    return basePlan;
  })() : null;
  const naturalWidth = washerStart?.width ?? skadisSnapPegBox?.width ?? bearingFields?.width ?? eggPatch?.width ?? turningKnobStart?.width ?? shelfConnectorStart?.width ?? pipeFittingStart?.width ?? pulleyFields?.width ?? gearSize?.width ?? gridfinityFootprint?.width ?? loftFootprint?.width ?? bentTubeFootprint?.width ?? threadFootprint?.width ?? coneExplicitBase ?? (asset.kind === "gear" ? gearWidthAsked : customization.width) ?? coneDiameter ?? defaults.width;
  // A rib on its foot (Discussion #1307) keeps its own thickness, a new one's four lines; its box is the foot's width,
  // three times the rib unless a depth was asked for.
  const ribOnFoot = asset.kind === "rib" && customization.ribFoot === true;
  const ribThickness = ribOnFoot ? customization.ribThickness ?? DEFAULT_RIB_THICKNESS : undefined;
  const ribFootDepth = ribThickness !== undefined && customization.depth === undefined ? ribFootWidthFor(ribThickness) : undefined;
  // A pre-GP4-09 saved default for "pins" stored the clip-inclusive box alongside latchPart: "pins"; drop those legacy
  // dimensions so new pins (latchPinsFitBox: true) are not stretched into the clip's room.
  const legacyLatchPinsBox = asset.kind === "latch" && customization.latchPart === "pins" && (customization.depth !== undefined || customization.height !== undefined)
    ? latchBox({ ...customization, latchPinsFitBox: false })
    : null;
  const customDepth = legacyLatchPinsBox && customization.depth !== undefined && Math.abs(customization.depth - legacyLatchPinsBox.depth) < 1e-3 ? undefined : customization.depth;
  const customHeight = legacyLatchPinsBox && customization.height !== undefined && Math.abs(customization.height - legacyLatchPinsBox.height) < 1e-3 ? undefined : customization.height;
  // A cylinder is always circular - depth follows width here too, so it never
  // snaps between insert and first render (canonicalizeShape enforces this
  // again afterwards as the actual safety net).
  const rawDepth = asset.kind === "cylinder" ? naturalWidth : washerStart?.depth ?? skadisSnapPegBox?.depth ?? bearingFields?.depth ?? eggPatch?.depth ?? turningKnobStart?.depth ?? shelfConnectorStart?.depth ?? pipeFittingStart?.depth ?? pulleyFields?.depth ?? gearSize?.depth ?? gridfinityFootprint?.depth ?? loftFootprint?.depth ?? bentTubeFootprint?.depth ?? threadFootprint?.depth ?? ribFootDepth ?? (coneRoundCustom ? coneExplicitBase : undefined) ?? customDepth ?? coneDiameter ?? defaults.depth;
  const rawHeight = washerStart?.height ?? skadisSnapPegBox?.height ?? bearingFields?.height ?? eggPatch?.height ?? turningKnobStart?.totalHeight ?? shelfConnectorStart?.totalHeight ?? pipeFittingStart?.height ?? pulleyFields?.height ?? gridfinityFootprint?.height ?? bentTubeFootprint?.height ?? customHeight ?? (threadDefaults ? threadNaturalHeight(threadDefaults) : defaults.height);
  // On an oval foot the box is the ellipse's: the new rib is as long as without, the box longer by what reaches past
  // its ends, unless a width was asked for, which is the box's as a depth asked for is the foot's width.
  const ribFootShape = asset.kind === "rib" && (customization.ribFootShape === "square" || customization.ribFootShape === "oval") ? customization.ribFootShape : undefined;
  const rawWidth = ribOnFoot && ribFootShape === "oval" && customization.width === undefined
    ? ribBoxWidth({ width: naturalWidth, depth: rawDepth, height: rawHeight, ribFoot: true, ribThickness, ribFootThickness: customization.ribFootThickness, ribFootShape }, naturalWidth)
    : naturalWidth;
  // A Nordic Hook, Box or Cup created with its snap lock starts no smaller than the tongue needs (Discussion #2921).
  const skadisLockBox = skadisPart && skadisTakesSnapLock(skadisPart) && customization.skadisSnapLock === true
    ? skadisSnapLockBox({
      width: rawWidth,
      height: rawHeight,
      depth: rawDepth,
      skadisClearance: customization.skadisClearance,
      skadisFillet: customization.skadisFillet,
      skadisHookStyle: skadisStyle !== "standard" ? skadisStyle : undefined,
      skadisArm: customization.skadisArm,
      skadisPart,
      skadisWall: customization.skadisWall,
      skadisCornerRadius: customization.skadisCornerRadius,
      skadisLabel: customization.skadisLabel,
      skadisLabelWidth: customization.skadisLabelWidth,
      skadisLabelHeight: customization.skadisLabelHeight,
      skadisLabelThickness: customization.skadisLabelThickness,
      skadisSnapLock: true,
    })
    : null;
  const width = skadisLockBox ? Math.max(rawWidth, skadisLockBox.width) : rawWidth;
  const depth = skadisLockBox ? Math.max(rawDepth, skadisLockBox.depth) : rawDepth;
  const height = skadisLockBox ? Math.max(rawHeight, skadisLockBox.height) : rawHeight;
  const size = Math.max(width, depth);
  const hirthTeeth = asset.kind === "hirth" ? normalizeHirthTeeth(customization.teeth) : undefined;
  const gearTeeth = asset.kind === "gear" ? normalizeGearTeeth(customization.teeth ?? DEFAULT_GEAR_TEETH) : pulleyFields?.teeth ?? hirthTeeth;
  const gearToothSize = asset.kind === "gear"
    ? normalizeGearToothSize(customization.toothSize ?? DEFAULT_GEAR_TOOTH_SIZE, width, depth)
    : asset.kind === "hirth" ? normalizeHirthToothHeight(customization.toothSize, width, depth, height, hirthTeeth) : undefined;
  const threadDiameter = asset.kind === "thread" ? normalizeThreadDiameter(customization.threadDiameter ?? DEFAULT_THREAD_DIAMETER) : undefined;

  // In parts, and no object spread into another: see setFieldsOnly.
  const made = setFieldsOnly({
    id: createLocalId(asset.id),
    name: asset.name,
    kind: asset.kind,
    color: shapeAssetColor(asset, customization),
    // A saved default can make another type of a brick than the entry's: a hole goes by the type that comes out.
    hole: asset.kind === "brick" ? brickIsCutter(brickEntrySettings(asset.id, customization).brickType) || undefined : asset.hole,
    x: point?.x ?? 0,
    z: point?.z ?? 0,
    elevation: point?.elevation ?? 0,
    size,
    width,
    depth,
    height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    radius: asset.kind === "box" ? 0 : undefined,
    text: asset.kind === "text" ? customization.text ?? "TEXT" : undefined,
    font: asset.kind === "text" ? availableTextFont(customization.font) ?? "Sans" : undefined,
    // Curved text brings its circle along; the caller lays out the box with
    // curvedTextPatch once the shape exists.
    textCurved: asset.kind === "text" ? customization.textCurved : undefined,
    textRadius: asset.kind === "text" ? customization.textRadius : undefined,
    textSize: asset.kind === "text" ? customization.textSize : undefined,
    textInward: asset.kind === "text" ? customization.textInward : undefined,
    textFlipped: asset.kind === "text" ? customization.textFlipped : undefined,
    // New texts are kerned (#1297); a text saved without the field keeps its spacing.
    textKerning: asset.kind === "text" ? customization.textKerning ?? true : undefined,
    // Spacing, letter width, column, full circle, stretch and letter edge saved as the defaults (Antigravity round 37).
    textSpacing: asset.kind === "text" ? customization.textSpacing : undefined,
    textLetterWidth: asset.kind === "text" ? customization.textLetterWidth : undefined,
    textVertical: asset.kind === "text" && customization.textVertical ? true : undefined,
    textFullCircle: asset.kind === "text" && customization.textFullCircle ? true : undefined,
    textStretch: asset.kind === "text" && customization.textStretch ? true : undefined,
    textEdge: asset.kind === "text" && customization.textEdge ? { ...customization.textEdge } : undefined,
    steps: asset.kind === "box" ? 10 : asset.kind === "sphere" ? customization.steps ?? 24 : asset.kind === "halfSphere" || asset.kind === "paraboloid" ? customization.steps ?? 32 : asset.kind === "torus" ? customization.steps : undefined,
    torusTubeRatio: asset.kind === "torus" ? customization.torusTubeRatio ?? torusTubeRatio({ width, depth, height }) : undefined,
    // A whole, solid tube unless part of a tube or a hollow one was saved as the default.
    torusAngle: asset.kind === "torus" && customization.torusAngle !== undefined && customization.torusAngle < MAX_TORUS_ANGLE ? normalizeTorusAngle(customization.torusAngle) : undefined,
    torusRingAngle: asset.kind === "torus" && customization.torusRingAngle !== undefined && customization.torusRingAngle < MAX_TORUS_ANGLE ? normalizeTorusAngle(customization.torusRingAngle) : undefined,
    // A whole cylinder and a solid box unless a slice or a frame was saved as the default.
    cylinderAngle: asset.kind === "cylinder" && customization.cylinderAngle !== undefined && customization.cylinderAngle < 360 ? Math.max(1, customization.cylinderAngle) : undefined,
    boxFrame: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame ? true : undefined,
    boxFrameX: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame ? customization.boxFrameX : undefined,
    boxFrameY: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame ? customization.boxFrameY : undefined,
    boxFrameZ: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame ? customization.boxFrameZ : undefined,
    boxFrameEven: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame ? customization.boxFrameEven : undefined,
    boxFrameInnerOwn: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame && customization.boxFrameInnerOwn ? true : undefined,
    boxFrameInnerRadius: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame && customization.boxFrameInnerOwn ? customization.boxFrameInnerRadius : undefined,
    boxFrameInnerEach: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame && customization.boxFrameInnerOwn && customization.boxFrameInnerEach ? true : undefined,
    boxFrameInnerTop: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame && customization.boxFrameInnerOwn && customization.boxFrameInnerEach ? customization.boxFrameInnerTop : undefined,
    boxFrameInnerFront: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame && customization.boxFrameInnerOwn && customization.boxFrameInnerEach ? customization.boxFrameInnerFront : undefined,
    boxFrameInnerSide: (asset.kind === "box" || asset.kind === "roundedBox") && customization.boxFrame && customization.boxFrameInnerOwn && customization.boxFrameInnerEach ? customization.boxFrameInnerSide : undefined,
    torusHollow: asset.kind === "torus" && customization.torusHollow ? true : undefined,
    torusWall: asset.kind === "torus" && (customization.torusWall ?? 0) > 0 ? customization.torusWall : undefined,
    // A tube saved as default with its bore cutting through what it stands in starts that way.
    tubeBoreHole: (asset.kind === "tube" || asset.kind === "ring" || asset.kind === "bentTube" || skadisPart === "tClipSeat") && customization.tubeBoreHole ? true : undefined,
    bellEnd: (asset.kind === "tube" || asset.kind === "ring") && !isWasherAsset && normalizeBellEnd(customization.bellEnd) !== "none" ? normalizeBellEnd(customization.bellEnd) : undefined,
    bellDepth: (asset.kind === "tube" || asset.kind === "ring") && !isWasherAsset && normalizeBellEnd(customization.bellEnd) !== "none" ? customization.bellDepth : undefined,
    bellClearance: (asset.kind === "tube" || asset.kind === "ring") && !isWasherAsset && normalizeBellEnd(customization.bellEnd) !== "none" ? customization.bellClearance : undefined,
    washer: (asset.kind === "tube" || asset.kind === "ring") && (isWasherAsset || customization.washer === true) ? true : undefined,
    // Saved as default: a capsule's smaller end (two equal ends are no setting), a cove's edge thickness and radius.
    slotEndRatio: asset.kind === "slot" && customization.slotEndRatio !== undefined && normalizeSlotEndRatio(customization.slotEndRatio) < 1 ? normalizeSlotEndRatio(customization.slotEndRatio) : undefined,
    archPartModel: asset.kind === "archPart" ? archPartEntryModel(asset.id) : undefined,
    archPartPotUpright: asset.kind === "archPart" ? true : undefined,
    archPartScale: asset.kind === "archPart" ? normalizeArchPartScale(customization.archPartScale) : undefined,
    pictureFrame: asset.kind === "pictureFrame" ? normalizePictureFrameSettings(undefined) : undefined,
    lithophane: asset.kind === "lithophane" ? normalizeLithophaneSettings(undefined) : undefined,
    lithophaneStand: asset.kind === "lithophaneStand" ? normalizeLithophaneStandSettings(undefined) : undefined,
    coveLand: asset.kind === "cove" ? normalizeCoveLand(width, height, customization.coveLand) : undefined,
    coveRadius: asset.kind === "cove" ? normalizeCoveRadius(width, height, customization.coveRadius, normalizeCoveLand(width, height, customization.coveLand) ?? 0) : undefined,
    sides: asset.kind === "cylinder" || asset.kind === "ellipse" || asset.kind === "slot" || asset.kind === "cone" || asset.kind === "curvedCone" || asset.kind === "head" || asset.kind === "tube" || asset.kind === "ring" || asset.kind === "counterbore" || asset.kind === "countersink" || asset.kind === "doubleCountersink" || asset.kind === "finishingWasher" || asset.kind === "teardrop" || asset.kind === "keyhole" || asset.kind === "torus" ? customization.sides : asset.kind === "egg" ? normalizeEggSides(customization.sides) : asset.kind === "sector" ? normalizeSectorSides(customization.sides) : asset.kind === "roundRoof" ? customization.sides ?? 64 : asset.kind === "pyramid" ? customization.sides ?? 4 : asset.kind === "trapezohedron" ? normalizeTrapezohedronSides(customization.sides) : asset.kind === "polygon" ? customization.sides ?? 6 : undefined,
    bevel: asset.kind === "cylinder" || asset.kind === "ellipse" || asset.kind === "slot" ? 0 : asset.kind === "tube" || asset.kind === "ring" ? (washerStart ? washerStart.bevel : customization.bevel ?? 4) : asset.kind === "text" ? customization.bevel : undefined,
    segments: asset.kind === "cylinder" || asset.kind === "ellipse" || asset.kind === "slot" ? 1 : asset.kind === "text" ? customization.segments : undefined,
    topRadius: asset.kind === "cone" ? customization.topRadius ?? 0 : undefined,
    baseRadius: asset.kind === "cone" ? customization.baseRadius ?? width / 2 : undefined,
    curvedConeTop: asset.kind === "curvedCone" ? normalizeCurvedConeTop(customization.curvedConeTop) : undefined,
    curvedConeBend: asset.kind === "curvedCone" ? normalizeCurvedConeBend(customization.curvedConeBend) : undefined,
    trapezohedronTopFlat: asset.kind === "trapezohedron" && customization.trapezohedronTopFlat !== undefined ? normalizeTrapezohedronFlat(customization.trapezohedronTopFlat) : undefined,
    trapezohedronBottomFlat: asset.kind === "trapezohedron" && customization.trapezohedronBottomFlat !== undefined ? normalizeTrapezohedronFlat(customization.trapezohedronBottomFlat) : undefined,
    shapedTop: asset.kind === "shapedCylinder" ? normalizeShapedBulge(customization.shapedTop ?? SHAPED_CYLINDER_DEFAULTS.shapedTop) : undefined,
    shapedBottom: asset.kind === "shapedCylinder" ? normalizeShapedBulge(customization.shapedBottom) : undefined,
    shapedBottomMode: asset.kind === "shapedCylinder" ? normalizeShapedBottomMode(customization.shapedBottomMode) : undefined,
    shapedTopRim: asset.kind === "shapedCylinder" ? normalizeShapedRim(customization.shapedTopRim ?? SHAPED_CYLINDER_DEFAULTS.shapedTopRim) : undefined,
    shapedBottomRim: asset.kind === "shapedCylinder" ? normalizeShapedRim(customization.shapedBottomRim ?? SHAPED_CYLINDER_DEFAULTS.shapedBottomRim) : undefined,
    shapedWall: asset.kind === "shapedCylinder" ? normalizeShapedWall(customization.shapedWall) ?? 0 : undefined,
    shapedSide: asset.kind === "shapedCylinder" ? normalizeShapedSide(customization.shapedSide) : undefined,
    shapedWidest: asset.kind === "shapedCylinder" ? normalizeShapedWidest(customization.shapedWidest) : undefined,
    shapedFullness: asset.kind === "shapedCylinder" ? normalizeShapedFullness(customization.shapedFullness) : undefined,
  },
  turningKnobStart ? {
    turningKnobGrip: turningKnobStart.grip,
    turningKnobDiameter: turningKnobStart.diameter,
    turningKnobLobes: turningKnobStart.lobes,
    turningKnobNotchDepth: turningKnobStart.notchDepth,
    turningKnobTipRadius: turningKnobStart.tipRadius,
    turningKnobLength: turningKnobStart.length,
    turningKnobHubDiameter: turningKnobStart.hubDiameter,
    turningKnobArmWidth: turningKnobStart.armWidth,
    turningKnobArmTipWidth: turningKnobStart.armTipWidth,
    turningKnobFlutes: turningKnobStart.flutes,
    turningKnobFluteDepth: turningKnobStart.fluteDepth,
    turningKnobCollarHeight: turningKnobStart.collarHeight,
    turningKnobCollarDiameter: turningKnobStart.collarDiameter,
    turningKnobChamfer: turningKnobStart.chamfer,
    turningKnobCenter: turningKnobStart.center,
    turningKnobHexSize: turningKnobStart.hexSize,
    turningKnobHexAcrossFlats: turningKnobStart.hexSize === "custom" ? turningKnobStart.hexAcrossFlats : undefined,
    turningKnobHexHoleDiameter: turningKnobStart.hexSize === "custom" ? turningKnobStart.hexHoleDiameter : undefined,
    turningKnobPocketDepth: turningKnobStart.pocketDepth,
    turningKnobPocketSide: turningKnobStart.pocketSide,
    turningKnobPocketRoom: turningKnobStart.pocketRoom,
    turningKnobInsertSize: turningKnobStart.insertSize,
    turningKnobInsertDiameter: turningKnobStart.insertSize === "custom" ? turningKnobStart.insertDiameter : undefined,
    turningKnobInsertLength: turningKnobStart.insertSize === "custom" ? turningKnobStart.insertLength : undefined,
    turningKnobHoleDepth: turningKnobStart.holeDepth,
  } : null,
  shelfConnectorStart ? {
    shelfConnectorType: shelfConnectorStart.type,
    shelfConnectorBoardThickness: shelfConnectorStart.boardThickness,
    shelfConnectorPerArm: shelfConnectorStart.perArm,
    shelfConnectorBoardRight: shelfConnectorStart.perArm ? shelfConnectorStart.armBoards.right : undefined,
    shelfConnectorBoardLeft: shelfConnectorStart.perArm ? shelfConnectorStart.armBoards.left : undefined,
    shelfConnectorBoardFront: shelfConnectorStart.perArm ? shelfConnectorStart.armBoards.front : undefined,
    shelfConnectorBoardBack: shelfConnectorStart.perArm ? shelfConnectorStart.armBoards.back : undefined,
    shelfConnectorBoardBottom: shelfConnectorStart.perArm ? shelfConnectorStart.armBoards.bottom : undefined,
    shelfConnectorBoardSide: shelfConnectorStart.perArm ? shelfConnectorStart.armBoards.side : undefined,
    shelfConnectorAlign: shelfConnectorStart.hasUnequalOpposite ? shelfConnectorStart.align : undefined,
    shelfConnectorClearance: shelfConnectorStart.clearance,
    shelfConnectorArmLength: shelfConnectorStart.armLength,
    shelfConnectorGripDepth: shelfConnectorStart.gripDepth,
    shelfConnectorWall: shelfConnectorStart.wall,
    shelfConnectorBase: shelfConnectorStart.base,
    shelfConnectorBrace: shelfConnectorStart.type !== "straight" ? shelfConnectorStart.brace : undefined,
    shelfConnectorBraceSize: shelfConnectorStart.type !== "straight" && shelfConnectorStart.brace !== "none" ? shelfConnectorStart.braceSize : undefined,
    shelfConnectorBaseScrews: shelfConnectorStart.baseScrewsEnabled,
    shelfConnectorSideScrews: shelfConnectorStart.sideScrewsEnabled,
    shelfConnectorCountersinkInside: shelfConnectorStart.countersinkInside,
    shelfConnectorScrewHole: shelfConnectorStart.screwHole,
    shelfConnectorScrewHead: shelfConnectorStart.screwHead,
    shelfConnectorStandOnCorner: shelfConnectorStart.type === "corner3d" ? shelfConnectorStart.standOnCorner : undefined,
  } : null,
  pipeFittingStart ? {
    pipeFittingType: pipeFittingStart.type,
    pipeFittingCurvedBranch: pipeFittingSupportsCurvedBranch(pipeFittingStart.type) && pipeFittingStart.curvedBranch ? true : undefined,
    pipeFittingAngle: pipeFittingHasAngle(pipeFittingStart.type) ? pipeFittingStart.angle : undefined,
    // Unset, it follows the pipe; a U-bend made to a width has it from there.
    pipeFittingBendRadius: pipeFittingHasBendRadius(pipeFittingStart.type, pipeFittingStart.curvedBranch) && (customization.pipeFittingBendRadius !== undefined || pipeFittingStart.bendRadius !== pipeFittingPlan(customization).bendRadius) ? pipeFittingStart.bendRadius : undefined,
    pipeFittingMiddleLength: pipeFittingStart.type === "coupler" ? pipeFittingStart.middleLength : undefined,
    pipeFittingWall: pipeFittingStart.wall,
    pipeFittingClearance: pipeFittingStart.clearance,
    pipeFittingEndAConnection: pipeFittingStart.ends.a.connection,
    pipeFittingEndADiameter: pipeFittingStart.ends.a.diameter,
    pipeFittingEndALength: pipeFittingStart.ends.a.length,
    ...elbowCentreFields(pipeFittingStart),
    pipeFittingEndBConnection: pipeFittingStart.ends.b.connection,
    pipeFittingEndBDiameter: pipeFittingStart.ends.b.diameter,
    pipeFittingEndBLength: pipeFittingStart.ends.b.length,
    pipeFittingEndCConnection: pipeFittingHasEndC(pipeFittingStart.type) ? pipeFittingStart.ends.c.connection : undefined,
    pipeFittingEndCDiameter: pipeFittingHasEndC(pipeFittingStart.type) ? pipeFittingStart.ends.c.diameter : undefined,
    pipeFittingEndCLength: pipeFittingHasEndC(pipeFittingStart.type) ? pipeFittingStart.ends.c.length : undefined,
    pipeFittingEndDConnection: pipeFittingHasEndD(pipeFittingStart.type) ? pipeFittingStart.ends.d.connection : undefined,
    pipeFittingEndDDiameter: pipeFittingHasEndD(pipeFittingStart.type) ? pipeFittingStart.ends.d.diameter : undefined,
    pipeFittingEndDLength: pipeFittingHasEndD(pipeFittingStart.type) ? pipeFittingStart.ends.d.length : undefined,
  } : null,
  {
    arrowStyle: asset.kind === "arrow" ? normalizeArrowStyle(customization.arrowStyle) : undefined,
    arrowShaft: asset.kind === "arrow" ? customization.arrowShaft ?? DEFAULT_ARROW_SHAFT : undefined,
    arrowHead: asset.kind === "arrow" ? customization.arrowHead ?? DEFAULT_ARROW_HEAD : undefined,
    arrowHeadWidth: asset.kind === "arrow" ? customization.arrowHeadWidth ?? DEFAULT_ARROW_HEAD_WIDTH : undefined,
    arrowAngle: asset.kind === "arrow" ? normalizeArrowAngle(customization.arrowAngle ?? DEFAULT_ARROW_ANGLE) : undefined,
    arrowDouble: asset.kind === "arrow" ? Boolean(customization.arrowDouble) : undefined,
    arrowReverse: asset.kind === "arrow" ? Boolean(customization.arrowReverse) : undefined,
    keyholeShank: asset.kind === "keyhole" ? normalizeKeyholeShank(customization.keyholeShank ?? DEFAULT_KEYHOLE_SHANK, Math.min(width, depth)) : undefined,
    keyholeLip: asset.kind === "keyhole" ? normalizeKeyholeLip(customization.keyholeLip ?? DEFAULT_KEYHOLE_LIP, height) : undefined,
  },
  eggPatch ? {
    eggParts: eggPatch.eggParts,
    eggWidth: eggPatch.eggWidth,
    eggHeight: eggPatch.eggHeight,
    eggWidest: eggPatch.eggWidest,
    eggBase: eggPatch.eggBase,
    eggHole: eggPatch.eggHole,
    eggWall: eggPatch.eggWall,
    eggPointedCeiling: eggPatch.eggPointedCeiling,
    eggGap: eggPatch.eggGap,
    eggNeck: eggPatch.eggNeck,
    eggPitch: eggPatch.eggPitch,
    eggBead: eggPatch.eggBead,
    eggOpenWall: eggPatch.eggOpenWall,
    eggOpenWallCell: eggPatch.eggOpenWallCell,
    eggOpenWallWeb: eggPatch.eggOpenWallWeb,
    eggOpenWallSeed: eggPatch.eggOpenWallSeed,
    eggOpenWallSupportFree: eggPatch.eggOpenWallSupportFree,
    eggV2: eggPatch.eggV2,
    eggTeeth: eggPatch.eggTeeth,
    eggToothHeight: eggPatch.eggToothHeight,
    eggCrackAt: eggPatch.eggCrackAt,
    eggCrackWidth: eggPatch.eggCrackWidth,
    eggCrackDepth: eggPatch.eggCrackDepth,
  } : null,
  {
    headCrown: asset.kind === "head" ? normalizeHeadCrown(customization.headCrown) : undefined,
    headJaw: asset.kind === "head" ? normalizeHeadJaw(customization.headJaw) : undefined,
    headNeck: asset.kind === "head" ? normalizeHeadNeck(customization.headNeck) : undefined,
    headTop: asset.kind === "head" ? normalizeHeadTop(customization.headTop) : undefined,
    // Every new head has the straight neck; only a head saved before it came keeps the earlier curve (Discussion #2833),
    // and one asked for with false (the AI's settings) gets that curve too.
    headNeckStraight: asset.kind === "head" && customization.headNeckStraight !== false ? true : undefined,
    screwBossFastener: asset.kind === "screwBoss" ? normalizeScrewBossFastener(customization.screwBossFastener) : undefined,
    screwBossSize: asset.kind === "screwBoss" ? customization.screwBossSize ?? DEFAULT_SCREW_BOSS_SIZE : undefined,
    screwBossHole: asset.kind === "screwBoss" ? customization.screwBossHole : undefined,
    screwBossHoleDepth: asset.kind === "screwBoss" ? customization.screwBossHoleDepth : undefined,
    screwBossDiameter: asset.kind === "screwBoss" ? customization.screwBossDiameter : undefined,
    screwBossGussets: asset.kind === "screwBoss" ? customization.screwBossGussets : undefined,
    screwBossGussetHeight: asset.kind === "screwBoss" ? customization.screwBossGussetHeight : undefined,
    screwBossGussetThickness: asset.kind === "screwBoss" ? customization.screwBossGussetThickness : undefined,
    snapFitPart: asset.kind === "snapFit" ? normalizeSnapFitPart(customization.snapFitPart) : undefined,
    snapFitThickness: asset.kind === "snapFit" ? customization.snapFitThickness ?? DEFAULT_SNAP_FIT_THICKNESS : undefined,
    snapFitUndercut: asset.kind === "snapFit" ? customization.snapFitUndercut ?? DEFAULT_SNAP_FIT_UNDERCUT : undefined,
    snapFitClearance: asset.kind === "snapFit" ? customization.snapFitClearance ?? DEFAULT_SNAP_FIT_CLEARANCE : undefined,
    snapFitLeadAngle: asset.kind === "snapFit" ? customization.snapFitLeadAngle ?? DEFAULT_SNAP_FIT_LEAD_ANGLE : undefined,
    snapFitRetainAngle: asset.kind === "snapFit" ? customization.snapFitRetainAngle ?? DEFAULT_SNAP_FIT_RETAIN_ANGLE : undefined,
    snapFitFoot: asset.kind === "snapFit" ? customization.snapFitFoot ?? DEFAULT_SNAP_FIT_FOOT : undefined,
    latchPart: asset.kind === "latch" ? normalizeLatchPart(customization.latchPart) : undefined,
    latchWidth: asset.kind === "latch" ? customization.latchWidth ?? DEFAULT_LATCH_WIDTH : undefined,
    latchGrip: asset.kind === "latch" ? customization.latchGrip ?? DEFAULT_LATCH_GRIP : undefined,
    latchSpacing: asset.kind === "latch" ? customization.latchSpacing : undefined,
    latchPinsFitBox: asset.kind === "latch" ? true : undefined,
    ribStyle: asset.kind === "rib" ? normalizeRibStyle(customization.ribStyle) : undefined,
    ribTop: asset.kind === "rib" ? normalizeRibTop(customization.ribTop) : undefined,
    ribFoot: ribOnFoot ? true : undefined,
    ribThickness,
    ribFootThickness: asset.kind === "rib" ? customization.ribFootThickness : undefined,
    ribFootShape,
    topWidth: asset.kind === "pyramid" ? normalizePyramidTop(customization.topWidth, width) : undefined,
    topDepth: asset.kind === "pyramid" ? normalizePyramidTop(customization.topDepth, depth) : undefined,
    // The tip over the middle of the base (#2790); missing on a pyramid saved before, which keeps its look.
    pyramidCentred: asset.kind === "pyramid" ? true : undefined,
    teeth: gearTeeth,
    toothSize: gearToothSize,
    toothWidth: asset.kind === "gear" && customization.toothWidth !== undefined
      ? normalizeGearToothWidth(customization.toothWidth, width, depth, gearTeeth)
      : undefined,
    centerHoleSize: asset.kind === "gear"
      ? normalizeGearCenterHoleSize(customization.centerHoleSize ?? DEFAULT_GEAR_CENTER_HOLE_SIZE, width, depth, gearToothSize, { teeth: gearTeeth, gearProfile, gearType, wormStarts: customization.wormStarts, wormDiameterFactor: customization.wormDiameterFactor, wormThroated: customization.wormThroated, ratchetToothDepth: customization.ratchetToothDepth, ratchetDirection: customization.ratchetDirection })
      : asset.kind === "hirth" ? normalizeHirthBore(customization.centerHoleSize, width, depth) : asset.kind === "turningKnob" ? turningKnobStart?.centerHoleSize : pulleyFields?.centerHoleSize,
    // The bore for a motor shaft (Discussion #2436): only what is not the plain round hole is kept.
  },
  shaftBoreCustomization(asset.kind, customization),
  pulleyFields ? {
    pulleyGroove: pulleyFields.pulleyGroove,
    pulleyDiameter: pulleyFields.pulleyDiameter,
    pulleyGrooveAngle: pulleyFields.pulleyGrooveAngle,
    pulleyGrooveDepth: pulleyFields.pulleyGrooveDepth,
    pulleyGrooveWidth: pulleyFields.pulleyGrooveWidth,
    pulleyRopeDiameter: pulleyFields.pulleyRopeDiameter,
    pulleyThrustRing: pulleyFields.pulleyThrustRing,
    pulleyThrustRingHeight: pulleyFields.pulleyThrustRingHeight,
    pulleyThrustRingDiameter: pulleyFields.pulleyThrustRingDiameter,
    pulleyBearing: pulleyFields.pulleyBearing,
    pulleyBearingCount: pulleyFields.pulleyBearingCount,
    pulleyBeltWidth: pulleyFields.pulleyBeltWidth,
    pulleyFlange: pulleyFields.pulleyFlange,
    pulleyFlangeRise: pulleyFields.pulleyFlangeRise,
    pulleyHubHeight: pulleyFields.pulleyHubHeight,
    pulleyHubDiameter: pulleyFields.pulleyHubDiameter,
    pulleyV2: pulleyFields.pulleyV2,
  } : null,
  bearingFields ? {
    bearingBore: bearingFields.bearingBore,
    bearingOuterDiameter: bearingFields.bearingOuterDiameter,
    bearingWidth: bearingFields.bearingWidth,
    bearingClearance: bearingFields.bearingClearance,
    bearingRidgeDepth: bearingFields.bearingRidgeDepth,
    bearingV2: true,
  } : null,
  {
    hirthSteepFlank: asset.kind === "hirth" ? normalizeHirthSteepFlank(customization.hirthSteepFlank) : undefined,
    hirthReverse: asset.kind === "hirth" && normalizeHirthSteepFlank(customization.hirthSteepFlank) !== undefined && customization.hirthReverse === true ? true : undefined,
    // A pattern plate carries all its settings, each within its range, so every reader finds them whole.
    patties: asset.kind === "patties" ? normalizePatties(customization.patties) : undefined,
  },
  asset.kind === "gear" ? {
    gearType,
    gearRim,
    wormStarts: gearTypeIsWorm(gearType) ? normalizeWormStarts(customization.wormStarts) : undefined,
    wormDiameterFactor: gearTypeIsWorm(gearType) ? normalizeWormDiameterFactor(customization.wormDiameterFactor, normalizeWormStarts(customization.wormStarts)) : undefined,
    wormHand: gearTypeIsWorm(gearType) ? normalizeWormHand(customization.wormHand) : undefined,
    wormThroated: gearType === "wormWheel" ? normalizeWormThroated(customization.wormThroated) : undefined,
    ratchetToothDepth: gearType === "ratchet" ? normalizeRatchetToothDepth(customization.ratchetToothDepth) : undefined,
    ratchetDirection: gearType === "ratchet" ? normalizeRatchetDirection(customization.ratchetDirection) : undefined,
    helixAngle: normalizeGearHelixAngle(customization.helixAngle ?? DEFAULT_GEAR_HELIX_ANGLE),
    // Slanted teeth on a ring gear or a rack (Discussion #1627); straight ones keep no angle.
    ringRackHelixAngle: gearTypeIsRingOrRack(gearType) && normalizeRingRackHelixAngle(customization.ringRackHelixAngle) !== 0 ? normalizeRingRackHelixAngle(customization.ringRackHelixAngle) : undefined,
    ringRackHerringbone: gearTypeIsRingOrRack(gearType) && normalizeRingRackHelixAngle(customization.ringRackHelixAngle) !== 0 && customization.ringRackHerringbone === true ? true : undefined,
    helixQuality: normalizeGearHelixQuality(customization.helixQuality ?? DEFAULT_GEAR_HELIX_QUALITY),
    // A spiral bevel gear; a straight one keeps no angle, as the inspector leaves it.
    bevelHelixAngle: gearType === "bevel" && normalizeBevelHelixAngle(customization.bevelHelixAngle) !== 0 ? normalizeBevelHelixAngle(customization.bevelHelixAngle) : undefined,
    gearProfile,
    gearPressureAngle: gearProfile === "involute" ? normalizeGearPressureAngle(customization.gearPressureAngle) : undefined,
    gearBacklash: gearUsesModule(gearProfile) ? Math.max(0, Math.min(MAX_GEAR_BACKLASH, customization.gearBacklash ?? DEFAULT_GEAR_BACKLASH)) : undefined,
  } : null,
  asset.kind === "thread" ? {
    threadRole: normalizeThreadRole(customization.threadRole ?? DEFAULT_THREAD_ROLE),
    threadHead: normalizeThreadHead(customization.threadHead ?? DEFAULT_THREAD_HEAD),
    threadHand: normalizeThreadHand(customization.threadHand ?? DEFAULT_THREAD_HAND),
    threadProfile: normalizeThreadProfile(customization.threadProfile ?? DEFAULT_THREAD_PROFILE),
    threadTaper: customization.threadTaper === true ? true : undefined,
    threadDiameter: threadDiameter,
    threadPitch: normalizeThreadPitch(customization.threadPitch ?? DEFAULT_THREAD_PITCH, threadDiameter ?? DEFAULT_THREAD_DIAMETER),
    threadClearance: normalizeThreadClearance(customization.threadClearance ?? DEFAULT_THREAD_CLEARANCE),
    threadBoltClearance: normalizeThreadBoltClearance(customization.threadBoltClearance ?? DEFAULT_THREAD_BOLT_CLEARANCE),
    threadStarts: customization.threadStarts !== undefined
      ? normalizeThreadStarts(customization.threadStarts, threadDiameter ?? DEFAULT_THREAD_DIAMETER, normalizeThreadPitch(customization.threadPitch ?? DEFAULT_THREAD_PITCH, threadDiameter ?? DEFAULT_THREAD_DIAMETER), customization.threadTaper === true)
      : undefined,
    threadStartAngle: customization.threadStartAngle !== undefined
      ? (normalizeThreadStartAngle(customization.threadStartAngle) || undefined)
      : undefined,
    threadAxialClearance: normalizeThreadAxialClearance(customization.threadAxialClearance ?? DEFAULT_THREAD_AXIAL_CLEARANCE, normalizeThreadPitch(customization.threadPitch ?? DEFAULT_THREAD_PITCH, threadDiameter ?? DEFAULT_THREAD_DIAMETER)),
    threadDepth: customization.threadDepth,
    threadFlankAngle: customization.threadFlankAngle,
    threadQuality: threadDefaults ? threadDefaults.quality : undefined,
    // Without a quality of its own (asked for, or saved as the default) it follows the diameter, also when that changes later.
    threadQualityAuto: customization.threadQuality === undefined,
    threadHeadHeight: threadDefaults ? threadDefaults.headHeight : undefined,
    threadChamfer: threadDefaults ? threadDefaults.chamfer : undefined,
    threadChamferBottom: threadDefaults && customization.threadChamferBottom !== undefined ? threadDefaults.chamferLow : undefined,
    threadHeadChamfer: threadDefaults ? threadDefaults.headChamfer : undefined,
  } : null,
  threadDefaults ? threadDriveFields(customization, threadDefaults) : null,
  threadDefaults ? threadGripFields(customization, threadDefaults) : null,
  threadDefaults ? threadCollarFields(customization, threadDefaults) : null,
  asset.kind === "spring" ? springFields(customization, width, depth, height) : null,
  {
    starPoints: asset.kind === "star" ? normalizeStarPoints(customization.starPoints ?? DEFAULT_STAR_POINTS) : undefined,
    starInnerSize: asset.kind === "star" ? normalizeStarInnerSize(customization.starInnerSize ?? DEFAULT_STAR_INNER_SIZE, width) : undefined,
    starOuterFillet: asset.kind === "star" ? normalizeStarFillet(customization.starOuterFillet ?? DEFAULT_STAR_OUTER_FILLET) : undefined,
    starInnerFillet: asset.kind === "star" ? normalizeStarFillet(customization.starInnerFillet ?? DEFAULT_STAR_INNER_FILLET) : undefined,
    starQuality: asset.kind === "star" ? normalizeStarQuality(customization.starQuality ?? DEFAULT_STAR_QUALITY) : undefined,
    heartTipFillet: asset.kind === "heart" ? normalizeHeartTipFillet(customization.heartTipFillet ?? DEFAULT_HEART_TIP_FILLET) : undefined,
    heartQuality: asset.kind === "heart" ? normalizeHeartQuality(customization.heartQuality ?? DEFAULT_HEART_QUALITY) : undefined,
    // The tip points forward (+Z); missing on a heart saved before, which keeps its look.
    heartTipFront: asset.kind === "heart" ? true : undefined,
    crescentThickness: asset.kind === "crescent" ? normalizeCrescentThickness(customization.crescentThickness ?? DEFAULT_CRESCENT_THICKNESS, width) : undefined,
    crescentTipFillet: asset.kind === "crescent" ? normalizeCrescentTipFillet(customization.crescentTipFillet ?? DEFAULT_CRESCENT_TIP_FILLET) : undefined,
    crescentQuality: asset.kind === "crescent" ? normalizeCrescentQuality(customization.crescentQuality ?? DEFAULT_CRESCENT_QUALITY) : undefined,
    sectorAngle: asset.kind === "sector" ? normalizeSectorAngle(customization.sectorAngle ?? DEFAULT_SECTOR_ANGLE) : undefined,
    sectorInnerDiameter: asset.kind === "sector" ? normalizeSectorInnerDiameter(customization.sectorInnerDiameter ?? DEFAULT_SECTOR_INNER_DIAMETER, width) : undefined,
    sectorEndRadius: asset.kind === "sector" ? normalizeSectorEndRadius(customization.sectorEndRadius ?? DEFAULT_SECTOR_END_RADIUS, width, customization.sectorInnerDiameter ?? DEFAULT_SECTOR_INNER_DIAMETER, customization.sectorAngle ?? DEFAULT_SECTOR_ANGLE, customization.sides) : undefined,
    honeycombCellSize: asset.kind === "honeycomb" ? normalizeHoneycombCellSize(customization.honeycombCellSize ?? DEFAULT_HONEYCOMB_CELL_SIZE) : undefined,
    honeycombWallThickness: asset.kind === "honeycomb" ? normalizeHoneycombWallThickness(customization.honeycombWallThickness ?? DEFAULT_HONEYCOMB_WALL_THICKNESS) : undefined,
    honeycombFrameWidth: asset.kind === "honeycomb" ? normalizeHoneycombFrameWidth(customization.honeycombFrameWidth ?? DEFAULT_HONEYCOMB_FRAME_WIDTH) : undefined,
    windowFrameColumns: asset.kind === "windowFrame" ? normalizeWindowFrameCount(customization.windowFrameColumns, DEFAULT_WINDOW_FRAME_COLUMNS) : undefined,
    windowFrameRows: asset.kind === "windowFrame" ? normalizeWindowFrameCount(customization.windowFrameRows, DEFAULT_WINDOW_FRAME_ROWS) : undefined,
    windowFrameBorder: asset.kind === "windowFrame" ? normalizeWindowFrameBar(customization.windowFrameBorder, DEFAULT_WINDOW_FRAME_BORDER) : undefined,
    windowFrameDivider: asset.kind === "windowFrame" ? normalizeWindowFrameBar(customization.windowFrameDivider, DEFAULT_WINDOW_FRAME_DIVIDER) : undefined,
  },
  asset.kind === "profileBar" ? profileBarNewFields(customization, width, height) : null,
  asset.kind === "corrugatedSheet" ? corrugatedNewFields(customization, height) : null,
  {
    gemCut: asset.kind === "gemstone" ? normalizeGemCut(customization.gemCut) : undefined,
    gemTable: asset.kind === "gemstone" ? normalizeGemTable(customization.gemTable) : undefined,
    gemCrown: asset.kind === "gemstone" ? normalizeGemCrown(customization.gemCrown) : undefined,
    gemGirdle: asset.kind === "gemstone" ? normalizeGemGirdle(customization.gemGirdle) : undefined,
    gemFlatBack: asset.kind === "gemstone" ? normalizeGemFlatBack(customization.gemFlatBack) : undefined,
    vesaSpacing: asset.kind === "vesaPlate" ? vesaAssetSpacing(asset, customization) : undefined,
    vesaHole: asset.kind === "vesaPlate" ? normalizeVesaHole(customization.vesaHole) : undefined,
    vesaCorner: asset.kind === "vesaPlate" ? normalizeVesaCorner(customization.vesaCorner, width, depth, vesaAssetSpacing(asset, customization), normalizeVesaHole(customization.vesaHole)) : undefined,
    pipeClampDiameter: asset.kind === "pipeClamp" ? normalizePipeClampDiameter(customization.pipeClampDiameter) : undefined,
    pipeClampPlay: asset.kind === "pipeClamp" ? normalizePipeClampPlay(customization.pipeClampPlay) : undefined,
    pipeClampWall: asset.kind === "pipeClamp" ? normalizePipeClampWall(customization.pipeClampWall) : undefined,
    pipeClampGap: asset.kind === "pipeClamp" ? normalizePipeClampGap(customization.pipeClampGap) : undefined,
    pipeClampEarLength: asset.kind === "pipeClamp" ? normalizePipeClampEarLength(customization.pipeClampEarLength) : undefined,
    pipeClampScrewSize: asset.kind === "pipeClamp" ? normalizePipeClampScrewSize(customization.pipeClampScrewSize) : undefined,
    pipeClampSinkHead: asset.kind === "pipeClamp" ? normalizePipeClampSinkHead(customization.pipeClampSinkHead) : undefined,
    pipeClampNutPocket: asset.kind === "pipeClamp" ? normalizePipeClampNutPocket(customization.pipeClampNutPocket) : undefined,
    pipeClampParts: asset.kind === "pipeClamp" ? normalizePipeClampParts(customization.pipeClampParts) : undefined,
    pipeClampSingleEar: asset.kind === "pipeClamp" ? normalizePipeClampSingleEar(customization.pipeClampSingleEar) : undefined,
    pipeClampSpacer: asset.kind === "pipeClamp" ? normalizePipeClampSpacer(customization.pipeClampSpacer) : undefined,
    pipeClampSpacerThickness: asset.kind === "pipeClamp" ? normalizePipeClampSpacerThickness(customization.pipeClampSpacerThickness) : undefined,
    pipeClampSlots: asset.kind === "pipeClamp" ? normalizePipeClampSlots(customization.pipeClampSlots) : undefined,
    pipeClampSlotWidth: asset.kind === "pipeClamp" ? normalizePipeClampSlotWidth(customization.pipeClampSlotWidth) : undefined,
    pipeClampSlotPitch: asset.kind === "pipeClamp" ? normalizePipeClampSlotPitch(customization.pipeClampSlotPitch) : undefined,
    pipeClampSlotDepth: asset.kind === "pipeClamp" ? normalizePipeClampSlotDepth(customization.pipeClampSlotDepth) : undefined,
    pipeClampDiameter2: asset.kind === "pipeClamp" ? normalizePipeClampDiameter2(customization.pipeClampDiameter2) : undefined,
    pipeClampScrewRows: asset.kind === "pipeClamp" ? normalizePipeClampScrewRows(customization.pipeClampScrewRows) : undefined,
  },
  // A caged ladder starts with every setting written down, so the panel, the file and MCP all see them.
  asset.kind === "cagedLadder" ? cagedLadderSettings(customization) : null,
  // So does a house roof.
  asset.kind === "houseRoof" ? houseRoofSettings(customization) : null,
  // So do entry stairs.
  asset.kind === "entryStairs" ? entryStairsSettings(customization) : null,
  // And a marble track.
  asset.kind === "marbleTrack" ? marbleTrackSettings(customization) : null,
  // And a grating platform.
  asset.kind === "gratingPlatform" ? gratingPlatformSettings(customization) : null,
  asset.kind === "gratingPlatform" ? { platformV2: true } : null,
  // And a part of a lattice tower.
  asset.kind === "latticeTower" ? latticeTowerSettings(customization) : null,
  // And a front-panel scale (Discussion #2731).
  asset.kind === "panelScale" ? panelScaleSettings(customization) : null,
  // And a tyre or a rim (Discussion #2875): the sizes both share and the kind's own settings.
  isWheelKind(asset.kind) ? wheelStartFields(asset.kind, customization) : null,
  // And a building brick, as its library entry starts it.
  asset.kind === "brick" ? brickEntrySettings(asset.id, customization) : null,
  asset.kind === "brick" ? { brickV2: true } : null,
  // Grade 1 & Grade 2 (UEB) English Braille (ISO 17049, lib/braille.ts).
  asset.kind === "braille" ? brailleInitialSettings(customization) : null,
  asset.kind === "gridfinity" ? {
    gridfinityType: normalizeGridfinityType(customization.gridfinityType),
    gridfinityLip: customization.gridfinityLip ?? DEFAULT_GRIDFINITY_LIP,
    gridfinityMagnets: customization.gridfinityMagnets ?? DEFAULT_GRIDFINITY_MAGNETS,
    gridfinityMagnetDiameter: customization.gridfinityMagnetDiameter,
    gridfinityMagnetHeight: customization.gridfinityMagnetHeight,
    gridfinityMagnetGap: customization.gridfinityMagnetGap,
    gridfinityMagnetShape: customization.gridfinityMagnetShape,
    gridfinityHalfGrid: customization.gridfinityHalfGrid,
    gridfinityHalfAtEdge: customization.gridfinityHalfAtEdge,
    gridfinityHalfAtEdgeX: customization.gridfinityHalfAtEdgeX,
    gridfinityHalfAtEdgeZ: customization.gridfinityHalfAtEdgeZ,
    gridfinityLargePlate: customization.gridfinityLargePlate,
    gridfinitySwallowtail: customization.gridfinitySwallowtail,
    gridfinityClipNotches: customization.gridfinityClipNotches,
    gridfinityHalfCells: customization.gridfinityHalfCells,
    gridfinityPuzzle: customization.gridfinityPuzzle,
    gridfinityPuzzleFit: customization.gridfinityPuzzleFit,
    gridfinityClipCount: customization.gridfinityClipCount,
    gridfinitySwallowtailClearance: customization.gridfinitySwallowtailClearance,
    gridfinitySwallowtailCorners: customization.gridfinitySwallowtailCorners,
    gridfinityTrayRim: customization.gridfinityTrayRim,
    gridfinityLabelBack: customization.gridfinityLabelBack,
    gridfinityLabelFront: customization.gridfinityLabelFront,
    gridfinityLabelLeft: customization.gridfinityLabelLeft,
    gridfinityLabelRight: customization.gridfinityLabelRight,
    gridfinityLabelBackWidth: customization.gridfinityLabelBackWidth,
    gridfinityLabelBackLength: customization.gridfinityLabelBackLength,
    gridfinityLabelBackOffset: customization.gridfinityLabelBackOffset,
    gridfinityLabelFrontWidth: customization.gridfinityLabelFrontWidth,
    gridfinityLabelFrontLength: customization.gridfinityLabelFrontLength,
    gridfinityLabelFrontOffset: customization.gridfinityLabelFrontOffset,
    gridfinityLabelLeftWidth: customization.gridfinityLabelLeftWidth,
    gridfinityLabelLeftLength: customization.gridfinityLabelLeftLength,
    gridfinityLabelLeftOffset: customization.gridfinityLabelLeftOffset,
    gridfinityLabelRightWidth: customization.gridfinityLabelRightWidth,
    gridfinityLabelRightLength: customization.gridfinityLabelRightLength,
    gridfinityLabelRightOffset: customization.gridfinityLabelRightOffset,
    gridfinityLabelCorner: customization.gridfinityLabelCorner,
    gridfinityLabelCornerSize: customization.gridfinityLabelCornerSize,
    gridfinityLabelSwap: customization.gridfinityLabelSwap,
    gridfinityLabelCatch: customization.gridfinityLabelCatch,
    gridfinityLabelCatchShelf: customization.gridfinityLabelCatchShelf,
    gridfinityLabelCatchWall: customization.gridfinityLabelCatchWall,
    gridfinityLabelOutsideBack: customization.gridfinityLabelOutsideBack,
    gridfinityLabelOutsideFront: customization.gridfinityLabelOutsideFront,
    gridfinityLabelOutsideLeft: customization.gridfinityLabelOutsideLeft,
    gridfinityLabelOutsideRight: customization.gridfinityLabelOutsideRight,
    gridfinityLabelWedgeAngle: customization.gridfinityLabelWedgeAngle,
    gridfinityLabelWedgePullBack: customization.gridfinityLabelWedgePullBack,
    gridfinityLabelWedgePullFront: customization.gridfinityLabelWedgePullFront,
    gridfinityLabelWedgePullLeft: customization.gridfinityLabelWedgePullLeft,
    gridfinityLabelWedgePullRight: customization.gridfinityLabelWedgePullRight,
    gridfinityLabelOutsideLengthBack: customization.gridfinityLabelOutsideLengthBack,
    gridfinityLabelOutsideLengthFront: customization.gridfinityLabelOutsideLengthFront,
    gridfinityLabelOutsideLengthLeft: customization.gridfinityLabelOutsideLengthLeft,
    gridfinityLabelOutsideLengthRight: customization.gridfinityLabelOutsideLengthRight,
    gridfinityLabelOutsideWidthBack: customization.gridfinityLabelOutsideWidthBack,
    gridfinityLabelOutsideWidthFront: customization.gridfinityLabelOutsideWidthFront,
    gridfinityLabelOutsideWidthLeft: customization.gridfinityLabelOutsideWidthLeft,
    gridfinityLabelOutsideWidthRight: customization.gridfinityLabelOutsideWidthRight,
    gridfinityLabelFont: customization.gridfinityLabelFont,
    gridfinityLabelColor: customization.gridfinityLabelColor,
    gridfinityLabelTextSize: customization.gridfinityLabelTextSize,
    gridfinityScoopBack: customization.gridfinityScoopBack,
    gridfinityScoopFront: customization.gridfinityScoopFront,
    gridfinityScoopLeft: customization.gridfinityScoopLeft,
    gridfinityScoopRight: customization.gridfinityScoopRight,
    gridfinityScoopRadius: customization.gridfinityScoopRadius,
    gridfinityFloorHeight: customization.gridfinityFloorHeight,
    gridfinityOpenBack: customization.gridfinityOpenBack,
    gridfinityOpenFront: customization.gridfinityOpenFront,
    gridfinityOpenLeft: customization.gridfinityOpenLeft,
    gridfinityOpenRight: customization.gridfinityOpenRight,
    gridfinityLipChamfer: customization.gridfinityLipChamfer,
    gridfinityLipStoppers: customization.gridfinityLipStoppers,
    gridfinityWallThickness: customization.gridfinityWallThickness,
    gridfinityOpeningCorner: customization.gridfinityOpeningCorner,
    gridfinityOpeningCornerSize: customization.gridfinityOpeningCornerSize,
    gridfinityPaddingBack: customization.gridfinityPaddingBack,
    gridfinityPaddingFront: customization.gridfinityPaddingFront,
    gridfinityPaddingLeft: customization.gridfinityPaddingLeft,
    gridfinityPaddingRight: customization.gridfinityPaddingRight,
    gridfinityOverhangBack: customization.gridfinityOverhangBack,
    gridfinityOverhangFront: customization.gridfinityOverhangFront,
    gridfinityOverhangLeft: customization.gridfinityOverhangLeft,
    gridfinityOverhangRight: customization.gridfinityOverhangRight,
    gridfinityOverhangChamfer: customization.gridfinityOverhangChamfer,
    gridfinityOverhangSolid: customization.gridfinityOverhangSolid,
    gridfinityOverhangLipOnGrid: customization.gridfinityOverhangLipOnGrid,
    gridfinityCornerRadius: customization.gridfinityCornerRadius,
    gridfinityBinCornerRadius: customization.gridfinityBinCornerRadius,
    gridfinityCompartmentsX: customization.gridfinityCompartmentsX,
    gridfinityCompartmentsZ: customization.gridfinityCompartmentsZ,
    gridfinityDividerThickness: customization.gridfinityDividerThickness,
    gridfinityDividerHeight: customization.gridfinityDividerHeight,
  } : null,
  asset.kind === "hinge" ? {
    hingeClearance: normalizeHingeClearance(customization.hingeClearance ?? DEFAULT_HINGE_CLEARANCE),
    hingePinless: customization.hingePinless === true,
    hingeKnuckleWidth: normalizeHingeKnuckleWidth(customization.hingeKnuckleWidth),
    hingeStyle: customization.hingeStyle === "cone" || customization.hingeStyle === "pinless" || customization.hingeStyle === "liftOff" || customization.hingeStyle === "snap" ? customization.hingeStyle : undefined,
    hingeConeSize: customization.hingeStyle === "cone" && Number.isFinite(customization.hingeConeSize) ? customization.hingeConeSize : undefined,
    hingeSnapGrip: customization.hingeStyle === "snap" && Number.isFinite(customization.hingeSnapGrip) ? normalizeHingeSnapGrip(customization.hingeSnapGrip) : undefined,
    // Teardrop bores and a tight pin of one's own only when the defaults ask for them (#2405).
    hingeTeardrop: customization.hingeTeardrop === true ? true : undefined,
    hingePinTight: customization.hingePinTight === true ? true : undefined,
    // Screw holes and round corners only when the defaults ask for them; the geometry fits them to the leaf.
    hingeScrewHoles: normalizeHingeScrewHoles(customization.hingeScrewHoles) > 0 ? normalizeHingeScrewHoles(customization.hingeScrewHoles) : undefined,
    hingeScrewDiameter: Number.isFinite(customization.hingeScrewDiameter) ? normalizeHingeScrewDiameter(customization.hingeScrewDiameter) : undefined,
    hingeScrewSpacing: (customization.hingeScrewSpacing ?? 0) > 0 ? customization.hingeScrewSpacing : undefined,
    hingeScrewAcross: (customization.hingeScrewAcross ?? 0) > 0 ? customization.hingeScrewAcross : undefined,
    hingeScrewCountersink: customization.hingeScrewCountersink === false ? false : undefined,
    hingeCornerRadius: (customization.hingeCornerRadius ?? 0) > 0 ? customization.hingeCornerRadius : undefined,
    hingeLeafStyle: customization.hingeLeafStyle && customization.hingeLeafStyle !== "plate" ? customization.hingeLeafStyle : undefined,
    hingeAngle: customization.hingeAngle ? customization.hingeAngle : undefined,
    hingeScrewHead: customization.hingeScrewHead && customization.hingeScrewHead !== "countersunk" ? customization.hingeScrewHead : undefined,
    hingeNutWidth: (customization.hingeNutWidth ?? 0) > 0 ? customization.hingeNutWidth : undefined,
    hingeKnuckles: normalizeHingeKnuckles(customization.hingeKnuckles ?? DEFAULT_HINGE_KNUCKLES, width, normalizeHingeClearance(customization.hingeClearance)),
    hingePinDiameter: normalizeHingePinDiameter(customization.hingePinDiameter ?? DEFAULT_HINGE_PIN_DIAMETER, height, normalizeHingeClearance(customization.hingeClearance)),
    hingeLeafThickness: normalizeHingeLeafThickness(
      customization.hingeLeafThickness ?? DEFAULT_HINGE_LEAF_THICKNESS,
      height,
      normalizeHingePinDiameter(customization.hingePinDiameter ?? DEFAULT_HINGE_PIN_DIAMETER, height, normalizeHingeClearance(customization.hingeClearance)),
      normalizeHingeClearance(customization.hingeClearance),
      customization.hingeStyle === "cone" ? "cone" : "pin",
    ),
  } : null,
  {
    knurlPattern: asset.kind === "knurl" ? normalizeKnurlPattern(customization.knurlPattern ?? DEFAULT_KNURL_PATTERN) : undefined,
    knurlCount: asset.kind === "knurl" ? normalizeKnurlCount(customization.knurlCount ?? DEFAULT_KNURL_COUNT, width) : undefined,
    knurlDepth: asset.kind === "knurl" ? normalizeKnurlDepth(customization.knurlDepth ?? DEFAULT_KNURL_DEPTH, width) : undefined,
    knurlAngle: asset.kind === "knurl" ? normalizeKnurlAngle(customization.knurlAngle ?? DEFAULT_KNURL_ANGLE) : undefined,
    knurlChamfer: asset.kind === "knurl" ? normalizeKnurlChamfer(customization.knurlChamfer ?? DEFAULT_KNURL_CHAMFER, width, height) : undefined,
    // The start's patch comes onto the full defaults: holes without their own start angle read as an older design's (#2402).
    vase: asset.kind === "vase" ? normalizeVaseSettings(vaseStart ? { ...normalizeVaseSettings(undefined), ...vaseStart.patch, vaseV2: true } : { vaseV2: true }) : undefined,
    dovetailNeckWidth: asset.kind === "dovetail" ? normalizeDovetailNeckWidth(customization.dovetailNeckWidth, width) : undefined,
    dovetailClearance: asset.kind === "dovetail" ? normalizeDovetailClearance(customization.dovetailClearance ?? DEFAULT_DOVETAIL_CLEARANCE) : undefined,
  },
  asset.kind === "skadis" ? {
    skadisClearance: normalizeSkadisClearance(customization.skadisClearance),
    skadisFillet: !skadisPartWithoutHooks(skadisPart) ? normalizeSkadisFillet(customization.skadisFillet ?? DEFAULT_SKADIS_FILLET, customization.skadisClearance) : undefined,
    skadisRound: !skadisPartWithoutHooks(skadisPart) && (customization.skadisRound ?? 0) > 0 ? normalizeSkadisRound(customization.skadisRound, customization.skadisClearance) : undefined,
    // The holder's measures a person saved as defaults; a new hook is the standard one, so they wait for a style.
    // The snap peg (Discussion #2921) has the same arm, always drawn.
    skadisArm: (skadisPart === "hook" || skadisPart === "snapPeg") && customization.skadisArm !== undefined ? normalizeSkadisArm(customization.skadisArm) : undefined,
    skadisArmThickness: (skadisPart === "hook" || skadisPart === "snapPeg") && customization.skadisArmThickness !== undefined ? normalizeSkadisArmThickness(customization.skadisArmThickness) : undefined,
    skadisTip: (skadisPart === "hook" || skadisPart === "snapPeg") && customization.skadisTip !== undefined ? normalizeSkadisTip(customization.skadisTip) : undefined,
    skadisOpening: skadisPart === "hook" && customization.skadisOpening !== undefined ? normalizeSkadisOpening(customization.skadisOpening) : undefined,
    skadisForkGap: skadisPart === "hook" && customization.skadisForkGap !== undefined ? normalizeSkadisForkGap(customization.skadisForkGap) : undefined,
    // The hook's, bin's and cup's snap lock (Discussion #2921), off unless asked for.
    skadisSnapLock: skadisPart && skadisTakesSnapLock(skadisPart) && customization.skadisSnapLock === true ? true : undefined,
    skadisPart: skadisPart && skadisPart !== "hook" ? skadisPart : undefined,
    skadisHookStyle: skadisStyle !== "standard" ? skadisStyle : undefined,
    skadisWall: skadisPart === "bin" || skadisPart === "cup" ? normalizeSkadisWall(customization.skadisWall) : undefined,
    skadisFloor: skadisPart === "bin" || skadisPart === "cup" ? normalizeSkadisFloor(customization.skadisFloor, skadisPart) : undefined,
    skadisCornerRadius: skadisPart === "bin" || skadisPart === "board" ? normalizeSkadisCornerRadius(customization.skadisCornerRadius) : undefined,
    skadisBoard: skadisPart === "board" || skadisPart === "joiner" || skadisPart === "edgeJoiner" || skadisPart === "snapPeg" ? normalizeSkadisBoard(customization.skadisBoard) : undefined,
    skadisScrewHoles: skadisPart === "board" && customization.skadisScrewHoles === false ? false : undefined,
    // The wall a T-Clip seat cuts its own hole through (Discussion #2482); the switch itself comes with the request.
    tClipSeatWall: skadisPart === "tClipSeat" && customization.tClipSeatWall !== undefined ? normalizeTClipSeatWall(customization.tClipSeatWall) : undefined,
    // The bin's label holder and the bin's and cup's grip notches, off unless asked for.
    skadisLabel: skadisPart === "bin" && customization.skadisLabel === true ? true : undefined,
    skadisLabelWidth: skadisPart === "bin" && customization.skadisLabelWidth !== undefined ? Math.min(MAX_SKADIS_LABEL, Math.max(MIN_SKADIS_LABEL, customization.skadisLabelWidth)) : undefined,
    skadisLabelHeight: skadisPart === "bin" && customization.skadisLabelHeight !== undefined ? Math.min(MAX_SKADIS_LABEL, Math.max(MIN_SKADIS_LABEL, customization.skadisLabelHeight)) : undefined,
    skadisLabelThickness: skadisPart === "bin" && customization.skadisLabelThickness !== undefined ? Math.min(MAX_SKADIS_LABEL_THICKNESS, Math.max(MIN_SKADIS_LABEL_THICKNESS, customization.skadisLabelThickness)) : undefined,
    skadisNotchLeft: (skadisPart === "bin" || skadisPart === "cup") && customization.skadisNotchLeft === true ? true : undefined,
    skadisNotchFront: (skadisPart === "bin" || skadisPart === "cup") && customization.skadisNotchFront === true ? true : undefined,
    skadisNotchRight: (skadisPart === "bin" || skadisPart === "cup") && customization.skadisNotchRight === true ? true : undefined,
    // Hooks in every row instead of pegs below the top one (Discussion #2533), the bin's and cup's, off unless asked for.
    skadisHookEveryRow: (skadisPart === "bin" || skadisPart === "cup") && customization.skadisHookEveryRow === true ? true : undefined,
    // Hooks and pegs placed by hand on the back, the hook's, bin's and cup's: as given, or the part places them itself.
    skadisHookMarks: skadisPart === "hook" || skadisPart === "bin" || skadisPart === "cup" ? normalizeSkadisHookMarks(customization.skadisHookMarks) ?? undefined : undefined,
    // How many of them side by side (Discussion #3172), or one at every slot.
    skadisHookCount: skadisPart === "hook" || skadisPart === "bin" || skadisPart === "cup" ? normalizeSkadisHookCount(customization.skadisHookCount) || undefined : undefined,
    skadisNotchWidth: (skadisPart === "bin" || skadisPart === "cup") && customization.skadisNotchWidth !== undefined ? normalizeSkadisNotchWidth(customization.skadisNotchWidth) : undefined,
    skadisNotchDepth: (skadisPart === "bin" || skadisPart === "cup") && customization.skadisNotchDepth !== undefined ? normalizeSkadisNotchDepth(customization.skadisNotchDepth) : undefined,
  } : null,
  // The Nordic Box's dividers (Discussion #2751), only on the box and only with at least one divider.
  skadisPart === "bin" && skadisDividersAcross + normalizeSkadisDividers(customization.skadisDividersZ) > 0
    ? {
      // Widths of their own for the compartments (Discussion #3303), only with as many of them as compartments.
      skadisCompartmentWidths: skadisCompartmentShares({ ...customization, skadisPart, skadisDividersX: skadisDividersAcross })?.join(" "),
      skadisDividersX: skadisDividersAcross || undefined,
      skadisDividersZ: normalizeSkadisDividers(customization.skadisDividersZ) || undefined,
      skadisDividerThickness: customization.skadisDividerThickness !== undefined ? normalizeSkadisDividerThickness(customization.skadisDividerThickness) : undefined,
      skadisDividerHeight: Number.isFinite(customization.skadisDividerHeight) ? Math.max(MIN_SKADIS_DIVIDER_HEIGHT, customization.skadisDividerHeight as number) : undefined,
      skadisDividerInsert: customization.skadisDividerInsert === true ? true : undefined,
    }
    : null,
  {
    // The board's slot chamfer and its split for a print bed, off unless asked for.
    skadisSlotChamfer: skadisPart === "board" && normalizeSkadisSlotChamfer(customization.skadisSlotChamfer, customization.skadisBoard) > 0 ? normalizeSkadisSlotChamfer(customization.skadisSlotChamfer, customization.skadisBoard) : undefined,
    skadisSplitBed: skadisPart === "board" && normalizeSkadisSplitBed(customization.skadisSplitBed) > 0 ? normalizeSkadisSplitBed(customization.skadisSplitBed) : undefined,
    skadisScrewSpacing: skadisPart === "board" && customization.skadisScrewHoles !== false && normalizeSkadisScrewSpacing(customization.skadisScrewSpacing) > 0 ? normalizeSkadisScrewSpacing(customization.skadisScrewSpacing) : undefined,
    // The screw the holes are made for (Discussion #2674): kept only where it is not the usual 4 mm one.
    skadisScrewSize: skadisPart === "board" && customization.skadisScrewHoles !== false && normalizeSkadisScrewSize(customization.skadisScrewSize) !== DEFAULT_SKADIS_SCREW_SIZE ? normalizeSkadisScrewSize(customization.skadisScrewSize) : undefined,
    // Screw holes in every piece of a split board (Discussion #2674): only with screw holes and a split.
    skadisPieceScrews: skadisPart === "board" && customization.skadisScrewHoles !== false && normalizeSkadisSplitBed(customization.skadisSplitBed) > 0 && customization.skadisPieceScrews === true ? true : undefined,
    // Hooks on the board's back instead of screw holes (Discussion #3342), off unless asked for.
    skadisBoardHooks: skadisPart === "board" && customization.skadisBoardHooks === true ? true : undefined,
    // The board's open edges (Discussion #1427), closed all round unless asked for.
    skadisOpenEdges: skadisPart === "board" ? skadisOpenEdgesValue(normalizeSkadisOpenEdges(customization.skadisOpenEdges)) : undefined,
  },
  // The board's open pattern, solid unless asked for, and its rib only with a pattern and only where it is not the usual one.
  skadisPart === "board" && normalizeSkadisBoardPattern(customization.skadisBoardPattern) !== "solid"
    ? {
      skadisBoardPattern: normalizeSkadisBoardPattern(customization.skadisBoardPattern) as Exclude<SkadisBoardPattern, "solid">,
      skadisPatternRib: normalizeSkadisPatternRib(customization.skadisPatternRib) !== DEFAULT_SKADIS_PATTERN_RIB ? normalizeSkadisPatternRib(customization.skadisPatternRib) : undefined,
    }
    : null,
  {
    // The slot back's eight-sided slots (Discussion #2844); the round ones are left out.
    skadisRailSlot: skadisPart === "rail" && normalizeSkadisRailSlot(customization.skadisRailSlot) !== "round" ? normalizeSkadisRailSlot(customization.skadisRailSlot) : undefined,
    screwHoleShaft: asset.kind === "counterbore" || asset.kind === "countersink" || asset.kind === "doubleCountersink" ? normalizeScrewHoleShaft(customization.screwHoleShaft ?? DEFAULT_SCREW_HOLE_SHAFT, width)
      : asset.kind === "finishingWasher" ? customization.screwHoleShaft ?? DEFAULT_FINISHING_WASHER_SHAFT : undefined,
    screwHoleHeadDepth: asset.kind === "counterbore" ? normalizeScrewHoleHeadDepth(customization.screwHoleHeadDepth ?? DEFAULT_SCREW_HOLE_HEAD_DEPTH, height)
      : asset.kind === "finishingWasher" ? customization.screwHoleHeadDepth ?? DEFAULT_FINISHING_WASHER_SEAT_DEPTH : undefined,
    screwHoleAngle: asset.kind === "countersink" || asset.kind === "doubleCountersink" || asset.kind === "finishingWasher" ? normalizeScrewHoleAngle(customization.screwHoleAngle ?? DEFAULT_SCREW_HOLE_ANGLE) : undefined,
    // A drill point saved with the defaults (Discussion #621); a new cylinder is solid and takes it once it is a hole.
    drillPointAngle: asset.kind === "cylinder" || asset.kind === "counterbore" || asset.kind === "countersink" ? normalizeDrillPointAngle(customization.drillPointAngle) : undefined,
    // Corner relief on a box (Discussion #2296); a new box is solid and builds it once it is a hole.
    cornerRelief: asset.kind === "box" ? normalizeCornerRelief(customization.cornerRelief) : undefined,
  },
  // A flare at the foot or top (#2486), saved with the defaults.
  FLARE_KINDS.has(asset.kind)
    ? {
      flareBottom: normalizeShapeFlare(customization.flareBottom),
      flareTop: normalizeShapeFlare(customization.flareTop),
      flareChamfer: customization.flareChamfer === true && (normalizeShapeFlare(customization.flareBottom) ?? normalizeShapeFlare(customization.flareTop)) !== undefined ? true : undefined,
    }
    : null,
  {
    // A slotted hole and a recessed head (Discussion #1531); left out when off, as the editor leaves them.
    screwHoleSlot: (asset.kind === "counterbore" || asset.kind === "countersink" || asset.kind === "doubleCountersink") && customization.screwHoleSlot ? true : undefined,
    screwHoleRecess: (asset.kind === "countersink" || asset.kind === "doubleCountersink") && (customization.screwHoleRecess ?? 0) > 0 ? customization.screwHoleRecess : undefined,
    // A chamfer at the rim of a counterbore (Discussion #1632); left out when off, as the editor leaves it.
    screwHoleChamfer: asset.kind === "counterbore" && (customization.screwHoleChamfer ?? 0) > 0 ? customization.screwHoleChamfer : undefined,
    // A bridge layer between its pocket and its shaft (Discussion #3327), likewise.
    screwHoleBridge: asset.kind === "counterbore" && (customization.screwHoleBridge ?? 0) > 0 ? customization.screwHoleBridge : undefined,
    cornerFillet: asset.kind === "roundedBox" ? normalizeCornerFillet(customization.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET, Math.min(width, depth) / 2)
      : asset.kind === "port" ? normalizePortCorner(customization.cornerFillet, width, height, customization.portProfile)
        // A polygon's rounded corners (roundedPolygonGeometry.ts); left out while they are sharp.
        : asset.kind === "polygon" && (customization.cornerFillet ?? 0) > 0 ? normalizePolygonCornerRadius(customization.cornerFillet, width, depth, customization.sides ?? 6, Boolean(customization.polygonFlat)) : undefined,
    // A Rounded box's own corner radii saved with the defaults (Discussion #1470), each fitted to the new box.
    cornerFillets: asset.kind === "roundedBox" ? normalizeCornerFillets(customization.cornerFillets, Math.min(width, depth) / 2) : undefined,
    // A polygon with a flat side in front (Discussion #1787); left out when off, as the editor leaves it.
    polygonFlat: asset.kind === "polygon" && customization.polygonFlat ? true : undefined,
    polygonRoof: asset.kind === "polygon" && customization.polygonRoof ? true : undefined,
    portProfile: asset.kind === "port" ? normalizePortProfile(customization.portProfile) : undefined,
    portClearance: asset.kind === "port" && normalizePortClearance(customization.portClearance) > 0 ? normalizePortClearance(customization.portClearance) : undefined,
  },
  asset.kind === "roundedBox"
    ? (() => {
        // Top and bottom on their own: the two have to fit in the height together.
        const [top, bottom] = normalizeEndFillets(customization.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, customization.bottomFillet, height);
        return { topBottomFillet: top, bottomFillet: customization.bottomFillet === undefined ? undefined : bottom };
      })()
    : null,
  { roundedBoxQuality: asset.kind === "roundedBox" ? normalizeRoundedBoxQuality(customization.roundedBoxQuality ?? DEFAULT_ROUNDED_BOX_QUALITY) : undefined },
  bentTube ?? ((asset.kind === "tube" || asset.kind === "ring") && ((tubeProfile && tubeProfile !== "round") || (tubeInnerProfile && tubeInnerProfile !== "round"))
    ? {
        ...(tubeProfile && tubeProfile !== "round" ? { bentTubeProfile: tubeProfile } : {}),
        ...(tubeInnerProfile && tubeInnerProfile !== "round" ? { bentTubeInnerProfile: tubeInnerProfile } : {}),
      }
    : null),
  loftMeasures ? loftFieldsFromMeasures(loftMeasures) : null,
  { locked: false, hidden: false });
  // Curved text from saved defaults gets its box from its letters (#2196), as switching the curve on does; with the
  // fonts not loaded yet (a test, a worker) it is laid out once it is first changed.
  if (made.kind === "text" && made.textCurved && textFontsLoaded()) {
    return setFieldsOnly(made, curvedTextPatch({ ...made, textCurved: false }, { textCurved: true, textRadius: made.textRadius, textSize: made.textSize }));
  }
  // A straight tube created with a bellEnd and no explicit width/depth converts its default pipe OD to the bell OD.
  if ((made.kind === "tube" || made.kind === "ring") && made.bellEnd && made.bellEnd !== "none" && customization.width === undefined && customization.depth === undefined) {
    const patch = tubeBellTogglePatch({ ...made, bellEnd: undefined }, made.bellEnd, customization.bellClearance ?? null);
    if (patch.bellEnd) {
      return setFieldsOnly(made, {
        ...patch,
        ...(customization.bellDepth !== undefined ? { bellDepth: customization.bellDepth } : {}),
        ...(customization.bellClearance !== undefined ? { bellClearance: customization.bellClearance } : {}),
      });
    }
  }
  return made;
}

/**
 * The palette's wording for an asset. The catalogue keeps the English name as
 * the stable identity used by tests and by projects saved before translation;
 * this is what a person reads, and what a new object is named after.
 */
export function shapeAssetLabel(asset: Pick<ShapeAsset, "id" | "name">, language: Language = getLanguage()): string {
  const key = Object.prototype.hasOwnProperty.call(SHAPE_LABEL_KEYS, asset.id) ? SHAPE_LABEL_KEYS[asset.id] : undefined;
  return key ? translate(language, key) : asset.name;
}

/** The translated kind name of a parametric shape, including washer, roof and legacy ring kinds. */
export function shapeKindLabel(shape: Pick<WorkplaneShape, "kind" | "washer" | "polygonRoof">): string {
  if ((shape.kind === "tube" || shape.kind === "ring") && shape.washer) return t("shape.washer");
  if (shape.kind === "polygon" && shape.polygonRoof) return t("shape.roof");
  if (shape.kind === "archPart") return t("shape.archPart");
  const key = Object.prototype.hasOwnProperty.call(SHAPE_LABEL_KEYS, shape.kind) ? SHAPE_LABEL_KEYS[shape.kind] : undefined;
  if (key) return t(key);
  // A kind with a sentence of its own but no catalogue card (an imported mesh): its name, as before.
  const own = `shape.${shape.kind}`;
  const text = t(own as MessageKey);
  return text !== own ? text : shape.kind;
}

/** Names the editor itself hands out in English - a sketch, a group, anything made through MCP. */
const GENERATED_NAME_KEYS: Record<string, MessageKey> = {
  Group: "shape.group",
  Bundle: "shape.bundle",
  Intersection: "shape.intersection",
  Hull: "editor.tool.hull",
  Blend: "editor.tool.blend",
  Moulding: "editor.tool.moulding",
  "Roof gutter": "moulding.profile.gutter",
  Downpipe: "moulding.pipe",
  "Sketch extrusion": "shape.sketchExtrusion",
  "Sketch revolve": "shape.sketchRevolve",
  Cube: "shape.box",
  "Icon tag": "shape.iconTag",
  "QR code": "shape.qrCode",
  "QR plate": "shape.qrPlate",
  "Tool insert": "shape.toolInsert",
  "Light letters": "shape.lightLetters",
  "LED tube holder": "shape.tubeHolder",
  // The two VESA cards of 1.198.0 became one; plates made from them keep their generated names.
  "VESA plate 75 x 75": "shape.vesaPlate75",
  "VESA plate 100 x 100": "shape.vesaPlate100",
  "Insert tray": "toolInsert.part.tray",
  "Insert pockets": "toolInsert.part.pockets",
  "Grip recess": "toolInsert.part.grip",
  "Insert test print": "toolInsert.test",
  "Insert test frame": "toolInsert.testFrame",
  "Insert inlay": "toolInsert.part.inlay",
  "Insert inlays": "toolInsert.inlay",
  Board: "sbcBoard.board",
  // The roof (#1931) is a polygon from the library, not the toolbar, so its name is not found among the toolbar shapes.
  Roof: "shape.roof",
  // Made by a tool or a window of their own, under a kind that no library entry of that name has.
  "Sketch sweep": "sketch.sweep",
  Loft: "shape.loft",
  "Name tag": "shape.nameTag",
  Fan: "shape.fan",
  "Stepper motor": "shape.stepperMotor",
  "Linear rail": "shape.linearRail",
  "Linear carriage": "shape.linearCarriage",
  "Folding handle": "shape.foldingHandle",
  "French cleat": "shape.frenchCleat",
  "SBC board": "sbcBoard.title",
  "Thread insert": "threadInsert.title",
  "Magnet pocket": "magnetPocket.title",
  "Drilling jig": "drillJig.title",
  "Pin end piece": "energyChain.startPiece",
  "Hole end piece": "energyChain.endPiece",
  "Loose brick": "surfaceTexture.brickPart",
  "Plaster over bricks": "surfaceTexture.plasterPart",
  // A fan is called after its kind ("5015 blower").
  ...Object.fromEntries(FAN_ORDER.map((fan) => [FAN_NAMES[fan], FAN_LABEL_KEYS[fan]])),
  ...Object.fromEntries(STEPPER_MOTOR_ORDER.map((motor) => [STEPPER_MOTOR_NAMES[motor], STEPPER_MOTOR_LABEL_KEYS[motor]])),
};

/**
 * The parts inside a fan, a folding handle, a French cleat, an SBC board and a name tag, seen once such a group is opened. Everyday
 * words, so they are only shown in the language: a part someone called "Plate" or "Body" still counts as named by
 * hand, and a group goes on being called after it.
 */
const PART_NAME_KEYS: Record<string, MessageKey> = {
  Body: "fan.part.body",
  Inlet: "fan.part.inlet",
  Outlet: "fan.part.outlet",
  Hub: "fan.part.hub",
  "Rear cap": "stepperMotor.part.rearCap",
  "Motor body": "stepperMotor.part.core",
  "Front cap": "stepperMotor.part.frontCap",
  Pilot: "stepperMotor.part.pilot",
  "Pilot opening": "stepperMotor.part.pilotOpening",
  "Shaft base": "stepperMotor.part.shaftBase",
  Shaft: "stepperMotor.part.shaft",
  "Connector bracket": "stepperMotor.part.bracket",
  Connector: "stepperMotor.part.connector",
  "Connector mouth": "stepperMotor.part.mouth",
  "Connector opening": "stepperMotor.part.opening",
  Cable: "stepperMotor.part.cable",
  Carriage: "shape.linearCarriage",
  Block: "linearCarriage.part.block",
  "Block middle": "linearCarriage.part.middle",
  "End cap": "linearCarriage.part.cap",
  "End seal": "linearCarriage.part.seal",
  "Cap screw": "linearCarriage.part.capScrew",
  "Oil hole": "linearCarriage.part.oilHole",
  Eye: "foldingHandle.part.eye",
  Arm: "foldingHandle.part.arm",
  Lug: "foldingHandle.part.lug",
  Pin: "foldingHandle.part.pin",
  Bar: "foldingHandle.part.bar",
  Tray: "foldingHandle.part.tray",
  Rail: "frenchCleat.part.rail",
  Bevel: "frenchCleat.part.bevel",
  "Screw hole": "frenchCleat.part.screwHole",
  Plate: "cookieCutter.part.plate",
  Corner: "sketch.corner",
  Hole: "outliner.hole",
};

/** Generated names that carry a number: the lugs and screw holes of a fan ("Lug 1", "Screw hole 2 below"). */
const NUMBERED_NAME_KEYS: readonly (readonly [RegExp, MessageKey])[] = [
  [/^Lug (\d+)$/, "fan.part.lug"],
  [/^Screw hole (\d+)$/, "fan.part.screwHole"],
  [/^Screw hole (\d+) below$/, "fan.part.screwHoleBelow"],
  [/^Screw head (\d+)$/, "linearRail.part.head"],
  [/^Threaded hole (\d+)$/, "linearCarriage.part.thread"],
  [/^Pin (\d+)$/, "stepperMotor.part.pin"],
];

/** The name an energy chain is stored under ("Energy chain 10 × 15"), its size at the end. */
const ENERGY_CHAIN_NAME = /^Energy chain (\d+ × \d+)$/;

/**
 * The interface wording of a numbered piece of an energy chain ("Link 3", "Door 1"), only while the body is that piece:
 * anyone may have called a part of a cupboard "Door 1".
 */
function chainPieceLabel(shape: NamedShape, name: string, language: Language = getLanguage()): string | undefined {
  const match = shape.energyChainPart ? /^(Link|Door) (\d+)$/.exec(name) : null;
  if (!match) return undefined;
  return match[1] === "Link" ? translate(language, "energyChain.link", { number: match[2] }) : `${translate(language, "energyChain.door")} ${match[2]}`;
}

/** The parts of a sign of light letters, with their letter or number: "Housing O", "Cover 3", or "Back" for the one plate of all. */
const LIGHT_LETTER_PART = /^(Housing|Channel|Cover|Front|Wall|Back|Stand)(?: (\d{1,3}|\S{1,2}))?$/u;

function lightLetterPartLabel(name: string, language: Language): string | undefined {
  const match = LIGHT_LETTER_PART.exec(name);
  if (!match) return undefined;
  const part = translate(language, `lightLetters.part.${match[1].toLowerCase()}` as MessageKey);
  return match[2] ? translate(language, "lightLetters.part.named", { part, letter: match[2] }) : part;
}

/** The interface wording of a name the editor handed out itself, or undefined for any other name. */
function generatedNameLabel(name: string, partsToo = true, language: Language = getLanguage()): string | undefined {
  const key = Object.prototype.hasOwnProperty.call(GENERATED_NAME_KEYS, name) ? GENERATED_NAME_KEYS[name] : undefined;
  if (key) return translate(language, key);
  if (partsToo && Object.prototype.hasOwnProperty.call(PART_NAME_KEYS, name)) return translate(language, PART_NAME_KEYS[name]);
  const lightPart = partsToo ? lightLetterPartLabel(name, language) : undefined;
  if (lightPart) return lightPart;
  for (const [pattern, numbered] of NUMBERED_NAME_KEYS) {
    const match = pattern.exec(name);
    // "Pin 1" is an everyday name: like the parts above it is only shown in the language.
    if (match && (partsToo || numbered !== "stepperMotor.part.pin")) return translate(language, numbered, { number: match[1] });
  }
  // A linear rail and its carriage are called after their size ("MGN12 rail", "MGN12H carriage").
  const rail = LINEAR_RAIL_ORDER.find((size) => linearRailName(size) === name);
  if (rail) return translate(language, "linearRail.name", { size: LINEAR_RAIL_LABELS[rail] });
  for (const size of LINEAR_RAIL_ORDER) {
    const type = LINEAR_CARRIAGE_TYPES.find((entry) => linearCarriageName(size, entry) === name);
    if (type) return translate(language, "linearCarriage.name", { size: linearCarriageLabel(size, type) });
  }
  const chain = ENERGY_CHAIN_NAME.exec(name);
  return chain ? translate(language, "energyChain.name", { size: chain[1] }) : undefined;
}

let shapeAssetIndexCache: {
  byKindAndName: Map<string, ShapeAsset>;
  byKind: Map<string, ShapeAsset[]>;
  archPartAssets: ShapeAsset[];
} | null = null;

function shapeAssetIndex() {
  if (shapeAssetIndexCache) return shapeAssetIndexCache;
  const byKindAndName = new Map<string, ShapeAsset>();
  const byKind = new Map<string, ShapeAsset[]>();
  const add = (list: readonly ShapeAsset[]) => {
    for (const entry of list) {
      const key = `${entry.kind}\0${entry.name}`;
      if (!byKindAndName.has(key)) byKindAndName.set(key, entry);
      const bucket = byKind.get(entry.kind);
      if (bucket) bucket.push(entry);
      else byKind.set(entry.kind, [entry]);
    }
  };
  add(toolbarShapeAssets);
  add(libraryShapeAssets);
  const archPartAssets = [...toolbarShapeAssets, ...archPartLibraryAssets].filter((entry) => entry.kind === "archPart");
  shapeAssetIndexCache = { byKindAndName, byKind, archPartAssets };
  return shapeAssetIndexCache;
}

/** What the name of a shape is worked out from. */
export type NamedShape = Pick<WorkplaneShape, "name" | "kind" | "polygonRoof" | "archPartModel" | "washer" | "defaultNameOf" | "nameTyped" | "energyChainPart">;

/** The shape as it was when the editor named it, for one a tool has made something else of since (`defaultNameOf`). */
function asFirstNamed(shape: NamedShape): NamedShape {
  const first = shape.defaultNameOf;
  // Back in its first kind (a fillet taken back) its own settings say what it is, not those kept with the name.
  if (!first || typeof first !== "object" || typeof first.kind !== "string" || first.kind === shape.kind) return shape;
  return { name: shape.name, kind: first.kind, archPartModel: first.archPartModel as WorkplaneShape["archPartModel"], polygonRoof: first.polygonRoof, washer: first.washer };
}

/**
 * The name a person reads in a given language. A name somebody typed is theirs and stays as it
 * is; one of the English names the editor hands out itself ("Box", "Group",
 * "Sketch extrusion") is shown in `language`. The stored name does not change, so switching the
 * language switches these names along, and AI tools asking for English keep English names.
 */
export function displayShapeNameIn(language: Language, named: NamedShape): string {
  const name = named.name?.trim() ?? "";
  if (name && named.nameTyped === true) return name;
  const shape = asFirstNamed(named);
  const generated = generatedNameLabel(name, true, language) ?? chainPieceLabel(shape, name, language);
  if (generated) return generated;
  const index = shapeAssetIndex();
  // A building part is called after its part of the catalogue, in German or English (archPartModelText).
  if (shape.kind === "archPart" && (!name || name === "Building part" || index.archPartAssets.some((entry) => shapeAssetLabel(entry, language) === name || shapeAssetLabel(entry) === name))) return archPartModelText(archPartModelOf(shape.archPartModel), language).name;
  // The library has entries the toolbar does not: the plant pot and the lampshade are vases under their own name.
  const asset = index.byKindAndName.get(`${shape.kind}\0${name}`);
  if (asset) return shapeAssetLabel(asset, language);
  if (!name && shape.kind === "polygon" && shape.polygonRoof) return shapeAssetLabel(roofAsset, language);
  // A washer is a tube underneath (#2556): without a name it is still called a washer.
  if (!name && (shape.kind === "tube" || shape.kind === "ring") && shape.washer) return shapeAssetLabel(washerAsset, language);
  return name || shapeAssetLabel({ id: shape.kind, name: shape.kind }, language);
}

/**
 * The name a person reads. A name somebody typed is theirs and stays as it
 * is; one of the English names the editor hands out itself ("Box", "Group",
 * "Sketch extrusion") is shown in the interface language. The stored name
 * does not change, so switching the language switches these names along.
 */
export function displayShapeName(shape: NamedShape): string {
  return displayShapeNameIn(getLanguage(), shape);
}

/** Whether the shape carries a name somebody gave it, not one the editor handed out ("Box", "Group"). */
export function hasOwnShapeName(named: NamedShape): boolean {
  const name = named.name?.trim() ?? "";
  if (!name) return false;
  if (named.nameTyped === true) return true;
  if (generatedNameLabel(name, false) !== undefined) return false;
  const shape = asFirstNamed(named);
  if (chainPieceLabel(shape, name) !== undefined) return false;
  const index = shapeAssetIndex();
  if (index.byKindAndName.has(`${shape.kind}\0${name}`)) return false;
  const ofKind = index.byKind.get(shape.kind);
  return !ofKind || !ofKind.some((entry) => shapeAssetLabel(entry) === name);
}

/**
 * Whether a body a tool made (a folding handle, an energy chain) still has the name the tool gave it: the English one it
 * is stored under, or `shown`, its wording in the interface, which 1.214.0 and earlier stored instead.
 */
export function hasToolName(shape: WorkplaneShape, stored: string, shown: string): boolean {
  return !shape.nameTyped && (shape.name === stored || shape.name === shown);
}

/**
 * The name to store after somebody edited the shown name, or undefined when
 * nothing changed. The draft starts as the shown (possibly translated) name,
 * so confirming it untouched must not pin "Quader" onto a shape stored as
 * "Box". An emptied field stores "", which shows the default name again.
 */
export function renamedShapeName(shape: NamedShape, draft: string): string | undefined {
  const trimmed = draft.trim();
  return trimmed === displayShapeName(shape) ? undefined : trimmed;
}

/**
 * What to store for a name somebody typed. One the editor would take for its own ("Box" on a box, "Group") is marked as
 * typed, so it is shown as it was written and not in the language. An emptied field shows the default name again.
 */
export function typedNamePatch(shape: NamedShape, typed: string): Pick<WorkplaneShape, "name" | "nameTyped"> {
  const name = typed.trim();
  const taken = name !== "" && (generatedNameLabel(name) !== undefined || readsAsDefaultName(asFirstNamed({ ...shape, name, nameTyped: undefined })));
  return { name, nameTyped: taken || undefined };
}

/** Whether the name is one the catalogue gives this kind of shape, in English or as the interface shows it, or none at all. */
function readsAsDefaultName(shape: NamedShape): boolean {
  const name = shape.name?.trim() ?? "";
  if (!name) return true;
  if (generatedNameLabel(name, false) !== undefined) return false;
  if (shape.kind === "archPart" && (name === "Building part" || shapeAssetIndex().archPartAssets.some((entry) => entry.name === name || shapeAssetLabel(entry) === name))) return true;
  return !hasOwnShapeName(shape);
}

/**
 * `after` with what says where its name comes from, when a tool made it of `before` and left the name alone: a box that is
 * a mesh now is still called "Box" in the language of the interface, and a "Box" somebody typed stays as typed.
 */
export function keepDefaultName(before: WorkplaneShape, after: WorkplaneShape): WorkplaneShape {
  if (before === after || (before.name ?? "") !== (after.name ?? "") || after.nameTyped || after.defaultNameOf) return after;
  if (before.nameTyped) return { ...after, nameTyped: true };
  if (before.defaultNameOf) return after.kind === before.defaultNameOf.kind ? after : { ...after, defaultNameOf: before.defaultNameOf };
  // (A text layer's rebuild hands in only what it keeps, without a kind.)
  if (!before.kind || before.kind === after.kind || before.kind === "mesh" || !readsAsDefaultName(before)) return after;
  return {
    ...after,
    defaultNameOf: {
      kind: before.kind,
      ...(before.kind === "archPart" && before.archPartModel ? { archPartModel: before.archPartModel } : {}),
      ...(before.polygonRoof ? { polygonRoof: true } : {}),
      ...(before.washer ? { washer: true } : {}),
    },
  };
}

/** `made` under a name of its own: what said where the old name came from goes with that name. */
export function withNewName(made: WorkplaneShape, name: string): WorkplaneShape {
  const { nameTyped: _typed, defaultNameOf: _first, ...rest } = made;
  return { ...rest, name };
}

/**
 * `made` called like `source`, whatever it was called before, with what says where that name comes from. A name handed
 * from one body to another goes through here: `name: source.name` alone shows a typed "Box" as "Quader" on a box, and
 * the "Box" of a mesh made of one in English.
 */
export function withNameOf(source: WorkplaneShape, made: WorkplaneShape): WorkplaneShape {
  return keepDefaultName(source, withNewName(made, source.name));
}

/** keepDefaultName for every body of a step that is another one now, found by its id, parts of groups included. */
export function keepDefaultNames(before: readonly WorkplaneShape[], after: WorkplaneShape[]): WorkplaneShape[] {
  const same = new Set(before);
  if (after.every((shape) => same.has(shape))) return after;
  const known = new Map<string, WorkplaneShape>();
  const collect = (shapes: readonly WorkplaneShape[]) => shapes.forEach((shape) => {
    if (shape.groupedShapes?.length) collect(shape.groupedShapes);
    known.set(shape.id, shape);
  });
  collect(before);
  const kept = (shape: WorkplaneShape): WorkplaneShape => {
    const old = known.get(shape.id);
    if (old === shape) return shape;
    let next = old ? keepDefaultName(old, shape) : shape;
    if (shape.groupedShapes?.length && shape.groupedShapes !== old?.groupedShapes) {
      const parts = shape.groupedShapes.map(kept);
      if (parts.some((part, index) => part !== shape.groupedShapes![index])) next = { ...next, groupedShapes: parts };
    }
    return next;
  };
  return after.map((shape) => (same.has(shape) ? shape : kept(shape)));
}

export function shapeAssetMenuLabel(asset: Pick<ShapeAsset, "id" | "name">): string {
  const key = Object.prototype.hasOwnProperty.call(SHAPE_MENU_LABEL_KEYS, asset.id) ? SHAPE_MENU_LABEL_KEYS[asset.id] : undefined;
  return key ? t(key) : shapeAssetLabel(asset);
}

/**
 * A library tile's tooltip and name for screen readers: its label, and for a building part's tile how many parts its
 * style has next to the whole catalogue (Issue #2510), since one tile stands for every part of its style.
 */
export function shapeAssetTileTitle(asset: Pick<ShapeAsset, "id" | "name" | "kind">): string {
  const label = shapeAssetMenuLabel(asset).replace(/\s+/g, " ");
  const count = asset.kind === "archPart" ? archPartEntryPartCount(asset.id) : 0;
  return count > 0 ? t("archPart.tileCount", { style: label, count, total: ARCH_PART_MODELS.length }) : label;
}
