"use client";

import { SOLID_COLORS } from "@/lib/solidColors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { displayY, displayYTurn, insideZ, insideZTurn } from "@/lib/displayAxes";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import { editorKeysHeld, isNonTextControl, isTypingTarget } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { SnapGridMenuItems } from "@/components/workplane/SnapGridMenu";
import { hasBrickShape, UnitsSwitch } from "@/components/workplane/UnitsSwitch";
import { guideChapterForShape, guideSectionForShape } from "@/lib/guideLinks";
import { useInspectorCard } from "@/lib/inspectorCards";
import { Info, Scissors, AlignCenter, Amphora, Boxes, ClipboardPaste, Cone, ChevronDown, ChevronUp, Copy, CopyCheck, Cylinder, Download, Eraser, Eye, EyeOff, FolderOpen, Grid3x3, ImageUp, Lamp, Lasso, Layers, Link2, Lock, Minus, Move3d, MousePointerClick, Pencil, Plus, RefreshCw, RotateCcw, Rotate3d, Ruler, Shield, ShieldCheck, Shrink, SlidersHorizontal, Spline, Split, Sprout, Tags, Trash2, TrendingDown, Unlock, Waves, X } from "lucide-react";
import { transparencySetting } from "@/lib/selectionTransparency";
import { firstInnerShapeLocked, groupHeld, holdsShapeLock } from "@/lib/shapeLock";
import { allowsTypedAboveSliderMax, selectionSizeFields, selectionTakesSizes } from "@/lib/selectionSizes";
import { createPortal } from "react-dom";
import { leaveFieldForDrag } from "@/lib/blurActiveTextField";
import { boltPinDiameter, boltSplitFits } from "@/lib/boltSplit";
import { Fragment, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type PointerEvent as ReactPointerEvent, type Dispatch, type SetStateAction } from "react";
import { DEFAULT_SKADIS_PATTERN_RIB, MAX_SKADIS_PATTERN_RIB, MIN_SKADIS_PATTERN_RIB, normalizeSkadisBoardPattern, normalizeSkadisPatternRib, SKADIS_BOARD_PATTERNS, skadisPatternRing, type SkadisBoardPattern } from "@/lib/skadisBoardPattern";
import {
  DEFAULT_GEAR_HELIX_ANGLE,
  DEFAULT_GEAR_HELIX_QUALITY,
  DEFAULT_GEAR_TEETH,
  DEFAULT_GEAR_TOOTH_SIZE,
  MAX_GEAR_HELIX_ANGLE,
  MAX_GEAR_HELIX_QUALITY,
  MIN_GEAR_HELIX_ANGLE,
  MIN_GEAR_HELIX_QUALITY,
  gearCenterHoleLimits,
  normalizeGearHelixAngle,
  normalizeBevelHelixAngle,
  normalizeRingRackHelixAngle,
  ringRackIsHelical,
  normalizeGearHelixQuality,
  normalizeGearCenterHoleSize,
  normalizeGearToothSize,
  normalizeGearToothWidth,
  normalizeGearType,
  gearTypeHasHelix,
  bevelGearIsSpiral,
  gearToothPitch,
  DEFAULT_GEAR_BACKLASH,
  involuteGearModule,
  involuteGearPair,
  gearPairFitPatches,
  gearPairKeepPatches,
  MAX_GEAR_BACKLASH,
  MAX_GEAR_PRESSURE_ANGLE,
  MIN_GEAR_PRESSURE_ANGLE,
  normalizeGearBacklash,
  normalizeGearPressureAngle,
  DEFAULT_GEAR_RIM,
  MAX_GEAR_RIM,
  MIN_GEAR_RIM,
  gearAddendum,
  gearModuleOf,
  minGearModule,
  gearSizeForModule,
  gearToothProfile,
  gearTypeIsModular,
  gearTypeIsRingOrRack,
  gearTypeIsWorm,
  gearUsesModule,
  MAX_GEAR_TEETH,
  MIN_GEAR_TEETH,
  normalizeGearRim,
  normalizeGearTeeth,
  rackMinDepth,
  rackModule,
  rackToothHeight,
  DEFAULT_WORM_DIAMETER_FACTOR,
  DEFAULT_WORM_HAND,
  DEFAULT_WORM_LENGTH,
  DEFAULT_WORM_STARTS,
  DEFAULT_WORM_THROATED,
  MAX_WORM_DIAMETER_FACTOR,
  MAX_WORM_STARTS,
  MIN_WORM_STARTS,
  minWormDiameterFactor,
  normalizeWormDiameterFactor,
  normalizeWormHand,
  normalizeWormStarts,
  normalizeWormThroated,
  DEFAULT_RATCHET_DIRECTION,
  DEFAULT_RATCHET_TOOTH_DEPTH,
  MAX_RATCHET_TOOTH_DEPTH,
  MIN_RATCHET_TOOTH_DEPTH,
  normalizeRatchetDirection,
  normalizeRatchetToothDepth,
  ratchetGearMeasures,
  wormCentreDistance,
  wormLeadAngleDegrees,
  wormPitchDiameter,
} from "@/lib/gearGeometry";
import {
  threadClearanceLimit,
  MAX_THREAD_DIAMETER,
  MAX_THREAD_QUALITY,
  MIN_THREAD_CLEARANCE,
  MIN_THREAD_DIAMETER,
  MIN_THREAD_QUALITY,
  THREAD_SIZE_GROUPS,
  THREAD_SERIES_TEXT,
  threadSeriesFor,
  normalizeThreadChamfer,
  normalizeThreadClearance,
  normalizeThreadBoltClearance,
  normalizeThreadAxialClearance,
  normalizeThreadStarts,
  normalizeThreadDepth,
  normalizeThreadFlankAngle,
  threadDepthLimits,
  MIN_THREAD_FLANK_ANGLE,
  MAX_THREAD_FLANK_ANGLE,
  threadAxialClearanceLimit,
  threadStartsLimit,
  MIN_THREAD_BOLT_CLEARANCE,
  MAX_THREAD_BOLT_CLEARANCE,
  normalizeThreadDiameter,
  normalizeThreadHand,
  normalizeThreadHead,
  normalizeThreadDrive,
  normalizeThreadHeadChamfer,
  normalizeThreadHeadHeight,
  normalizeThreadPitch,
  normalizeThreadProfile,
  normalizeThreadQuality,
  normalizeThreadRole,
  threadNaturalFootprint,
  pitchToThreadsPerInch,
  threadChamferLimits,
  threadHeadChamferLimits,
  threadHeadDiameterLimits,
  THREAD_DRIVE_BITS,
  threadDriveBitOf,
  threadDriveBitsFor,
  threadDriveSizeForBit,
  threadDriveSizeAfter,
  threadDriveSizeLimits,
  threadDriveDepthLimits,
  threadDriveFields,
  threadDriveSettings,
  threadCollarDiameterLimits,
  threadCollarFields,
  threadCollarHeightLimits,
  threadCollarSettings,
  threadDriveOutline,
  threadDriveOutlinePoints,
  threadHeadHeightAfter,
  threadHeadHeightLimits,
  threadNaturalHeight,
  threadPitchLimits,
  threadSettings,
  threadStandardSize,
  threadSizeById,
  threadSizeSettings,
  threadUsesInchPitch,
  threadsPerInchToPitch,
  type ThreadSettings, threadNutShape, threadGripFields, threadGripSettings, threadKnobNotchLimits, threadNutSizeLimits, threadWingWidthLimits } from "@/lib/threadGeometry";
import { MAX_KNOB_LOBES, MIN_KNOB_LOBES } from "@/lib/threadOutline";
import {
  DEFAULT_STAR_INNER_SIZE,
  DEFAULT_STAR_INNER_FILLET,
  DEFAULT_STAR_OUTER_FILLET,
  DEFAULT_STAR_POINTS,
  DEFAULT_STAR_QUALITY,
  MAX_STAR_FILLET,
  MIN_STAR_QUALITY,
  MAX_STAR_QUALITY,
  normalizeStarQuality,
  starMaxFilletRadii,
  starSettingsForSize,
} from "@/lib/starGeometry";
import {
  DEFAULT_HEART_TIP_FILLET,
  DEFAULT_HEART_QUALITY,
  MIN_HEART_QUALITY,
  MAX_HEART_QUALITY,
  normalizeHeartTipFillet,
  normalizeHeartQuality,
} from "@/lib/heartGeometry";
import {
  DEFAULT_CRESCENT_TIP_FILLET,
  DEFAULT_CRESCENT_QUALITY,
  MIN_CRESCENT_QUALITY,
  MAX_CRESCENT_QUALITY,
  normalizeCrescentThickness,
  normalizeCrescentTipFillet,
  normalizeCrescentQuality,
} from "@/lib/crescentGeometry";
import { DEFAULT_SECTOR_SIDES, MAX_SECTOR_SIDES, MIN_SECTOR_SIDES, normalizeSectorSides, maxSectorEndRadius, normalizeSectorAngle, normalizeSectorEndRadius, normalizeSectorInnerDiameter, sectorSettings } from "@/lib/sectorGeometry";
import {
  DEFAULT_HONEYCOMB_CELL_SIZE,
  DEFAULT_HONEYCOMB_WALL_THICKNESS,
  DEFAULT_HONEYCOMB_FRAME_WIDTH,
  MAX_HONEYCOMB_CELL_SIZE,
  MAX_HONEYCOMB_FRAME_WIDTH,
  MAX_HONEYCOMB_WALL_THICKNESS,
  MIN_HONEYCOMB_CELL_SIZE,
  MIN_HONEYCOMB_FRAME_WIDTH,
  MIN_HONEYCOMB_WALL_THICKNESS,
  normalizeHoneycombCellSize,
  normalizeHoneycombWallThickness,
  normalizeHoneycombFrameWidth,
} from "@/lib/honeycombGeometry";
import { CAGED_LADDER_LIMITS, CAGED_LADDER_MAX_HEIGHT, CAGED_LADDER_MIN_HEIGHT, CAGED_LADDER_THIN, cagedLadderLayout, normalizeCagedLadderNumber, type CagedLadderFields, type CagedLadderNumberKey } from "@/lib/cagedLadder";
import { cagedLadderSettingsPatch } from "@/lib/cagedLadderEdit";
import { ENTRY_STAIRS_LIMITS, ENTRY_STAIRS_RAILINGS, ENTRY_STAIRS_THIN, entryStairsLayout, normalizeEntryStairsNumber, normalizeEntryStairsRailing, normalizeEntryStairsStyle, type EntryStairsFields, type EntryStairsNumberKey } from "@/lib/entryStairs";
import { entryStairsSettingsPatch } from "@/lib/entryStairsEdit";
import { HOUSE_ROOF_LIMITS, HOUSE_ROOF_MAX_HOUSE, HOUSE_ROOF_MIN_HOUSE, HOUSE_ROOF_TYPES, houseRoofHouse, houseRoofIsBroken, houseRoofSettings, normalizeHouseRoofNumber, normalizeHouseRoofType, type HouseRoofFields, type HouseRoofNumberKey } from "@/lib/houseRoof";
import { houseRoofSettingsPatch, type HouseRoofHouseChange } from "@/lib/houseRoofEdit";
import { GRATING_PLATFORM_EDGES, GRATING_PLATFORM_LIMITS, GRATING_PLATFORM_OPENINGS, GRATING_PLATFORM_RAIL_KEY, gratingPlatformLayout, normalizeGratingPlatformBarsAlong, normalizeGratingPlatformGrating, normalizeGratingPlatformNumber, normalizeGratingPlatformOpening, type GratingPlatformFields, type GratingPlatformNumberKey, type GratingPlatformSwitchKey } from "@/lib/gratingPlatform";
import { gratingPlatformSettingsPatch } from "@/lib/gratingPlatformEdit";
import { BRICK_COMMON_SIZES, BRICK_GEAR_MAX_SIZE, BRICK_LIMITS, BRICK_PIN_MAX_LENGTH, brickGearPlan, brickHasFixedHeight, brickHasNoStuds, brickIsAdapter, brickIsMotionPart, brickIsOneWide, brickMeasures, BRICK_SCALES, BRICK_STUDS, BRICK_TYPES, brickNaturalSize, brickSettings, brickSlopeAngle, brickWarnings, normalizeBrickNumber, normalizeBrickScale, normalizeBrickStuds, normalizeBrickType, type BrickFields, type BrickNumberKey } from "@/lib/brick";
import { brickSettingsPatch } from "@/lib/brickEdit";
import { BRAILLE_GRADES, BRAILLE_ISO_DEFAULTS, BRAILLE_ISO_RANGES, BRAILLE_LIMITS, BRAILLE_MAX_TEXT_LENGTH, brailleIsIsoDefault, brailleIsoOutOfRangeKeys, brailleLayout, brailleSettings, normalizeBrailleGrade, normalizeBrailleNumber, normalizeBraillePlate, normalizeBrailleText, type BrailleFields, type BrailleGrade, type BrailleIsoKey } from "@/lib/braille";
import { brailleSettingsPatch } from "@/lib/brailleEdit";
import { isLiblouisLoaded, loadLiblouis, onLiblouisReady, translateBrailleGrade2, translateBrailleGrade2Sync } from "@/lib/brailleLiblouis";
import { MAX_VESA_HOLE, MAX_VESA_THICKNESS, MIN_VESA_HOLE, MIN_VESA_THICKNESS, VESA_SPACINGS, maxVesaCorner, normalizeVesaCorner, normalizeVesaHole, normalizeVesaSpacing, vesaLayout, vesaMinSize } from "@/lib/vesaPlate";
import { DEFAULT_WINDOW_FRAME_COLUMNS, DEFAULT_WINDOW_FRAME_DIVIDER, DEFAULT_WINDOW_FRAME_ROWS, DEFAULT_WINDOW_FRAME_BORDER, normalizeWindowFrameBar, normalizeWindowFrameCount, WINDOW_FRAME_MAX_BAR, WINDOW_FRAME_MAX_CELLS, WINDOW_FRAME_MIN_BAR, WINDOW_FRAME_THIN_BAR, windowFrameLayout } from "@/lib/windowFrameLayout";
import { DEFAULT_PIPE_CLAMP_WALL, MAX_PIPE_CLAMP_DIAMETER, MAX_PIPE_CLAMP_SLOT_PITCH, MAX_PIPE_CLAMP_SLOT_WIDTH, MAX_PIPE_CLAMP_SPACER_THICKNESS, MIN_PIPE_CLAMP_SPACER_THICKNESS, normalizePipeClampSpacer, normalizePipeClampSpacerThickness, MIN_PIPE_CLAMP_SLOT_DEPTH, MIN_PIPE_CLAMP_SLOT_PITCH, MIN_PIPE_CLAMP_SLOT_WIDTH, normalizePipeClampSlotDepth, normalizePipeClampSlotPitch, normalizePipeClampSlots, normalizePipeClampSlotWidth, MAX_PIPE_CLAMP_GAP, MAX_PIPE_CLAMP_PLAY, MAX_PIPE_CLAMP_SCREW_ROWS, MAX_PIPE_CLAMP_WALL, MIN_PIPE_CLAMP_DIAMETER, MIN_PIPE_CLAMP_GAP, MIN_PIPE_CLAMP_PLAY, MIN_PIPE_CLAMP_SCREW_ROWS, MIN_PIPE_CLAMP_WALL, normalizePipeClampDiameter, normalizePipeClampDiameter2, normalizePipeClampScrewRows, normalizePipeClampGap, normalizePipeClampNutPocket, normalizePipeClampParts, normalizePipeClampPlay, normalizePipeClampScrewSize, normalizePipeClampSingleEar, normalizePipeClampSinkHead, normalizePipeClampWall, PIPE_CLAMP_SCREW_SIZES, pipeClampPlan } from "@/lib/pipeClamp";
import {
  DEFAULT_ROUNDED_BOX_CORNER_FILLET,
  DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET,
  DEFAULT_ROUNDED_BOX_QUALITY,
  MIN_ROUNDED_BOX_QUALITY,
  MAX_ROUNDED_BOX_QUALITY,
  normalizeCornerFillet,
  normalizeCornerFillets,
  normalizeEndFillets,
  normalizeTopBottomFillet,
  normalizeRoundedBoxQuality,
} from "@/lib/roundedBoxGeometry";
import {
  MAX_BENT_TUBE_BEND_ANGLE,
  MAX_BENT_TUBE_QUALITY,
  MAX_BENT_TUBE_ROLL,
  MAX_BENT_TUBE_SEGMENTS,
  MIN_BENT_TUBE_QUALITY,
  MIN_BENT_TUBE_SIZE,
  bentTubeNaturalDimensions,
  bentTubeParameterPatch,
  bentTubeProfileRadii,
  bentTubeSelfIntersects,
  bentTubeSettings,
  bentTubeWallLimits,
  minBentTubeBendRadius,
  normalizedBentTubeFields,
} from "@/lib/bentTubeGeometry";
import { alignBounds } from "@/lib/alignSize";
import { fullCircleWrapDiameter } from "@/lib/cylinderWrap";
import type { CylinderWrapPreview } from "@/components/workplane/CylinderWrapPreviewOverlay";
import { displayStepFromMillimeters, formatLengthShort, formatLengthWithUnit, formatFractionalInches, formatLengthMm, showsInchFractions, displayToMillimeters, formatMeasurementNumber, lengthDisplayUnit, measurementOptionLabel, millimetersToDisplay, parseMeasurementInput, resolveMeasurementInput, percentInput, endsInPercent, parseLengthInput, lengthInputText } from "@/lib/measurementUnits";
import { getLanguage, numberLocale, shownNumber, t, tPlural, type MessageKey } from "@/lib/i18n";
import { portOfScrewHoleGroup } from "@/lib/editorPortScrewHoles";
import { comboLabel } from "@/lib/keyNames";
import { localizedError, localizedErrorDetail } from "@/lib/userErrors";
import { normalizeHexColor } from "@/lib/coloredImport";
import { displayShapeName, makeShapeFromAsset, renamedShapeName, shapeAssetDefaultDimensions, shapeKindLabel, typedNamePatch, washerAsset } from "@/lib/shapeCatalog";
import { foldTyped } from "@/lib/commandSearch";
import { cylinderToEllipsePatch } from "@/lib/cylinderToEllipse";
import { copiedSurfaceTexture, onSurfaceTextureDefaultChanged, onSurfaceTextureRemembered, pastedSurfaceTexture, portableSurfaceTexture, rememberSurfaceTexture, resetSurfaceTextureDefault, saveSurfaceTextureDefault, savedSurfaceTextureDefault, surfaceTextureStart } from "@/lib/surfaceTextureMemory";
import { normalizeSurfaceTexture, surfaceTextureToChange, SURFACE_TEXTURE_AXES, SURFACE_TEXTURE_CAP_EDGES, SURFACE_TEXTURE_CAP_STYLES, SURFACE_TEXTURE_CARBON_WEAVES, SURFACE_TEXTURE_BARK_TYPES, SURFACE_TEXTURE_BRICK_BONDS, SURFACE_TEXTURE_BUMP_GRIDS, SURFACE_TEXTURE_CRACK_STARTS, SURFACE_TEXTURE_TOPO_DEPTH, SURFACE_TEXTURE_TOPO_STYLES, SURFACE_TEXTURE_CRACK_STYLES, SURFACE_TEXTURE_DEFAULTS, SURFACE_TEXTURE_DETAILS, SURFACE_TEXTURE_DIRECTIONS, SURFACE_TEXTURE_EVEN_PATTERNS, SURFACE_TEXTURE_IMAGES, SURFACE_TEXTURE_LIMITS, SURFACE_TEXTURE_MASK_MODES, SURFACE_TEXTURE_PROFILES, SURFACE_TEXTURE_PROJECTIONS, SURFACE_TEXTURE_STARTERS, SURFACE_TEXTURE_TILINGS, SURFACE_TEXTURE_SIDING_BOARDS, SURFACE_TEXTURE_ROOF_TYPES, SURFACE_TEXTURE_TIMBER_BRACINGS, SURFACE_TEXTURE_WOOD_CUTS, SURFACE_TEXTURE_WOOD_TYPES, surfaceTextureImageTile, type SurfaceTextureFace, type SurfaceTextureMaskMode, type SurfaceTexturePattern, type SurfaceTextureRegion, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { SURFACE_TEXTURE_OWN_IMAGE_SIZE, surfaceTextureOwnImage } from "@/lib/surfaceTextureImages";
import { ownImageOutline, SURFACE_IMAGE_OUTLINE_RASTER } from "@/lib/surfaceImageOutline";
import { BARK_STARTS, WOOD_RINGS } from "@/lib/surfaceTextureWood";
import { hasZoneDeform, offersKeepShapeZone } from "@/lib/keepShapeZone";
import { offersSurfaceTextureMask, SURFACE_TEXTURE_LABELS, surfacePatternColor, surfacePatternLabel, surfacePatternPartOf, surfacePatternPartWay, shapeUnderSurfaceTexture, surfaceTextureEntry, surfaceTextureLayerPlaced } from "@/lib/surfaceTextureShape";
import { LIMITS as VASE_LIMITS, MATERIALS as VASE_MATERIALS, floorLayout, isPicturePattern as isVasePicturePattern, isReliefPattern as isVaseReliefPattern, lidSafeZoneTo, type VaseChoiceKey, type VaseNumberKey } from "@/lib/vase/vase-geometry.mjs";
import { isComputedPattern } from "@/lib/vase/vase-computed-patterns.mjs";
import { OWN_TEXT_LENGTH, normalizeOwnPicture } from "@/lib/vase/vase-own-picture.mjs";
import { VASE_PURPOSE_PROFILES, normalizeVaseSettings, vaseFeetCountPatch, vasePurposeChoice, vaseSettingsInFrame, type VaseSettings } from "@/lib/vaseSettings";
import { applyVaseChange, beginVaseDraft, usePendingVase, usePendingVaseSize, vaseAsAsked, type VaseHold } from "@/lib/vaseDraft";
import { vaseSettingsWithTextPicture } from "@/lib/vaseRelief";
import { IconOptionSelector } from "@/components/workplane/IconOptionSelector";
import { LeafEditor, PatternPicture } from "@/components/workplane/VasePatternParts";
import { VaseDrawingWindow } from "@/components/workplane/VaseDrawingWindow";
import { VasePrintReport } from "@/components/workplane/VasePrintReport";
import { vaseNote } from "@/lib/vaseNotes";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { fromPrinterPlay, printerPlayShapeRows, withPrinterPlay } from "@/lib/printerPlay";
import { halfToothBoreRotation, MAX_BORE_CLEARANCE, MAX_BORE_TEETH, MIN_BORE_TEETH, normalizeBoreClearance, normalizeBoreFlat, normalizeBoreRotation, normalizeBoreTeeth, normalizeShaftBoreForm, SHAFT_PRESETS, shaftPresetOf, type ShaftBoreForm } from "@/lib/shaftBore";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import { MAX_SCREW_HOLE_ANGLE, MIN_SCREW_HOLE_ANGLE, maxScrewHoleChamfer, maxScrewHoleRecess, normalizeScrewHoleAngle, normalizeScrewHoleChamfer, normalizeScrewHoleHeadDepth, normalizeScrewHoleRecess, normalizeScrewHoleShaft, screwHoleHeightForLengthBelowHead, screwHoleLengthBelowHead, screwHoleSlotMeasures } from "@/lib/screwHoleGeometry";
import { DEFAULT_DRILL_POINT_ANGLE, DRILL_POINT_ANGLES, MAX_DRILL_POINT_ANGLE, MIN_DRILL_POINT_ANGLE, normalizeDrillPointAngle, shapeDrillPointLength, shapeTakesDrillPoint } from "@/lib/drillPoint";
import { boxTakesFirstRounding, DEFAULT_CORNER_RELIEF, MAX_CORNER_RELIEF, MIN_CORNER_RELIEF, normalizeCornerRelief, shapeTakesCornerRelief } from "@/lib/cornerRelief";
import { FLARE_KINDS, MAX_SHAPE_FLARE, MIN_SHAPE_FLARE, normalizeShapeFlare, shapeTakesFlare, startingShapeFlare } from "@/lib/shapeFlare";
import { sizesFirst } from "@/lib/shapePropertyOrder";
import { MAX_TEARDROP_TIP_ANGLE, MIN_TEARDROP_TIP_ANGLE, normalizeTeardropTipAngle, teardropHeightForTipAngle, teardropTipAngle } from "@/lib/teardropGeometry";
import { keyholeMeasures, MIN_KEYHOLE_LIP, MIN_KEYHOLE_MARGIN, normalizeKeyholeLip, normalizeKeyholeShank } from "@/lib/keyholeShape";
import { arrowMeasures, arrowStylePatch, maxArrowHead, maxArrowHeadWidth, MAX_ARROW_ANGLE, MIN_ARROW_ANGLE, MIN_ARROW_HEAD, MIN_ARROW_SHAFT, normalizeArrowStyle } from "@/lib/arrowShape";
import { coveLand, coveMaxLand, coveMinRadius, coveRadius, normalizeCoveLand, normalizeCoveRadius } from "@/lib/coveGeometry";
import { ARCH_PART_CATEGORIES, ARCH_PART_LIMITS, ARCH_PART_MAX_TEXT, ARCH_PART_MODELS, ARCH_PART_SCALES, archPartProportionPatch, archPartScale, archPartScalePatch, archPartHasCutout, archPartModelOf, archPartAutoBarWidth, archPartBarWidthMax, archPartShowsBarWidth, archPartModelText, archPartOffers, archPartParams } from "@/lib/archPartShape";
import { archPartModelPatch, archPartSettingsPatch } from "@/lib/archPartWall";
import { rememberArchPartScale } from "@/lib/archPartScaleMemory";
import { pictureFrameHangerLayout, PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameTurnLayout } from "@/lib/pictureFrame/frameHolders";
import { PICTURE_FRAME_EDGES, PICTURE_FRAME_FORMATS, PICTURE_FRAME_GLASSES, PICTURE_FRAME_HANGERS, PICTURE_FRAME_LIMITS, PICTURE_FRAME_OUTLINES, PICTURE_FRAME_PICTURES, PICTURE_FRAME_PROFILES, PICTURE_FRAME_TURN_BUTTONS, normalizePictureFrameSettings, pictureFrameDims, type PictureFrameNumberKey, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFramePair, PICTURE_FRAME_PAIR } from "@/lib/pictureFrame/framePair";
import { pictureFrameSettingsPatch, pictureFrameSwapPatch } from "@/lib/pictureFrameEdit";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { MAX_WEDGE_ANGLE, MIN_WEDGE_ANGLE, wedgeAngle, wedgeHeightForAngle } from "@/lib/wedgeAngle";
import { MAX_PORT_CLEARANCE, maxPortCorner, normalizePortClearance, normalizePortCorner, PORT_PRESET_ORDER, PORT_PRESETS, portPresetFor, portPresetSize, type PortPreset } from "@/lib/portGeometry";
import {
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_HEIGHT,
  DEFAULT_SKADIS_PLATE,
  DEFAULT_SKADIS_SPACER,
  DEFAULT_SKADIS_WIDTH,
  MAX_SKADIS_BOARD,
  MAX_SKADIS_CLEARANCE,
  MAX_SKADIS_CORNER_RADIUS,
  MAX_SKADIS_FLOOR,
  MAX_SKADIS_SPACER,
  MAX_SKADIS_WALL,
  MIN_SKADIS_BOARD,
  MIN_SKADIS_WALL,
  normalizeSkadisBoard,
  normalizeSkadisSlotChamfer,
  normalizeSkadisSplitBed,
  normalizeSkadisOpenEdges,
  skadisOpenEdgesValue,
  skadisOpenBoardSize,
  SKADIS_OPEN_PERIOD,
  type SkadisBoardEdge,
  MAX_SKADIS_SLOT_CHAMFER,
  MIN_SKADIS_SPLIT_BED,
  MAX_SKADIS_SPLIT_BED,
  DEFAULT_SKADIS_SPLIT_BED,
  MIN_SKADIS_SCREW_SPACING,
  MAX_SKADIS_SCREW_SPACING,
  MIN_SKADIS_SCREW_SIZE,
  MAX_SKADIS_SCREW_SIZE,
  DEFAULT_SKADIS_SCREW_SIZE,
  normalizeSkadisScrewSize,
  normalizeSkadisDividers,
  normalizeSkadisDividerThickness,
  skadisDividerPlan,
  DEFAULT_SKADIS_DIVIDER_THICKNESS,
  SKADIS_INSERT_PLATE,
  SKADIS_INSERT_PLAY,
  MAX_SKADIS_DIVIDERS,
  MIN_SKADIS_DIVIDER_THICKNESS,
  MAX_SKADIS_DIVIDER_THICKNESS,
  MIN_SKADIS_DIVIDER_HEIGHT,
  skadisScrewHole,
  normalizeSkadisScrewSpacing,
  skadisBoardPieces,
  normalizeSkadisClearance,
  normalizeSkadisCornerRadius,
  normalizeSkadisArm,
  normalizeSkadisArmThickness,
  normalizeSkadisFillet,
  normalizeSkadisForkGap,
  normalizeSkadisHookStyle,
  normalizeSkadisOpening,
  normalizeSkadisRound,
  normalizeSkadisTip,
  MAX_SKADIS_ARM,
  MAX_SKADIS_ARM_THICKNESS,
  MAX_SKADIS_FORK_GAP,
  MAX_SKADIS_OPENING,
  MAX_SKADIS_TIP,
  MIN_SKADIS_ARM,
  MIN_SKADIS_ARM_THICKNESS,
  MIN_SKADIS_FORK_GAP,
  MIN_SKADIS_OPENING,
  SKADIS_HOOK_STYLES,
  skadisArmReach,
  type SkadisHookStyle,
  normalizeSkadisFloor,
  normalizeSkadisPart,
  normalizeSkadisWall,
  SKADIS_PART_START,
  skadisBoardLayout,
  skadisDepthForHolder,
  skadisDepthForPlate,
  skadisHolderDepth,
  MAX_SKADIS_HOOK_MARK_COLUMNS,
  MAX_SKADIS_HOOK_MARK_ROWS,
  skadisHookCells,
  skadisHookCounts,
  skadisHookMarksFor,
  skadisHookMarksWith,
  skadisHasSnapLock,
  skadisSnapLockBox,
  skadisHookMinimum,
  skadisHookRows,
  skadisLayout,
  type SkadisHookMark,
  type SkadisLayout,
  skadisMaxFillet,
  skadisMaxRound,
  skadisMinimumSize,
  skadisPlateThickness,
  skadisSpacer,
  type SkadisPart,
  skadisLabelPlan,
  skadisHasLabel,
  normalizeSkadisNotchWidth,
  normalizeSkadisNotchDepth,
  MIN_SKADIS_LABEL,
  MAX_SKADIS_LABEL,
  MIN_SKADIS_LABEL_THICKNESS,
  MAX_SKADIS_LABEL_THICKNESS,
  MIN_SKADIS_NOTCH_WIDTH,
  MAX_SKADIS_NOTCH_WIDTH,
  MIN_SKADIS_NOTCH_DEPTH,
  MAX_SKADIS_NOTCH_DEPTH,
  SKADIS_LABEL_PLAY,
  SKADIS_LABEL_LIP,
  MAX_SKADIS_RAIL_DEPTH,
  MIN_SKADIS_RAIL_DEPTH,
  MIN_SKADIS_RAIL_HEIGHT,
  MIN_SKADIS_RAIL_WIDTH,
  normalizeSkadisRailDepth,
  normalizeSkadisRailSlot,
  SKADIS_RAIL_SLOTS,
  skadisPartWithoutHooks,
  skadisJoinerLayout,
  skadisJoinerPlate,
  MIN_SKADIS_JOINER,
  MIN_SKADIS_JOINER_PLATE,
  DEFAULT_SKADIS_JOINER_PLATE,
  skadisEdgeJoinerDepth,
  snapPegArm,
  snapPegSize,
  type SnapPegOptions,
  skadisEdgeJoinerPlate,
  MIN_SKADIS_EDGE_JOINER_WIDTH,
  MIN_SKADIS_EDGE_JOINER_HEIGHT,
  SKADIS_EDGE_JOINER_LIP,
  skadisRailSlots,
  MAX_OPEN_GRID_CELLS,
  T_CLIP_FLUSH_WIDTH,
  T_CLIP_HEAD_WIDTH,
  T_CLIP_SEAT_HOLE,
  T_CLIP_SEAT_THICKNESS,
  MAX_T_CLIP_SEAT_WALL,
  normalizeTClipSeatWall,
  tClipBoard,
  tClipIsFlush,
  tClipLength,
  OPEN_GRID_FULL,
  OPEN_GRID_LITE,
  OPEN_GRID_PITCH,
  OPEN_GRID_SNAP_FULL,
  OPEN_GRID_SNAP_LITE,
  openGridCells,
  openGridIsLite,
  openGridScrewNodes,
} from "@/lib/skadisGeometry";
import { MAX_DOVETAIL_CLEARANCE, maxDovetailNeckWidth, minDovetailNeckWidth, normalizeDovetailClearance, normalizeDovetailNeckWidth } from "@/lib/dovetailGeometry";
import { DEFAULT_SKETCH_STROKE, MAX_SKETCH_STROKE_WIDTH, MIN_SKETCH_STROKE_EDGE, MIN_SKETCH_STROKE_WIDTH, normalizeSketchStroke, SKETCH_STROKE_JOINS } from "@/lib/sketchStroke";
import { isTextEdgeSide, MAX_EDGED_TEXT_LENGTH, MAX_TEXT_EDGE, maxTextEdgeSize, MIN_TEXT_EDGE, normalizeTextEdge, SLOW_BOTH_EDGES_LENGTH, TEXT_EDGE_SIDES, textAllowsEdge, textEdgeBuildsSlowly, textEdgeSide, textHasEdge } from "@/lib/textEdge";
import { lengthFieldWheelStep, wheelBaseStep, wheelNextValue, wheelTurn } from "@/lib/wheelValueStep";
import { proportionsKeptOnce, withCenterKeptOnce, withProportionsKeptOnce } from "@/lib/keepProportions";
import { textEdgeFootFloats, textHasFill } from "@/lib/textFill";
import { TEXT_FILL_CHOICES, textFillChoice, textLineSettingsInView, textStrokeForChoice, textStrokeWider, type TextFillChoice } from "@/lib/textFillChoice";
import { apartAlong, MAX_TEXT_LAYERS, MAX_TEXT_LAYER_GROW, MIN_TEXT_LAYER_HEIGHT, nameTagKeyringAlongLimit, namesFromList, spreadSameSideKeyrings, type NameTagKeyring, type TagFlush, type TextLayer } from "@/lib/textLayers";
import { DEFAULT_FLUSH_DEPTH, flushDepthFor, MAX_FLUSH_DEPTH, MIN_FLUSH_DEPTH, MIN_FLUSH_FLOOR } from "@/lib/flushLayers";
import { iconKeyringAlongLimit } from "@/lib/sketchKeyring";
import { DEFAULT_KEYRING_DIAMETER, curvedRadiusPatch, startingTextPath, MAX_TEXT_LETTER_WIDTH, MAX_TEXT_SPACING, MIN_KEYRING_DIAMETER, MIN_TEXT_LETTER_WIDTH, MIN_TEXT_SPACING, oppositeKeyringSide, TEXT_KEYRING_SIDES } from "@/lib/textGeometry";
import { DEFAULT_TEXT_BLOCK_GAP, MAX_TEXT_BLOCK_GAP, MAX_TEXT_BLOCK_LINES, MAX_TEXT_BLOCK_STEP, MIN_TEXT_BLOCK_STEP, TEXT_BLOCK_ALIGNS, textBlockLines, type TextBlockAlign, type TextBlockOptions } from "@/lib/textBlock";
import { limitedText, MAX_TEXT_LENGTH } from "@/lib/textLength";
import { addTextLayer, MAX_LETTER_SIZE, MIN_LETTER_SIZE, MIN_NAME_TAG_LAYERS, NAME_TAG_GAP, NAME_TAG_LAYERS, NAME_TAG_LETTER_SIZE, nameTagFinishedWidth, nameTagLetterSizeFor, removeTextLayer, tagHasLayerSteps, textBaselineKeepShift, textLetterSize, textLetterSizePatch, textKerningPatch, textSpacingPatch, textWordsPatch, type NameTagStack } from "@/lib/nameTag";
import { FONT_MANAGER_OPTION, requestFontManager } from "@/lib/fontManagerEvents";
import { previewTextFont } from "@/lib/fontPreviewEvents";
import { isColorHoverPointer, onShapeColorPreview, previewShapeColor } from "@/lib/colorPreviewEvents";
import { FontPicker } from "@/components/workplane/FontPicker";
import { SurfacePatternPicker } from "@/components/workplane/SurfacePatternPicker";
import { QR_BYTE_CAPACITY, qrByteLength, qrTextFits, type QrCodeSettings } from "@/lib/qrCode";
import { ENERGY_CHAIN_SIZES, energyChainLength, energyChainSpec, linksForLength, MAX_CHAIN_PIN_PLAY, maxChainLinks, MIN_CHAIN_LINKS, MIN_CHAIN_PIN_PLAY, normalizeEnergyChain } from "@/lib/energyChain";
import type { EnergyChainSettings, EnergyChainSize } from "@/types/layerling";
import type { ToolInsertSettings } from "@/lib/toolInsert";
import { FOLDING_HANDLE_LIMITS, FOLDING_HANDLE_MOUNTS, foldingHandleMaxPin, foldingHandleMinReach, foldingHandleSize, normalizeFoldingHandleSettings, type FoldingHandleSettings } from "@/lib/foldingHandle";
import { FRENCH_CLEAT_LIMITS, FRENCH_CLEAT_PARTS, frenchCleatMaxHead, frenchCleatMaxScrews, frenchCleatMinHeight, frenchCleatSize, normalizeFrenchCleatSettings, type FrenchCleatSettings } from "@/lib/frenchCleat";
import { FAN_LABEL_KEYS, FAN_ORDER, FANS, MAX_FAN_CLEARANCE, MAX_FAN_REACH, normalizeFanSettings, type FanSettings, type FanType } from "@/lib/fans";
import { PATTIES_MIN_HEIGHT, pattiesBaseThickness, pattiesPlanOfShape, pattiesSettingsOfShape } from "@/lib/pattiesGeometry";
import { PattiesMotifLoader } from "@/components/workplane/PattiesMotifLoader";
import {
  PATTIES_CELLS,
  PATTIES_LAYOUTS,
  PATTIES_MAX_BASE,
  PATTIES_ALTERNATES,
  PATTIES_MAX_COUNT,
  PATTIES_MAX_FAN,
  PATTIES_MAX_FRAME,
  PATTIES_MAX_CHAMFER,
  PATTIES_MAX_SHAKE_TURN,
  PATTIES_MAX_GAP,
  PATTIES_MAX_HUB,
  PATTIES_MAX_ROWS,
  PATTIES_MAX_SEED,
  PATTIES_MAX_SIDES,
  PATTIES_MAX_TILT,
  PATTIES_MIN_BASE,
  PATTIES_MIN_COUNT,
  PATTIES_MIN_FAN,
  PATTIES_GAP_STEP,
  pattiesMinGap,
  PATTIES_MODES,
  PATTIES_MOTIFS,
  PATTIES_MAX_CORNERS,
  PATTIES_MIN_CORNERS,
  PATTIES_OUTLINES,
  PATTIES_PATTERNS,
  PATTIES_PRESETS,
  pattiesFan,
  pattiesFigures,
  pattiesMinSides,
  pattiesPatternFixed,
  pattiesPatternUses,
  pattiesShapePatch,
  pattiesTiltApplies,
  type PattiesSettings,
} from "@/lib/pattiesPattern";
import { MAX_SBC_BUTTON_REACH, MAX_SBC_CLEARANCE, MAX_SBC_REACH, MAX_SBC_UP_REACH, MIN_SBC_UP_REACH, normalizeSbcBoardSettings, SBC_BOARDS, SBC_BOARD_ORDER, sbcBoardHasButtons, sbcBoardHasGpio, sbcBoardHasLens, sbcBoardHasRibbon, type SbcBoardSettings, type SbcBoardType } from "@/lib/sbcBoards";
import { DEFAULT_BACK_DEPTH, DEFAULT_BACK_FILL, DEFAULT_BACK_SIZE, MAX_BACK_LENGTH, MAX_BACK_SIZE, MIN_BACK_DEPTH, MIN_BACK_SIZE, normalizeTagBack, tagBackLines, tagBackMaxDepth } from "@/lib/tagBack";
import { ICON_TAG_LAYERS, iconLayersReach, iconTagFinishedWidth, iconTagFitCount, layersOnlyRecolored, MAX_ICON_TAG_WIDTH, MAX_ICON_TAGS, MIN_ICON_TAG_WIDTH, normalizeIconTagCount, type IconLayerStack } from "@/lib/iconTag";
import { iconSourceFromFile, PICTURE_FILE_ACCEPT } from "@/lib/pictureIcon";
import { DEFAULT_TEXT_LOGO_COLOR, MAX_TEXT_LOGO_SIZE, MIN_TEXT_LOGO_SIZE, TEXT_LOGO_PLACES, textTakesLogo } from "@/lib/textLogo";
import { customFontList, textFontLabel } from "@/lib/textFonts";
import { SURFACE_TEXT_FONTS } from "@/lib/surfaceTextOutline";
import { MIN_SLOT_END_RATIO, normalizeSlotEndRatio, taperedSlotOutline } from "@/lib/slotGeometry";
import { loftEffectiveLips, loftLipLimit, loftMeasures, loftMiddlesWithCount, MAX_LOFT_MIDDLES, normalizeLoftThrough, loftShapePatch, loftTiltLimit, loftWallLimits, MAX_LOFT_SEGMENTS, MIN_LOFT_TOP_WALL, MAX_LOFT_SIDES, MAX_LOFT_TWIST, MIN_LOFT_SEGMENTS, MIN_LOFT_SIDES, MIN_LOFT_SIZE, normalizeLoftOutline, type LoftMeasures } from "@/lib/loftGeometry";
import { MAX_KNURL_ANGLE, MIN_KNURL_ANGLE, MIN_KNURL_COUNT, MIN_KNURL_DEPTH, MIN_KNURL_DIAMETER, MIN_KNURL_HEIGHT, knurlSettings, maxKnurlChamfer, maxKnurlCount, maxKnurlDepth, maxRoundKnurlDepth, normalizeKnurlAngle, normalizeKnurlChamfer, normalizeKnurlCount, normalizeKnurlDepth, normalizeKnurlPattern } from "@/lib/knurlGeometry";
import {
  DEFAULT_GRIDFINITY_LABEL_CORNER,
  DEFAULT_GRIDFINITY_LABEL_CORNER_SIZE,
  GRIDFINITY_BASEPLATE_RADIUS,
  GRIDFINITY_BIN_RADIUS,
  GRIDFINITY_DRAWER_CLEARANCE,
  GRIDFINITY_LABEL_OUTSIDE_KEYS,
  GRIDFINITY_LABEL_TEXT_KEYS,
  GRIDFINITY_LABEL_WALL_KEYS,
  GRIDFINITY_LABEL_WEDGE_ANGLE_STEP,
  GRIDFINITY_LABEL_WEDGE_PULL_KEYS,
  GRIDFINITY_OPEN_WALL_KEYS,
  GRIDFINITY_PADDING_KEYS,
  GRIDFINITY_SCOOP_WALL_KEYS,
  MAX_GRIDFINITY_DIVIDER_THICKNESS,
  MAX_GRIDFINITY_HEIGHT_UNITS,
  MAX_GRIDFINITY_LABEL_TEXT_LENGTH,
  MAX_GRIDFINITY_LABEL_WEDGE_ANGLE,
  MAX_GRIDFINITY_LABEL_WEDGE_PULL,
  MAX_GRIDFINITY_LIP_CHAMFER,
  MAX_GRIDFINITY_PADDING,
  MAX_GRIDFINITY_SWALLOWTAIL_CLEARANCE,
  DEFAULT_GRIDFINITY_CLIP_COUNT,
  MAX_GRIDFINITY_CLIP_COUNT,
  MAX_GRIDFINITY_TRAY_HEIGHT,
  MIN_GRIDFINITY_COMPARTMENT_LABEL_LENGTH,
  MIN_GRIDFINITY_COMPARTMENT_LABEL_MM,
  MIN_GRIDFINITY_DIVIDER_HEIGHT,
  MIN_GRIDFINITY_DIVIDER_THICKNESS,
  MIN_GRIDFINITY_DRAWER,
  MIN_GRIDFINITY_LABEL_CORNER_SIZE,
  MIN_GRIDFINITY_LABEL_HEIGHT_UNITS,
  MIN_GRIDFINITY_LABEL_TEXT_SIZE,
  MIN_GRIDFINITY_LABEL_WEDGE_ANGLE,
  MIN_GRIDFINITY_LABEL_WEDGE_PULL,
  MIN_GRIDFINITY_LABEL_WIDTH,
  MIN_GRIDFINITY_SCOOP_RADIUS,
  MIN_GRIDFINITY_STRIP,
  MIN_GRIDFINITY_TRAY_SIZE,
  MIN_GRIDFINITY_UNITS,
  MIN_GRIDFINITY_WALL_THICKNESS,
  type GridfinityAxis,
  type GridfinityLabelTextPlace,
  type GridfinityShapeFields,
  type GridfinityWall,
  gridfinityCompartmentCount,
  gridfinityCompartmentCountPatch,
  gridfinityCompartmentLabel,
  gridfinityCompartmentLabelCell,
  gridfinityCompartmentLabelLeftOut,
  gridfinityCompartmentLabelMaxWidth,
  gridfinityCompartmentMax,
  gridfinityCompartmentParts,
  gridfinityCompartmentPartsMax,
  gridfinityCompartmentSplitPatch,
  gridfinityCompartments,
  gridfinityBinCornerFits,
  gridfinityBinCornerRadius,
  gridfinityCornerRadius,
  gridfinityDividerFits,
  gridfinityDividerHeight,
  gridfinityDividerLimits,
  gridfinityDividerPositionPatch,
  gridfinityDividerPositions,
  gridfinityDividerThickness,
  gridfinityDrawerMax,
  gridfinityDrawerPatch,
  gridfinityDrawerRoom,
  gridfinityDrawerSize,
  gridfinityFloorFits,
  gridfinityFloorFullHeight,
  gridfinityFloorHeight,
  gridfinityFloorMaxHeight,
  gridfinityFloorMinHeight,
  gridfinityLabelCornerSize,
  gridfinityLabelFits,
  gridfinityLabelShelvesSet,
  gridfinityLabelLength,
  gridfinityLabelOutsideSlot,
  gridfinityLabelLimits,
  gridfinityLabelOutsideChoices,
  gridfinityLabelOutsidePieces,
  gridfinityLabelOutsideStates,
  gridfinityLabelWedgePatch,
  gridfinityLabelWedgeReach,
  gridfinityLabelMaxCornerSize,
  gridfinityLabelMaxWidth,
  gridfinityLabelTextPlaces,
  gridfinitySwapLabels,
  gridfinityLabelWidth,
  gridfinityLipChamfer,
  gridfinityLipStoppers,
  gridfinityMaxUnits,
  gridfinityBedReach,
  gridfinityTrayMax,
  gridfinityTrayMinHeight,
  gridfinityTrayRimFits,
  type GridfinityBed,
  gridfinityOpenFits,
  gridfinityOpening,
  gridfinityOpeningCornerSize,
  gridfinityOpeningFits,
  gridfinityOpeningLimits,
  gridfinityOpeningMaxCornerSize,
  gridfinityOpeningPatch,
  gridfinityOutlineLimit,
  gridfinityOutlineNeedsLargePlate,
  gridfinityOutlineRemovalPatch,
  gridfinityPaddingKeepDrawerPatch,
  gridfinityPaddingPatch,
  gridfinityPaddingToSidePatch,
  gridfinityPuzzleSides,
  GRIDFINITY_OVERHANG_KEYS,
  gridfinityOverhangChamfer,
  gridfinityOverhangChamferMax,
 
  gridfinityOverhangPatch,
  gridfinityPartLimits,
  gridfinityPartPositionPatch,
  gridfinityPartPositions,
  gridfinityOverhangSupportSides,
  gridfinityPlan,
  gridfinityPlateSplit, gridfinityPlateSplitsWithClips, gridfinityPlateSplitsWithPuzzle, gridfinityPuzzleFit, gridfinityPuzzlePatch,
  gridfinityScoopFits,
  gridfinityScoopMaxRadius,
  gridfinityScoopRadius,
  gridfinityScoopsLeftOut,
  gridfinityShapePatch,
  gridfinityStripSides,
  gridfinityStripsFit,
  gridfinitySwallowtailClearance,
  gridfinityClipCount,
  gridfinityWallFits,
  gridfinityWallMaxThickness,
  gridfinityWallSolid,
  gridfinityWallThickness,
  normalizeGridfinityLabelOutside,
  normalizeGridfinityLabelWedgeAngle,
  normalizeGridfinityLabelWedgePull,
  normalizeGridfinityType,
} from "@/lib/gridfinityGeometry";
import { gridfinityLabelFont, gridfinityLabelTextLeftOut, gridfinityShelfSwapLabel } from "@/lib/gridfinityLabelText";
import { gridfinityLabelColor } from "@/lib/gridfinityLetterColor";
import { gridfinitySwapLabelLetterColor } from "@/lib/gridfinitySwapLabelShapes";
import { hingeLargestConeSize, hingeLargestCornerRadius, hingeMaxLeafThickness, hingeMaxPinDiameter, MAX_HINGE_ANGLE, MIN_HINGE_ANGLE, MAX_HINGE_CLEARANCE, MAX_HINGE_KNUCKLES, MAX_HINGE_SCREW_DIAMETER, MAX_HINGE_SCREW_HOLES, MIN_HINGE_CLEARANCE, MIN_HINGE_KNUCKLES, MIN_HINGE_LEAF_THICKNESS, MIN_HINGE_PIN_DIAMETER, MIN_HINGE_SCREW_DIAMETER, MIN_HINGE_WIDTH, hingePlan, minimumHingeDepth, normalizeHingeAngle, normalizeHingeClearance, normalizeHingeKnuckles, normalizeHingeKnuckleWidth, normalizeHingeLeafThickness, normalizeHingePinDiameter, normalizeHingeScrewDiameter, normalizeHingeScrewHead, normalizeHingeScrewHoles, normalizeHingeSnapGrip, filamentPinGrip, MAX_HINGE_NUT_WIDTH, MAX_HINGE_SNAP_GRIP, MIN_HINGE_SNAP_GRIP } from "@/lib/hingeGeometry";
import { useLanguage } from "@/lib/useLanguage";
import { type GroupHoleChange, groupRoundHoles, holeCircles } from "@/lib/groupHoles";
import { FOCUS_BAR_ROOM, focusBarOverPanels } from "@/lib/focusMode";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import { INSPECTOR_POSITION_KEY } from "@/components/workplane/viewCentre";
import { useModalDialog } from "@/lib/useModalDialog";
import { boundsForShapes, meshAabb } from "@/lib/editorMeshCore";
import { undersideOffsetFromBox } from "@/lib/positionUnderside";
import { MAX_BUILD_PLATES, plateMiddleOfShapes, plateOffsetOfShape, plateOffsetZOfShape } from "@/lib/buildPlates";
import { isNonSolidShape, normalizeGroupResize, resizedShapeSize, shapeDepth, shapeHasTaper, shapeLocalOffset, shapeOverallFootprintDimensions, shapeSupportsTaper, shapeTaperDimensions, shapeWidth, shapeWithParametricSource } from "@/lib/workplaneShapes";
import { shapeBeforeEdgeTreatments, tubeBeforeEdgeTreatments } from "@/lib/edgeTreatmentHistory";
import { edgeHistoryLabel } from "@/lib/edgeHistoryLabel";
import { MAX_SKETCH_REVOLVE_TURNS, normalizeSketchRevolveSettings } from "@/lib/sketchRevolve";
import { roundSideCount } from "@/lib/roundSideCount";
import { normalizeCurvedConeBend, normalizeCurvedConeTop } from "@/lib/curvedCone";
import { normalizeHeadCrown, normalizeHeadJaw, normalizeHeadNeck, normalizeHeadTop } from "@/lib/headShape";
import { MAX_TRAPEZOHEDRON_SIDES, MIN_TRAPEZOHEDRON_SIDES, normalizeTrapezohedronSides, trapezohedronSizeForSides } from "@/lib/trapezohedronShape";
import { screwBossFootprint, screwBossPlan, screwBossSize, screwBossSizes, normalizeScrewBossFastener, MAX_SCREW_BOSS_GUSSETS, type ScrewBossFastener } from "@/lib/screwBoss";
import { LATCH_PARTS, latchBox, latchPartSwitch, latchPlan, MAX_LATCH_GRIP, MAX_LATCH_SPACING, MAX_LATCH_WIDTH, MIN_LATCH_GRIP, MIN_LATCH_WIDTH, normalizeLatchPart, type LatchFields } from "@/lib/latchShape";
import { snapFitCatchBox, snapFitPlan, SNAP_FIT_STRAIN_PLA, SNAP_FIT_STRAIN_TOUGH, type SnapFitPart } from "@/lib/snapFit";
import { MIN_RIB_FOOT_OVERHANG, MIN_RIB_FOOT_THICKNESS, normalizeRibFootShape, normalizeRibStyle, normalizeRibTop, ribBoxWidth, ribFootSwitch, ribGussetWallKeepingPlace, ribLengthKeepingPatch, ribSize, ribThicknessOnFootPatch } from "@/lib/rib";
import { torusTessellation } from "@/lib/torusTessellation";
import { twistUnseen } from "@/lib/twistUnseen";
import { boxFrameOpeningRadius, boxFrameOwnOpeningRadius, maxBoxFrameOpening, maxBoxFrameOpeningCornerRadius, normalizeBoxFrameOpening, shapeBoxFrame, shapeTakesBoxFrame } from "@/lib/boxFrame";
import { MAX_CYLINDER_ANGLE, MIN_CYLINDER_ANGLE, normalizeCylinderAngle, shapeCylinderSlice } from "@/lib/cylinderAngle";
import { MAX_TORUS_ANGLE, MIN_TORUS_ANGLE, TORUS_MAX_TUBE_RATIO, TORUS_MIN_TUBE_RATIO, maxTorusWall, normalizeTorusAngle, normalizeTorusWall, torusTubeRatio, torusTubeThickness } from "@/lib/torusShape";
import { normalizePyramidTop, pyramidSidesPatch } from "@/lib/pyramidGeometry";
import {
  DEFAULT_SPRING_TURNS,
  DEFAULT_SPRING_WIRE,
  MAX_SPRING_QUALITY,
  MIN_SPRING_QUALITY,
  normalizeSpringQuality,
  normalizeSpringHand,
  normalizeSpringTurns,
  normalizeSpringWire,
  springSettings,
  springTurnLimits,
  springWireLimits,
} from "@/lib/springGeometry";
import {
  DEFAULT_FLAT_SPRING_TURNS,
  DEFAULT_FLAT_SPRING_WIRE,
  FLAT_SPRING_DIMENSIONS,
  flatSpringSettings,
  flatSpringTurnLimits,
  flatSpringWireLimits,
  normalizeFlatSpringEnds,
  normalizeFlatSpringPattern,
  normalizeFlatSpringTurns,
  normalizeFlatSpringWire,
  normalizeSpringForm,
} from "@/lib/flatSpringGeometry";
import {
  DEFAULT_SPIRAL_SPRING_INNER,
  DEFAULT_SPIRAL_SPRING_TURNS,
  DEFAULT_SPIRAL_SPRING_WIRE,
  spiralSpringDepth,
  spiralSpringDimensions,
  spiralSpringGap,
  spiralSpringInnerLimits,
  spiralSpringSettings,
  spiralSpringTurnLimits,
  spiralSpringWireLimits,
  type SpiralSpringFields,
} from "@/lib/spiralSpringGeometry";
import { polygonFlatAngle, regularPolygonAspect } from "@/lib/regularPolygonFootprint";
import { maxPolygonCornerRadius, normalizePolygonCornerRadius } from "@/lib/roundedPolygonGeometry";
import { DEFAULT_TAPER_DIMENSION_MAX, MAX_HIGH_RESOLUTION_SIDES, MAX_HIGH_RESOLUTION_STEPS, POSITION_TYPED_LIMIT, RULER_MAX_LENGTH, customSnapGridLabel, positionReach, shapeDimensionLimit, snapGridStep } from "@/lib/workplaneSettings";
import { printerPresetById } from "@/lib/printBed";
import { maxSideDrop, narrowBothEnds, narrowCrossWidth, narrowEndWidth, normalizeNarrowStart, normalizeSlopeCurve, normalizeSlopeFrom, normalizeSlopeSide, shapeHasNarrow, shapeHasSideDrop, shapeHasSlope, shapeSupportsNarrow, shapeSupportsSlope, SLOPE_MIN_END, slopeAlongWidth, slopeEndHeight, slopeSidesFor } from "@/lib/slopeAlong";
import { DEFAULT_TAG_CABLE_DIAMETER, DEFAULT_TAG_CABLE_GRIP, MAX_TAG_CABLE_DIAMETER, MIN_TAG_CABLE_DIAMETER, maxTagCableGrip, minTagCableGrip, normalizeTagCable, tagCableOpening, tagCableThickness } from "@/lib/tagCable";
import type { TagCable, TextLogo, BentTubeInnerProfile, BentTubeProfile, CustomSnapGrid, GearType, GridfinityCompartmentLabel, GridfinityType, GridSize, MeasurementAccuracy, ShapeCustomization, SketchProfile, SketchStroke, SketchStrokeAlign, SketchStrokeJoin, TextEdgeSide, ThreadDrive, ThreadHead, ThreadProfile, ThreadRole, WorkplaneShape, WorkplaneWorkspaceSettings, TagBack } from "@/types/layerling";
import { selectWholeValue } from "@/lib/numberField";
import { formulaMatchesValue, formulaToRemember, withFieldFormula, type FieldFormulas } from "@/lib/fieldFormulas";
import { useKeptColors, useRecentColors } from "@/lib/recentColors";
import { ColorKeepRows } from "@/components/workplane/ColorKeepRows";
import { FinishRows } from "@/components/workplane/FinishRows";
import { canToggleGroupColors, groupShowsPartColors, multicolorByHand } from "@/lib/groupColors";
import { rememberGroupMulticolor } from "@/lib/groupColorsMemory";
import { groupCanKeepParts, offersGroupResize } from "@/lib/groupScale";
import { carryShapePivot, shapePivotFromWorld, shapePivotOrCentre, shapePivotWorld, type PivotPoint } from "@/lib/rotationPivot";
import { signedDegrees } from "@/lib/geometryRotation";
import { isPlainMeasure, measureRuns, orientedMeasures, withOrientedMeasures, type MeasureField } from "@/lib/orientedMeasures";
import { shapeIsTurned } from "@/lib/rotationPivot";
import { rememberTubeTyped, tubeAfterTyped, tubeInnerDiameter, tubeKeptMeasure, tubeTyped, type TubeMeasure } from "@/lib/tubeDiameters";
import {
  tubeProfileAspect,
  tubeProfileFootprint,
  tubeProfileHasRoundCurve,
  tubeProfileInnerSize,
  tubeProfileIsRegular,
  tubeProfileSize,
  tubeProfileWallForInnerSize,
  tubeProfileWallLimits,
  tubeProfilesOf,
} from "@/lib/tubeProfile";
import { WASHER_SIZE_ORDER, isTubeWasher, isWasherSize, washerSizeFor, washerTubeFields } from "@/lib/washerSizes";
import { finishingWasherFields, finishingWasherSizeFor, finishingWasherSizes, isFinishingWasherSize, isScrewHoleSize, screwHoleFields, screwHoleSizeFor, screwHoleSizesFor } from "@/lib/screwHoleSizes";
import { finishingWasherLimits, finishingWasherMeasures, finishingWasherSeatDepthFor } from "@/lib/finishingWasherGeometry";
import { NUT_POCKET_SIZE_ORDER, isNutPocketSize, nutPocketFields, nutPocketSizeFor } from "@/lib/nutPocketSizes";
import {
  DEFAULT_PULLEY_DIAMETER,
  DEFAULT_PULLEY_GROOVE_ANGLE,
  DEFAULT_PULLEY_GROOVE_DEPTH,
  DEFAULT_PULLEY_GROOVE_WIDTH,
  DEFAULT_PULLEY_ROPE_DIAMETER,
  DEFAULT_PULLEY_THRUST_RING_HEIGHT,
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
  MAX_PULLEY_THRUST_RING_HEIGHT,
  MIN_BEARING_SHOULDER,
  MIN_PULLEY_BELT_WIDTH,
  MIN_PULLEY_DIAMETER,
  MIN_PULLEY_FLANGE_RISE,
  MIN_PULLEY_GROOVE_ANGLE,
  MIN_PULLEY_GROOVE_DEPTH,
  MIN_PULLEY_GROOVE_WIDTH,
  MIN_PULLEY_ROPE_DIAMETER,
  MIN_PULLEY_TEETH,
  MIN_PULLEY_THRUST_RING_HEIGHT,
  PULLEY_BEARING_SPECS,
  normalizePulleyBearing,
  normalizePulleyBearingCount,
  normalizePulleyGroove,
  normalizePulleyTeeth,
  pulleyBearingSpec,
  pulleyFootprint,
  pulleyMeasures,
  pulleyPitchDiameter,
} from "@/lib/pulleyGeometry";
import {
  BEARING_PRESETS,
  MIN_BEARING_BORE,
  MIN_BEARING_CLEARANCE,
  MIN_BEARING_OUTER_DIAMETER,
  MAX_BEARING_OUTER_DIAMETER,
  MIN_BEARING_RIDGE_DEPTH,
  MIN_BEARING_WIDTH,
  MAX_BEARING_WIDTH,
  bearingFootprint,
  bearingMeasures,
} from "@/lib/bearingGeometry";
import {
  EGG_HOLE_SHARE, EGG_PARTS, MAX_EGG_BASE, MAX_EGG_HOLE, MAX_EGG_NECK, MAX_EGG_WALL, MAX_EGG_WIDEST, MIN_EGG_GAP, MIN_EGG_HALVES_HEIGHT,
  MIN_EGG_HALVES_WIDTH, MIN_EGG_NECK, MIN_EGG_PITCH, MIN_EGG_SIZE, MIN_EGG_WALL, MIN_EGG_WIDEST, eggFootprint, eggHasHalves, eggNeckLimit, eggPlan, eggSize, eggWallLimit,
  normalizeEggBase, normalizeEggGap, normalizeEggHole, normalizeEggNeck, normalizeEggParts, normalizeEggPitch, normalizeEggWall, normalizeEggWidest,
} from "@/lib/eggPlan";
import {
  MAX_EGG_TEETH, MIN_EGG_CRACK_DEPTH, MIN_EGG_CRACK_WIDTH, MIN_EGG_TEETH, MIN_EGG_TOOTH_HEIGHT,
  normalizeEggCrackAt, normalizeEggCrackDepth, normalizeEggCrackWidth, normalizeEggTeeth, normalizeEggToothHeight,
} from "@/lib/eggCrack";
import { DEFAULT_HIRTH_STEEP_FLANK, MAX_HIRTH_STEEP_FLANK, MAX_HIRTH_TEETH, MIN_HIRTH_BASE, MIN_HIRTH_STEEP_FLANK, MIN_HIRTH_TEETH, MIN_HIRTH_TOOTH_HEIGHT, hirthBoreLimit, hirthFlankAngle, hirthGentleFlankAngle, hirthSplit, hirthToothHeightLimit, normalizeHirthBore, normalizeHirthSteepFlank, normalizeHirthTeeth, normalizeHirthToothHeight } from "@/lib/hirthGeometry";

/**
 * Docked at the right edge, full height. Moved away, it floats: no longer
 * pinned to the right and bottom. Dropped back at the top right, it docks.
 */
export const INSPECTOR_PANEL: MovablePanelOptions = {
  floatingStyle: { right: "auto", bottom: "auto" },
  dockedAt: (area, panel) => ({ left: area.width - panel.width, top: focusBarOverPanels() ? FOCUS_BAR_ROOM : 0 }),
  watchSize: true,
};

/**
 * Drives the 3D hover preview for a colour card's palette and kept/recent swatches (Discussion #2917).
 * Clears the preview whenever the card closes, the selection changes, focus leaves the card or enters a
 * text/colour input, Escape is pressed, the window blurs, the tab hides or the panel unmounts, even
 * without a pointerleave event.
 */
function useColorCardHoverPreview(active: boolean, ids: readonly string[], key: string, cardRef?: { current: HTMLDivElement | null }) {
  const hoveredRef = useRef<string | null>(null);
  const idsRef = useRef(ids);
  idsRef.current = ids;

  const clear = useCallback(() => {
    if (hoveredRef.current === null) return;
    hoveredRef.current = null;
    previewShapeColor(null);
  }, []);

  const enter = useCallback((color: string, event: { pointerType?: string; buttons?: number }) => {
    if (!active || !isColorHoverPointer(event)) return;
    if (hoveredRef.current === color) return;
    hoveredRef.current = color;
    previewShapeColor({ ids: idsRef.current, color });
  }, [active]);

  const leave = useCallback((color?: string) => {
    if (hoveredRef.current === null) return;
    if (color !== undefined && hoveredRef.current !== color) return;
    hoveredRef.current = null;
    previewShapeColor(null);
  }, []);

  useEffect(() => {
    if (!active) {
      clear();
      return;
    }
    const onBlur = () => clear();
    const onVisibility = () => {
      if (document.hidden) clear();
    };
    const onFocusIn = (event: FocusEvent) => {
      const card = cardRef?.current;
      const target = event.target as Node | null;
      if (!card || !target || !card.contains(target) || target instanceof HTMLInputElement) {
        clear();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") clear();
    };
    const offReset = onShapeColorPreview((preview) => {
      if (preview === null) hoveredRef.current = null;
    });
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      offReset();
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKeyDown);
      clear();
    };
  }, [active, key, clear, cardRef]);

  return { enter, leave, clear };
}

const MIN_SHAPE_SIZE = 0.01;
const TEXT_FONT_OPTIONS = ["Multilanguage", "Sans", "Serif", "Script", "Monospace", "Rounded", "Stencil", "Japanese"];
/** `label` traegt den Katalogschluessel, nicht den fertigen Text. */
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
/** The vase's choices, by the core's names for them. */
const PORT_PRESET_LABELS: Record<PortPreset, MessageKey> = {
  usbC: "port.usbC", usbCPlug: "port.usbCPlug", microUsb: "port.microUsb", usbA: "port.usbA",
  hdmi: "port.hdmi", miniHdmi: "port.miniHdmi", microHdmi: "port.microHdmi", displayPort: "port.displayPort", miniDisplayPort: "port.miniDisplayPort", rj45: "port.rj45",
  audioJack35: "port.audioJack35", rca: "port.rca", toslink: "port.toslink",
  button12: "port.button12", button16: "port.button16", button19: "port.button19", button22: "port.button22",
  xt30: "port.xt30", xt60: "port.xt60", mt60: "port.mt60", mpx: "port.mpx", dsub9: "port.dsub9",
  powerpole1: "port.powerpole1", powerpole2: "port.powerpole2", powerpole3: "port.powerpole3", powerpole4: "port.powerpole4",
};

const VASE_CHOICES: Partial<Record<VaseChoiceKey, Record<string, MessageKey>>> = {
  profile: {
    flasche: "vase.profileBottle", bauchig: "vase.profileBellied", schale: "vase.profileBowl", fass: "vase.profileBarrel", zylinder: "vase.profileCylinder", trichter: "vase.profileFunnel", gezeichnet: "vase.profileDrawn",
    topfKlassik: "vase.profilePotClassic", topfKuebel: "vase.profilePotTub", topfSchale: "vase.profilePotBowl",
    schirmKegel: "vase.profileShadeCone", schirmGlocke: "vase.profileShadeBell", schirmKuppel: "vase.profileShadeDome", schirmLaterne: "vase.profileShadeLantern", schirmTrommel: "vase.profileShadeDrum",
  },
  purpose: { vase: "shape.vase", topf: "vase.purposePot", lampe: "prop.vaseLamp" },
  section: { kreis: "vase.sectionCircle", vieleck: "vase.sectionPolygon", welle: "vase.sectionWave", gezeichnet: "vase.sectionDrawn" },
  sectionWaveStyle: { weich: "vase.waveSoft", spitz: "vase.wavePointed", bogen: "vase.waveArches", lamellen: "vase.waveFins" },
  body: { voll: "vase.bodySolid", hohl: "vase.bodyHollow" },
  innerShape: { folgt: "vase.innerFollows", rund: "vase.innerRound" },
  rimEdge: { gerade: "lid.topEdge.square", rund: "lid.topEdge.round", fase: "lid.topEdge.chamfer" },
  baseEdge: { gerade: "lid.topEdge.square", rund: "lid.topEdge.round", fase: "lid.topEdge.chamfer" },
  effect: {
    keine: "vase.effectNone", rillen: "vase.effectGrooves", streifen: "vase.effectStripes", voronoi: "vase.effectVoronoi", lowpoly: "vase.effectFacets",
    blueten: "vase.effectPetals", rautenwelle: "vase.effectWaveDiamond", tulpenblaetter: "vase.effectTulipLeaves", wisp: "vase.effectWispRibs",
    zellen: "vase.effectCells", waben: "vase.effectHexagons", geflecht: "vase.effectWeave", wellen: "vase.effectWaves",
    blattfluss: "vase.effectLeafFlow", schuppen: "vase.effectScales", kiesel: "vase.effectPebbles", adern: "vase.effectVeins", blaetter: "vase.effectLeaves", bild: "vase.effectPicture",
    wabennetz: "vase.effectHoneycomb", ziegel: "vase.effectBricks", noppen: "vase.effectStuds", gehaemmert: "vase.effectHammered",
    strick: "vase.effectKnit", korb: "vase.effectBasket", ringe: "vase.effectRings", rauschen: "vase.effectHills",
  },
  patternFit: { kacheln: "vase.fitAll", band: "vase.fitBand", einmal: "surfaceTexture.tilingOnce" },
  leafShape: {
    tulpe: "vase.leafTulip", ginkgo: "vase.leafGinkgo", lotus: "vase.leafLotus", efeu: "vase.leafIvy", ahorn: "vase.leafMaple", monstera: "vase.leafMonstera",
    farn: "vase.leafFern", eiche: "vase.leafOak", linde: "vase.leafLinden", weide: "vase.leafWillow", eigen: "vase.leafOwn",
  },
  leafLayout: { verstreut: "vase.leafScattered", versetzt: "vase.leafOffset", spirale: "vase.leafSpiral", regelmaessig: "vase.leafRegular" },
  ribShape: { rund: "vase.grooveRound", v: "vase.groovePointed", flach: "vase.grooveFlat" },
  stripeStyle: { einfach: "vase.stripesOneWay", doppelt: "vase.stripesCrossed" },
  quality: { entwurf: "vase.qualityDraft", standard: "vase.qualityStandard", fein: "vase.qualityFine" },
  section2: { keiner: "vase.section2None", kreis: "vase.sectionCircle", vieleck: "vase.sectionPolygon", welle: "vase.sectionWave", gezeichnet: "vase.sectionDrawn" },
  drawSymmetry: { halb: "vase.symHalf", viertel: "vase.symQuarter", windmuehle: "vase.symWindmill", frei: "vase.symFree" },
  twistMode: { gleichmaessig: "vase.twistEven", kurve: "vase.twistCurve" },
  section2WaveStyle: { weich: "vase.waveSoft", spitz: "vase.wavePointed", bogen: "vase.waveArches", lamellen: "vase.waveFins" },
  twistAlong: { hoehe: "vase.twistAlongHeight", kontur: "vase.twistAlongContour" },
  cutout: { keine: "vase.cutoutNone", voronoi: "vase.effectVoronoi", waben: "vase.cutoutHoneycomb", rauten: "vase.cutoutDiamonds", kreise: "vase.cutoutCircles" },
  cutoutEdge: { anschneiden: "vase.cutoutCut", ganz: "vase.cutoutWhole" },
  reinforce: { keine: "vase.reinforceNone", rippen: "vase.reinforceRibs", doppelwand: "vase.reinforceDouble" },
  lamp: { keine: "vase.lampNone", haengend: "vase.lampHanging", stehend: "vase.lampStanding", puck: "vase.lampPuck", sockel: "vase.lampOnBase", wand: "vase.lampWall" },
  lampBaseShape: { bauch: "vase.baseBelly", zylinder: "vase.profileCylinder", kegel: "vase.profileShadeCone", kelch: "vase.baseGoblet", glocke: "vase.profileShadeBell", stufe: "vase.baseStep" },
  lampBaseLight: { scheibe: "vase.baseLightDisc", fassung: "vase.baseLightSocket" },
  lampBulb: { keine: "vase.bulbNone", a60: "vase.bulbA60", g45: "vase.bulbG45", kerze: "vase.bulbCandle", g95: "vase.bulbG95", g125: "vase.bulbG125", eigen: "vase.socketCustom" },
  lampSocket: { e27: "vase.socketE27", e14: "vase.socketE14", eigen: "vase.socketCustom" },
  legMode: { keine: "vase.legsNone", stecken: "vase.legsPlugIn", angeformt: "vase.legsMoulded", staender: "vase.legsStand" },
  legShape: { kegel: "vase.legCone", zylinder: "vase.legCylinder", kantig: "vase.legSquare" },
  saucerMode: { keine: "vase.saucerNone", schale: "vase.saucerBowl", andock: "vase.saucerDocked", versteckt: "vase.saucerHidden" },
  saucerForm: { teller: "vase.saucerFormPlate", huelle: "vase.saucerFormHug" },
  saucerHold: { zapfen: "vase.saucerHoldPins", magnet: "vase.saucerHoldMagnets" },
  wallMount: { keine: "vase.wallMountNone", schiene: "vase.wallMountRail" },
  insertMode: { keine: "vase.insertNone", pflanze: "vase.insertPlant", bewaesserung: "vase.insertWatering", stecker: "vase.insertFrog", roehrchen: "vase.insertTube" },
  lidMode: { keiner: "vase.lidNone", stuelp: "vase.lidSlip", schnapp: "vase.lidSnap", schraube: "vase.lidScrew", kanne: "vase.lidTeapot" },
};
/** The uses of a vase with their signs, in the order the form card offers them as tiles. */
const VASE_PURPOSE_ICONS: Record<string, typeof Amphora> = { vase: Amphora, topf: Sprout, lampe: Lamp };

/** The vase's patterns in the order the pattern card shows them as tiles: the plain ones first, then the reliefs. */
const VASE_PATTERN_TILES = ["keine", "rillen", "streifen", "voronoi", "lowpoly", "blueten", "rautenwelle", "tulpenblaetter", "blattfluss", "wisp", "wellen", "zellen", "kiesel", "waben", "geflecht", "schuppen", "adern", "wabennetz", "ziegel", "noppen", "gehaemmert", "strick", "korb", "ringe", "rauschen", "blaetter", "bild"] as const;
/** The leaf shapes, as tiles under the patterns when the pattern is leaves. */
const VASE_LEAF_TILES = ["tulpe", "ginkgo", "lotus", "efeu", "ahorn", "monstera", "farn", "eiche", "linde", "weide", "eigen"] as const;
/** How a pattern tile draws every pattern: the core's defaults, so a tile shows the pattern and not this vase's tuning. */
const VASE_PATTERN_TILE_LOOK: Record<string, unknown> = {
  patternTwist: 0, patternAspect: 1, patternWidth: 0.45, patternGroup: 4, patternInvert: "nein",
  leafShape: "tulpe", leafSize: 100, leafOverlap: 20, leafLayout: "regelmaessig", leafTilt: 0, leafCurve: 0.7, leafVeins: "ja", leafAspect: 1, leafPoints: null,
};

/**
 * What choosing a pattern tile sets: the pattern, and for leaves a relief strong enough to read and for tulip leaves a
 * lean that makes them rise in a spiral, but only where the vase still has the defaults, so nothing set by hand is
 * lost. One's own picture or text starts a quarter of the way round.
 */
function vasePatternChoice(vase: VaseSettings, effect: string): Partial<VaseSettings> {
  const patch: Partial<VaseSettings> = { effect };
  if ((effect === "blaetter" || effect === "tulpenblaetter") && vase.reliefDepth === 1.6) patch.reliefDepth = 2.4;
  if (effect === "tulpenblaetter" && vase.patternTwist === 0) patch.patternTwist = 30;
  if (effect === "bild" && vase.patternCount === 12) patch.patternCount = 4;
  return patch;
}

type VaseRow = (key: VaseNumberKey, label: MessageKey, step: number, hint?: MessageKey) => ShapePropertyConfig;
type VasePercentRow = (key: VaseNumberKey, label: MessageKey) => ShapePropertyConfig;
type VaseChoiceRow = (key: VaseChoiceKey, label: MessageKey, hint?: MessageKey) => ShapePropertyConfig;

/**
 * The rows of a vase's pattern card. Ids "vasePattern." are shown at once, "vasePatternMore." under More: the pattern
 * (drawn as tiles), the leaf shape for leaves (tiles too), then the sliders that matter most for the chosen pattern,
 * its height range, and the finer settings.
 */
function vasePatternProperties(vase: VaseSettings, setVase: (patch: Partial<VaseSettings>) => void, range: VaseRow, percent: VasePercentRow, choice: VaseChoiceRow): ShapePropertyConfig[] {
  const as = (prefix: string, config: ShapePropertyConfig): ShapePropertyConfig => ({ ...config, id: config.id.replace(/^vase\./, `${prefix}.`) });
  const main = (config: ShapePropertyConfig) => as("vasePattern", config);
  const more = (config: ShapePropertyConfig) => as("vasePatternMore", config);
  const toggle = (key: VaseChoiceKey, label: MessageKey, row: (config: ShapePropertyConfig) => ShapePropertyConfig): ShapePropertyConfig => row({
    type: "toggle",
    id: `vase.${key}`,
    label: t(label),
    value: vase[key] === "ja",
    onChange: (value) => setVase({ [key]: value ? "ja" : "nein" }),
  });
  const effect = choice("effect", "prop.vaseEffect", "vase.effectHint");
  const rows: ShapePropertyConfig[] = [main(effect.type === "select" ? { ...effect, onChange: (value: string) => setVase(vasePatternChoice(vase, value)) } : effect)];
  const reliefDepth = main(range("reliefDepth", "prop.vaseReliefDepth", 0.1));
  const count = main(range("patternCount", "prop.vasePatternCount", 1, "vase.patternCountHint"));
  const lean = main(range("patternTwist", "prop.vasePatternTwist", 1));
  const aspect = more(percent("patternAspect", "prop.vasePatternAspect"));
  const invert = toggle("patternInvert", "prop.vasePatternInvert", more);
  // A pattern may keep its size where the vase narrows: fewer of it round there instead of a smaller one (not wisp
  // ribs, which run up the vase in one piece).
  const sameSize = toggle("leafFixed", "prop.vaseLeafFixed", main);
  if (vase.effect === "rillen") {
    rows.push(main(range("ribDepth", "prop.vaseGrooveDepth", 0.1)), main(range("ribCount", "prop.vaseGrooveCount", 1)), main(range("waveAmplitude", "prop.vaseGrooveWave", 0.5)));
    rows.push(more(percent("grooveWidth", "prop.vaseGrooveWidth")), more(choice("ribShape", "prop.vaseGrooveShape")));
    if (vase.waveAmplitude > 0) rows.push(more(range("waveCount", "prop.vaseGrooveWaves", 1)));
  }
  if (vase.effect === "streifen") {
    rows.push(main(range("stripeDepth", "prop.vaseStripeDepth", 0.1)), main(range("stripeCount", "prop.vaseStripeCount", 1)), main(range("stripeTurn", "prop.vaseStripeTurn", 1)));
    rows.push(more(percent("stripeWidth", "prop.vaseStripeWidth")), more(choice("stripeStyle", "prop.vaseStripeStyle")));
  }
  if (vase.effect === "voronoi") {
    rows.push(main(range("voronoiDepth", "prop.vaseCellDepth", 0.1)), main(range("voronoiCell", "prop.vaseCellSize", 0.5)), main(range("voronoiGap", "prop.vaseCellGap", 0.1)));
    rows.push(more(range("voronoiSeed", "prop.vaseSeed", 1)));
  }
  if (vase.effect === "lowpoly") {
    rows.push(main(range("lowpolyAround", "prop.vaseFacetsAround", 1)), main(range("lowpolyRows", "prop.vaseFacetRows", 1)), main(percent("lowpolyJitter", "prop.vaseFacetJitter")));
    rows.push(more(range("lowpolySeed", "prop.vaseSeed", 1)));
  }
  // A pattern from a picture: how high, how often round, how it leans; stretched or turned inside out under More.
  if (isVasePicturePattern(vase.effect)) {
    // One's own picture or a text: the text (its picture is drawn in the editor, where there is a canvas) and how it
    // is put on the vase.
    if (vase.effect === "bild") {
      rows.push(
        main({ type: "text", id: "vase.patternText", label: t("prop.vasePatternText"), value: vase.patternText, maxLength: OWN_TEXT_LENGTH, onChange: (value) => setVase(vaseSettingsWithTextPicture({ patternText: value, patternImage: vase.patternImage }, vase)) }),
        main(choice("patternFit", "prop.vasePatternFit")),
      );
    }
    rows.push(reliefDepth, count, lean, sameSize, aspect, invert);
  }
  // A worked-out pattern: how high, how often round, how it leans (rings do not); how broad its joints, studs or
  // strands are (gentle hills have none), stretched or turned inside out under More.
  if (isComputedPattern(vase.effect)) {
    rows.push(reliefDepth, count);
    if (vase.effect !== "ringe") rows.push(lean);
    rows.push(sameSize);
    if (vase.effect !== "rauschen") rows.push(more(percent("patternWidth", "prop.vasePatternStrength")));
    rows.push(aspect, invert);
  }
  if (vase.effect === "wisp") rows.push(reliefDepth, count, lean, more(range("patternGroup", "prop.vasePatternGroup", 1)), more(percent("patternWidth", "prop.vasePatternChannel")));
  if (vase.effect === "tulpenblaetter") rows.push(reliefDepth, count, lean, sameSize, more(range("leafOverlap", "prop.vaseLeafOverlap", 1)));
  if (vase.effect === "blaetter") {
    rows.push(main(choice("leafShape", "prop.vaseLeafShape")));
    rows.push(main(range("leafSize", "prop.vaseLeafSize", 1)), reliefDepth, main(range("leafOverlap", "prop.vaseLeafOverlap", 1)), sameSize);
    rows.push(more(choice("leafLayout", "prop.vaseLeafLayout")), more(percent("leafCurve", "prop.vaseLeafCurve")), more(range("leafTilt", "prop.vaseLeafTilt", 1)), more(percent("leafAspect", "prop.vaseLeafAspect")), toggle("leafVeins", "prop.vaseLeafVeins", more));
  }
  if (vase.effect !== "keine" && vase.effect !== "lowpoly") {
    rows.push(main(range("zoneFrom", "prop.vaseZoneFrom", 1)), main(range("zoneTo", "prop.vaseZoneTo", 1)), more(range("zoneFade", "prop.vaseZoneFade", 0.5, "vase.zoneFadeHint")));
  }
  if (isVaseReliefPattern(vase.effect)) rows.push(toggle("printFriendly", "prop.vasePrintFriendly", more));
  return rows;
}

const BENT_TUBE_PROFILE_OPTIONS: Array<{ value: BentTubeProfile; label: MessageKey }> = [
  { value: "round", label: "bentTube.profileRound" },
  { value: "square", label: "bentTube.profileSquare" },
  { value: "hexagon", label: "bentTube.profileHexagon" },
  { value: "octagon", label: "bentTube.profileOctagon" },
  { value: "rectangle", label: "bentTube.profileRectangle" },
  { value: "uChannel", label: "bentTube.profileUChannel" },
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
/** The shape of a nut (#1131), kept in the head field a nut had no use for. */
const THREAD_NUT_SHAPE_OPTIONS: Array<{ value: ThreadHead; label: MessageKey }> = [
  { value: "hex", label: "thread.nutHex" },
  { value: "square", label: "thread.nutSquare" },
  { value: "flange", label: "thread.nutFlange" },
  { value: "wing", label: "thread.nutWing" },
  { value: "knob", label: "thread.nutKnob" },
  { value: "round", label: "thread.nutRound" },
];
const THREAD_DRIVE_OPTIONS: Array<{ value: ThreadDrive; label: MessageKey }> = [
  { value: "hex", label: "thread.driveHex" },
  { value: "torx", label: "thread.driveTorx" },
  { value: "phillips", label: "thread.drivePhillips" },
  { value: "slot", label: "thread.driveSlot" },
  { value: "robertson", label: "thread.driveRobertson" },
  { value: "none", label: "thread.driveNone" },
];
const DRIVE_SIZE_HINT: Record<Exclude<ThreadDrive, "none">, MessageKey> = {
  hex: "prop.driveSizeHex",
  torx: "prop.driveSizeTorx",
  phillips: "prop.driveSizePhillips",
  slot: "prop.driveSizeSlot",
  robertson: "prop.driveSizeRobertson",
};
const THREAD_PROFILE_OPTIONS: Array<{ value: ThreadProfile; label: MessageKey }> = [
  { value: "v", label: "thread.profileV" },
  { value: "trapezoidal", label: "thread.profileTrapezoidal" },
  { value: "round", label: "thread.profileRound" },
  { value: "whitworth", label: "thread.profileWhitworth" },
  { value: "custom", label: "thread.profileCustom" },
];

type RangePropertyConfig = {
  type?: "range";
  /** Bleibt englisch und unveraendert: Einheiten und Filter haengen daran. */
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  /** Highest value accepted when typed, when wider than the slider's `max`. */
  typedMax?: number;
  step?: number;
  /** What the row starts with on this very shape, where no default is saved. Its reset stays within the row's range. */
  startsWith?: number;
  /** Zusaetzlich zur Sperre des ganzen Objekts, etwa bei automatischen Werten. */
  disabled?: boolean;
  /** A line under the row saying what the value measures (#215). */
  hint?: string;
  /** The hint says something is wrong or left out, so it is shown without the i being pressed (Discussion #2509). */
  showHint?: boolean;
  /** A line under the row, before the hint, saying where the value came from: the fit test (printerPlay.ts). */
  note?: string;
  /** A line under the row in the warning colour, first of all: why the value does not work as asked (Discussion #2402). */
  warning?: string;
  /** Values the row skips, in millimetres for a length (#1126): one inside goes on to the end it moves towards; with typedUp a typed one goes up (Discussion #2509). */
  gap?: { from: number; to: number; typedUp?: boolean };
  /** The directions of the scene this size runs in ("width length"): the handles of those frame the row (Discussion #2245). */
  runs?: string;
  /** The body's own measures this size sets, where the id does not say them: a head diameter across both, a slot along one (Discussion #3013). */
  measures?: readonly MeasureField[];
  /** Something drawn under the row and its lines, such as a button that belongs to its note; told whether the panel is locked. */
  after?: (disabled: boolean) => ReactNode;
  /** Which of several things on the body the row is about (a bin's compartment, a divider): a number typed for one never goes to the next one shown here. */
  target?: string;
  /**
   * Takes back that the row made another kind of body: the first press of a double click on the slider has done so
   * already, and the reset would be the other kind's.
   */
  takeBack?: () => void;
  onChange: (value: number) => void;
  /**
   * Its own reset, set only while the value is the part's own: back to a value worked out by itself (a building part's
   * automatic muntin width), which no typed number can give (Antigravity, round 31).
   */
  onReset?: () => void;
};

type TogglePropertyConfig = {
  type: "toggle";
  id: string;
  label: string;
  value: boolean;
  /** Greyed out on its own, beside the whole panel's lock: a switch that cannot be turned off now. */
  disabled?: boolean;
  /** Switches next to each other with the same layout, such as a bin's four open sides (#455), are drawn together in it. */
  layout?: "sides";
  /** Its place in that layout, named rather than counted: the row takes the class check-property-{area}. */
  area?: GridfinityWall;
  /** A switch that belongs to the slider just above it: drawn a little in, with a small connecting line. */
  sub?: boolean;
  /** A line under the switch saying what it does, as under a slider (#215). */
  hint?: string;
  /** The hint says something is wrong or left out, so it is shown without the i being pressed (Discussion #2509). */
  showHint?: boolean;
  /** Something drawn right under the switch, such as the places it lets you pick; told whether the panel is locked. */
  after?: (disabled: boolean) => ReactNode;
  onChange: (value: boolean) => void;
};

type TextPropertyConfig = {
  type: "text";
  id: string;
  label: string;
  value: string;
  /** A line under the row, as a range row has. */
  hint?: string;
  /** The hint says something is wrong or left out, so it is shown without the i being pressed (Discussion #2509). */
  showHint?: boolean;
  /** How many characters the field takes; 24 when not given (a Gridfinity label shelf). */
  maxLength?: number;
  /** Renders a multi-line textarea instead of a single-line input (e.g. Braille lines). */
  multiline?: boolean;
  rows?: number;
  /** A warning line shown immediately under the field (e.g. characters not in the Braille table). */
  warning?: string;
  /** As a range row's: which of several things on the body the text belongs to. */
  target?: string;
  onChange: (value: string) => void;
};

type SelectPropertyOption = {
  value: string;
  label: string;
  /** Ueberschrift, unter der der Eintrag im aufgeklappten Feld steht. */
  group?: string;
};

type SelectPropertyConfig = {
  type: "select";
  id: string;
  label: string;
  value: string;
  options: SelectPropertyOption[];
  /** The field below the label, over the whole width: for choices too long to stand beside it (Discussion #3055). */
  wide?: boolean;
  /** Eine Zeile unter dem Feld, die die getroffene Wahl erklaert. */
  hint?: string;
  /** The hint says something is wrong or left out, so it is shown without the i being pressed (Discussion #2509). */
  showHint?: boolean;
  /** Optional warning shown directly under the select (e.g. Grade 2 translator load failure). */
  warning?: string;
  /** The words a font picker draws every font with: set, the entries are fonts and the field is a picker, not a plain select. */
  fontSample?: string;
  /** The picker shows the font it points at on the text in the 3D view meanwhile (Discussion #2835). */
  previewFont?: boolean;
  /** Greyed out on its own, the hint saying why (a letter edge on a long text). */
  disabled?: boolean;
  /** Something drawn right under the field, such as a button that belongs to the choice; told whether the panel is locked. */
  after?: (disabled: boolean) => ReactNode;
  onChange: (value: string) => void;
};

type ColorPropertyConfig = {
  type: "color";
  id: string;
  label: string;
  value: string;
  /** A line under the row, as a range row has. */
  hint?: string;
  /** The hint says something is wrong or left out, so it is shown without the i being pressed (Discussion #2509). */
  showHint?: boolean;
  onChange: (value: string) => void;
  /** Its own reset: the row goes back to the bin's colour, not to a default. */
  onReset?: () => void;
};

/**
 * A row that belongs to a folded group (Discussion #2509): consecutive rows with the same `section` are drawn under one
 * header that opens and closes them, so the basic settings of a body stand together and the rest is out of the way.
 */
type ShapePropertySection = { section?: MessageKey };
type ShapePropertyConfig = (RangePropertyConfig | TextPropertyConfig | SelectPropertyConfig | TogglePropertyConfig | ColorPropertyConfig) & ShapePropertySection;
/**
 * `angle`: the measure typed is an angle that changes the body's form through one size (a wedge's slope, a teardrop's tip),
 * so "Keep proportions" leaves the other sizes alone; scaled along, the angle stayed as it was (#1763).
 */
export type ShapeInspectorUpdateOptions = { resizeAxis?: "width" | "depth" | "height"; angle?: boolean };
type ShapeInspectorUpdate = (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) => void;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** A measure in a sentence: at most two decimals, none when it is whole (24 mm, module 1.5). */
function plainNumber(value: number) {
  return shownNumber(Math.round(value * 100) / 100);
}

function formatPropertyNumber(value: number, accuracy: MeasurementAccuracy, step: number) {
  if (step >= 1) return String(Math.round(value));
  return formatMeasurementNumber(value, accuracy, step);
}

const RELATIVE_SIZE_PROPERTY_IDS = new Set(["width", "height", "length", "diameter", "starOuterSize", "eggWidth", "eggHeight"]);
const ROTATION_PROPERTY_IDS = new Set(["rotateX", "rotateY", "rotateZ", "sectorAngle", "arrowAngle", "torusAngle", "torusRingAngle", "cylinderAngle", "pulleyGrooveAngle", "boreRotation", "frenchCleatAngle", "vasePot.drainStartAngle", "vaseFloor.drainStartAngle", "vaseFloor.rubberFootStartAngle"]);
/** How long after the last turn of the wheel a field is kept under the pointer. */
const WHEEL_ANCHOR_MS = 600;

/** The nearest box around an element that scrolls up and down. */
function scrollingAncestor(element: HTMLElement): HTMLElement | null {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const overflow = getComputedStyle(parent).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return null;
}

/** The names of the Nordic Board's open patterns in the pattern list. */
const SKADIS_PATTERN_LABELS: Record<SkadisBoardPattern, MessageKey> = {
  solid: "skadis.patternSolid",
  mesh: "skadis.patternMesh",
  octagon: "skadis.patternOctagon",
  voronoi: "skadis.patternVoronoi",
};

/** Property ids whose value is a length in mm, shown and typed in the chosen unit. Built once, not per call. */
const LENGTH_UNIT_PROPERTIES: ReadonlySet<string> = new Set(["eggWidth", "eggHeight", "eggWidest", "eggBase", "eggHole", "eggWall", "eggGap", "eggNeck", "eggPitch", "eggToothHeight", "eggCrackAt", "eggCrackWidth", "eggCrackDepth", "energyChainLength", "energyChainPinPlay", "pattiesGap", "pattiesFrame", "pattiesChamfer", "pattiesBase", "pattiesFanTop", "pattiesFanBottom", "pattiesFanSide", "textLineWidth", "textBlockGap", "textEdgeSize", "letterSize", "flushDepth", "iconWidth", "keyringDiameter", "keyringAlong", "keyring2Diameter", "keyring2Along", "positionX", "positionY", "positionZ", "pivotX", "pivotY", "pivotZ", "radius", "length", "width", "height", "bevel", "topRadius", "baseRadius", "headCrown", "headJaw", "headNeck", "headTop", "curvedConeTop", "thickness", "outerDiameter", "innerDiameter", "textRadius", "extrudeTopOffsetX", "extrudeTopOffsetZ", "toothSize", "toothWidth", "gearBacklash", "centerHole", "boreFlat", "boreClearance", "pulleyBeltWidth", "pulleyFlange", "pulleyFlangeRise", "pulleyHubHeight", "pulleyHubDiameter", "pulleyDiameter", "pulleyGrooveDepth", "pulleyGrooveWidth", "pulleyRopeDiameter", "pulleyThrustRingHeight", "pulleyThrustRingDiameter", "bearingBore", "bearingOuterDiameter", "bearingWidth", "bearingClearance", "bearingRidgeDepth", "slotSmallEnd", "slotCentreDistance", "torusTube", "torusWall", "boxFrameX", "boxFrameY", "boxFrameZ", "boxFrameInnerRadius", "boxFrameInnerTop", "boxFrameInnerFront", "boxFrameInnerSide", "sketchLineWidth", "sketchCuttingEdge", "topLength", "topWidth", "bottomLength", "bottomWidth", "diameter", "pitch", "clearance", "axialClearance", "boltClearance", "threadDepth", "threadCoreDiameter", "threadLength", "headHeight", "headDiameter", "nutSize", "wingWidth", "knobNotch", "collarHeight", "collarDiameter", "driveSize", "driveDepth", "chamfer", "chamferBottom", "headChamfer", "wire", "starOuterSize", "starInnerSize", "starOuterFillet", "starInnerFillet", "heartTipFillet", "crescentThickness", "crescentTipFillet", "sectorEndRadius", "honeycombCellSize", "honeycombWallThickness", "honeycombFrameWidth", "windowFrameBorder", "windowFrameDivider", "ladderWidth", "ladderRail", "ladderRung", "platformLength", "platformWidth", "platformThickness", "platformFrame", "platformBar", "platformGap", "platformCrossBar", "platformCrossSpacing", "platformReliefDepth", "platformMinimum", "platformRailHeight", "platformRailThickness", "platformPostSpacing", "platformToeHeight", "platformOpeningWidth", "platformOpeningOffset", "ladderRungSpacing", "ladderFirstRung", "ladderBracketSetback", "ladderBracketThickness", "ladderBracketBottom", "ladderBracketTop", "ladderCageStart", "ladderCageEnd", "ladderCageWidth", "ladderCageDepth", "ladderHoopSpacing", "ladderHoopThickness", "ladderBarThickness", "pipeClampDiameter", "pipeClampPlay", "pipeClampWall", "pipeClampGap", "pipeClampDiameter2", "pipeClampSlotWidth", "pipeClampSlotPitch", "pipeClampSlotDepth", "pipeClampSpacerThickness", "cornerFillet", "topBottomFillet", "bentTubeSize", "bentTubeProfileWidth", "bentTubeInner", "bentTubeWall", "bentTubeSegmentLength", "bentTubeBendRadius", "dovetailNeckWidth", "dovetailClearance", "vesaHole", "vesaCorner", "skadisPlate", "skadisClearance", "skadisFillet", "skadisRound", "skadisArm", "skadisArmThickness", "skadisTip", "skadisOpening", "skadisForkGap", "skadisDiameter", "skadisHolder", "skadisWall", "skadisFloor", "skadisCornerRadius", "skadisBoard", "skadisSpacer", "skadisSlotChamfer", "skadisSplitBed", "skadisLabelWidth", "skadisLabelHeight", "skadisLabelThickness", "skadisLabelPartHeight", "skadisNotchWidth", "skadisNotchDepth", "screwBossHole", "screwBossHoleDepth", "screwBossDiameter", "screwBossGussetHeight", "screwBossGussetThickness", "screwBossReach", "snapFitThickness", "snapFitUndercut", "snapFitClearance", "snapFitFoot", "ribLength", "ribThickness", "ribFootThickness", "portClearance", "hingePinDiameter", "hingeLeafThickness", "hingeClearance", "hingeCornerRadius", "hingeScrewDiameter", "hingeScrewSpacing", "hingeScrewAcross", "hingeNutWidth", "hingeSnapGrip", "keyholeHead", "keyholeLength", "keyholeShank", "keyholeLip", "keyholeDepth", "screwHoleShaft", "screwHoleHeadDepth", "screwHoleSlotLength", "screwHoleRecess", "screwHoleChamfer", "screwHoleLengthBelowHead", "knurlDepth", "knurlChamfer", "loftBottomWidth", "loftBottomDepth", "loftTopWidth", "loftTopDepth", "loftBottomCorner", "loftTopCorner", "loftOffsetX", "loftOffsetZ", "loftWall", "loftTopWall", "loftBottomLip", "loftTopLip", "loftSectionHeight", "loftSectionWidth", "loftSectionDepth", "loftSectionCorner", "loftSectionOffsetX", "loftSectionOffsetZ", "gridfinityLabelBackLength", "gridfinityLabelBackOffset", "gridfinityLabelBackWidth", "gridfinityLabelCornerSize", "gridfinityLabelTextSize", "gridfinityLabelFrontLength", "gridfinityLabelFrontOffset", "gridfinityLabelFrontWidth", "gridfinityLabelLeftLength", "gridfinityLabelLeftOffset", "gridfinityLabelLeftWidth", "gridfinityLabelRightLength", "gridfinityLabelRightOffset", "gridfinityLabelRightWidth", "gridfinityScoopRadius", "gridfinityFloorHeight", "gridfinityLipChamfer", "gridfinityWallThickness", "gridfinityDrawerWidth", "gridfinityDrawerDepth", "gridfinityPaddingBack", "gridfinityPaddingFront", "gridfinityPaddingLeft", "gridfinityPaddingRight", "gridfinityOverhangBack", "gridfinityOverhangFront", "gridfinityOverhangLeft", "gridfinityOverhangRight", "gridfinityOverhangChamfer", "gridfinityCornerRadius", "gridfinityBinCornerRadius", "gridfinitySwallowtailClearance", "gridfinityDividerThickness", "gridfinityDividerHeight", "gridfinityDividerPositionX", "gridfinityDividerPositionZ", "gridfinityPartPositionX-0", "gridfinityPartPositionX-1", "gridfinityPartPositionX-2", "gridfinityPartPositionX-3", "gridfinityPartPositionX-4", "gridfinityPartPositionZ-0", "gridfinityPartPositionZ-1", "gridfinityPartPositionZ-2", "gridfinityPartPositionZ-3", "gridfinityPartPositionZ-4", "gridfinityCompartmentLabelWidth", "gridfinityOpeningCornerSize", "gridfinityOpeningDepthBack", "gridfinityOpeningDepthFront", "gridfinityOpeningDepthLeft", "gridfinityOpeningDepthRight", "gridfinityOpeningWidthBack", "gridfinityOpeningWidthFront", "gridfinityOpeningWidthLeft", "gridfinityOpeningWidthRight", "gridfinityOpeningDistanceBack", "gridfinityOpeningDistanceFront", "gridfinityOpeningDistanceLeft", "gridfinityOpeningDistanceRight", "surfaceSpacing", "surfaceDepth", "surfaceFade", "surfaceMargin", "surfaceCrackWidth", "surfaceCrackRecess", "surfaceTextSize", "surfaceCarbonCross", "surfaceBrickHeight", "surfaceBrickJoint", "surfaceTimberHeight", "surfaceTimberBeam", "surfaceStoneJoint", "surfaceTileGap", "surfaceRingWidth", "surfaceTileHeight", "vase.wall", "vase.bottom", "vase.rimEdgeSize", "vase.baseEdgeSize", "vase.ribDepth", "vase.stripeDepth", "vase.voronoiCell", "vase.voronoiGap", "vase.voronoiDepth", "vase.waveAmplitude", "vaseFloor.drainDiameter", "vaseFloor.drainCenterDiameter", "vaseFloor.drainRingDiameter", "vaseFloor.floorSlope", "vasePot.drainDiameter", "vasePot.drainCenterDiameter", "vasePot.drainRingDiameter", "vasePot.floorSlope", "vasePot.saucerHeight", "vasePot.saucerRise", "vasePot.saucerGap", "vasePot.saucerWall", "vasePot.insertWall", "vasePot.insertStandoff", "vasePot.reservoirHeight", "vasePot.frogHole", "vasePot.tubeDiameter", "vaseParts.saucerRise", "vaseFloor.footHeight", "vaseFloor.rubberFootDiameter", "vaseFloor.rubberFootDepth", "vaseFloor.rubberFootRingDiameter", "vaseFloor.cutoutSize", "vaseFloor.cutoutWeb", "vaseFloor.lampHole", "vaseFloor.puckDiameter", "vaseFloor.lampNotch", "vaseFloor.lampNotchHeight", "vaseFloor.reinforceDepth", "vaseFloor.slitWidth", "vaseFloor.lineWidth", "vasePrint.lineWidth", "vaseParts.legHeight", "vaseParts.legDiameter", "vaseParts.saucerHeight", "vaseParts.saucerGap", "vaseParts.saucerWall", "vaseParts.insertWall", "vaseParts.insertStandoff", "vaseParts.reservoirHeight", "vaseParts.frogHole", "vaseParts.tubeDiameter", "vaseParts.lidClearance", "vaseParts.lidThickness", "vaseParts.lidDepth", "vaseParts.lidHeight", "vaseParts.lidJoint", "vaseParts.threadPitch", "vaseParts.fitClearance", "archPartWidth", "archPartHeight", "archPartRelief", "archPartSmokeDia", "archPartBarWidth", "archPartWall", "archPartClearance", "pictureFrame.artWidth", "pictureFrame.artHeight", "pictureFrame.overlap", "pictureFrame.artThickness", "pictureFrame.matBorder", "pictureFrame.matThickness", "pictureFrame.backerThickness", "pictureFrame.cornerRadius", "pictureFrame.profileWidth", "pictureFrame.profileHeight", "pictureFrame.relief", "pictureFrame.edgeBreak", "pictureFrame.edgeAmplitude", "pictureFrame.edgePitch", "skadisJoinerPlate", "skadisRailDepth", "skadisTClipBoard", "tClipSeatWall", "topFillet", "bottomFillet", "cornerFillet-backLeft", "cornerFillet-backRight", "cornerFillet-frontRight", "cornerFillet-frontLeft", "slopeEnd", "sideDrop", "narrowEnd", "tagBackSize", "tagBackDepth", "nameTagLogoSize", "nameTagFinishedWidth", "letterEdgeSize", "coveRadius", "coveLand", "hingeConeSize", "hingeKnuckleWidth", "latchWidth", "latchGrip", "latchSpacing", "gearRim", "screwHoleHead", "portCorner", "cornerReliefDiameter", "flareBottom", "flareTop", "skadisScrewSpacing", "skadisScrewSize", "skadisPatternRib", "skadisDividerThickness", "skadisDividerHeight", "gridfinityLabelWedgePullBack", "gridfinityLabelWedgePullFront", "gridfinityLabelWedgePullLeft", "gridfinityLabelWedgePullRight", "houseRoofLength", "houseRoofWidth", "houseRoofOverhang", "houseRoofEdge", "stairsRise", "stairsWidth", "stairsTread", "stairsLanding", "stairsPlank", "stairsStringer", "stairsRailHeight", "stairsRailThickness", "vase.reliefDepth", "vasePattern.reliefDepth", "vasePattern.ribDepth", "vasePattern.waveAmplitude", "vasePattern.stripeDepth", "vasePattern.voronoiDepth", "vasePattern.voronoiCell", "vasePattern.voronoiGap", "vasePatternMore.zoneFade", "vaseLamp.lampBaseHeight", "vaseLamp.lampDisc", "vaseLamp.lampDiscHeight", "vaseLamp.lampHole", "vaseLamp.lampRing", "vaseLamp.lampSpokeWidth", "vaseLamp.lampWallScrew", "vaseLamp.lampBulbDiameter", "vaseLamp.lampBulbLength", "vaseLamp.puckDiameter", "vaseLamp.lampNotch", "vaseLamp.lampNotchHeight", "vaseFloor.lampBaseHeight", "vaseFloor.lampDisc", "vaseFloor.lampDiscHeight", "vaseFloor.lampRing", "vaseFloor.lampSpokeWidth", "vaseFloor.lampWallScrew", "vaseFloor.lampBulbDiameter", "vaseFloor.lampBulbLength", "vasePot.magnetDiameter", "vasePot.magnetHeight", "vasePot.lampWallScrew", "vaseParts.magnetDiameter", "vaseParts.magnetHeight", "vaseParts.lampWallScrew", "surfaceSidingGap", "surfaceRoofWidth", "surfaceRoofGap", "arrowShaft", "arrowHead", "arrowHeadWidth", "brailleDotDiameter", "brailleDotHeight", "brailleDotSpacing", "brailleCellSpacing", "brailleLineSpacing", "braillePlateThickness", "brailleMargin"]);

export function propertyUsesLengthUnit(key: string) {
  return LENGTH_UNIT_PROPERTIES.has(key);
}

/**
 * The bore of a pulley, gear or Hirth joint for a motor shaft (Discussion #2436, shaftBore.ts), under its centre
 * hole: a motor's shaft to fill it in from, the bore's form, the width across the flat and the room round the
 * shaft. `diameter` is the centre hole as it is; without one there is nothing to shape. `maxDiameter` is the widest
 * centre hole the shape allows: a motor whose shaft does not fit is not offered. `apply` makes the change, so a
 * pulley can size itself round it.
 */
function formatInspectorLength(value: number, workspace: WorkplaneWorkspaceSettings, minDecimals: MeasurementAccuracy = 1) {
  const ws = minDecimals > workspace.accuracy ? { ...workspace, accuracy: minDecimals } : workspace;
  return formatLengthWithUnit(value, ws);
}

function formatInspectorLengthNumber(value: number, workspace: WorkplaneWorkspaceSettings, minDecimals: MeasurementAccuracy = 1) {
  const text = formatInspectorLength(value, workspace, minDecimals);
  const suffix = ` ${lengthDisplayUnit(workspace).label}`;
  return text.endsWith(suffix) ? text.slice(0, -suffix.length) : text;
}

/**
 * The turn of the hole on the shaft, with a button for half a tooth on a gear: of the shaft bores below, and of a building
 * brick gear's cross hole (Discussion #2891). `apply` gets undefined for a hole that is not turned.
 */
function boreRotationProperty(rotation: number | undefined, hint: string, apply: (rotation: number | undefined) => void, gearTeeth?: number): ShapePropertyConfig {
  const halfTooth = gearTeeth && gearTeeth > 0 ? halfToothBoreRotation(gearTeeth) : 0;
  return {
    id: "boreRotation",
    label: t("prop.boreRotation"),
    value: normalizeBoreRotation(rotation),
    min: -180,
    max: 180,
    step: 0.5,
    hint,
    ...(halfTooth > 0 ? {
      after: (disabled: boolean) => (
        <div className="gridfinity-padding-actions">
          <button
            type="button"
            className="property-subheading-action"
            disabled={disabled}
            onClick={() => apply(halfTooth)}
          >
            {t("prop.boreRotationHalfTooth", { angle: plainNumber(halfTooth) })}
          </button>
        </div>
      ),
    } : {}),
    onChange: (value) => apply(normalizeBoreRotation(value) || undefined),
  };
}

function shaftBoreProperties(
  shape: WorkplaneShape,
  diameter: number,
  maxDiameter: number,
  apply: ShapeInspectorUpdate,
  workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE,
  gearTeeth?: number,
): ShapePropertyConfig[] {
  if (!(diameter > 0)) return [];
  const form = normalizeShaftBoreForm(shape.boreForm);
  const preset = shaftPresetOf(diameter, shape);
  const formLabel = (value: ShaftBoreForm) => t(value === "d" ? "prop.boreFormD" : value === "doubleD" ? "prop.boreFormDoubleD" : value === "spline" ? "prop.boreFormSpline" : "prop.boreFormRound");
  const rows: ShapePropertyConfig[] = [
    {
      type: "select",
      id: "boreShaft",
      label: t("prop.boreShaft"),
      value: preset?.id ?? "own",
      options: [
        { value: "own", label: t("prop.boreShaftOwn") },
        ...SHAFT_PRESETS.filter((entry) => entry.diameter <= maxDiameter + 1e-9).map((entry) => ({ value: entry.id, label: t("prop.boreShaftOption", { name: entry.name, diameter: formatInspectorLength(entry.diameter, workspace, 2), form: entry.form === "spline" ? "" : formLabel(entry.form) }).trim() })),
      ],
      // A servo's splines come from no data sheet: there the hint says to count and measure.
      hint: t(form === "spline" ? "prop.boreTeethHint" : "prop.boreShaftHint"),
      onChange: (value) => {
        const chosen = SHAFT_PRESETS.find((entry) => entry.id === value);
        if (chosen) apply({ centerHoleSize: chosen.diameter, boreForm: chosen.form, boreFlat: chosen.flat, boreTeeth: chosen.teeth });
      },
    },
    {
      type: "select",
      id: "boreForm",
      label: t("prop.boreForm"),
      value: form,
      options: (["round", "d", "doubleD", "spline"] as const).map((value) => ({ value, label: formLabel(value) })),
      hint: t("prop.boreFormHint"),
      // A width across a flat means something else on the other form: the new one starts from its own.
      onChange: (value) => {
        const next = normalizeShaftBoreForm(value);
        apply({ boreForm: next === "round" ? undefined : next, boreFlat: next === form ? shape.boreFlat : undefined, boreTeeth: next === form ? shape.boreTeeth : undefined, boreRotation: next === "round" ? undefined : shape.boreRotation });
      },
    },
  ];
  if (form === "spline") {
    rows.push({
      id: "boreTeeth",
      label: t("prop.boreTeeth"),
      value: normalizeBoreTeeth(shape.boreTeeth),
      min: MIN_BORE_TEETH,
      max: MAX_BORE_TEETH,
      step: 1,
      hint: t("prop.boreTeethHint"),
      onChange: (value) => apply({ boreTeeth: normalizeBoreTeeth(value) }),
    }, {
      id: "boreFlat",
      label: t("prop.boreFlatSpline"),
      value: normalizeBoreFlat(shape.boreFlat, diameter, form, shape.boreTeeth),
      min: normalizeBoreFlat(0.0001, diameter, form, shape.boreTeeth),
      max: diameter,
      step: 0.05,
      hint: t("prop.boreFlatSplineHint"),
      onChange: (value) => apply({ boreFlat: normalizeBoreFlat(value, diameter, form, shape.boreTeeth) }),
    });
  } else if (form !== "round") {
    const double = form === "doubleD";
    rows.push({
      id: "boreFlat",
      label: t(double ? "prop.boreFlatDoubleD" : "prop.boreFlatD"),
      value: normalizeBoreFlat(shape.boreFlat, diameter, form),
      min: normalizeBoreFlat(0.0001, diameter, form),
      max: diameter,
      step: 0.05,
      hint: t(double ? "prop.boreFlatDoubleDHint" : "prop.boreFlatDHint"),
      onChange: (value) => apply({ boreFlat: normalizeBoreFlat(value, diameter, form) }),
    });
  }
  if (form !== "round") {
    rows.push(boreRotationProperty(shape.boreRotation, t("prop.boreRotationHint"), (boreRotation) => apply({ boreRotation }), gearTeeth));
  }
  rows.push({
    id: "boreClearance",
    label: t("prop.boreClearance"),
    value: normalizeBoreClearance(shape.boreClearance),
    min: 0,
    max: MAX_BORE_CLEARANCE,
    step: 0.05,
    hint: t("prop.boreClearanceHint"),
    onChange: (value) => {
      const clearance = normalizeBoreClearance(value);
      apply({ boreClearance: clearance > 0 ? clearance : undefined });
    },
  });
  return rows;
}

/**
 * Der Schalter und der Regler fuer die Seitenzahl runder Koerper. Ohne eigene
 * Angabe folgt sie der Groesse; der Schalter haelt sie fest, indem er die
 * gerade wirksame Zahl eintraegt.
 */
function roundSideProperties(
  shape: WorkplaneShape,
  width: number,
  depth: number,
  onUpdate: ShapeInspectorUpdate,
): ShapePropertyConfig[] {
  const followsSize = shape.sides === undefined;
  const effectiveSides = roundSideCount(shape.sides, width, depth);
  return [
    {
      type: "toggle",
      id: "sidesFollowSize",
      label: t("prop.sidesFollowSize"),
      value: followsSize,
      onChange: (follows) => onUpdate({ sides: follows ? undefined : effectiveSides }),
    },
    {
      id: "sides",
      label: t("prop.sides"),
      value: effectiveSides,
      min: 3,
      max: MAX_HIGH_RESOLUTION_SIDES,
      step: 1,
      disabled: followsSize,
      onChange: (sides) => onUpdate({ sides: Math.round(sides) }),
    },
  ];
}

/**
 * The bottom of a blind hole (Discussion #621): flat, or the drill point a drill leaves, at one of the common angles
 * or one of one's own. Offered while the shape is a hole that can take one (drillPoint.ts); the hint says where the
 * depth ends and how far the tip reaches past it.
 */
/**
 * Corner relief (Discussion #2296): a box set as a hole may get a small round hole on each corner, so a part with
 * sharp corners fits although the nozzle rounds the hole's corners. The switch says what it is for; the diameter
 * stays as set when the box is resized.
 */
/**
 * A box as an open frame, its edges only: the switch, and under it, once it is on, the opening cut through the box
 * in all three directions (Discussion #2753: a solid box shows none of them). A sloped, narrowed or tapered box cannot be a frame, nor a Rounded
 * box with a rounded top or bottom: the switch is greyed out then too. A Rounded box's corners keep the openings
 * across that far from its sides.
 */
function boxFrameProperties(shape: WorkplaneShape, width: number, depth: number, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig[] {
  const takes = shapeTakesBoxFrame(shape);
  const on = Boolean(shape.boxFrame) && takes;
  const opening = (id: "boxFrameX" | "boxFrameY" | "boxFrameZ", label: "prop.boxFrameX" | "prop.boxFrameY" | "prop.boxFrameZ", size: number): ShapePropertyConfig => ({
    id,
    label: t(label),
    value: normalizeBoxFrameOpening(shape[id], size, boxFrameOpeningRadius(shape, id)),
    min: 0,
    max: maxBoxFrameOpening(size, boxFrameOpeningRadius(shape, id)),
    step: 0.1,
    onChange: (value) => onUpdate({ [id]: normalizeBoxFrameOpening(value, size, boxFrameOpeningRadius(shape, id)) }),
  });
  const toggle: ShapePropertyConfig = {
    type: "toggle",
    id: "boxFrame",
    label: t("prop.boxFrame"),
    value: on,
    disabled: !takes,
    onChange: (frame) => onUpdate({ boxFrame: frame || undefined }),
  };
  if (!on) return [toggle];
  return [
    toggle,
    opening("boxFrameX", "prop.boxFrameX", width),
    opening("boxFrameY", "prop.boxFrameY", depth),
    opening("boxFrameZ", "prop.boxFrameZ", shape.height),
    ...boxFrameInnerProperties(shape, onUpdate),
  ];
}

/**
 * The rounding of the corners of all three openings, from above, the front and the side (all six faces), at once:
 * by default like the outside corners (the switch under it on, the slider showing it but greyed out); off, the
 * slider sets one of their own, each opening up to half its narrower side. Greyed out without any opening.
 */
function boxFrameInnerProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig[] {
  const frame = shapeBoxFrame(shape);
  // Any opening at all: from above, from the front or from the side.
  const largest = frame ? maxBoxFrameOpeningCornerRadius(frame) : 0;
  const fromAbove = largest > 0;
  const own = Boolean(shape.boxFrameInnerOwn);
  const each = own && Boolean(shape.boxFrameInnerEach);
  const current = Math.max(0, ...(frame?.innerRadii ?? [0]), ...(frame?.sideRadii ?? [0]));
  // Each opening as it is now, so switching to one each changes nothing until a slider moves.
  const now = {
    boxFrameInnerTop: Math.max(0, ...(frame?.innerRadii ?? [0])),
    boxFrameInnerFront: frame?.sideRadii?.[0] ?? 0,
    boxFrameInnerSide: frame?.sideRadii?.[1] ?? 0,
  };
  // One opening's own slider, up to half its narrower side; greyed out where that opening is 0.
  const opening = (id: "boxFrameInnerTop" | "boxFrameInnerFront" | "boxFrameInnerSide", label: Parameters<typeof t>[0], a: number, b: number): ShapePropertyConfig => {
    const half = a > 0 && b > 0 ? Math.min(a, b) / 2 : 0;
    return {
      id,
      label: t(label),
      value: Math.min(half, boxFrameOwnOpeningRadius(shape, id === "boxFrameInnerTop" ? "top" : id === "boxFrameInnerFront" ? "front" : "side")),
      min: 0,
      max: Math.max(0.1, half),
      step: 0.05,
      disabled: !(half > 0),
      onChange: (value) => onUpdate({ [id]: Math.min(half, Math.max(0, value)) }),
    };
  };
  return [
    {
      id: "boxFrameInnerRadius",
      label: t("prop.boxFrameInnerRadius"),
      value: own ? Math.min(largest, Math.max(0, shape.boxFrameInnerRadius ?? 0)) : current,
      min: 0,
      max: Math.max(0.1, largest),
      step: 0.05,
      disabled: !fromAbove || !own || each,
      onChange: (value) => onUpdate({ boxFrameInnerRadius: Math.min(largest, Math.max(0, value)) }),
    },
    {
      type: "toggle",
      id: "boxFrameInnerLinked",
      sub: true,
      label: t("prop.boxFrameInnerLinked"),
      value: !own,
      disabled: !fromAbove,
      // Off, the opening's corners start as they were, so nothing changes shape until the slider moves; on again, they
      // follow the outside and no opening keeps a rounding of its own.
      onChange: (linked) => onUpdate(linked
        ? { boxFrameInnerOwn: undefined, boxFrameInnerRadius: undefined, boxFrameInnerEach: undefined, boxFrameInnerTop: undefined, boxFrameInnerFront: undefined, boxFrameInnerSide: undefined }
        : { boxFrameInnerOwn: true, boxFrameInnerRadius: current }),
    },
    {
      type: "toggle",
      id: "boxFrameInnerEach",
      sub: true,
      label: t("prop.boxFrameInnerEach"),
      value: each,
      // Only for corners of their own: while they follow the outside there is nothing to set apart.
      disabled: !fromAbove || !own,
      onChange: (apart) => onUpdate(apart
        ? { boxFrameInnerEach: true, ...now }
        : { boxFrameInnerEach: undefined, boxFrameInnerTop: undefined, boxFrameInnerFront: undefined, boxFrameInnerSide: undefined }),
    },
    // The three openings' own sliders, shown only while each has its own: top and bottom, front and back, left and right.
    ...(each && frame
      ? [
        opening("boxFrameInnerTop", "prop.boxFrameInnerTop", frame.x, frame.y),
        opening("boxFrameInnerFront", "prop.boxFrameInnerFront", frame.x, frame.z),
        opening("boxFrameInnerSide", "prop.boxFrameInnerSide", frame.y, frame.z),
      ]
      : []),
  ];
}

/**
 * The two radii of a Box the corner dot and the edge dot in the view set: 0 until the first one, which turns the box
 * into a Rounded box with the other at 0, as the dots do. The ids and their order are the Rounded box's, so a slider
 * being dragged stays the same one through the change.
 */
function firstRoundingProperties(shape: WorkplaneShape, width: number, depth: number, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig[] {
  if (!boxTakesFirstRounding(shape)) return [];
  const round = (cornerFillet: number, topBottomFillet: number) => {
    if (cornerFillet > 0 || topBottomFillet > 0) onUpdate({ kind: "roundedBox", cornerFillet, topBottomFillet });
  };
  const side = Math.min(width, depth) / 2;
  const takeBack = () => onUpdate({ kind: "box", cornerFillet: shape.cornerFillet, topBottomFillet: shape.topBottomFillet });
  return [
    { id: "cornerFillet", label: t("prop.cornerFillet"), value: 0, min: 0, max: Math.max(1, side), step: 0.05, takeBack, onChange: (value) => round(normalizeCornerFillet(value, side), 0) },
    { id: "topBottomFillet", label: t("prop.topBottomFillet"), value: 0, min: 0, max: Math.max(1, shape.height / 2), step: 0.05, takeBack, onChange: (value) => round(0, normalizeTopBottomFillet(value, shape.height / 2)) },
  ];
}

function cornerReliefProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig[] {
  if (!shapeTakesCornerRelief(shape)) return [];
  const diameter = normalizeCornerRelief(shape.cornerRelief);
  const toggle: ShapePropertyConfig = {
    type: "toggle",
    id: "cornerRelief",
    label: t("prop.cornerRelief"),
    value: diameter !== undefined,
    hint: t("prop.cornerReliefHint"),
    onChange: (on) => onUpdate({ cornerRelief: on ? DEFAULT_CORNER_RELIEF : undefined }),
  };
  if (diameter === undefined) return [toggle];
  return [
    toggle,
    {
      id: "cornerReliefDiameter",
      label: t("prop.cornerReliefDiameter"),
      value: diameter,
      min: MIN_CORNER_RELIEF,
      max: MAX_CORNER_RELIEF,
      step: 0.05,
      hint: t("prop.cornerReliefDiameterHint"),
      onChange: (value) => onUpdate({ cornerRelief: normalizeCornerRelief(value) ?? DEFAULT_CORNER_RELIEF }),
    },
  ];
}

function drillPointProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE): ShapePropertyConfig[] {
  if (!shapeTakesDrillPoint(shape)) return [];
  const angle = normalizeDrillPointAngle(shape.drillPointAngle);
  const preset = angle === undefined ? "flat" : DRILL_POINT_ANGLES.find((value) => Math.abs(value - angle) < 1e-6)?.toString() ?? "custom";
  const bottom: ShapePropertyConfig = {
    type: "select",
    id: "holeBottom",
    label: t("prop.holeBottom"),
    value: preset,
    options: [
      { value: "flat", label: t("holeBottom.flat") },
      ...DRILL_POINT_ANGLES.map((value) => ({ value: String(value), label: t("holeBottom.drillPoint", { angle: String(value) }) })),
      { value: "custom", label: t("holeBottom.drillPointOther") },
    ],
    // An angle of one's own keeps the one set; from a flat bottom it starts at the common twist drill's.
    onChange: (value) => onUpdate({
      drillPointAngle: value === "flat" ? undefined : value === "custom" ? angle ?? DEFAULT_DRILL_POINT_ANGLE : normalizeDrillPointAngle(Number(value)),
    }),
  };
  if (angle === undefined) return [bottom];
  return [
    bottom,
    {
      id: "drillPointAngle",
      label: t("prop.drillPointAngle"),
      value: angle,
      min: MIN_DRILL_POINT_ANGLE,
      max: MAX_DRILL_POINT_ANGLE,
      step: 1,
      hint: t("prop.drillPointAngleHint", { tip: formatInspectorLength(shapeDrillPointLength(shape), workspace, 2) }),
      onChange: (value) => onUpdate({ drillPointAngle: normalizeDrillPointAngle(value) ?? DEFAULT_DRILL_POINT_ANGLE }),
    },
  ];
}

/**
 * The flare at the shape's foot and top (#2486): a fillet or chamfer running outward from the wall into the face the
 * shape stands on, kept with the shape through grouping and ungrouping. A shape without one shows the switch alone
 * (Discussion #2753); on, it starts with the flare saved as the default or a small one at the foot, off takes both
 * away. The last one left cannot be dragged to 0, as its slider would go from under the pointer: the switch takes it away.
 */
function flareProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, saved: ShapeFlareFields = {}): ShapePropertyConfig[] {
  if (!shapeTakesFlare(shape)) return [];
  const bottom = normalizeShapeFlare(shape.flareBottom) ?? 0;
  const top = normalizeShapeFlare(shape.flareTop) ?? 0;
  const max = Math.min(MAX_SHAPE_FLARE, Math.max(MIN_SHAPE_FLARE, shape.height));
  const on = bottom > 0 || top > 0;
  // A saved one larger than this shape is high starts at the most its sliders take.
  const within = (value: number | undefined) => (value === undefined ? undefined : Math.min(max, value));
  const start = { flareBottom: within(normalizeShapeFlare(saved.flareBottom)), flareTop: within(normalizeShapeFlare(saved.flareTop)) };
  const savedOne = start.flareBottom !== undefined || start.flareTop !== undefined;
  const toggle: ShapePropertyConfig = {
    type: "toggle",
    id: "flare",
    label: t("prop.flare"),
    value: on,
    onChange: (next) => onUpdate(next
      ? savedOne ? { ...start, flareChamfer: saved.flareChamfer || undefined } : { flareBottom: startingShapeFlare(shape.height) }
      : { flareBottom: undefined, flareTop: undefined, flareChamfer: undefined }),
  };
  if (!on) return [toggle];
  const size = (id: "flareBottom" | "flareTop", value: number): ShapePropertyConfig => ({
    id,
    label: t(id === "flareBottom" ? "prop.flareBottom" : "prop.flareTop"),
    value,
    min: (id === "flareBottom" ? top : bottom) > 0 ? 0 : MIN_SHAPE_FLARE,
    max,
    startsWith: id === "flareBottom" ? startingShapeFlare(shape.height) : 0,
    step: 0.1,
    hint: t(id === "flareBottom" ? "prop.flareBottomHint" : "prop.flareTopHint"),
    onChange: (next) => {
      const size = normalizeShapeFlare(next);
      // With both ends back at 0 the style goes too, so no chamfer is left behind unseen.
      const none = size === undefined && (id === "flareBottom" ? top : bottom) <= 0;
      onUpdate(none ? { [id]: size, flareChamfer: undefined } : { [id]: size });
    },
  });
  return [
    toggle,
    size("flareTop", top),
    size("flareBottom", bottom),
    {
      type: "select",
      id: "flareStyle",
      label: t("prop.flareStyle"),
      value: shape.flareChamfer ? "chamfer" : "fillet",
      options: [
        { value: "fillet", label: t("flareStyle.fillet") },
        { value: "chamfer", label: t("flareStyle.chamfer") },
      ],
      // A rounded brim at the top of a body hangs out over the air, most of it steeper than 45°; a chamfer does not.
      // Said without the i being pressed, since it decides whether the print needs supports (Discussion #2833).
      ...(!shape.flareChamfer && top > 0 && !shape.hole ? { hint: t("prop.flareTopRoundedHint"), showHint: true } : {}),
      onChange: (value) => onUpdate({ flareChamfer: value === "chamfer" ? true : undefined }),
    },
  ];
}

/**
 * Der Torus hat zwei Zahlen: Seiten rund um den Ring, Stufen rund um den Wulst. Beide folgen
 * zusammen der Groesse, bis der Schalter sie festhaelt (#272).
 */
function torusSideProperties(
  shape: WorkplaneShape,
  width: number,
  depth: number,
  onUpdate: ShapeInspectorUpdate,
): ShapePropertyConfig[] {
  const followsSize = shape.sides === undefined && shape.steps === undefined;
  const effective = torusTessellation(shape, width, depth, shape.height);
  return [
    {
      type: "toggle",
      id: "sidesFollowSize",
      label: t("prop.sidesFollowSize"),
      value: followsSize,
      onChange: (follows) => onUpdate(follows ? { sides: undefined, steps: undefined } : { sides: effective.ringSides, steps: effective.tubeSteps }),
    },
    {
      id: "sides",
      label: t("prop.torusSides"),
      value: effective.ringSides,
      min: 12,
      max: MAX_HIGH_RESOLUTION_SIDES,
      step: 1,
      disabled: followsSize,
      onChange: (sides) => onUpdate({ sides: Math.round(sides), steps: shape.steps ?? effective.tubeSteps }),
    },
    {
      id: "steps",
      label: t("prop.torusSteps"),
      value: effective.tubeSteps,
      min: 6,
      max: MAX_HIGH_RESOLUTION_STEPS,
      step: 1,
      disabled: followsSize,
      onChange: (steps) => onUpdate({ steps: Math.round(steps), sides: shape.sides ?? effective.ringSides }),
    },
  ];
}

/** What the panel shows of a body that only the panel keeps: which section of a loft (#1034) its rows are about. */
type ShapeFlareFields = Pick<WorkplaneShape, "flareBottom" | "flareTop" | "flareChamfer">;
type ShapePropertyView = {
  loftSection: number;
  setLoftSection: (index: number) => void;
  /** The flare saved as the default of this kind, which the flare's switch then starts with. */
  savedFlare?: ShapeFlareFields;
  /** The U channel's snap-on lid (Discussion #2929): whether this channel has one (on a lid: whether its channel is there), and the switch that makes or removes it. */
  uChannelHasLid?: boolean;
  uChannelLid?: (on: boolean) => void;
  /** Sets a socket that has screw holes (D-Sub 9) on the opening and groups it with them, where the editor can. */
  portPresetWithScrewHoles?: (patch: Partial<WorkplaneShape>) => void;
  /** The bed of the printer chosen in the workspace settings, which a Gridfinity bin or tray may reach across (#1917). */
  bed?: GridfinityBed;
  /** Lays so many clips out in front of a baseplate with clip notches and writes the count to it; 0 takes them away. */
  gridfinityClips?: (count: number) => void;
  /** Whether "Keep proportions" is on, for sizes the frame does not scale along by itself (a star's points, Discussion #2267). */
  keepProportions?: boolean;
  /** Whether a baseplate's padding keeps the drawer's size, taking a side's change from the opposite side or giving it to it (Discussion #2242). */
  gridfinityKeepDrawer?: boolean;
  setGridfinityKeepDrawer?: (on: boolean) => void;
  /** Async handler for Braille text/grade changes that loads liblouis on demand for Grade 2. */
  onBrailleTextOrGrade?: (change: { brailleGrade?: BrailleGrade; brailleText?: string }) => void;
  brailleGradeError?: string | null;
};
const NO_PROPERTY_VIEW: ShapePropertyView = { loftSection: 0, setLoftSection: () => undefined };

/**
 * A building part's settings (archPartShape.ts), those its part of the catalogue has: each builds it anew, and its box
 * follows, stretched as much as it was (archPartSettingsPatch). Which part it is, the search and the cutout are in its
 * card (ArchPartCard). A cutout has its box only.
 */
function archPartProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, view: ShapePropertyView = NO_PROPERTY_VIEW): ShapePropertyConfig[] {
  if (shape.archPartCutout) return [];
  const model = archPartModelOf(shape.archPartModel);
  const params = archPartParams(shape);
  const offers = archPartOffers(model);
  const text = archPartModelText(model, getLanguage());
  // With "Keep proportions" on, or Shift+Enter in the field, a new width or height takes the other and the relief along (Discussion #2855).
  const set = (patch: Partial<WorkplaneShape>) => onUpdate(archPartSettingsPatch(shape, view.keepProportions || proportionsKeptOnce() ? archPartProportionPatch(shape, patch) : patch));
  // The model scale (Discussion #2855): the part's sizes follow it, and the next part from the library starts in it.
  const scale = archPartScale(shape);
  const namedScale = ARCH_PART_SCALES.find((entry) => entry.ratio === scale);
  const [scaleMin, scaleMax] = ARCH_PART_LIMITS.scale;
  const setScale = (next: number) => {
    const patch = archPartScalePatch(shape, next);
    rememberArchPartScale(patch.archPartScale);
    onUpdate(archPartSettingsPatch(shape, patch));
  };
  const range = (id: keyof WorkplaneShape & string, label: string, value: number, [min, max]: readonly [number, number], step: number, hint?: string): ShapePropertyConfig => ({
    id,
    label,
    value,
    min,
    max,
    step,
    hint,
    onChange: (next: number) => set({ [id]: Math.min(max, Math.max(min, step >= 1 ? Math.round(next) : next)) }),
  });
  const toggle = (id: keyof WorkplaneShape & string, label: string, value: boolean, hint?: string): ShapePropertyConfig => ({
    type: "toggle",
    id,
    label,
    value,
    hint,
    onChange: (next: boolean) => set({ [id]: next }),
  });
  const mount = shape.archPartPose !== "print" || !offers.printPose;
  return [
    ...(offers.printPose ? [{
      type: "select" as const,
      id: "archPartPose",
      label: t("archPart.pose"),
      value: shape.archPartPose === "print" ? "print" : "mount",
      options: [{ value: "mount", label: t("archPart.poseMount") }, { value: "print", label: t("archPart.posePrint") }],
      hint: shape.archPartPose === "print" ? text.bed : undefined,
      onChange: (value: string) => set({ archPartPose: value === "print" ? "print" : undefined }),
    }] : []),
    {
      type: "select" as const,
      id: "archPartScale",
      label: t("archPart.scale"),
      value: namedScale ? String(namedScale.ratio) : "own",
      options: [...ARCH_PART_SCALES.map((entry) => ({ value: String(entry.ratio), label: `${entry.id} (1:${entry.ratio})` })), { value: "own", label: t("archPart.scaleOwn") }],
      hint: t("archPart.scaleHint"),
      // "Own" starts at 1:100, a scale without a name, so the field below has something to show.
      onChange: (value: string) => setScale(value === "own" ? (namedScale ? 100 : scale) : Number(value)),
    },
    ...(namedScale ? [] : [{
      id: "archPartScaleOwn",
      label: t("archPart.scaleRatio"),
      value: scale,
      min: scaleMin,
      max: scaleMax,
      step: 1,
      onChange: (next: number) => setScale(Math.min(scaleMax, Math.max(scaleMin, Math.round(next)))),
    } as ShapePropertyConfig]),
    range("archPartWidth", text.width ?? t("archPart.width"), params.w, ARCH_PART_LIMITS.width, 0.5),
    range("archPartHeight", t("archPart.height"), params.h, ARCH_PART_LIMITS.height, 0.5, t("archPart.sizeHint")),
    range("archPartRelief", t("archPart.relief"), params.relief, ARCH_PART_LIMITS.relief, 0.1),
    range("archPartPanes", text.panes || t("archPart.panes"), params.panes, ARCH_PART_LIMITS.panes, 1),
    // A width of its own goes back to the automatic one by its reset arrow: no typed value can give "automatic" (Antigravity, round 31).
    ...(archPartShowsBarWidth(model, params.panes) ? [{
      ...range("archPartBarWidth", t("archPart.barWidth"), params.barWidth ?? archPartAutoBarWidth(params), [ARCH_PART_LIMITS.barWidth[0], archPartBarWidthMax(params)], 0.05, t("archPart.barWidthHint")),
      onReset: params.barWidth === undefined ? undefined : () => set({ archPartBarWidth: undefined }),
    } as ShapePropertyConfig] : []),
    ...(offers.arch ? [range("archPartArch", t("archPart.arch"), params.arch, ARCH_PART_LIMITS.arch, 1)] : []),
    ...(offers.roof ? [range("archPartRoofAngle", t("archPart.roofAngle"), params.roofAngle, ARCH_PART_LIMITS.roofAngle, 1)] : []),
    ...(offers.text ? [{
      type: "text" as const,
      id: "archPartText",
      label: t("archPart.text"),
      value: params.signText ?? "",
      maxLength: ARCH_PART_MAX_TEXT,
      onChange: (value: string) => set({ archPartText: value }),
    }] : []),
    ...(offers.textBothSides ? [toggle("archPartTextBothSides", t("archPart.textBothSides"), params.signBothSides === true, t("archPart.textBothSidesHint"))] : []),
    ...(offers.glass ? [toggle("archPartOpenPanes", t("archPart.openPanes"), params.windowEmpty)] : []),
    ...(offers.lightHole ? [toggle("archPartLightHole", t("archPart.lightHole"), params.lightHole)] : []),
    ...(offers.chimney ? [toggle("archPartHollow", t("archPart.hollow"), params.chimneyHollow)] : []),
    ...(offers.chimney && params.chimneyHollow ? [range("archPartSmokeDia", t("archPart.smokeDia"), params.smokeDia, ARCH_PART_LIMITS.smokeDia, 0.1)] : []),
    ...(offers.cutout ? [range("archPartWall", t("archPart.wall"), params.wall, ARCH_PART_LIMITS.wall, 0.1)] : []),
    range("archPartClearance", t("archPart.clearance"), params.clearance, ARCH_PART_LIMITS.clearance, 0.05),
    toggle("archPartBevel", t("archPart.bevel"), params.bevel45),
    ...(mount ? [toggle("archPartSmoothTexture", t("archPart.smoothTexture"), shape.archPartSmoothTexture !== false, t("archPart.smoothTextureHint"))] : []),
  ];
}

/**
 * A building part's card, open and first: which part of the catalogue it is - found by its style or by a word, in German
 * or English - what it is like and how it prints, and the cutout to lay beside it.
 */
function ArchPartCard({ shape, disabled, onUpdate, onAddCutout }: {
  shape: WorkplaneShape;
  disabled: boolean;
  onUpdate: ShapeInspectorUpdate;
  onAddCutout?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [style, setStyle] = useState("");
  const language = getLanguage();
  if (shape.archPartCutout) {
    return <p className="name-tag-hint arch-part-cutout-note">{t("archPart.cutoutNote")}</p>;
  }
  const model = archPartModelOf(shape.archPartModel);
  const text = archPartModelText(model, language);
  const words = foldTyped(query.trim().toLowerCase()).split(/\s+/).filter(Boolean);
  const shown = ARCH_PART_MODELS.filter((entry) => {
    if (style && entry.cat !== style) return false;
    const haystack = foldTyped(`${entry.name} ${entry.enName} ${entry.id} ${entry.hint} ${entry.enHint}`.toLowerCase());
    return words.every((word) => haystack.includes(word));
  });
  const categoryLabel = (id: string) => t(`archPart.cat.${id}` as MessageKey);
  // The part it is stays in the list, also when the search would leave it out, so the field never shows another.
  const options = [...(shown.some((entry) => entry.id === model.id) ? [] : [model]), ...shown].map((entry) => ({
    value: entry.id,
    label: archPartModelText(entry, language).name,
    group: categoryLabel(entry.cat),
  }));
  const offers = archPartOffers(model);
  const cutoutPossible = offers.cutout && shape.archPartPose !== "print" && archPartHasCutout(shape);
  return (
    <div className={`property-card name-tag-card arch-part-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`arch-part-${shape.id}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("shape.archPart")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list name-tag-body" id={`arch-part-${shape.id}`} data-testid="arch-part-card">
          <label className="text-property arch-part-search">
            <span>{t("archPart.search")}</span>
            <input type="search" value={query} disabled={disabled} placeholder={t("archPart.search")} onChange={(event) => setQuery(event.currentTarget.value)} />
          </label>
          <SelectProperty
            type="select"
            label={t("archPart.style")}
            value={style}
            options={[{ value: "", label: t("archPart.allStyles") }, ...ARCH_PART_CATEGORIES.map((category) => ({ value: category.id, label: categoryLabel(category.id) }))]}
            disabled={disabled}
            onChange={setStyle}
          />
          <SelectProperty
            type="select"
            label={t("archPart.model")}
            value={model.id}
            options={options}
            hint={shown.length ? text.hint : t("archPart.noMatch")}
            disabled={disabled}
            onChange={(id) => {
              if (id !== model.id) onUpdate(archPartModelPatch(shape, id));
            }}
          />
          {offers.cutout && onAddCutout ? (
            <>
              <button className="inspector-action-button arch-part-add-cutout" type="button" disabled={disabled || !cutoutPossible} onClick={onAddCutout}>
                {t("archPart.addCutout")}
              </button>
              <p className="name-tag-hint">{t(cutoutPossible ? "archPart.cutoutHint" : "archPart.noCutout")}</p>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** How far, in millimetres, a picture frame's box may be off the frame's own size before it counts as stretched: rounding is not a stretch. */
const PICTURE_FRAME_STRETCH_TOLERANCE = 0.05;

/**
 * A picture frame's settings (Discussion #2448, lib/pictureFrame/): the picture and what lies in the rabbet, the
 * outline, the profile and the outer edge. Each builds the frame anew and its box follows (pictureFrameSettingsPatch).
 * The line under the picture size says what glass, mat and backing are cut to and how deep the rabbet is.
 */
function pictureFrameProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE): ShapePropertyConfig[] {
  const settings = normalizePictureFrameSettings(shape.pictureFrame);
  const dims = pictureFrameDims(settings);
  const set = (change: PictureFrameSettings) => onUpdate(pictureFrameSettingsPatch(shape, change));
  const range = (key: PictureFrameNumberKey, label: string, hint?: string): ShapePropertyConfig => {
    const [min, max, step] = PICTURE_FRAME_LIMITS[key];
    return {
      id: `pictureFrame.${key}`,
      label,
      value: settings[key],
      min,
      max,
      step,
      hint,
      // Length fields can carry fractional millimetres when entered in inches/cm/m (e.g. 7 in = 177.8 mm).
      onChange: (next: number) => set({ [key]: Math.min(max, Math.max(min, next)) }),
    };
  };
  const select = <T extends string>(key: "pictures" | "outline" | "profile" | "edge" | "glass" | "hangers" | "turnButtons", label: string, values: readonly T[], hint?: string): ShapePropertyConfig => ({
    type: "select",
    id: `pictureFrame.${key}`,
    label,
    value: settings[key],
    options: values.map((value) => ({ value, label: t(`pictureFrame.${key}.${value}` as MessageKey) })),
    hint,
    onChange: (value: string) => set({ [key]: value } as PictureFrameSettings),
  });
  // The ready sizes are listed upright. On a landscape picture they lie on their side, so a choice keeps it landscape (#2980).
  const landscape = settings.artWidth > settings.artHeight;
  const formats = PICTURE_FRAME_FORMATS.map((entry) => (landscape ? { id: entry.id, width: entry.height, height: entry.width } : entry));
  const format = formats.find((entry) => entry.width === settings.artWidth && entry.height === settings.artHeight);
  const formatLabel = (entry: (typeof PICTURE_FRAME_FORMATS)[number]) => (/^A\d$/.test(entry.id) ? entry.id : `${entry.width / 10} × ${entry.height / 10} cm`);
  const sizeHint = dims.tooSmall
    ? t("pictureFrame.tooSmall")
    : [
      t("pictureFrame.sizeHint", {
        width: formatInspectorLengthNumber(dims.rabbetWidth, workspace),
        height: formatInspectorLength(dims.rabbetHeight, workspace),
        sightWidth: formatInspectorLengthNumber(dims.sightWidth, workspace),
        sightHeight: formatInspectorLength(dims.sightHeight, workspace),
        rabbet: formatInspectorLength(dims.rabbet, workspace),
      }),
      settings.mat ? t("pictureFrame.matHint", { width: formatInspectorLengthNumber(dims.windowWidth, workspace), height: formatInspectorLength(dims.windowHeight, workspace) }) : "",
    ].filter(Boolean).join(" ");
  // The hangers' line: what fits in the slots and how far apart two are, or that the moulding has no room for them.
  const hangers = pictureFrameHangerLayout(settings);
  // The turn buttons' line (Discussion #2883): how many the frame got and how to use them, or that there is no room.
  const turn = pictureFrameTurnLayout(settings);
  const turnHint = settings.turnButtons === "none"
    ? undefined
    : turn.noRoom
      ? t("pictureFrame.turnButtonsNoRoom")
      : tPlural(turn.buttons.length, "pictureFrame.turnButtonsHintOne", "pictureFrame.turnButtonsHint", { reach: formatInspectorLength(Math.round(turn.buttons[0].reach * 10) / 10, workspace) });
  // Two pictures (Discussion #2883): how the hinge is printed and pinned, or that the outline has no straight side for one.
  const pair = pictureFramePair(settings);
  const picturesHint = pair.hinge
    ? t("pictureFrame.hingeHint", {
      length: formatInspectorLength(Math.floor(pair.hinge.pins[0].to - pair.hinge.pins[0].from), workspace),
      pin: formatInspectorLength(PICTURE_FRAME_PAIR.pin, workspace),
    })
    : pair.noRoom
      ? t("pictureFrame.hingeNoRoom")
      : pair.kind === "joined" ? t("pictureFrame.joinedHint") : undefined;
  const hangerHint = settings.hangers === "none"
    ? undefined
    : hangers.noRoom
      ? t("pictureFrame.hangersNoRoom")
      : [
        t("pictureFrame.hangersHint", { head: formatInspectorLength(PICTURE_FRAME_KEYHOLE.head - 0.5, workspace), shank: formatInspectorLength(PICTURE_FRAME_KEYHOLE.shank - 0.5, workspace) }),
        hangers.spacing > 0 ? t("pictureFrame.hangersSpacing", { spacing: formatInspectorLength(Math.round(hangers.spacing), workspace) }) : "",
      ].filter(Boolean).join(" ");
  return [
    select("pictures", t("pictureFrame.pictures"), PICTURE_FRAME_PICTURES, picturesHint),
    ...(pair.hinge ? [{
      type: "toggle" as const,
      id: "pictureFrame.hingeFlat",
      label: t("pictureFrame.hingeFlat"),
      value: settings.hingeFlat,
      hint: t("pictureFrame.hingeFlatHint", { height: formatInspectorLength(PICTURE_FRAME_PAIR.knuckle + PICTURE_FRAME_PAIR.closed, workspace) }),
      onChange: (hingeFlat: boolean) => set({ hingeFlat }),
    }] : []),
    {
      type: "select",
      id: "pictureFrame.format",
      label: t("pictureFrame.format"),
      value: format ? format.id : "",
      options: [...formats.map((entry) => ({ value: entry.id, label: formatLabel(entry) })), { value: "", label: t("pictureFrame.formatOwn") }],
      hint: sizeHint,
      after: (disabled: boolean) => (
        <div className="gridfinity-padding-actions">
          <button
            type="button"
            className="property-subheading-action"
            data-testid="picture-frame-swap"
            title={t("pictureFrame.swapHint")}
            disabled={disabled || settings.artWidth === settings.artHeight}
            onClick={() => onUpdate(pictureFrameSwapPatch(shape))}
          >
            {t("pictureFrame.swap")}
          </button>
        </div>
      ),
      onChange: (id: string) => {
        const entry = formats.find((candidate) => candidate.id === id);
        if (entry) set({ artWidth: entry.width, artHeight: entry.height });
      },
    },
    range("artWidth", t("pictureFrame.artWidth")),
    range("artHeight", t("pictureFrame.artHeight")),
    range("overlap", t("pictureFrame.overlap"), t("pictureFrame.overlapHint")),
    select("glass", t("pictureFrame.glass"), PICTURE_FRAME_GLASSES),
    range("artThickness", t("pictureFrame.artThickness")),
    { type: "toggle", id: "pictureFrame.mat", label: t("pictureFrame.mat"), value: settings.mat, onChange: (mat: boolean) => set({ mat }) },
    ...(settings.mat ? [range("matBorder", t("pictureFrame.matBorder")), range("matThickness", t("pictureFrame.matThickness"))] : []),
    range("backerThickness", t("pictureFrame.backerThickness")),
    select("outline", t("pictureFrame.outline"), PICTURE_FRAME_OUTLINES),
    ...(settings.outline === "rounded" ? [range("cornerRadius", t("pictureFrame.cornerRadius"))] : []),
    select("profile", t("pictureFrame.profile"), PICTURE_FRAME_PROFILES),
    range("profileWidth", t("pictureFrame.profileWidth")),
    range("profileHeight", t("pictureFrame.profileHeight"), dims.heightRaised || dims.faceWidened ? t("pictureFrame.raisedHint") : undefined),
    range("relief", t("pictureFrame.relief"), t("pictureFrame.reliefHint")),
    range("edgeBreak", t("pictureFrame.edgeBreak")),
    select("edge", t("pictureFrame.edge"), PICTURE_FRAME_EDGES),
    ...(settings.edge !== "plain" ? [range("edgeAmplitude", t("pictureFrame.edgeAmplitude")), range("edgePitch", t("pictureFrame.edgePitch"))] : []),
    select("hangers", t("pictureFrame.hangers"), PICTURE_FRAME_HANGERS, hangerHint),
    select("turnButtons", t("pictureFrame.turnButtons"), PICTURE_FRAME_TURN_BUTTONS, turnHint),
  ];
}

/** How a ready figure of Patties stands in the one list of patterns and figures: this, then the figure's name. */
const MOTIF_CHOICE = "motif:";

/**
 * Which Skådis part the shape is: the hook plate, a bin, a round cup or the pegboard. Switching starts
 * the new part in its own size, as its library entry would, since a hook's 30 mm make a poor board.
 */
function skadisPartChoice(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE): ShapePropertyConfig {
  const part = normalizeSkadisPart(shape.skadisPart);
  const labels: Record<SkadisPart, MessageKey> = { hook: "skadis.partHook", bin: "skadis.partBin", cup: "skadis.partCup", board: "skadis.partBoard", label: "skadis.partLabel", rail: "skadis.partRail", railPeg: "skadis.partRailPeg", openGrid: "skadis.partOpenGrid", openGridSnap: "skadis.partOpenGridSnap", openGridConnector: "skadis.partOpenGridConnector", tClip: "skadis.partTClip", tClipSeat: "skadis.partTClipSeat", joiner: "skadis.partJoiner", edgeJoiner: "skadis.partEdgeJoiner", snapPeg: "skadis.partSnapPeg" };
  return {
    type: "select",
    id: "skadisPart",
    label: t("prop.skadisPart"),
    hint: part === "tClipSeat" ? t(shape.tubeBoreHole === true ? "skadis.tClipSeatCutsHint" : "skadis.tClipSeatHint", { hole: formatInspectorLength(T_CLIP_SEAT_HOLE, workspace, 2) }) : t(part === "rail" || part === "railPeg" ? "skadis.railFitsHint" : part === "openGridConnector" ? "skadis.openGridConnectorHint" : part === "openGrid" || part === "openGridSnap" ? "skadis.openGridFitsHint" : part === "tClip" ? "skadis.tClipFitsHint" : part === "joiner" ? "skadis.joinerHint" : part === "edgeJoiner" ? "skadis.edgeJoinerHint" : part === "snapPeg" ? "skadis.snapPegHint" : "skadis.fitsHint"),
    value: part,
    options: (Object.keys(labels) as SkadisPart[]).map((value) => ({ value, label: t(labels[value]) })),
    onChange: (value) => {
      const next = normalizeSkadisPart(value);
      if (next === part) return;
      const clearance = normalizeSkadisClearance(shape.skadisClearance ?? DEFAULT_SKADIS_CLEARANCE);
      if (next === "hook") {
        const hookDepth = skadisDepthForPlate(DEFAULT_SKADIS_PLATE, clearance, skadisArmReach({ skadisHookStyle: shape.skadisHookStyle, skadisArm: shape.skadisArm }));
        onUpdate({ skadisPart: undefined, width: DEFAULT_SKADIS_WIDTH, height: DEFAULT_SKADIS_HEIGHT, depth: hookDepth, size: resizedShapeSize(DEFAULT_SKADIS_WIDTH, hookDepth), skadisHookMarks: undefined, skadisSlotChamfer: undefined, skadisSplitBed: undefined, skadisScrewSpacing: undefined, skadisScrewSize: undefined, skadisOpenEdges: undefined, skadisRailSlot: undefined, skadisBoardPattern: undefined, skadisPatternRib: undefined, tubeBoreHole: undefined, tClipSeatWall: undefined });
        return;
      }
      const start = SKADIS_PART_START[next];
      const pegBox = next === "snapPeg" ? snapPegSize({ ...shape, skadisBoard: normalizeSkadisBoard(shape.skadisBoard), skadisClearance: clearance }) : null;
      const nextWidth = pegBox ? pegBox.width : start.width;
      const nextHeight = pegBox ? pegBox.height : start.height;
      const nextDepth = pegBox ? pegBox.depth : next === "joiner" ? DEFAULT_SKADIS_JOINER_PLATE + normalizeSkadisBoard(shape.skadisBoard) : next === "edgeJoiner" ? skadisEdgeJoinerDepth(DEFAULT_SKADIS_JOINER_PLATE, shape.skadisBoard, clearance) : skadisPartWithoutHooks(next) ? start.holder : skadisDepthForHolder(start.holder, clearance);
      const holds = next === "bin" || next === "cup";
      onUpdate({
        skadisPart: next,
        width: nextWidth,
        height: nextHeight,
        depth: nextDepth,
        size: resizedShapeSize(nextWidth, nextDepth),
        skadisWall: holds ? normalizeSkadisWall(shape.skadisWall) : undefined,
        skadisFloor: holds ? normalizeSkadisFloor(shape.skadisFloor, next) : undefined,
        skadisCornerRadius: next === "bin" || next === "board" ? normalizeSkadisCornerRadius(shape.skadisCornerRadius) : undefined,
        skadisBoard: next === "board" || next === "joiner" || next === "edgeJoiner" || next === "snapPeg" ? normalizeSkadisBoard(shape.skadisBoard) : undefined,
        // The chamfer, the split, the screw spacing and size and the open edges are the Nordic Board's; no other part keeps them.
        skadisSlotChamfer: next === "board" ? shape.skadisSlotChamfer : undefined,
        skadisSplitBed: next === "board" ? shape.skadisSplitBed : undefined,
        skadisScrewSpacing: next === "board" ? shape.skadisScrewSpacing : undefined,
        skadisScrewSize: next === "board" ? shape.skadisScrewSize : undefined,
        skadisOpenEdges: next === "board" ? shape.skadisOpenEdges : undefined,
        // So are its open pattern and the pattern's rib.
        skadisBoardPattern: next === "board" ? shape.skadisBoardPattern : undefined,
        skadisPatternRib: next === "board" ? shape.skadisPatternRib : undefined,
        // The slots' kind is the Slot Back's.
        skadisRailSlot: next === "rail" ? shape.skadisRailSlot : undefined,
        // Only the seat cuts its own hole (Discussion #2482); another part would only keep the switch and the wall.
        tubeBoreHole: next === "tClipSeat" ? shape.tubeBoreHole : undefined,
        tClipSeatWall: next === "tClipSeat" ? shape.tClipSeatWall : undefined,
        // The label holder is the bin's; the grip notches the bin's and the cup's.
        skadisLabel: next === "bin" ? shape.skadisLabel : undefined,
        skadisNotchLeft: holds ? shape.skadisNotchLeft : undefined,
        skadisNotchFront: holds ? shape.skadisNotchFront : undefined,
        skadisNotchRight: holds ? shape.skadisNotchRight : undefined,
        // Hooks in every row are the bin's and the cup's too (Discussion #2533).
        skadisHookEveryRow: holds ? shape.skadisHookEveryRow : undefined,
        // Hand-placed hooks belong to the part's size and rows, which the new part starts afresh.
        skadisHookMarks: undefined,
        // The snap lock is the bin's and the cup's as it is the hook's (Discussion #2921).
        skadisSnapLock: holds && shape.skadisSnapLock === true ? true : undefined,
        // The dividers are the bin's (Discussion #2751).
        skadisDividersX: next === "bin" ? shape.skadisDividersX : undefined,
        skadisDividersZ: next === "bin" ? shape.skadisDividersZ : undefined,
        skadisDividerThickness: next === "bin" ? shape.skadisDividerThickness : undefined,
        skadisDividerHeight: next === "bin" ? shape.skadisDividerHeight : undefined,
        skadisDividerInsert: next === "bin" ? shape.skadisDividerInsert : undefined,
      });
    },
  };
}

/**
 * The hook's, bin's and cup's roundings: the inner corners above the hooks, held to what still passes the slot with
 * this room, and the outer edges, held to half the thinnest piece in the slot; the largest of both follow the room.
 */
function skadisRoundingRows(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE): ShapePropertyConfig[] {
  const clearance = normalizeSkadisClearance(shape.skadisClearance);
  return [
    {
      id: "skadisFillet",
      label: t("prop.skadisFillet"),
      value: normalizeSkadisFillet(shape.skadisFillet, clearance),
      min: 0,
      max: skadisMaxFillet(clearance),
      step: 0.1,
      hint: t("skadis.filletHint", { max: formatInspectorLength(skadisMaxFillet(clearance), workspace, 2) }),
      onChange: (value) => onUpdate({ skadisFillet: normalizeSkadisFillet(value, clearance) }),
    },
    {
      id: "skadisRound",
      label: t("prop.skadisRound"),
      value: normalizeSkadisRound(shape.skadisRound, clearance),
      min: 0,
      max: skadisMaxRound(clearance),
      step: 0.1,
      hint: t("skadis.roundHint", { max: formatInspectorLength(skadisMaxRound(clearance), workspace, 2) }),
      onChange: (value) => {
        const next = normalizeSkadisRound(value, clearance);
        onUpdate({ skadisRound: next > 0 ? next : undefined });
      },
    },
  ];
}

/**
 * A Skådis bin, cup or board: its sizes and walls. A holder's depth is typed as the holder's own, front to back, and the
 * hooks behind it stay as the board needs them; the board's is typed as the board and the bosses behind it.
 */
function skadisPartProperties(
  shape: WorkplaneShape,
  width: number,
  depth: number,
  onUpdate: ShapeInspectorUpdate,
  setWidth: (value: number) => void,
  setHeight: (value: number) => void,
  workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE,
): ShapePropertyConfig[] {
  const part = normalizeSkadisPart(shape.skadisPart);
  const clearance = normalizeSkadisClearance(shape.skadisClearance);
  // The snap peg's size follows from its settings, so every one of them brings the new box with it.
  const setPeg = (patch: SnapPegOptions) => {
    const box = snapPegSize({ ...shape, ...patch });
    // `angle`: the box follows from the settings, so "Keep proportions" must not scale it; the side that stays and Alt+Enter still count.
    onUpdate({ ...patch, ...box, size: resizedShapeSize(box.width, box.depth) }, { resizeAxis: "depth", angle: true });
  };
  const clearanceRow: ShapePropertyConfig = {
    id: "skadisClearance",
    label: t("prop.skadisClearance"),
    value: clearance,
    min: 0,
    max: MAX_SKADIS_CLEARANCE,
    step: 0.05,
    hint: t(part === "board" ? "skadis.boardClearanceHint" : part === "joiner" ? "skadis.joinerClearanceHint" : part === "edgeJoiner" ? "skadis.edgeJoinerClearanceHint" : part === "snapPeg" ? "skadis.snapPegClearanceHint" : "skadis.clearanceHint"),
    onChange: (value) => {
      const next = normalizeSkadisClearance(value);
      if (part === "snapPeg") {
        setPeg({ skadisClearance: next });
        return;
      }
      // The edge joiner's back keeps its thickness; the gap and with it the depth follow the room.
      if (part === "edgeJoiner") {
        onUpdate({ skadisClearance: next, depth: skadisEdgeJoinerDepth(skadisEdgeJoinerPlate(depth, shape.skadisBoard, clearance), shape.skadisBoard, next) });
        return;
      }
      onUpdate(part === "board" || part === "joiner" ? { skadisClearance: next } : { skadisClearance: next, depth: skadisDepthForHolder(skadisHolderDepth(depth, clearance), next) });
    },
  };
  const cornerRow = (hint: MessageKey): ShapePropertyConfig => ({
    id: "skadisCornerRadius",
    label: t("prop.skadisCornerRadius"),
    value: normalizeSkadisCornerRadius(shape.skadisCornerRadius),
    min: 0,
    max: MAX_SKADIS_CORNER_RADIUS,
    step: 0.5,
    hint: t(hint),
    onChange: (value) => onUpdate({ skadisCornerRadius: normalizeSkadisCornerRadius(value) }),
  });

  if (part === "label") {
    // A flat label lying on the plate: its width, its height front to back and its thickness upwards.
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      { id: "width", label: t("prop.skadisLabelWidth"), value: width, min: MIN_SKADIS_LABEL, max: MAX_SKADIS_LABEL, step: 0.5, hint: t("skadis.labelPartHint", { lip: formatInspectorLength(SKADIS_LABEL_LIP, workspace, 2) }), onChange: setWidth },
      { id: "skadisLabelPartHeight", label: t("prop.skadisLabelHeight"), value: depth, min: MIN_SKADIS_LABEL, max: MAX_SKADIS_LABEL, step: 0.5, onChange: (value) => onUpdate({ depth: Math.max(MIN_SKADIS_LABEL, value) }, { resizeAxis: "depth" }) },
      { id: "height", label: t("prop.skadisLabelThickness"), value: shape.height, min: MIN_SKADIS_LABEL_THICKNESS, max: MAX_SKADIS_LABEL_THICKNESS, step: 0.1, onChange: setHeight },
    ];
  }

  if (part === "railPeg" || part === "openGridConnector") {
    // The peg and the openGrid connector have one size, the slots' or the pockets' own; only the part can be chosen.
    return [skadisPartChoice(shape, onUpdate, workspace)];
  }

  if (part === "tClipSeat") {
    // The seat has one size, the clip's own. It can cut its own hole when grouped (Discussion #2482), through a wall
    // as thick as given, so the part needs no hole of its own first.
    const cuts = shape.tubeBoreHole === true;
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      { type: "toggle" as const, id: "tClipSeatHole", label: t("prop.tClipSeatHole"), value: cuts, onChange: (value: boolean) => onUpdate({ tubeBoreHole: value || undefined }) },
      ...(cuts ? [{
        id: "tClipSeatWall",
        label: t("prop.tClipSeatWall"),
        value: normalizeTClipSeatWall(shape.tClipSeatWall),
        min: T_CLIP_SEAT_THICKNESS,
        max: MAX_T_CLIP_SEAT_WALL,
        step: 0.1,
        hint: t("prop.tClipSeatWallHint", { seat: formatInspectorLength(T_CLIP_SEAT_THICKNESS, workspace, 2) }),
        onChange: (value: number) => onUpdate({ tClipSeatWall: normalizeTClipSeatWall(value) }),
      }] : []),
    ];
  }

  if (part === "tClip") {
    // The T-Clip: standard or flush, told by its width, and the board it is made for, which sets its length.
    const flush = tClipIsFlush(width);
    const board = tClipBoard(flush, depth);
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      {
        type: "select",
        id: "skadisTClipType",
        label: t("prop.skadisOpenGridType"),
        hint: t("skadis.tClipTypeHint"),
        value: flush ? "flush" : "standard",
        options: [
          { value: "standard", label: t("skadis.tClipStandard") },
          { value: "flush", label: t("skadis.tClipFlush") },
        ],
        onChange: (value) => {
          const nextFlush = value === "flush";
          const nextWidth = nextFlush ? T_CLIP_FLUSH_WIDTH : T_CLIP_HEAD_WIDTH;
          const nextDepth = tClipLength(nextFlush, board);
          onUpdate({ width: nextWidth, depth: nextDepth, size: resizedShapeSize(nextWidth, nextDepth) }, { resizeAxis: "width" });
        },
      },
      {
        id: "skadisTClipBoard",
        label: t("prop.skadisBoard"),
        value: board,
        min: MIN_SKADIS_BOARD,
        max: MAX_SKADIS_BOARD,
        step: 0.05,
        hint: t("skadis.tClipBoardHint", { length: formatInspectorLength(Math.round(tClipLength(flush, board) * 100) / 100, workspace, 2) }),
        onChange: (value) => {
          const nextDepth = tClipLength(flush, value);
          onUpdate({ depth: nextDepth, size: resizedShapeSize(width, nextDepth) }, { resizeAxis: "depth" });
        },
      },
    ];
  }

  if (part === "openGrid" || part === "openGridSnap") {
    // openGrid's board and snap: full or lite, which sets the thickness, and for the board its whole cells.
    const lite = openGridIsLite(part, depth);
    const snap = part === "openGridSnap";
    const typeRow: ShapePropertyConfig = {
      type: "select",
      id: "skadisOpenGridType",
      label: t("prop.skadisOpenGridType"),
      hint: t(snap ? "skadis.openGridSnapTypeHint" : "skadis.openGridTypeHint"),
      value: lite ? "lite" : "full",
      options: [
        { value: "full", label: t(snap ? "skadis.openGridSnapFull" : "skadis.openGridFull") },
        { value: "lite", label: t(snap ? "skadis.openGridSnapLite" : "skadis.openGridLite") },
      ],
      onChange: (value) => {
        const next = value === "lite" ? (snap ? OPEN_GRID_SNAP_LITE : OPEN_GRID_LITE) : snap ? OPEN_GRID_SNAP_FULL : OPEN_GRID_FULL;
        onUpdate({ depth: next }, { resizeAxis: "depth" });
      },
    };
    if (snap) return [skadisPartChoice(shape, onUpdate, workspace), typeRow];
    const columns = openGridCells(width);
    const rows = openGridCells(shape.height);
    const cells = (value: number) => openGridCells(value) * OPEN_GRID_PITCH;
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      typeRow,
      { id: "width", label: t("prop.width"), value: columns * OPEN_GRID_PITCH, min: OPEN_GRID_PITCH, max: MAX_OPEN_GRID_CELLS * OPEN_GRID_PITCH, step: OPEN_GRID_PITCH, hint: t("skadis.openGridLayoutHint", { columns, rows, screws: lite ? openGridScrewNodes(columns, rows).length : 0 }), onChange: (value) => setWidth(cells(value)) },
      { id: "height", label: t("prop.height"), value: rows * OPEN_GRID_PITCH, min: OPEN_GRID_PITCH, max: MAX_OPEN_GRID_CELLS * OPEN_GRID_PITCH, step: OPEN_GRID_PITCH, onChange: (value) => setHeight(cells(value)) },
    ];
  }

  if (part === "rail") {
    // The slot back: its size, which gives the number of slots, and its thickness (the shape's depth).
    const slots = skadisRailSlots(width).length;
    const slot = normalizeSkadisRailSlot(shape.skadisRailSlot);
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      {
        type: "select",
        id: "skadisRailSlot",
        label: t("prop.skadisRailSlot"),
        hint: t("skadis.railSlotHint"),
        value: slot,
        options: SKADIS_RAIL_SLOTS.map((value) => ({ value, label: t(value === "octagon" ? "skadis.railSlotOctagon" : "skadis.railSlotRound") })),
        onChange: (value) => {
          const next = normalizeSkadisRailSlot(value);
          if (next !== slot) onUpdate({ skadisRailSlot: next === "round" ? undefined : next });
        },
      },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SKADIS_RAIL_WIDTH, max: 1000, hint: t("skadis.railLayoutHint", { slots }), onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SKADIS_RAIL_HEIGHT, max: 1000, onChange: setHeight },
      {
        id: "skadisRailDepth",
        label: t("prop.skadisRailDepth"),
        value: normalizeSkadisRailDepth(depth),
        min: MIN_SKADIS_RAIL_DEPTH,
        max: MAX_SKADIS_RAIL_DEPTH,
        step: 0.5,
        // The hint names the round slot's 5 mm; the eight-sided slot is shallower and needs none.
        hint: slot === "round" ? t("skadis.railDepthHint", { min: formatInspectorLength(MIN_SKADIS_RAIL_DEPTH, workspace, 2) }) : undefined,
        onChange: (value) => onUpdate({ depth: normalizeSkadisRailDepth(value) }, { resizeAxis: "depth" }),
      },
    ];
  }

  if (part === "snapPeg") {
    // The snap peg (Discussion #2921): the arm things hang on, and the board and the room its clip is made for.
    const { arm, thickness, tip } = snapPegArm(shape);
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      { id: "skadisArm", label: t("prop.skadisArm"), value: arm, min: MIN_SKADIS_ARM, max: MAX_SKADIS_ARM, step: 1, onChange: (value) => setPeg({ skadisArm: normalizeSkadisArm(value) }) },
      { id: "skadisArmThickness", label: t("prop.skadisArmThickness"), value: thickness, min: MIN_SKADIS_ARM_THICKNESS, max: MAX_SKADIS_ARM_THICKNESS, step: 0.5, onChange: (value) => setPeg({ skadisArmThickness: normalizeSkadisArmThickness(value) }) },
      { id: "skadisTip", label: t("prop.skadisTip"), value: tip, min: 0, max: MAX_SKADIS_TIP, step: 0.5, onChange: (value) => setPeg({ skadisTip: normalizeSkadisTip(value) }) },
      { id: "skadisBoard", label: t("prop.skadisBoard"), value: normalizeSkadisBoard(shape.skadisBoard), min: MIN_SKADIS_BOARD, max: MAX_SKADIS_BOARD, step: 0.1, hint: t("skadis.snapPegBoardHint"), onChange: (value) => setPeg({ skadisBoard: normalizeSkadisBoard(value) }) },
      clearanceRow,
    ];
  }

  if (part === "edgeJoiner") {
    // The clip over the boards' edge: its width runs along the edge, its height down the back, the board sets its gap.
    const board = normalizeSkadisBoard(shape.skadisBoard);
    const plate = skadisEdgeJoinerPlate(depth, board, clearance);
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      { id: "width", label: t("prop.width"), value: width, min: MIN_SKADIS_EDGE_JOINER_WIDTH, max: 1000, hint: t("skadis.edgeJoinerWidthHint"), onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SKADIS_EDGE_JOINER_HEIGHT, max: 1000, hint: t("skadis.edgeJoinerHeightHint", { lip: formatInspectorLength(SKADIS_EDGE_JOINER_LIP, workspace, 2) }), onChange: setHeight },
      {
        id: "skadisBoard",
        label: t("prop.skadisBoard"),
        value: board,
        min: MIN_SKADIS_BOARD,
        max: MAX_SKADIS_BOARD,
        step: 0.1,
        hint: t("skadis.edgeJoinerBoardHint"),
        onChange: (value) => {
          const next = normalizeSkadisBoard(value);
          onUpdate({ skadisBoard: next, depth: skadisEdgeJoinerDepth(plate, next, clearance) });
        },
      },
      {
        id: "skadisJoinerPlate",
        label: t("prop.skadisPlate"),
        value: plate,
        min: MIN_SKADIS_JOINER_PLATE,
        max: 20,
        step: 0.5,
        hint: t("skadis.joinerPlateHint"),
        onChange: (value) => onUpdate({ depth: skadisEdgeJoinerDepth(Math.min(20, Math.max(MIN_SKADIS_JOINER_PLATE, value)), board, clearance) }, { resizeAxis: "depth" }),
      },
      clearanceRow,
    ];
  }

  if (part === "joiner") {
    // The joiner behind the seam of two boards: its size sets its pegs, the board's thickness their length.
    const board = normalizeSkadisBoard(shape.skadisBoard);
    const plate = skadisJoinerPlate(depth, board);
    const layout = skadisJoinerLayout(width, shape.height, clearance);
    return [
      skadisPartChoice(shape, onUpdate, workspace),
      {
        id: "width",
        label: t("prop.width"),
        value: width,
        min: MIN_SKADIS_JOINER,
        max: 1000,
        hint: t(layout.seam === "vertical" ? "skadis.joinerLayoutSideHint" : "skadis.joinerLayoutStackHint", { first: layout.first, second: layout.second }),
        onChange: setWidth,
      },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SKADIS_JOINER, max: 1000, onChange: setHeight },
      {
        id: "skadisBoard",
        label: t("prop.skadisBoard"),
        value: board,
        min: MIN_SKADIS_BOARD,
        max: MAX_SKADIS_BOARD,
        step: 0.1,
        hint: t("skadis.joinerBoardHint"),
        onChange: (value) => {
          const next = normalizeSkadisBoard(value);
          onUpdate({ skadisBoard: next, depth: plate + next }, { resizeAxis: "depth" });
        },
      },
      {
        id: "skadisJoinerPlate",
        label: t("prop.skadisPlate"),
        value: plate,
        min: MIN_SKADIS_JOINER_PLATE,
        max: 20,
        step: 0.5,
        hint: t("skadis.joinerPlateHint"),
        onChange: (value) => onUpdate({ depth: board + Math.min(20, Math.max(MIN_SKADIS_JOINER_PLATE, value)) }, { resizeAxis: "depth" }),
      },
      clearanceRow,
    ];
  }

  if (part === "board") {
    const board = normalizeSkadisBoard(shape.skadisBoard);
    const screws = shape.skadisScrewHoles !== false;
    const spacer = skadisSpacer({ depth, skadisBoard: board, skadisScrewHoles: screws });
    const open = normalizeSkadisOpenEdges(shape.skadisOpenEdges);
    const screwSpacing = screws ? normalizeSkadisScrewSpacing(shape.skadisScrewSpacing) : 0;
    const pattern = normalizeSkadisBoardPattern(shape.skadisBoardPattern);
    const layout = skadisBoardLayout(width, shape.height, clearance, screws, open, screwSpacing);
    // Open at both ends of a direction (Discussion #1427), the board is a whole number of 40 mm long that way, so its
    // half slots meet any other board's.
    const acrossOpen = open.left && open.right;
    const upOpen = open.top && open.bottom;
    const rows: ShapePropertyConfig[] = [
      skadisPartChoice(shape, onUpdate, workspace),
      {
        id: "width",
        label: t("prop.width"),
        value: width,
        min: acrossOpen ? SKADIS_OPEN_PERIOD : 30,
        max: 2000,
        step: acrossOpen ? SKADIS_OPEN_PERIOD : undefined,
        hint: t("skadis.boardLayoutHint", { slots: layout.slots.length, screws: layout.screws.length }),
        onChange: (value) => setWidth(acrossOpen ? skadisOpenBoardSize(value) : value),
      },
      { id: "height", label: t("prop.height"), value: shape.height, min: upOpen ? SKADIS_OPEN_PERIOD : 30, max: 2000, step: upOpen ? SKADIS_OPEN_PERIOD : undefined, onChange: (value) => setHeight(upOpen ? skadisOpenBoardSize(value) : value) },
      {
        id: "skadisBoard",
        label: t("prop.skadisBoard"),
        value: board,
        min: MIN_SKADIS_BOARD,
        max: MAX_SKADIS_BOARD,
        step: 0.1,
        hint: t("skadis.boardThicknessHint"),
        onChange: (value) => {
          const next = normalizeSkadisBoard(value);
          onUpdate({ skadisBoard: next, depth: next + spacer });
        },
      },
      {
        type: "select",
        id: "skadisBoardPattern",
        label: t("prop.skadisBoardPattern"),
        hint: t("skadis.patternHint"),
        value: pattern,
        options: SKADIS_BOARD_PATTERNS.map((value) => ({ value, label: t(SKADIS_PATTERN_LABELS[value]) })),
        onChange: (value) => {
          const next = normalizeSkadisBoardPattern(value);
          if (next !== pattern) onUpdate({ skadisBoardPattern: next === "solid" ? undefined : next, skadisPatternRib: next === "solid" ? undefined : shape.skadisPatternRib });
        },
      },
      ...(pattern === "solid" ? [] : [{
        id: "skadisPatternRib",
        label: t("prop.skadisPatternRib"),
        value: normalizeSkadisPatternRib(shape.skadisPatternRib),
        min: MIN_SKADIS_PATTERN_RIB,
        max: MAX_SKADIS_PATTERN_RIB,
        step: 0.5,
        hint: t("skadis.patternRibHint", { ring: formatInspectorLength(skadisPatternRing(shape.skadisPatternRib), workspace, 2) }),
        onChange: (value: number) => {
          const next = normalizeSkadisPatternRib(value);
          onUpdate({ skadisPatternRib: next === DEFAULT_SKADIS_PATTERN_RIB ? undefined : next });
        },
      } satisfies ShapePropertyConfig]),
      {
        type: "toggle",
        id: "skadisScrewHoles",
        label: t("prop.skadisScrewHoles"),
        value: screws,
        hint: t("skadis.screwHolesHint"),
        onChange: (value) => onUpdate({ skadisScrewHoles: value ? undefined : false, skadisScrewSpacing: value ? shape.skadisScrewSpacing : undefined, skadisScrewSize: value ? shape.skadisScrewSize : undefined, depth: board + (value ? DEFAULT_SKADIS_SPACER : 0) }),
      },
    ];
    if (screws) {
      rows.push({
        id: "skadisSpacer",
        label: t("prop.skadisSpacer"),
        value: spacer,
        min: 0,
        max: MAX_SKADIS_SPACER,
        step: 0.5,
        hint: t("skadis.spacerHint"),
        onChange: (value) => onUpdate({ depth: board + Math.min(MAX_SKADIS_SPACER, Math.max(0, value)) }),
      });
      // More screw holes on a large board (Discussion #2533): about this far apart, 0 for the four corners only.
      rows.push({
        id: "skadisScrewSpacing",
        label: t("prop.skadisScrewSpacing"),
        value: screwSpacing,
        min: 0,
        max: MAX_SKADIS_SCREW_SPACING,
        step: 10,
        hint: t("skadis.screwSpacingHint", { screws: layout.screws.length }),
        // Below the least spacing the value goes to 60 coming up from 0 and to 0 (corners only) coming down from 60, so
        // the stepper and the slider reach both.
        onChange: (value) => onUpdate({ skadisScrewSpacing: value < MIN_SKADIS_SCREW_SPACING && value < screwSpacing ? undefined : normalizeSkadisScrewSpacing(value) || undefined }),
      });
      // The wood screw the holes are made for (Discussion #2674): the hole and the countersink follow it.
      const screwSize = normalizeSkadisScrewSize(shape.skadisScrewSize);
      const screwHole = skadisScrewHole(screwSize);
      rows.push({
        id: "skadisScrewSize",
        label: t("prop.skadisScrewSize"),
        value: screwSize,
        min: MIN_SKADIS_SCREW_SIZE,
        max: MAX_SKADIS_SCREW_SIZE,
        step: 0.5,
        hint: t("skadis.screwSizeHint", { hole: formatInspectorLength(screwHole.hole, workspace, 2), head: formatInspectorLength(screwHole.head, workspace, 2) }),
        onChange: (value) => {
          const next = normalizeSkadisScrewSize(value);
          onUpdate({ skadisScrewSize: next === DEFAULT_SKADIS_SCREW_SIZE ? undefined : next });
        },
      });
    }
    const chamfer = normalizeSkadisSlotChamfer(shape.skadisSlotChamfer, board);
    rows.push({
      id: "skadisSlotChamfer",
      label: t("prop.skadisSlotChamfer"),
      value: chamfer,
      min: 0,
      max: Math.min(MAX_SKADIS_SLOT_CHAMFER, board / 2),
      step: 0.1,
      hint: t("skadis.slotChamferHint"),
      onChange: (value) => onUpdate({ skadisSlotChamfer: normalizeSkadisSlotChamfer(value, board) || undefined }),
    });
    // Split for a print bed (Discussion #2478): pieces with dovetail joints, each fitting the bed.
    const bed = normalizeSkadisSplitBed(shape.skadisSplitBed);
    rows.push({
      type: "toggle",
      id: "skadisSplit",
      label: t("prop.skadisSplit"),
      value: bed > 0,
      hint: t("skadis.splitHint"),
      onChange: (value) => onUpdate({ skadisSplitBed: value ? DEFAULT_SKADIS_SPLIT_BED : undefined }),
    });
    if (bed > 0) {
      const split = skadisBoardPieces(width, shape.height, bed, clearance, screws, normalizeSkadisCornerRadius(shape.skadisCornerRadius), open, screwSpacing);
      rows.push({
        id: "skadisSplitBed",
        label: t("prop.skadisSplitBed"),
        value: bed,
        min: MIN_SKADIS_SPLIT_BED,
        max: MAX_SKADIS_SPLIT_BED,
        step: 1,
        hint: t("skadis.splitBedHint", {
          pieces: split.pieces.length,
          width: formatInspectorLengthNumber(split.largest.width, workspace),
          height: formatInspectorLength(split.largest.height, workspace),
          joints: split.joints.length,
        }),
        onChange: (value) => onUpdate({ skadisSplitBed: normalizeSkadisSplitBed(value) || MIN_SKADIS_SPLIT_BED }),
      });
    }
    // The open edges (Discussion #1427): each runs through a column or row of slots, for boards set edge to edge.
    const edges: Array<[SkadisBoardEdge, MessageKey]> = [["left", "prop.skadisOpenLeft"], ["right", "prop.skadisOpenRight"], ["top", "prop.skadisOpenTop"], ["bottom", "prop.skadisOpenBottom"]];
    const opposite: Record<SkadisBoardEdge, SkadisBoardEdge> = { left: "right", right: "left", top: "bottom", bottom: "top" };
    for (const [edge, text] of edges) {
      rows.push({
        type: "toggle",
        id: `skadisOpen-${edge}`,
        label: t(text),
        value: open[edge],
        hint: edge === "left" ? t("skadis.openEdgesHint", { step: formatInspectorLength(SKADIS_OPEN_PERIOD, workspace) }) : undefined,
        onChange: (value) => {
          const next = { ...open, [edge]: value };
          const patch: Partial<WorkplaneShape> = { skadisOpenEdges: skadisOpenEdgesValue(next) };
          // Opened at both ends, the board takes the nearest length that fits its neighbours.
          if (value && open[opposite[edge]]) {
            if (edge === "left" || edge === "right") {
              const across = skadisOpenBoardSize(width);
              if (Math.abs(across - width) > 1e-6) Object.assign(patch, { width: across, size: resizedShapeSize(across, depth) });
            } else {
              const up = skadisOpenBoardSize(shape.height);
              if (Math.abs(up - shape.height) > 1e-6) patch.height = up;
            }
          }
          onUpdate(patch);
        },
      });
    }
    rows.push(cornerRow("skadis.boardCornerHint"), clearanceRow);
    return rows;
  }

  const wall = normalizeSkadisWall(shape.skadisWall);
  const holder = skadisHolderDepth(depth, clearance);
  const snapLock = skadisHasSnapLock(shape);
  const minimum = skadisMinimumSize(part, wall, snapLock);
  const layout = skadisLayout(width, shape.height, clearance, snapLock);
  const everyRow = shape.skadisHookEveryRow === true;
  const hookRows = skadisHookRows(layout, everyRow);
  const marks = skadisHookMarksFor(shape);
  const hooksHint = marks
    ? skadisHookMarksHint(layout, everyRow, marks)
    : everyRow
      ? t("skadis.layoutHintEveryRow", { hooks: layout.columns.length * hookRows.hooks.length })
      : t("skadis.layoutHint", { hooks: layout.columns.length, pegs: layout.columns.length * hookRows.pegs.length });
  // The lock's least width is the tongue's; its depth may be less, and a label holder asks for a little more (skadisSnapLockBox).
  const minHolder = snapLock ? skadisHolderDepth(skadisSnapLockBox({ ...shape, width, depth: 0 }).depth, clearance) : minimum.width;
  const setHolder = (value: number) => onUpdate({ depth: skadisDepthForHolder(Math.max(minHolder, value), clearance) }, { resizeAxis: "depth" });
  const rows: ShapePropertyConfig[] = [skadisPartChoice(shape, onUpdate, workspace)];
  if (part === "cup") {
    rows.push(
      {
        id: "skadisDiameter",
        label: t("prop.skadisDiameter"),
        value: width,
        min: minimum.width,
        max: 400,
        hint: hooksHint,
        onChange: (value) => {
          const diameter = Math.max(minimum.width, value);
          const nextDepth = skadisDepthForHolder(diameter, clearance);
          onUpdate({ width: diameter, depth: nextDepth, size: resizedShapeSize(diameter, nextDepth) }, { resizeAxis: "width" });
        },
      },
      { id: "skadisHolder", label: t("prop.skadisCupDepth"), value: holder, min: minHolder, max: 400, hint: t("skadis.cupDepthHint"), onChange: setHolder },
    );
  } else {
    rows.push(
      { id: "width", label: t("prop.width"), value: width, min: minimum.width, max: 1000, hint: hooksHint, onChange: setWidth },
      { id: "skadisHolder", label: t("prop.skadisBinDepth"), value: holder, min: minHolder, max: 400, hint: t("skadis.binDepthHint"), onChange: setHolder },
    );
  }
  rows.push(
    { id: "height", label: t("prop.height"), value: shape.height, min: minimum.height, max: 1000, onChange: setHeight },
    {
      id: "skadisWall",
      label: t("prop.skadisWall"),
      value: wall,
      min: MIN_SKADIS_WALL,
      max: MAX_SKADIS_WALL,
      step: 0.1,
      onChange: (value) => onUpdate({ skadisWall: normalizeSkadisWall(value) }),
    },
    {
      id: "skadisFloor",
      label: t("prop.skadisFloor"),
      value: normalizeSkadisFloor(shape.skadisFloor, part),
      min: part === "cup" ? 0 : MIN_SKADIS_WALL,
      max: MAX_SKADIS_FLOOR,
      step: 0.1,
      hint: part === "cup" ? t("skadis.cupFloorHint") : undefined,
      onChange: (value) => onUpdate({ skadisFloor: normalizeSkadisFloor(value, part) }),
    },
  );
  if (part === "bin") rows.push(cornerRow("skadis.binCornerHint"));
  const label = part === "bin" && shape.skadisLabel === true;
  if (part === "bin") {
    const plan = skadisLabelPlan({ ...shape, width });
    rows.push({ type: "toggle", id: "skadisLabel", label: t("prop.skadisLabel"), value: label, hint: t("skadis.labelHint"), onChange: (value) => onUpdate({ skadisLabel: value ? true : undefined }) });
    if (label) {
      rows.push(
        { id: "skadisLabelWidth", label: t("prop.skadisLabelWidth"), value: plan.width, min: MIN_SKADIS_LABEL, max: plan.maxWidth, step: 0.5, onChange: (value) => onUpdate({ skadisLabelWidth: Math.min(plan.maxWidth, Math.max(MIN_SKADIS_LABEL, value)) }) },
        { id: "skadisLabelHeight", label: t("prop.skadisLabelHeight"), value: plan.height, min: MIN_SKADIS_LABEL, max: plan.maxHeight, step: 0.5, onChange: (value) => onUpdate({ skadisLabelHeight: Math.min(plan.maxHeight, Math.max(MIN_SKADIS_LABEL, value)) }) },
        { id: "skadisLabelThickness", label: t("prop.skadisLabelThickness"), value: plan.thickness, min: MIN_SKADIS_LABEL_THICKNESS, max: MAX_SKADIS_LABEL_THICKNESS, step: 0.1, hint: t("skadis.labelThicknessHint", { play: formatInspectorLength(SKADIS_LABEL_PLAY, workspace, 2) }), onChange: (value) => onUpdate({ skadisLabelThickness: Math.min(MAX_SKADIS_LABEL_THICKNESS, Math.max(MIN_SKADIS_LABEL_THICKNESS, value)) }) },
      );
    }
  }
  if (part === "bin") rows.push(...skadisDividerRows(shape, width, onUpdate, workspace));
  // The grip notches; with the bin's label holder on, the front has the pocket and no notch.
  const sides: Array<["skadisNotchLeft" | "skadisNotchFront" | "skadisNotchRight", MessageKey]> = [["skadisNotchLeft", "prop.skadisNotchLeft"], ["skadisNotchFront", "prop.skadisNotchFront"], ["skadisNotchRight", "prop.skadisNotchRight"]];
  for (const [key, text] of sides) {
    if (key === "skadisNotchFront" && skadisHasLabel({ ...shape, width })) continue;
    rows.push({ type: "toggle", id: key, label: t(text), value: shape[key] === true, hint: key === "skadisNotchLeft" ? t("skadis.notchHint") : undefined, onChange: (value) => onUpdate({ [key]: value ? true : undefined }) });
  }
  if (shape.skadisNotchLeft === true || shape.skadisNotchRight === true || (shape.skadisNotchFront === true && !skadisHasLabel({ ...shape, width }))) {
    rows.push(
      { id: "skadisNotchWidth", label: t("prop.skadisNotchWidth"), value: normalizeSkadisNotchWidth(shape.skadisNotchWidth), min: MIN_SKADIS_NOTCH_WIDTH, max: MAX_SKADIS_NOTCH_WIDTH, step: 0.5, onChange: (value) => onUpdate({ skadisNotchWidth: normalizeSkadisNotchWidth(value) }) },
      { id: "skadisNotchDepth", label: t("prop.skadisNotchDepth"), value: normalizeSkadisNotchDepth(shape.skadisNotchDepth), min: MIN_SKADIS_NOTCH_DEPTH, max: MAX_SKADIS_NOTCH_DEPTH, step: 0.5, onChange: (value) => onUpdate({ skadisNotchDepth: normalizeSkadisNotchDepth(value) }) },
    );
  }
  // Hooks in every row (Discussion #2533): a big, light box or cup holds at every row, not only at the top one. With
  // the places picked by hand it only fills the places the marks do not reach yet, so it is not offered then.
  if (!marks) rows.push({ type: "toggle", id: "skadisHookEveryRow", label: t("prop.skadisHookEveryRow"), value: everyRow, hint: t("skadis.hookEveryRowHint"), onChange: (value) => onUpdate({ skadisHookEveryRow: value ? true : undefined }) });
  rows.push(skadisHookMarksRow(shape, layout, everyRow, onUpdate));
  rows.push({
    type: "toggle",
    id: "skadisSnapLock",
    label: t("prop.skadisSnapLock"),
    value: snapLock,
    hint: t("skadis.snapLockHolderHint"),
    onChange: (value) => {
      // A box or cup too small for the tongue grows with it (skadisSnapLockBox); switched off, it keeps its size.
      const least = skadisSnapLockBox({ ...shape, width, depth, skadisSnapLock: true });
      onUpdate({ skadisSnapLock: value ? true : undefined, ...(value ? { width: least.width, height: least.height, depth: least.depth, size: resizedShapeSize(least.width, least.depth) } : {}) });
    },
  });
  rows.push(clearanceRow, ...skadisRoundingRows(shape, onUpdate, workspace));
  return rows;
}

/** The line under the width while the hooks are placed by hand: how many hooks, pegs and empty places there are. */
function skadisHookMarksHint(layout: SkadisLayout, everyRow: boolean, marks: string) {
  return t("skadis.layoutHintMarks", skadisHookCounts(skadisHookCells(layout, everyRow, marks)));
}

/**
 * Hooks placed by hand on the back of a Nordic Hook, Box or Cup: a switch, and with it on a grid of the places, one
 * button for each slot the back reaches, as seen from the front. A click turns a hook into a peg, a peg into nothing and
 * nothing into a hook. Turning it on writes the places out as they are, so the part does not change until a place is
 * clicked; turning it off gives the placing back to the part. Without any hook the part cannot hang, which is said.
 */
function skadisHookMarksRow(shape: WorkplaneShape, layout: SkadisLayout, everyRow: boolean, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig {
  const marks = skadisHookMarksFor(shape);
  return {
    type: "toggle",
    id: "skadisHookMarks",
    label: t("prop.skadisHookMarks"),
    value: Boolean(marks),
    hint: t("skadis.hookMarksHint"),
    onChange: (value) => onUpdate({ skadisHookMarks: value ? skadisHookMarksWith(layout, everyRow, undefined) : undefined }),
    after: marks ? (disabled) => <SkadisHookMarkGrid layout={layout} everyRow={everyRow} marks={marks} disabled={disabled} onChange={(next) => onUpdate({ skadisHookMarks: next })} /> : undefined,
  };
}

const SKADIS_NEXT_HOOK_MARK: Record<SkadisHookMark, SkadisHookMark> = { hook: "peg", peg: "none", none: "hook" };
const SKADIS_HOOK_MARK_NAMES: Record<SkadisHookMark, MessageKey> = { hook: "skadis.hookMarkHook", peg: "skadis.hookMarkPeg", none: "skadis.hookMarkNone" };

/** A hook seen from the side, a peg's round end, or an empty slot drawn dashed. */
function SkadisHookMarkIcon({ mark }: { mark: SkadisHookMark }) {
  const common = { viewBox: "0 0 16 16", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, "aria-hidden": true };
  if (mark === "hook") return <svg {...common}><path d="M10 2v8a3 3 0 0 1-6 0V8" /></svg>;
  if (mark === "peg") return <svg {...common}><circle cx="8" cy="8" r="3.5" fill="currentColor" /></svg>;
  return <svg {...common} strokeWidth={1.2}><rect x="5" y="3" width="6" height="10" rx="1" strokeDasharray="2 2" /></svg>;
}

/** The places on the back as buttons, row by row from the top, each showing and switching what it carries. */
function SkadisHookMarkGrid({ layout, everyRow, marks, disabled, onChange }: { layout: SkadisLayout; everyRow: boolean; marks: string; disabled: boolean; onChange: (marks: string | undefined) => void }) {
  const cells = skadisHookCells(layout, everyRow, marks);
  const counts = skadisHookCounts(cells);
  return (
    <div className="skadis-hook-marks">
      <div className="skadis-hook-mark-grid" role="group" aria-label={t("prop.skadisHookMarks")} style={{ gridTemplateColumns: `repeat(${layout.columns.length}, 2rem)` }}>
        {[...cells].sort((a, b) => a.row - b.row || a.column - b.column).map((cell) => {
          const name = t(SKADIS_HOOK_MARK_NAMES[cell.mark]);
          return (
            <button
              key={`${cell.row}-${cell.column}`}
              type="button"
              className={`skadis-hook-mark skadis-hook-mark-${cell.mark}`}
              data-mark={cell.mark}
              disabled={disabled || cell.row >= MAX_SKADIS_HOOK_MARK_ROWS || cell.column >= MAX_SKADIS_HOOK_MARK_COLUMNS}
              title={name}
              aria-label={t("skadis.hookMarkPlace", { row: cell.row + 1, column: cell.column + 1, mark: name })}
              onClick={() => onChange(skadisHookMarksWith(layout, everyRow, marks, { row: cell.row, column: cell.column, mark: SKADIS_NEXT_HOOK_MARK[cell.mark] }))}
            >
              <SkadisHookMarkIcon mark={cell.mark} />
            </button>
          );
        })}
      </div>
      {counts.hooks === 0 ? <p className="property-hint property-warning" role="status">{t("skadis.hookMarksNoHook")}</p> : null}
    </div>
  );
}

/**
 * The Nordic Box's dividers (Discussion #2751): how many each way, and with any, how thick and high they are and
 * whether they make a loose insert. The line under the counts says how many compartments that gives and how large.
 */
function skadisDividerRows(shape: WorkplaneShape, width: number, onUpdate: ShapeInspectorUpdate, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE): ShapePropertyConfig[] {
  const countX = normalizeSkadisDividers(shape.skadisDividersX);
  const countZ = normalizeSkadisDividers(shape.skadisDividersZ);
  const plan = skadisDividerPlan({ ...shape, width });
  const hint = countX + countZ === 0
    ? t("skadis.dividersHint")
    : plan
      ? t("skadis.dividersCount", { count: plan.compartments, width: formatInspectorLengthNumber(plan.compartmentWidth, workspace), depth: formatInspectorLength(plan.compartmentDepth, workspace) })
      : t("skadis.dividersNoRoom");
  const rows: ShapePropertyConfig[] = [
    { id: "skadisDividersX", label: t("prop.skadisDividersAcross"), value: countX, min: 0, max: MAX_SKADIS_DIVIDERS, step: 1, onChange: (value) => onUpdate({ skadisDividersX: normalizeSkadisDividers(value) || undefined }) },
    { id: "skadisDividersZ", label: t("prop.skadisDividersAlong"), value: countZ, min: 0, max: MAX_SKADIS_DIVIDERS, step: 1, hint, onChange: (value) => onUpdate({ skadisDividersZ: normalizeSkadisDividers(value) || undefined }) },
  ];
  if (countX + countZ === 0) return rows;
  const floor = normalizeSkadisFloor(shape.skadisFloor, "bin");
  // A loose insert stands on its own plate, which counts in the height (as skadisDividerPlan has it).
  const lowest = MIN_SKADIS_DIVIDER_HEIGHT + (shape.skadisDividerInsert === true ? SKADIS_INSERT_PLATE : 0);
  const highest = Math.max(lowest, shape.height - floor);
  const thickness = normalizeSkadisDividerThickness(shape.skadisDividerThickness);
  rows.push(
    {
      id: "skadisDividerThickness",
      label: t("prop.skadisDividerThickness"),
      value: thickness,
      min: MIN_SKADIS_DIVIDER_THICKNESS,
      max: MAX_SKADIS_DIVIDER_THICKNESS,
      step: 0.1,
      onChange: (value) => {
        const next = normalizeSkadisDividerThickness(value);
        onUpdate({ skadisDividerThickness: next === DEFAULT_SKADIS_DIVIDER_THICKNESS ? undefined : next });
      },
    },
    {
      id: "skadisDividerHeight",
      label: t("prop.skadisDividerHeight"),
      value: plan ? plan.top - floor : Math.min(highest, shape.skadisDividerHeight ?? highest),
      min: lowest,
      max: highest,
      step: 0.5,
      hint: t("skadis.dividerHeightHint"),
      // Pulled all the way up, the dividers reach the rim and follow it when the box grows taller.
      onChange: (value) => onUpdate({ skadisDividerHeight: value >= highest - 1e-6 ? undefined : Math.max(lowest, value) }),
    },
    { type: "toggle", id: "skadisDividerInsert", label: t("prop.skadisDividerInsert"), value: shape.skadisDividerInsert === true, hint: t("skadis.dividerInsertHint", { play: formatInspectorLength(SKADIS_INSERT_PLAY, workspace, 2) }), onChange: (value) => onUpdate({ skadisDividerInsert: value ? true : undefined }) },
  );
  return rows;
}

/**
 * A bent tube's opening, from its outer size and its wall: the U channel's width and depth inside, a rectangle's
 * width and height, a regular profile's diameter or width across flats. Nothing for a solid tube, and for one pulled
 * by its handles by different amounts, whose opening is not the same all along.
 */
function bentTubeInnerSizeText(shape: WorkplaneShape, fields: ReturnType<typeof normalizedBentTubeFields>, plainLenText: (value: number) => string) {
  const settings = bentTubeSettings(fields);
  if (settings.profile !== "uChannel" && settings.innerProfile === "none") return undefined;
  const natural = bentTubeNaturalDimensions(fields);
  const measures = shape.parametricSource ?? shape;
  const stretch = (now: number | undefined, base: number) => (now && now > 0 && base > 0 ? now / base : 1);
  const scale = stretch(measures.width, natural.width);
  if ([stretch(measures.depth, natural.depth), stretch(measures.height, natural.height)].some((other) => Math.abs(other - scale) > 0.002 * scale)) return undefined;
  const lenText = (value: number) => plainLenText(Math.abs(scale - 1) < 0.002 ? value : value * scale);
  if (settings.profile === "uChannel") {
    return t("prop.bentTubeInnerSize", { size: `${lenText(Math.max(0, settings.width - 2 * settings.wall))} × ${lenText(Math.max(0, settings.size - settings.wall))}` });
  }
  if (settings.innerProfile === "none") return undefined;
  const inner = bentTubeProfileRadii(settings).inner;
  if (inner === null) return undefined;
  // A round opening by its diameter, an angular one across its flats, as the outer size is given.
  const sides = settings.innerProfile === "square" ? 4 : settings.innerProfile === "hexagon" ? 6 : settings.innerProfile === "octagon" ? 8 : 0;
  const across = sides ? 2 * inner * Math.cos(Math.PI / sides) : 2 * inner;
  return t("prop.bentTubeInnerSize", { size: lenText(across) });
}

function getShapePropertiesWithAppLimits(
  shape: WorkplaneShape,
  onUpdate: ShapeInspectorUpdate,
  view: ShapePropertyView = NO_PROPERTY_VIEW,
  workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE,
): ShapePropertyConfig[] {
  const wsUnitLabel = ` ${lengthDisplayUnit(workspace).label}`;
  const lenText = (value: number, minDecimals: MeasurementAccuracy = 1) => {
    const ws = minDecimals > workspace.accuracy ? { ...workspace, accuracy: minDecimals } : workspace;
    return formatLengthWithUnit(value, ws);
  };
  const lenNum = (value: number, minDecimals: MeasurementAccuracy = 1) => {
    const text = lenText(value, minDecimals);
    return text.endsWith(wsUnitLabel) ? text.slice(0, -wsUnitLabel.length) : text;
  };
  const baseWidth = shapeWidth(shape);
  const baseDepth = shapeDepth(shape);
  const footprint = shapeOverallFootprintDimensions(shape);
  const width = footprint.width;
  const depth = footprint.depth;
  const taper = shapeTaperDimensions(shape);
  const widthPatch = (value: number): Partial<WorkplaneShape> => {
    if (!shapeHasTaper(shape)) {
      return { width: value, size: resizedShapeSize(value, baseDepth) };
    }
    const scale = value / Math.max(MIN_SHAPE_SIZE, width);
    const nextBaseWidth = Math.max(MIN_SHAPE_SIZE, baseWidth * scale);
    return {
      width: nextBaseWidth,
      size: resizedShapeSize(nextBaseWidth, baseDepth),
      taperTopWidth: Math.max(MIN_SHAPE_SIZE, taper.topWidth * scale),
      taperBottomWidth: Math.max(MIN_SHAPE_SIZE, taper.bottomWidth * scale),
    };
  };
  const depthPatch = (value: number): Partial<WorkplaneShape> => {
    if (!shapeHasTaper(shape)) {
      return { depth: value, size: resizedShapeSize(baseWidth, value) };
    }
    const scale = value / Math.max(MIN_SHAPE_SIZE, depth);
    const nextBaseDepth = Math.max(MIN_SHAPE_SIZE, baseDepth * scale);
    return {
      depth: nextBaseDepth,
      size: resizedShapeSize(baseWidth, nextBaseDepth),
      taperTopDepth: Math.max(MIN_SHAPE_SIZE, taper.topDepth * scale),
      taperBottomDepth: Math.max(MIN_SHAPE_SIZE, taper.bottomDepth * scale),
    };
  };
  const setWidth = (value: number) => onUpdate(widthPatch(value), { resizeAxis: "width" });
  const setDepth = (value: number) => onUpdate(depthPatch(value), { resizeAxis: "depth" });
  const setConeWidth = (value: number) => {
    const patch = widthPatch(value);
    // A cone on its tip (base radius 0, from MCP or a script) stays on its tip, and its top, the only circle it has,
    // follows the width as it does at the handles.
    patch.baseRadius = shape.baseRadius === 0 ? 0 : Math.max(MIN_SHAPE_SIZE, (patch.width ?? baseWidth) / 2);
    if (shape.baseRadius === 0 && shape.topRadius !== undefined) patch.topRadius = shape.topRadius * ((patch.width ?? baseWidth) / Math.max(MIN_SHAPE_SIZE, baseWidth));
    onUpdate(patch, { resizeAxis: "width" });
  };
  // One diameter, both ways: a tapered round body's taper scales in width and depth alike, or it went oval.
  const roundPatch = (value: number): Partial<WorkplaneShape> => {
    const patch = { ...depthPatch(value), ...widthPatch(value) };
    const diameter = patch.width ?? value;
    return { ...patch, width: diameter, depth: diameter, size: resizedShapeSize(diameter, diameter) };
  };
  // Width and depth both set, the taper scaled on both ways: writing the depth raw beside widthPatch left the taper's
  // depths where they were (Antigravity, round 34).
  const footprintPatch = (nextWidth: number, nextDepth: number): Partial<WorkplaneShape> => {
    const patch = { ...depthPatch(nextDepth), ...widthPatch(nextWidth) };
    return { ...patch, size: resizedShapeSize(patch.width ?? nextWidth, patch.depth ?? nextDepth) };
  };
  const setCylinderDiameter = (value: number) => {
    onUpdate(roundPatch(value), { resizeAxis: "width" });
  };
  // A radius is a circle's: width and length both follow it (#1476); before, only the width did and the cone went oval.
  const setBaseRadius = (value: number) => {
    const diameter = value * 2;
    onUpdate({ baseRadius: value, width: diameter, depth: diameter, size: resizedShapeSize(diameter, diameter) }, { resizeAxis: "width" });
  };
  const setHeight = (height: number) => onUpdate({ height }, { resizeAxis: "height" });

  if (shape.sketchOperation === "revolve" || shape.sketchRevolve) {
    const settings = normalizeSketchRevolveSettings(shape.sketchRevolve);
    const updateRevolve = (patch: Partial<typeof settings>) => onUpdate({ sketchRevolve: normalizeSketchRevolveSettings({ ...settings, ...patch }) });
    return [
      { id: "startAngle", label: t("prop.startAngle"), value: settings.startAngle, min: 0, max: 359, step: 1, onChange: (startAngle) => updateRevolve({ startAngle }) },
      // With a pitch the profile winds up as one strand; the sweep is then counted in turns
      // (negative winds left-handed), and a pitch of 0 turns it back into rings.
      ...(settings.pitch
        ? [{ id: "turns", label: t("prop.turns"), value: settings.sweepAngle / 360, min: -MAX_SKETCH_REVOLVE_TURNS, max: MAX_SKETCH_REVOLVE_TURNS, step: 0.25, onChange: (turns: number) => updateRevolve({ sweepAngle: turns * 360 }) }]
        : [{ id: "sweep", label: t("prop.sweep"), value: settings.sweepAngle, min: -360, max: 360, step: 1, onChange: (sweepAngle: number) => updateRevolve({ sweepAngle }) }]),
      { id: "pitch", label: t("prop.pitch"), value: settings.pitch ?? 0, min: 0, max: 100, step: 0.05, onChange: (pitch: number) => updateRevolve({ pitch, sweepAngle: pitch > 0 ? settings.sweepAngle : Math.max(-360, Math.min(360, settings.sweepAngle)) }) },
      // An exact revolved body is round at any size; the side count only shapes the mesh of an older one. The exact
      // one is cut into facets as finely as its smoothness asks (Discussion #1426).
      ...(shape.cadBrep
        ? [{
            type: "select" as const,
            id: "revolveSmoothness",
            label: t("prop.revolveSmoothness"),
            value: settings.smoothness ?? "standard",
            options: [
              { value: "standard", label: t("prop.revolveSmoothnessStandard") },
              { value: "fine", label: t("prop.revolveSmoothnessFine") },
              { value: "extraFine", label: t("prop.revolveSmoothnessExtraFine") },
            ],
            hint: t("prop.revolveSmoothnessHint"),
            onChange: (value: string) => updateRevolve({ smoothness: value === "fine" || value === "extraFine" ? value : undefined }),
          }]
        : [{ id: "sides", label: t("prop.sides"), value: settings.sides, min: 3, max: MAX_HIGH_RESOLUTION_SIDES, step: 1, onChange: (sides: number) => updateRevolve({ sides }) }]),
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.sketchProfile) {
    return [
      ...sketchFillProperties(shape.sketchProfile, onUpdate),
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "box") {
    return [
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ...firstRoundingProperties(shape, width, depth, onUpdate),
      // Set as a hole, its corners may get room for a part with sharp corners (Discussion #2296).
      ...cornerReliefProperties(shape, onUpdate),
      ...boxFrameProperties(shape, width, depth, onUpdate),
      // A rounded or chamfered foot or top that runs outward, kept with the box (#2486).
      ...flareProperties(shape, onUpdate, view.savedFlare),
    ];
  }

  if (shape.kind === "cylinder") {
    // A slice is drawn round whatever the side count: the sides are left out then.
    const sliced = shapeCylinderSlice(shape) !== undefined;
    return [
      ...(sliced ? [] : roundSideProperties(shape, width, depth, onUpdate)),
      { id: "diameter", label: t("prop.diameter"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setCylinderDiameter },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      {
        // How far it runs round, as on a clock: from twelve o'clock clockwise; 360 is the whole cylinder.
        id: "cylinderAngle",
        label: t("prop.cylinderAngle"),
        value: normalizeCylinderAngle(shape.cylinderAngle),
        min: MIN_CYLINDER_ANGLE,
        max: MAX_CYLINDER_ANGLE,
        step: 1,
        onChange: (value) => {
          const angle = normalizeCylinderAngle(Math.round(value));
          onUpdate({ cylinderAngle: angle < MAX_CYLINDER_ANGLE ? angle : undefined });
        },
      },
      // Set as a hole, its bottom may be a drill point (Discussion #621).
      ...drillPointProperties(shape, onUpdate, workspace),
      ...flareProperties(shape, onUpdate, view.savedFlare),
    ];
  }

  if (shape.kind === "star") {
    const starPoints = shape.starPoints ?? DEFAULT_STAR_POINTS;
    const starInnerSize = shape.starInnerSize ?? DEFAULT_STAR_INNER_SIZE;
    const starOuterFillet = shape.starOuterFillet ?? DEFAULT_STAR_OUTER_FILLET;
    const starInnerFillet = shape.starInnerFillet ?? DEFAULT_STAR_INNER_FILLET;
    const starQuality = shape.starQuality ?? DEFAULT_STAR_QUALITY;
    const outerSize = Math.max(width, depth);
    const maxLimits = starMaxFilletRadii(outerSize, starInnerSize, starPoints);
    const outerFilletMax = Math.max(1, Math.min(40, Math.ceil(maxLimits.maxOuterRadius * 10) / 10));
    const innerFilletMax = Math.max(1, Math.min(40, Math.ceil(maxLimits.maxInnerRadius * 10) / 10));
    const outerFilletTypedMax = Math.max(outerFilletMax, Math.min(MAX_STAR_FILLET, Math.ceil(maxLimits.maxOuterRadius * 10) / 10));
    const innerFilletTypedMax = Math.max(innerFilletMax, Math.min(MAX_STAR_FILLET, Math.ceil(maxLimits.maxInnerRadius * 10) / 10));
    const setStarOuterSize = (value: number) => {
      // With Keep proportions the points grow along with the star, as when its frame is dragged (Discussion #2267).
      const sized = roundPatch(value);
      const diameter = sized.width ?? value;
      const points = view.keepProportions || proportionsKeptOnce() ? starSettingsForSize({ ...shape, width: baseWidth, depth: baseDepth }, diameter, diameter) : {};
      onUpdate({ ...sized, ...points }, { resizeAxis: "width" });
    };
    return [
      {
        id: "starPoints",
        label: t("prop.starPoints"),
        value: starPoints,
        min: 3,
        max: 32,
        step: 1,
        onChange: (value) => onUpdate({ starPoints: Math.round(value) }),
      },
      {
        id: "starOuterSize",
        measures: ["width", "length"],
        label: t("prop.starOuterSize"),
        value: width,
        min: Math.max(MIN_SHAPE_SIZE, starInnerSize + 0.1),
        max: 160,
        onChange: setStarOuterSize,
      },
      {
        id: "starInnerSize",
        label: t("prop.starInnerSize"),
        value: starInnerSize,
        min: 0.1,
        max: Math.max(0.1, outerSize - 0.1),
        step: 0.1,
        onChange: (value) => onUpdate({ starInnerSize: value }),
      },
      {
        id: "starOuterFillet",
        label: t("prop.starOuterFillet"),
        value: starOuterFillet,
        min: 0,
        max: outerFilletMax,
        typedMax: outerFilletTypedMax,
        step: 0.05,
        onChange: (value) => onUpdate({ starOuterFillet: value }),
      },
      {
        id: "starInnerFillet",
        label: t("prop.starInnerFillet"),
        value: starInnerFillet,
        min: 0,
        max: innerFilletMax,
        typedMax: innerFilletTypedMax,
        step: 0.05,
        onChange: (value) => onUpdate({ starInnerFillet: value }),
      },
      {
        id: "starQuality",
        label: t("prop.quality"),
        value: starQuality,
        min: MIN_STAR_QUALITY,
        max: MAX_STAR_QUALITY,
        step: 2,
        onChange: (value) => onUpdate({ starQuality: normalizeStarQuality(value) }),
      },
      {
        id: "height",
        label: t("prop.height"),
        value: shape.height,
        min: MIN_SHAPE_SIZE,
        max: 160,
        onChange: setHeight,
      },
    ];
  }

  if (shape.kind === "heart") {
    const heartTipFillet = shape.heartTipFillet ?? DEFAULT_HEART_TIP_FILLET;
    const heartQuality = shape.heartQuality ?? DEFAULT_HEART_QUALITY;
    return [
      {
        id: "heartTipFillet",
        label: t("prop.heartTipFillet"),
        value: heartTipFillet,
        min: 0,
        max: 20,
        step: 0.1,
        onChange: (value) => onUpdate({ heartTipFillet: normalizeHeartTipFillet(value) }),
      },
      {
        id: "heartQuality",
        label: t("prop.quality"),
        value: heartQuality,
        min: MIN_HEART_QUALITY,
        max: MAX_HEART_QUALITY,
        step: 2,
        onChange: (value) => onUpdate({ heartQuality: normalizeHeartQuality(value) }),
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "sector") {
    // The angle first, as on a clock; the bore and the ends' rounding below it, then round or with sides (Discussion
    // #2687), then the circle's size. The side count shows only while the piece is not round.
    const settings = sectorSettings(shape);
    const sides = settings.sides;
    const endMax = maxSectorEndRadius(width, settings.innerDiameter, settings.angle, sides);
    const endRadiusFor = (innerDiameter: number, angle: number, nextSides: number | undefined) =>
      normalizeSectorEndRadius(shape.sectorEndRadius, width, innerDiameter, angle, nextSides);
    return [
      {
        id: "sectorAngle",
        label: t("prop.sectorAngle"),
        value: settings.angle,
        min: 1,
        max: 360,
        step: 1,
        onChange: (value) => {
          const angle = normalizeSectorAngle(value);
          onUpdate({ sectorAngle: angle, sectorEndRadius: endRadiusFor(settings.innerDiameter, angle, sides) });
        },
      },
      {
        id: "innerDiameter",
        label: t("prop.innerDiameter"),
        value: settings.innerDiameter,
        min: 0,
        max: Math.max(0.2, width - 0.2),
        step: 0.1,
        onChange: (value) => {
          const innerDiameter = normalizeSectorInnerDiameter(value, width);
          onUpdate({ sectorInnerDiameter: innerDiameter, sectorEndRadius: endRadiusFor(innerDiameter, settings.angle, sides) });
        },
      },
      {
        id: "sectorEndRadius",
        label: t("prop.sectorEndRadius"),
        value: settings.endRadius,
        min: 0,
        max: Math.max(0.01, endMax),
        step: 0.05,
        disabled: endMax <= 0,
        onChange: (value) => onUpdate({ sectorEndRadius: normalizeSectorEndRadius(value, width, settings.innerDiameter, settings.angle, sides) }),
      },
      {
        type: "toggle",
        id: "sectorRound",
        label: t("prop.sectorRound"),
        value: sides === undefined,
        onChange: (round) => {
          const nextSides = round ? undefined : DEFAULT_SECTOR_SIDES;
          onUpdate({ sides: nextSides, sectorEndRadius: endRadiusFor(settings.innerDiameter, settings.angle, nextSides) });
        },
      },
      ...(sides === undefined
        ? []
        : [{
          id: "sides",
          label: t("prop.sides"),
          value: sides,
          min: MIN_SECTOR_SIDES,
          max: MAX_SECTOR_SIDES,
          step: 1,
          onChange: (value: number) => {
            const nextSides = normalizeSectorSides(value) ?? DEFAULT_SECTOR_SIDES;
            onUpdate({ sides: nextSides, sectorEndRadius: endRadiusFor(settings.innerDiameter, settings.angle, nextSides) });
          },
        }]),
      { id: "diameter", label: t("prop.diameter"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setCylinderDiameter },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "crescent") {
    const crescentThickness = normalizeCrescentThickness(shape.crescentThickness, width);
    const crescentTipFillet = shape.crescentTipFillet ?? DEFAULT_CRESCENT_TIP_FILLET;
    const crescentQuality = shape.crescentQuality ?? DEFAULT_CRESCENT_QUALITY;
    const maxThickness = Math.max(0.005, width * 0.85);
    const minThickness = Math.min(1, maxThickness);
    return [
      {
        id: "crescentThickness",
        label: t("prop.crescentThickness"),
        value: crescentThickness,
        min: minThickness,
        max: maxThickness,
        step: 0.1,
        onChange: (value) => onUpdate({ crescentThickness: normalizeCrescentThickness(value, width) }),
      },
      {
        id: "crescentTipFillet",
        label: t("prop.crescentTipFillet"),
        value: crescentTipFillet,
        min: 0,
        max: 8,
        step: 0.05,
        onChange: (value) => onUpdate({ crescentTipFillet: normalizeCrescentTipFillet(value) }),
      },
      {
        id: "crescentQuality",
        label: t("prop.quality"),
        value: crescentQuality,
        min: MIN_CRESCENT_QUALITY,
        max: MAX_CRESCENT_QUALITY,
        step: 2,
        onChange: (value) => onUpdate({ crescentQuality: normalizeCrescentQuality(value) }),
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "pipeClamp") {
    // Discussion #2523: a clamp round a pipe or rod, tightened with a socket head cap screw and hex nut.
    const plan = pipeClampPlan(shape);
    const updateClamp = (patch: Partial<WorkplaneShape>) => {
      const next = pipeClampPlan({ ...shape, ...patch });
      onUpdate({ ...patch, width: next.width, depth: next.depth, height: next.height, size: Math.max(next.width, next.depth) });
    };
    const isStrap = plan.parts === "strap";
    const isPClip = plan.parts === "pClip";
    const hardwareHint = isStrap
      ? t(plan.screwCount === 1 ? "pipeClamp.hardwareStrapOne" : "pipeClamp.hardwareStrap", { size: plan.screwSize, count: plan.screwCount })
      : isPClip
        ? t(plan.screwCount === 1 ? "pipeClamp.hardwarePClipOne" : "pipeClamp.hardwarePClip", {
            size: plan.screwSize,
            length: lenText(plan.screwLength),
            count: plan.screwCount,
          })
        : t(plan.screwCount === 1 ? "pipeClamp.hardwareOne" : plan.screwCount === 2 ? "pipeClamp.hardwareTwo" : "pipeClamp.hardwareMany", {
            size: plan.screwSize,
            length: plan.screwLength,
            count: plan.screwCount,
          });
    const properties: ShapePropertyConfig[] = [
      // Parts decides which of the rows below apply, so it comes first (Discussion #2648).
      {
        type: "select",
        id: "pipeClampParts",
        label: t("pipeClamp.parts"),
        value: plan.parts,
        options: [
          { value: "onePiece", label: t("pipeClamp.onePiece") },
          { value: "twoHalves", label: t("pipeClamp.twoHalves") },
          { value: "strap", label: t("pipeClamp.strap") },
          { value: "pClip", label: t("pipeClamp.pClip") },
        ],
        hint: hardwareHint,
        onChange: (value) => {
          const nextParts = normalizePipeClampParts(value);
          updateClamp(nextParts === "strap" ? { pipeClampParts: nextParts, pipeClampDiameter2: 0 } : { pipeClampParts: nextParts });
        },
      },
      ...(isStrap
        ? [{
            type: "toggle" as const,
            id: "pipeClampSingleEar",
            label: t("pipeClamp.singleEar"),
            value: plan.singleEar,
            onChange: (value: boolean) => updateClamp({ pipeClampSingleEar: normalizePipeClampSingleEar(value) }),
          } satisfies ShapePropertyConfig,
          // A separate plate between strap and wall (Discussion #2730).
          {
            type: "toggle" as const,
            id: "pipeClampSpacer",
            label: t("pipeClamp.spacer"),
            value: plan.spacer !== null,
            hint: t("pipeClamp.spacerHint"),
            onChange: (value: boolean) => updateClamp({ pipeClampSpacer: normalizePipeClampSpacer(value) }),
          } satisfies ShapePropertyConfig]
        : []),
      ...(plan.spacer
        ? [{
            id: "pipeClampSpacerThickness",
            label: t("pipeClamp.spacerThickness"),
            value: plan.spacer.thickness,
            min: MIN_PIPE_CLAMP_SPACER_THICKNESS,
            max: MAX_PIPE_CLAMP_SPACER_THICKNESS,
            step: 0.5,
            onChange: (value: number) => updateClamp({ pipeClampSpacerThickness: normalizePipeClampSpacerThickness(value) }),
          } satisfies ShapePropertyConfig]
        : []),
      {
        id: "pipeClampDiameter",
        label: t("pipeClamp.diameter"),
        value: plan.pipeDiameter,
        min: MIN_PIPE_CLAMP_DIAMETER,
        max: MAX_PIPE_CLAMP_DIAMETER,
        step: 0.5,
        onChange: (value) => updateClamp({ pipeClampDiameter: normalizePipeClampDiameter(value) }),
      },
      ...(!isStrap && !isPClip
        ? [{
            id: "pipeClampDiameter2",
            label: t("pipeClamp.diameter2"),
            value: plan.double ? plan.rings[1].pipeDiameter : 0,
            min: 0,
            max: MAX_PIPE_CLAMP_DIAMETER,
            step: 0.5,
            // Nothing between none and the smallest pipe: stepping and dragging jump across (Antigravity round 2).
            gap: { from: 0, to: MIN_PIPE_CLAMP_DIAMETER },
            hint: plan.double ? undefined : t("pipeClamp.diameter2Hint"),
            onChange: (value: number) => updateClamp({ pipeClampDiameter2: normalizePipeClampDiameter2(value) }),
          } satisfies ShapePropertyConfig]
        : []),
      {
        id: "pipeClampPlay",
        label: t("pipeClamp.play"),
        value: plan.play,
        min: MIN_PIPE_CLAMP_PLAY,
        max: MAX_PIPE_CLAMP_PLAY,
        step: 0.1,
        onChange: (value) => updateClamp({ pipeClampPlay: normalizePipeClampPlay(value) }),
      },
      {
        id: "pipeClampWall",
        label: t("pipeClamp.wall"),
        value: plan.wall,
        min: MIN_PIPE_CLAMP_WALL,
        max: MAX_PIPE_CLAMP_WALL,
        step: 0.2,
        onChange: (value) => updateClamp({ pipeClampWall: normalizePipeClampWall(value) }),
      },
      // Flexible slots (Discussion #2725): one ring only, and a wall that leaves an outer band behind the slots.
      ...(!plan.double
        ? [{
            type: "toggle" as const,
            id: "pipeClampSlots",
            label: t("pipeClamp.slots"),
            value: normalizePipeClampSlots(shape.pipeClampSlots),
            hint: normalizePipeClampSlots(shape.pipeClampSlots) && !plan.slots
              ? t("pipeClamp.slotsNoRoom", { min: lenText(plan.slotMinWall) })
              : t("pipeClamp.slotsHint"),
            onChange: (value: boolean) => updateClamp({ pipeClampSlots: normalizePipeClampSlots(value) }),
          } satisfies ShapePropertyConfig]
        : []),
      ...(plan.slots
        ? [
            {
              id: "pipeClampSlotWidth",
              label: t("pipeClamp.slotWidth"),
              value: plan.slots.width,
              min: MIN_PIPE_CLAMP_SLOT_WIDTH,
              max: MAX_PIPE_CLAMP_SLOT_WIDTH,
              step: 0.1,
              onChange: (value: number) => updateClamp({ pipeClampSlotWidth: normalizePipeClampSlotWidth(value) }),
            } satisfies ShapePropertyConfig,
            {
              id: "pipeClampSlotPitch",
              label: t("pipeClamp.slotPitch"),
              value: plan.slots.pitch,
              min: MIN_PIPE_CLAMP_SLOT_PITCH,
              max: MAX_PIPE_CLAMP_SLOT_PITCH,
              step: 0.5,
              onChange: (value: number) => updateClamp({ pipeClampSlotPitch: normalizePipeClampSlotPitch(value) }),
            } satisfies ShapePropertyConfig,
            {
              id: "pipeClampSlotDepth",
              label: t("pipeClamp.slotDepth"),
              value: plan.slots.depth,
              min: MIN_PIPE_CLAMP_SLOT_DEPTH,
              max: Math.max(MIN_PIPE_CLAMP_SLOT_DEPTH, plan.slotDepthLimit),
              step: 0.1,
              onChange: (value: number) => updateClamp({ pipeClampSlotDepth: normalizePipeClampSlotDepth(value) }),
            } satisfies ShapePropertyConfig,
          ]
        : []),
      {
        id: "height",
        label: t("pipeClamp.widthAlongPipe"),
        value: plan.height,
        min: plan.minHeight,
        max: 200,
        step: 0.5,
        hint: plan.height <= plan.minHeight + 1e-6 ? t(isPClip ? "pipeClamp.minWidthPlain" : "pipeClamp.minWidth", { min: lenText(plan.minHeight) }) : undefined,
        onChange: (value) => {
          const nextHeight = Math.max(plan.minHeight, value);
          if (isPClip) {
            const next = pipeClampPlan({ ...shape, height: nextHeight });
            onUpdate({ height: next.height, ...(next.depth !== shape.depth ? { depth: next.depth, size: Math.max(next.width, next.depth) } : {}) }, { resizeAxis: "height" });
          } else {
            setHeight(nextHeight);
          }
        },
      },
      {
        id: "pipeClampScrewRows",
        label: t("pipeClamp.screwRows"),
        value: plan.screwRows,
        min: MIN_PIPE_CLAMP_SCREW_ROWS,
        max: MAX_PIPE_CLAMP_SCREW_ROWS,
        step: 1,
        onChange: (value) => updateClamp({ pipeClampScrewRows: normalizePipeClampScrewRows(value) }),
      },
      ...(!isStrap
        ? [{
            id: "pipeClampGap",
            label: t("pipeClamp.gap"),
            value: plan.askedGap,
            min: MIN_PIPE_CLAMP_GAP,
            max: MAX_PIPE_CLAMP_GAP,
            step: 0.5,
            onChange: (value: number) => updateClamp({ pipeClampGap: normalizePipeClampGap(value) }),
          } satisfies ShapePropertyConfig]
        : []),
      {
        type: "select",
        id: "pipeClampScrewSize",
        label: t("pipeClamp.screwSize"),
        value: plan.screwSize,
        options: PIPE_CLAMP_SCREW_SIZES.map((size) => ({ value: size, label: size })),
        onChange: (value) => updateClamp({ pipeClampScrewSize: normalizePipeClampScrewSize(value) }),
      },
      ...(!isPClip
        ? [{
            type: "toggle" as const,
            id: "pipeClampSinkHead",
            label: t("pipeClamp.sinkHead"),
            value: plan.sinkHead,
            onChange: (value: boolean) => updateClamp({ pipeClampSinkHead: normalizePipeClampSinkHead(value) }),
          } satisfies ShapePropertyConfig]
        : []),
      ...(!isStrap && !isPClip
        ? [{
            type: "toggle" as const,
            id: "pipeClampNutPocket",
            label: t("pipeClamp.nutPocket"),
            value: plan.nutPocket,
            onChange: (value: boolean) => updateClamp({ pipeClampNutPocket: normalizePipeClampNutPocket(value) }),
          } satisfies ShapePropertyConfig]
        : []),
    ];
    return properties;
  }

  if (shape.kind === "cagedLadder") {
    // Discussion #2571: the box's height is the ladder's; every other measure builds the ladder anew and its box follows.
    const layout = cagedLadderLayout(shape.height, shape);
    const settings = layout.settings;
    const set = (change: CagedLadderFields) => onUpdate(cagedLadderSettingsPatch(shape, change));
    const range = (key: CagedLadderNumberKey, label: MessageKey, step: number, max: number, hint?: string): ShapePropertyConfig => ({
      id: key,
      label: t(label),
      value: settings[key],
      min: CAGED_LADDER_LIMITS[key].min,
      max,
      typedMax: CAGED_LADDER_LIMITS[key].max,
      step,
      hint,
      onChange: (value) => set({ [key]: normalizeCagedLadderNumber(key, value) }),
    });
    // What the numbers give, and what does not fit, under the last row of the ladder and of the cage.
    const summary = t("cagedLadder.summary", {
      clear: lenText(Math.max(0, layout.clearWidth)),
      rungs: layout.rungs.length,
      hoops: layout.cage?.hoops.length ?? 0,
      depth: lenText(layout.depth),
    });
    const hoopsAt = layout.cage
      ? t("cagedLadder.hoopsAt", { heights: layout.cage.hoops.map((y, index, all) => (index === all.length - 1 ? lenText(y) : lenNum(y))).join(", ") })
      : "";
    const warnings = layout.warnings.map((warning) => (warning === "thin" ? t("cagedLadder.thin", { width: lenText(CAGED_LADDER_THIN, 2) }) : t(`cagedLadder.${warning}` as MessageKey)));
    return [
      { id: "height", label: t("cagedLadder.height"), value: shape.height, min: CAGED_LADDER_MIN_HEIGHT, max: 400, typedMax: CAGED_LADDER_MAX_HEIGHT, step: 0.5, onChange: setHeight },
      range("ladderWidth", "cagedLadder.width", 0.1, 50),
      range("ladderRail", "cagedLadder.rail", 0.05, 5),
      range("ladderRung", "cagedLadder.rung", 0.05, 5),
      range("ladderRungSpacing", "cagedLadder.rungSpacing", 0.1, 50),
      range("ladderFirstRung", "cagedLadder.firstRung", 0.1, 100, [summary, ...warnings].filter(Boolean).join(" ")),
      range("ladderBrackets", "cagedLadder.brackets", 1, 20),
      range("ladderBracketSetback", "cagedLadder.bracketSetback", 0.1, 20),
      range("ladderBracketThickness", "cagedLadder.bracketThickness", 0.05, 5),
      range("ladderBracketBottom", "cagedLadder.bracketBottom", 0.5, 100),
      range("ladderBracketTop", "cagedLadder.bracketTop", 0.5, 100),
      { type: "toggle", id: "ladderCage", label: t("cagedLadder.cage"), value: settings.ladderCage, onChange: (ladderCage: boolean) => set({ ladderCage }) },
      ...(settings.ladderCage
        ? [
            range("ladderCageStart", "cagedLadder.cageStart", 0.5, 400),
            range("ladderCageEnd", "cagedLadder.cageEnd", 0.5, 400),
            range("ladderCageWidth", "cagedLadder.cageWidth", 0.1, 100),
            range("ladderCageDepth", "cagedLadder.cageDepth", 0.1, 100),
            range("ladderHoopSpacing", "cagedLadder.hoopSpacing", 0.5, 100),
            range("ladderHoopThickness", "cagedLadder.hoopThickness", 0.05, 5),
            range("ladderCageBars", "cagedLadder.bars", 1, 20),
            range("ladderBarThickness", "cagedLadder.barThickness", 0.05, 5, hoopsAt),
          ]
        : []),
    ];
  }

  if (shape.kind === "houseRoof") {
    // Discussion #2924: every setting makes the box anew, the roof staying on its walls; a handle changes the pitch.
    const settings = houseRoofSettings(shape);
    const house = houseRoofHouse(shape, { width, depth });
    const type = settings.houseRoofType;
    const set = (change: HouseRoofFields, size?: HouseRoofHouseChange) => onUpdate(houseRoofSettingsPatch(shape, change, size));
    const side = (id: string, key: "length" | "width", label: MessageKey, hint?: string): ShapePropertyConfig => ({
      id,
      label: t(label),
      value: house[key],
      min: HOUSE_ROOF_MIN_HOUSE,
      max: 300,
      typedMax: HOUSE_ROOF_MAX_HOUSE,
      step: 1,
      hint,
      onChange: (value) => set({}, { [key]: value }),
    });
    const range = (key: HouseRoofNumberKey, label: MessageKey, step: number, max: number, hint?: string): ShapePropertyConfig => ({
      id: key,
      label: t(label),
      value: settings[key],
      min: HOUSE_ROOF_LIMITS[key].min,
      max,
      typedMax: HOUSE_ROOF_LIMITS[key].max,
      step,
      hint,
      onChange: (value) => set({ [key]: normalizeHouseRoofNumber(key, value) }),
    });
    const broken = houseRoofIsBroken(type);
    return [
      {
        type: "select",
        id: "houseRoofType",
        label: t("houseRoof.type"),
        value: type,
        options: HOUSE_ROOF_TYPES.map((value) => ({ value, label: t(`houseRoof.type.${value}` as MessageKey) })),
        onChange: (value) => set({ houseRoofType: normalizeHouseRoofType(value) }),
      },
      side("houseRoofLength", "length", "houseRoof.length", t("houseRoof.houseHint")),
      side("houseRoofWidth", "width", "houseRoof.width"),
      range("houseRoofOverhang", "houseRoof.overhang", 0.5, 30),
      range("houseRoofPitch", broken ? "houseRoof.upperPitch" : "houseRoof.pitch", 1, 75, t("houseRoof.pitchHint")),
      ...(broken ? [range("houseRoofLowerPitch", "houseRoof.lowerPitch", 1, 85), range("houseRoofBreak", "houseRoof.break", 1, 90)] : []),
      ...(type === "halfHip" ? [range("houseRoofHip", "houseRoof.hip", 1, 95)] : []),
      range("houseRoofEdge", "houseRoof.edge", 0.1, 10, t("houseRoof.edgeHint")),
    ];
  }

  if (shape.kind === "entryStairs") {
    // Discussion #2602: every measure builds the stairs anew and their box follows, the landing staying at the threshold.
    const layout = entryStairsLayout(shape);
    const settings = layout.settings;
    const set = (change: EntryStairsFields) => onUpdate(entryStairsSettingsPatch(shape, change));
    const range = (key: EntryStairsNumberKey, label: MessageKey, step: number, max: number, hint?: string, showHint?: boolean): ShapePropertyConfig => ({
      id: key,
      label: t(label),
      value: settings[key],
      min: ENTRY_STAIRS_LIMITS[key].min,
      max,
      typedMax: ENTRY_STAIRS_LIMITS[key].max,
      step,
      hint,
      showHint,
      onChange: (value) => set({ [key]: normalizeEntryStairsNumber(key, value) }),
    });
    // What the numbers give, under the landing's row: each riser's height, the width over all and the reach from the wall.
    const summary = t("entryStairs.summary", {
      riser: lenText(Math.round(layout.riser * 1000) / 1000, 2),
      width: lenText(Math.round(layout.totalWidth * 1000) / 1000, 2),
      depth: lenText(Math.round(layout.projection * 1000) / 1000, 2),
    });
    const warnings = layout.warnings.map((warning) => (warning === "thin" ? t("entryStairs.thin", { width: lenText(ENTRY_STAIRS_THIN, 2) }) : t(`entryStairs.${warning}` as MessageKey)));
    const wood = settings.stairsStyle === "wood";
    const railing = settings.stairsRailing !== "none";
    return [
      range("stairsRise", "entryStairs.rise", 0.1, 100),
      range("stairsRisers", "entryStairs.risers", 1, 20),
      range("stairsWidth", "entryStairs.width", 0.1, 100),
      range("stairsTread", "entryStairs.tread", 0.1, 20),
      range("stairsLanding", "entryStairs.landing", 0.1, 50, [summary, ...warnings].join(" "), warnings.length > 0),
      {
        type: "select",
        id: "stairsStyle",
        label: t("entryStairs.style"),
        value: settings.stairsStyle,
        options: [
          { value: "concrete", label: t("entryStairs.concrete") },
          { value: "wood", label: t("entryStairs.wood") },
        ],
        onChange: (value) => set({ stairsStyle: normalizeEntryStairsStyle(value) }),
      },
      ...(wood ? [range("stairsPlank", "entryStairs.plank", 0.05, 5), range("stairsStringer", "entryStairs.stringer", 0.05, 5)] : []),
      {
        type: "select",
        id: "stairsRailing",
        label: t("entryStairs.railing"),
        value: settings.stairsRailing,
        options: ENTRY_STAIRS_RAILINGS.map((value) => ({ value, label: t(`entryStairs.railing.${value}` as MessageKey) })),
        onChange: (value) => set({ stairsRailing: normalizeEntryStairsRailing(value) }),
      },
      ...(railing ? [range("stairsRailHeight", "entryStairs.railHeight", 0.1, 50), range("stairsRailThickness", "entryStairs.railThickness", 0.05, 5)] : []),
    ];
  }

  if (shape.kind === "gratingPlatform") {
    // Discussion #2637: every measure builds the platform anew and its box follows, the deck's middle staying in place.
    const layout = gratingPlatformLayout(shape);
    const settings = layout.settings;
    const set = (change: GratingPlatformFields) => onUpdate(gratingPlatformSettingsPatch(shape, change));
    const range = (key: GratingPlatformNumberKey, label: MessageKey, step: number, max: number, hint?: string, showHint?: boolean): ShapePropertyConfig => ({
      id: key,
      label: t(label),
      value: settings[key],
      min: GRATING_PLATFORM_LIMITS[key].min,
      max,
      typedMax: GRATING_PLATFORM_LIMITS[key].max,
      step,
      hint,
      showHint,
      onChange: (value) => set({ [key]: normalizeGratingPlatformNumber(key, value) }),
    });
    const toggle = (key: GratingPlatformSwitchKey, label: MessageKey): ShapePropertyConfig => ({
      type: "toggle",
      id: key,
      label: t(label),
      value: settings[key],
      onChange: (value: boolean) => set({ [key]: value }),
    });
    // What the numbers give, under the grating's last row: the bars, their real gap and the cross bars' distance.
    const summary = layout.inner
      ? t("gratingPlatform.summary", { bars: layout.bars.length, gap: lenText(Math.round(layout.gap * 1000) / 1000, 2), cross: layout.crossBars.length, pitch: lenText(Math.round(layout.crossPitch * 1000) / 1000, 2) })
      : "";
    const warnings = layout.warnings.map((warning) => t(`gratingPlatform.${warning}` as MessageKey, { width: lenText(settings.platformMinimum, 2) }));
    const relief = settings.platformGrating === "relief";
    const railing = GRATING_PLATFORM_EDGES.some((edge) => settings[GRATING_PLATFORM_RAIL_KEY[edge]]);
    return [
      range("platformLength", "gratingPlatform.length", 0.5, 200),
      range("platformWidth", "gratingPlatform.width", 0.5, 200),
      range("platformThickness", "gratingPlatform.thickness", 0.05, 10),
      range("platformFrame", "gratingPlatform.frame", 0.05, 10),
      {
        type: "select",
        id: "platformGrating",
        label: t("gratingPlatform.grating"),
        value: settings.platformGrating,
        options: [
          { value: "relief", label: t("gratingPlatform.relief") },
          { value: "open", label: t("gratingPlatform.open") },
        ],
        onChange: (value) => set({ platformGrating: normalizeGratingPlatformGrating(value) }),
      },
      {
        type: "select",
        id: "platformBarsAlong",
        label: t("gratingPlatform.barsAlong"),
        value: settings.platformBarsAlong,
        options: [
          { value: "length", label: t("gratingPlatform.barsAlong.length") },
          { value: "width", label: t("gratingPlatform.barsAlong.width") },
        ],
        onChange: (value) => set({ platformBarsAlong: normalizeGratingPlatformBarsAlong(value) }),
      },
      range("platformBar", "gratingPlatform.bar", 0.05, 5),
      range("platformGap", "gratingPlatform.gap", 0.05, 10),
      range("platformCrossBar", "gratingPlatform.crossBar", 0.05, 5),
      range("platformCrossSpacing", "gratingPlatform.crossSpacing", 0.1, 50),
      ...(relief ? [range("platformReliefDepth", "gratingPlatform.reliefDepth", 0.05, 10)] : []),
      range("platformMinimum", "gratingPlatform.minimum", 0.05, 2, [summary, ...warnings].filter(Boolean).join(" "), warnings.length > 0),
      // A railing switch for each edge, drawn as a cross seen from above like a bin's open sides: the back on top, the front below.
      ...(["back", "left", "right", "front"] as const).map((edge): ShapePropertyConfig => ({
        ...(toggle(GRATING_PLATFORM_RAIL_KEY[edge], `gratingPlatform.rail${edge[0].toUpperCase()}${edge.slice(1)}` as MessageKey) as Extract<ShapePropertyConfig, { type: "toggle" }>),
        layout: "sides" as const,
        area: edge,
      })),
      ...(railing
        ? [
            range("platformRailHeight", "gratingPlatform.railHeight", 0.1, 50),
            range("platformRailThickness", "gratingPlatform.railThickness", 0.05, 5),
            range("platformPostSpacing", "gratingPlatform.postSpacing", 0.5, 100),
            toggle("platformMidrail", "gratingPlatform.midrail"),
            toggle("platformToePlate", "gratingPlatform.toePlate"),
            ...(settings.platformToePlate ? [range("platformToeHeight", "gratingPlatform.toeHeight", 0.05, 10)] : []),
            {
              type: "select",
              id: "platformOpening",
              label: t("gratingPlatform.opening"),
              value: settings.platformOpening,
              options: GRATING_PLATFORM_OPENINGS.map((value) => ({ value, label: t(`gratingPlatform.opening.${value}` as MessageKey) })),
              onChange: (value: string) => set({ platformOpening: normalizeGratingPlatformOpening(value) }),
            } as ShapePropertyConfig,
            ...(settings.platformOpening !== "none"
              ? [range("platformOpeningWidth", "gratingPlatform.openingWidth", 0.1, 100), range("platformOpeningOffset", "gratingPlatform.openingOffset", 0.1, 200)]
              : []),
          ]
        : []),
    ];
  }

  if (shape.kind === "brick") {
    // A building brick (brick.ts): every setting builds the part anew and its box follows, the middle of its underside
    // staying in place. The sizes count studs and plates, so a part always fits the bricks one has.
    const settings = brickSettings(shape);
    const set = (change: BrickFields) => onUpdate(brickSettingsPatch(shape, change));
    const type = settings.brickType;
    // A round part, a gear and a wheel are as wide as long; legacy axle, pin, beam and crank are one stud wide; the
    // parts that turn and join have no hollow, and they, a fence, a gutter and steps no studs; axle, pin and beam have
    // no height in plates of their own.
    const motion = brickIsMotionPart(type);
    const round = type === "round" || type === "cone" || type === "gear" || type === "wheel";
    const oneWide = brickIsOneWide(type);
    const fixedHeight = brickHasFixedHeight(type);
    const range = (key: BrickNumberKey, label: MessageKey, max: number, step = 1, hint?: string, showHint?: boolean): ShapePropertyConfig => ({
      id: key,
      label: t(label),
      value: settings[key],
      min: BRICK_LIMITS[key].min,
      max,
      typedMax: BRICK_LIMITS[key].max,
      step,
      hint,
      showHint,
      onChange: (value) => set({ [key]: normalizeBrickNumber(key, value) }),
    });
    const size = brickNaturalSize(settings);
    const angle = brickSlopeAngle(settings);
    const adapter = brickIsAdapter(type);
    const pitch = brickMeasures(settings).pitch;
    const outer = (studs: number) => studs * pitch - 2 * brickMeasures(settings).gap;
    // An adapter is no brick: it says how it is put to use instead of its size with the studs.
    const summary = adapter ? t(`brick.note.${type}` as MessageKey, { width: lenNum(outer(settings.brickLength), 2), depth: lenText(outer(settings.brickWidth), 2) }) : [
      t("brick.summary", { width: lenNum(size.width, 2), depth: lenText(size.depth, 2), height: lenText(size.height, 2) }),
      angle > 0 ? t("brick.angle", { angle: plainNumber(Math.round(angle)) }) : "",
      type === "hinge" ? t("brick.hingeNote") : "",
      type === "gear" ? t("brick.gearTeeth", { teeth: plainNumber(brickGearPlan(settings, brickMeasures(settings)).teeth) }) : "",
      t("brick.compatHint"),
    ].filter(Boolean).join(" ");
    const warnings = brickWarnings(settings).map((warning) => t(`brick.warning.${warning}` as MessageKey));
    const sizeValue = `${settings.brickLength}x${settings.brickWidth}`;
    const common = BRICK_COMMON_SIZES.filter(([length, width]) => !round || length === width || width === 1);
    const typeOptions = BRICK_TYPES.includes(type) ? BRICK_TYPES : [...BRICK_TYPES, type];
    return [
      {
        type: "select",
        id: "brickType",
        label: t("brick.type"),
        value: settings.brickType,
        options: typeOptions.map((value) => ({ value, label: t(`brick.type.${value}` as MessageKey) })),
        onChange: (value) => set({ brickType: normalizeBrickType(value) }),
      },
      ...(round || oneWide
        ? []
        : [{
            type: "select",
            id: "brickCommonSize",
            label: t("brick.commonSize"),
            value: common.some(([length, width]) => `${length}x${width}` === sizeValue) ? sizeValue : "",
            options: [
              { value: "", label: t("brick.commonSize.own") },
              ...common.map(([length, width]) => ({ value: `${length}x${width}`, label: `${width} × ${length}` })),
            ],
            onChange: (value: string) => {
              const [length, width] = value.split("x").map(Number);
              if (length && width) set({ brickLength: length, brickWidth: width });
            },
          } as ShapePropertyConfig]),
      range("brickLength", type === "gear" ? "brick.gearSize" : round ? "brick.diameter" : "brick.length", type === "gear" ? BRICK_GEAR_MAX_SIZE : type === "pin" ? BRICK_PIN_MAX_LENGTH : 16, 1, fixedHeight ? [summary, ...warnings].filter(Boolean).join(" ") : undefined, fixedHeight && (adapter || warnings.length > 0)),
      ...(round || oneWide ? [] : [range("brickWidth", "brick.width", 16)]),
      ...(settings.brickType === "corner" ? [range("brickArm", "brick.arm", Math.max(1, Math.min(settings.brickLength, settings.brickWidth) - 1))] : []),
      ...(fixedHeight ? [] : [range("brickPlates", "brick.plates", 12, 1, [summary, ...warnings].filter(Boolean).join(" "), adapter || warnings.length > 0)]),
      ...(type === "gear" ? [boreRotationProperty(settings.boreRotation, t("brick.boreRotationHint"), (boreRotation) => set({ boreRotation }), brickGearPlan(settings, brickMeasures(settings)).teeth)] : []),
      ...(brickHasNoStuds(type) ? [] : [{
        type: "select",
        id: "brickStuds",
        label: t("brick.studs"),
        value: settings.brickStuds,
        options: BRICK_STUDS.map((value) => ({ value, label: t(`brick.studs.${value}` as MessageKey) })),
        onChange: (value: string) => set({ brickStuds: normalizeBrickStuds(value) }),
      } as ShapePropertyConfig]),
      ...(motion || adapter ? [] : [{
        type: "toggle",
        id: "brickHollow",
        label: t("brick.hollow"),
        value: settings.brickHollow,
        onChange: (value: boolean) => set({ brickHollow: value }),
      } as ShapePropertyConfig]),
      {
        type: "select",
        id: "brickScale",
        label: t("brick.scale"),
        value: settings.brickScale,
        options: BRICK_SCALES.map((value) => ({ value, label: t(`brick.scale.${value}` as MessageKey) })),
        onChange: (value) => set({ brickScale: normalizeBrickScale(value) }),
      },
      range("brickPlay", "brick.play", BRICK_LIMITS.brickPlay.max, 0.05, t("brick.playHint"), true),
    ];
  }

  if (shape.kind === "braille") {
    const settings = brailleSettings(shape);
    const layout = brailleLayout(settings);
    const set = (change: BrailleFields) => onUpdate(brailleSettingsPatch(shape, change));
    const outOfRange = new Set(brailleIsoOutOfRangeKeys(settings));
    const isIso = brailleIsIsoDefault(settings);
    const isoRange = (
      key: BrailleIsoKey,
      label: MessageKey,
      defaultHint: MessageKey,
      sliderMax: number,
      step: number,
      after?: (disabled: boolean) => ReactNode,
    ): ShapePropertyConfig => {
      const outside = outOfRange.has(key);
      const { min, max } = BRAILLE_ISO_RANGES[key];
      return {
        id: key,
        label: t(label),
        value: settings[key],
        min: BRAILLE_LIMITS[key].min,
        max: sliderMax,
        typedMax: BRAILLE_LIMITS[key].max,
        step,
        hint: outside
          ? t("braille.isoOutOfRange", { min: lenText(min, 2), max: lenText(max, 2) })
          : t(defaultHint),
        showHint: outside,
        after,
        onChange: (value) => set({ [key]: normalizeBrailleNumber(key, value) }),
      };
    };
    const skippedWarning = layout.encoded.skipped.length > 0
      ? t("braille.skipped", { chars: layout.encoded.skipped.join(", ") })
      : undefined;
    const summary = t("braille.summary", {
      width: lenNum(layout.width, 1),
      depth: lenNum(layout.depth, 1),
      height: lenText(layout.height, 1),
      dots: plainNumber(layout.dots.length),
    });
    const resetIsoButton = (disabled: boolean) => (
      <div className="gridfinity-padding-actions">
        <button
          type="button"
          className="property-subheading-action"
          disabled={disabled || isIso}
          onClick={() => set({ ...BRAILLE_ISO_DEFAULTS })}
        >
          {t("braille.resetIso")}
        </button>
      </div>
    );
    return [
      {
        type: "text",
        id: "brailleText",
        label: t("braille.text"),
        value: settings.brailleText,
        multiline: true,
        rows: 3,
        maxLength: BRAILLE_MAX_TEXT_LENGTH,
        hint: `${t(settings.brailleGrade === "ascii" ? "braille.asciiHint" : "braille.textHint")} ${summary}`,
        showHint: true,
        warning: skippedWarning,
        onChange: (value) => {
          const normalized = normalizeBrailleText(value);
          if (view.onBrailleTextOrGrade) view.onBrailleTextOrGrade({ brailleText: normalized });
          else set({ brailleText: normalized });
        },
      },
      {
        type: "select",
        id: "brailleGrade",
        label: t("braille.grade"),
        value: settings.brailleGrade,
        options: BRAILLE_GRADES.map((grade) => ({
          value: grade,
          label: t(grade === "grade2" ? "braille.grade2" : grade === "ascii" ? "braille.gradeAscii" : "braille.grade1"),
        })),
        hint: t("braille.gradeHint"),
        warning: view.brailleGradeError ?? undefined,
        onChange: (value) => {
          const nextGrade = normalizeBrailleGrade(value);
          if (view.onBrailleTextOrGrade) view.onBrailleTextOrGrade({ brailleGrade: nextGrade });
          else set({ brailleGrade: nextGrade });
        },
      },
      {
        type: "toggle",
        id: "braillePlate",
        label: t("braille.plate"),
        value: settings.braillePlate,
        hint: t("braille.plateHint"),
        onChange: (value) => set({ braillePlate: normalizeBraillePlate(value) }),
      },
      ...(settings.braillePlate
        ? [
            {
              id: "braillePlateThickness",
              measures: ["height"],
              label: t("braille.plateThickness"),
              value: settings.braillePlateThickness,
              min: BRAILLE_LIMITS.braillePlateThickness.min,
              max: 10,
              typedMax: BRAILLE_LIMITS.braillePlateThickness.max,
              step: 0.2,
              onChange: (value: number) => set({ braillePlateThickness: normalizeBrailleNumber("braillePlateThickness", value) }),
            } as ShapePropertyConfig,
            {
              id: "brailleMargin",
              label: t("braille.margin"),
              value: settings.brailleMargin,
              min: BRAILLE_LIMITS.brailleMargin.min,
              max: 20,
              typedMax: BRAILLE_LIMITS.brailleMargin.max,
              step: 0.5,
              hint: t("braille.marginHint"),
              showHint: settings.braillePlateWidth !== undefined || settings.braillePlateDepth !== undefined,
              onChange: (value: number) => set({ brailleMargin: normalizeBrailleNumber("brailleMargin", value) }),
            } as ShapePropertyConfig,
          ]
        : []),
      isoRange("brailleDotDiameter", "braille.dotDiameter", "braille.dotDiameterHint", 3, 0.05),
      isoRange("brailleDotHeight", "braille.dotHeight", "braille.dotHeightHint", 1.5, 0.05),
      isoRange("brailleDotSpacing", "braille.dotSpacing", "braille.dotSpacingHint", 5, 0.1),
      isoRange("brailleCellSpacing", "braille.cellSpacing", "braille.cellSpacingHint", 12, 0.1),
      isoRange("brailleLineSpacing", "braille.lineSpacing", "braille.lineSpacingHint", 20, 0.5, resetIsoButton),
    ];
  }

  if (shape.kind === "vesaPlate") {
    // Discussion #2590: the holes sit on the exact pattern about the plate's middle; the plate's size, thickness, the hole's
    // diameter and the corners are set here. A plate too small for the holes stays closed and says so.
    const layout = vesaLayout(width, depth, shape);
    const hint = layout.fits
      ? t("vesaPlate.info", { spacing: lenText(layout.spacing, 2), hole: lenText(layout.hole, 2), min: lenText(layout.minSize, 2) })
      : t("vesaPlate.noRoom", { hole: lenText(layout.hole, 2), min: lenText(layout.minSize, 2) });
    // The other pattern keeps the plate's margin round the holes: the sides grow or shrink by the change in the spacing.
    const setPattern = (value: string) => {
      const next = normalizeVesaSpacing(Number(value));
      if (next === layout.spacing) return;
      const nextWidth = Math.max(vesaMinSize(next, layout.hole), width + next - layout.spacing);
      const nextDepth = Math.max(vesaMinSize(next, layout.hole), depth + next - layout.spacing);
      onUpdate({ vesaSpacing: next, width: nextWidth, depth: nextDepth, size: resizedShapeSize(nextWidth, nextDepth) });
    };
    return [
      {
        type: "select",
        id: "vesaSpacing",
        label: t("vesaPlate.pattern"),
        value: String(layout.spacing),
        options: VESA_SPACINGS.map((spacing) => ({ value: String(spacing), label: t(spacing === 100 ? "vesaPlate.pattern100" : "vesaPlate.pattern75") })),
        onChange: setPattern,
      },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 400, onChange: setWidth },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 400, onChange: setDepth },
      { id: "height", label: t("vesaPlate.thickness"), value: shape.height, min: MIN_VESA_THICKNESS, max: MAX_VESA_THICKNESS, step: 0.1, onChange: setHeight },
      {
        id: "vesaHole",
        label: t("vesaPlate.hole"),
        value: layout.hole,
        min: MIN_VESA_HOLE,
        max: MAX_VESA_HOLE,
        step: 0.1,
        hint,
        onChange: (value) => onUpdate({ vesaHole: normalizeVesaHole(value), vesaCorner: normalizeVesaCorner(layout.corner, width, depth, layout.spacing, normalizeVesaHole(value)) }),
      },
      {
        id: "vesaCorner",
        label: t("vesaPlate.corner"),
        value: layout.corner,
        min: 0,
        max: Math.max(0.1, maxVesaCorner(width, depth, layout.spacing, layout.hole)),
        step: 0.5,
        onChange: (value) => onUpdate({ vesaCorner: normalizeVesaCorner(value, width, depth, layout.spacing, layout.hole) }),
      },
    ];
  }

  if (shape.kind === "windowFrame") {
    // Discussion #2490: the box is the window, border and dividers keep their width, the openings share the rest.
    const layout = windowFrameLayout(width, depth, shape);
    const lines = [
      layout.fits
        ? t("windowFrame.openingSize", { width: lenNum(Math.max(0, layout.openingWidth)), height: lenText(Math.max(0, layout.openingHeight)), count: layout.columns * layout.rows })
        : t("windowFrame.noRoom", { columns: layout.maxColumns, rows: layout.maxRows }),
    ];
    if (layout.thin) lines.push(t("windowFrame.thin", { width: lenText(WINDOW_FRAME_THIN_BAR, 2) }));
    return [
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 200, onChange: setWidth },
      { id: "length", label: t("windowFrame.windowHeight"), value: depth, min: MIN_SHAPE_SIZE, max: 200, onChange: setDepth },
      { id: "height", label: t("windowFrame.depth"), value: shape.height, min: MIN_SHAPE_SIZE, max: 20, onChange: setHeight },
      {
        id: "windowFrameColumns",
        label: t("windowFrame.columns"),
        value: layout.columns,
        min: 1,
        max: 12,
        typedMax: WINDOW_FRAME_MAX_CELLS,
        step: 1,
        onChange: (value) => onUpdate({ windowFrameColumns: normalizeWindowFrameCount(value, DEFAULT_WINDOW_FRAME_COLUMNS) }),
      },
      {
        id: "windowFrameRows",
        label: t("windowFrame.rows"),
        value: layout.rows,
        min: 1,
        max: 12,
        typedMax: WINDOW_FRAME_MAX_CELLS,
        step: 1,
        onChange: (value) => onUpdate({ windowFrameRows: normalizeWindowFrameCount(value, DEFAULT_WINDOW_FRAME_ROWS) }),
      },
      {
        id: "windowFrameBorder",
        label: t("windowFrame.border"),
        value: layout.border,
        min: WINDOW_FRAME_MIN_BAR,
        max: 5,
        typedMax: WINDOW_FRAME_MAX_BAR,
        step: 0.1,
        onChange: (value) => onUpdate({ windowFrameBorder: normalizeWindowFrameBar(value, DEFAULT_WINDOW_FRAME_BORDER) }),
      },
      {
        id: "windowFrameDivider",
        label: t("windowFrame.divider"),
        value: layout.divider,
        min: WINDOW_FRAME_MIN_BAR,
        max: 5,
        typedMax: WINDOW_FRAME_MAX_BAR,
        step: 0.1,
        // What the numbers leave for each opening, or why there is no room for them.
        hint: lines.join(" "),
        onChange: (value) => onUpdate({ windowFrameDivider: normalizeWindowFrameBar(value, DEFAULT_WINDOW_FRAME_DIVIDER) }),
      },
    ];
  }

  if (shape.kind === "honeycomb") {
    const honeycombCellSize = shape.honeycombCellSize ?? DEFAULT_HONEYCOMB_CELL_SIZE;
    const honeycombWallThickness = shape.honeycombWallThickness ?? DEFAULT_HONEYCOMB_WALL_THICKNESS;
    const honeycombFrameWidth = shape.honeycombFrameWidth ?? DEFAULT_HONEYCOMB_FRAME_WIDTH;
    return [
      {
        id: "honeycombCellSize",
        label: t("prop.honeycombCellSize"),
        value: honeycombCellSize,
        min: MIN_HONEYCOMB_CELL_SIZE,
        max: 25,
        typedMax: MAX_HONEYCOMB_CELL_SIZE,
        step: 0.5,
        onChange: (value) => onUpdate({ honeycombCellSize: normalizeHoneycombCellSize(value) }),
      },
      {
        id: "honeycombWallThickness",
        label: t("prop.honeycombWallThickness"),
        value: honeycombWallThickness,
        min: MIN_HONEYCOMB_WALL_THICKNESS,
        max: 5,
        typedMax: MAX_HONEYCOMB_WALL_THICKNESS,
        step: 0.1,
        onChange: (value) => onUpdate({ honeycombWallThickness: normalizeHoneycombWallThickness(value) }),
      },
      {
        id: "honeycombFrameWidth",
        label: t("prop.honeycombFrameWidth"),
        value: honeycombFrameWidth,
        min: MIN_HONEYCOMB_FRAME_WIDTH,
        max: 15,
        typedMax: MAX_HONEYCOMB_FRAME_WIDTH,
        step: 0.5,
        onChange: (value) => onUpdate({ honeycombFrameWidth: normalizeHoneycombFrameWidth(value) }),
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 200, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 200, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "bentTube" && shape.bentTubeLid) {
    // The U channel's lid (Discussion #2929) follows its channel: its settings are the channel's. Its one switch
    // takes it away again.
    return [{
      type: "toggle" as const,
      id: "uChannelLid",
      label: t("prop.uChannelLid"),
      value: true,
      disabled: !view.uChannelLid,
      hint: view.uChannelHasLid ? t("prop.uChannelLidOfHint") : undefined,
      showHint: true,
      onChange: (value: boolean) => { if (!value) view.uChannelLid?.(false); },
    }];
  }

  if (shape.kind === "bentTube") {
    const fields = normalizedBentTubeFields(shape);
    const uChannel = fields.bentTubeProfile === "uChannel";
    // The U channel has a width of its own as the rectangle has, and its own opening (Discussion #2929).
    const rectangle = fields.bentTubeProfile === "rectangle" || uChannel;
    const wallLimits = bentTubeWallLimits(fields.bentTubeProfile, fields.bentTubeInnerProfile, fields.bentTubeSize, fields.bentTubeQuality, rectangle ? fields.bentTubeProfileWidth : undefined);
    const update = (changes: Partial<WorkplaneShape>) => onUpdate(bentTubeParameterPatch(shape, changes));
    const profileOptions = BENT_TUBE_PROFILE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }));
    const round = fields.bentTubeProfile === "round";
    const properties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "bentTubeProfile",
        label: t("prop.bentTubeProfile"),
        value: fields.bentTubeProfile,
        options: profileOptions,
        onChange: (value) => update({ bentTubeProfile: value as BentTubeProfile }),
      },
      {
        type: "select",
        id: "bentTubeInnerProfile",
        label: t("prop.bentTubeInnerProfile"),
        value: fields.bentTubeInnerProfile,
        // An opening keeps a regular profile: a rectangle would need a width of its own.
        options: [{ value: "none", label: t("bentTube.innerNone") }, ...profileOptions.filter((option) => option.value !== "rectangle" && option.value !== "uChannel")],
        onChange: (value) => update({ bentTubeInnerProfile: value as BentTubeInnerProfile }),
      },
      // Quality sits where Sides sits on the plain tube (#1724): first, before the sizes.
      {
        id: "bentTubeQuality",
        label: t("prop.quality"),
        value: fields.bentTubeQuality,
        min: MIN_BENT_TUBE_QUALITY,
        max: MAX_BENT_TUBE_QUALITY,
        step: 4,
        onChange: (value) => update({ bentTubeQuality: value }),
      },
      // A round profile is measured by its diameter, an angular one across its flats (#1724), a rectangle by its height
      // and its width (Discussion #2525).
      {
        id: "bentTubeSize",
        label: t(round ? "prop.outerDiameter" : rectangle ? "prop.height" : "prop.bentTubeAcrossFlats"),
        value: fields.bentTubeSize,
        min: MIN_BENT_TUBE_SIZE,
        max: 100,
        step: 0.5,
        // What is left inside, from the outer size and the wall, shown all the time and changing with the size, the width
        // and the wall (Discussion #2929).
        note: bentTubeInnerSizeText(shape, fields, lenText),
        onChange: (value) => update({ bentTubeSize: value }),
      },
      ...(rectangle ? [{
        id: "bentTubeProfileWidth",
        label: t("prop.width"),
        value: fields.bentTubeProfileWidth ?? fields.bentTubeSize,
        min: MIN_BENT_TUBE_SIZE,
        max: 100,
        step: 0.5,
        onChange: (value: number) => update({ bentTubeProfileWidth: value }),
      }] : []),
    ];
    // The U channel is its own opening: no inner profile to choose (it would change nothing).
    if (uChannel) {
      const innerIndex = properties.findIndex((property) => property.id === "bentTubeInnerProfile");
      if (innerIndex >= 0) properties.splice(innerIndex, 1);
      properties.push({
        id: "bentTubeWall",
        label: t("prop.bentTubeWall"),
        value: fields.bentTubeWall,
        min: wallLimits.min,
        max: wallLimits.max,
        step: 0.1,
        onChange: (value) => update({ bentTubeWall: value }),
      });
      properties.push({
        type: "toggle" as const,
        id: "uChannelLid",
        label: t("prop.uChannelLid"),
        value: view.uChannelHasLid === true,
        disabled: !view.uChannelLid,
        hint: t("prop.uChannelLidHint"),
        onChange: (value: boolean) => view.uChannelLid?.(value),
      });
      return properties;
    }
    // With the same profile inside the wall is even, so the opening has one size of its own, as on
    // the plain tube: typing it sets the wall from the outer size (#1724).
    if (fields.bentTubeInnerProfile === fields.bentTubeProfile) {
      properties.push({
        id: "bentTubeInner",
        label: t(round ? "prop.innerDiameter" : "prop.bentTubeInnerAcrossFlats"),
        value: Math.max(0, fields.bentTubeSize - 2 * fields.bentTubeWall),
        min: Math.max(0, fields.bentTubeSize - 2 * wallLimits.max),
        max: Math.max(0, fields.bentTubeSize - 2 * wallLimits.min),
        step: 0.1,
        onChange: (inner) => update({ bentTubeWall: clamp((fields.bentTubeSize - inner) / 2, wallLimits.min, wallLimits.max) }),
      });
    }
    if (fields.bentTubeInnerProfile !== "none") {
      properties.push({
        id: "bentTubeWall",
        label: t("prop.bentTubeWall"),
        value: fields.bentTubeWall,
        min: wallLimits.min,
        max: wallLimits.max,
        step: 0.1,
        onChange: (value) => update({ bentTubeWall: value }),
      });
    }
    if (fields.bentTubeInnerProfile !== "none") {
      properties.push({ type: "toggle" as const, id: "tubeBoreHole", label: t("prop.tubeBoreHole"), value: shape.tubeBoreHole === true, onChange: (value: boolean) => onUpdate({ tubeBoreHole: value || undefined }) });
    }
    return properties;
  }

  if (shape.kind === "roundedBox") {
    const cornerFillet = shape.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET;
    const topBottomFillet = shape.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET;
    const roundedBoxQuality = shape.roundedBoxQuality ?? DEFAULT_ROUNDED_BOX_QUALITY;
    const maxCornerFillet = Math.max(1, Math.min(width, depth) / 2);
    const maxTopBottomFillet = Math.max(1, shape.height / 2);
    // Top and bottom on their own: each can go as far as the other one leaves room for.
    const endsSeparate = shape.bottomFillet !== undefined;
    const [topFillet, bottomFillet] = normalizeEndFillets(topBottomFillet, shape.bottomFillet, shape.height);
    const endRows: ShapePropertyConfig[] = endsSeparate
      ? [
          {
            id: "topFillet",
            label: t("prop.topFillet"),
            value: topFillet,
            min: 0,
            max: Math.max(1, shape.height - bottomFillet),
            step: 0.05,
            onChange: (value) => onUpdate({ topBottomFillet: normalizeEndFillets(value, bottomFillet, shape.height)[0] }),
          },
          {
            id: "bottomFillet",
            label: t("prop.bottomFillet"),
            value: bottomFillet,
            min: 0,
            max: Math.max(1, shape.height - topFillet),
            step: 0.05,
            onChange: (value) => onUpdate({ bottomFillet: normalizeEndFillets(topFillet, value, shape.height)[1] }),
          },
        ]
      : [{
          id: "topBottomFillet",
          label: t("prop.topBottomFillet"),
          value: topBottomFillet,
          min: 0,
          max: maxTopBottomFillet,
          step: 0.05,
          onChange: (value) => onUpdate({ topBottomFillet: normalizeTopBottomFillet(value, shape.height / 2) }),
        }];

    // Own radii for each corner: with flat ends only (rounded ends round every corner alike). Both ends count, as in
    // the display and the exact body: a bottom of its own rounded while the top is flat ignores the own radii.
    const flatEnds = topFillet <= 1e-4 && bottomFillet <= 1e-4;
    const ownCorners = flatEnds ? normalizeCornerFillets(shape.cornerFillets, Math.min(width, depth) / 2) : undefined;
    const sharedRadius = normalizeCornerFillet(cornerFillet, Math.min(width, depth) / 2);
    const cornerRows: ShapePropertyConfig[] = ownCorners
      ? (["backLeft", "backRight", "frontRight", "frontLeft"] as const).map((name, index) => ({
          id: `cornerFillet-${name}`,
          label: t(`prop.corner.${name}`),
          value: ownCorners[index],
          min: 0,
          max: maxCornerFillet,
          step: 0.05,
          onChange: (value: number) => onUpdate({ cornerFillets: ownCorners.map((radius, at) => (at === index ? normalizeCornerFillet(value, Math.min(width, depth) / 2) : radius)) as [number, number, number, number] }),
        }))
      : [{
          id: "cornerFillet",
          label: t("prop.cornerFillet"),
          value: cornerFillet,
          min: 0,
          max: maxCornerFillet,
          step: 0.05,
          onChange: (value: number) => onUpdate({ cornerFillet: normalizeCornerFillet(value, Math.min(width, depth) / 2) }),
        }];

    return [
      ...cornerRows,
      {
        type: "toggle",
        id: "cornerSeparate",
        sub: true,
        label: t("prop.cornerSeparate"),
        value: Boolean(ownCorners),
        disabled: !flatEnds,
        onChange: (separate) => onUpdate({ cornerFillets: separate ? [sharedRadius, sharedRadius, sharedRadius, sharedRadius] : undefined }),
      },
      ...endRows,
      {
        type: "toggle" as const,
        id: "endsSeparate",
        sub: true,
        label: t("prop.endsSeparate"),
        value: endsSeparate,
        // On, the bottom starts as the top was, so nothing changes shape; off, both take the top's radius again.
        onChange: (value: boolean) => onUpdate(value
          ? { bottomFillet: normalizeTopBottomFillet(topBottomFillet, shape.height / 2) }
          : { topBottomFillet: normalizeTopBottomFillet(topFillet, shape.height / 2), bottomFillet: undefined }),
      },
      {
        id: "roundedBoxQuality",
        label: t("prop.quality"),
        value: roundedBoxQuality,
        min: MIN_ROUNDED_BOX_QUALITY,
        max: MAX_ROUNDED_BOX_QUALITY,
        step: 1,
        onChange: (value) => onUpdate({ roundedBoxQuality: normalizeRoundedBoxQuality(value) }),
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 200, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 200, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      // An open frame, as on the Box: with a flat top and bottom; the corners round its upright outer edges.
      ...boxFrameProperties(shape, width, depth, onUpdate),
      ...flareProperties(shape, onUpdate, view.savedFlare),
    ];
  }

  if (shape.kind === "counterbore" || shape.kind === "countersink" || shape.kind === "doubleCountersink") {
    // A slotted hole (Discussion #1531): the shorter side is the head, the difference the slot along the longer one.
    const slot = shape.screwHoleSlot ? screwHoleSlotMeasures(width, depth) : null;
    const head = slot ? slot.head : width;
    /** Width and depth for a head and a slot length, the slot staying along the side it runs along (round without one). */
    const slotSize = (nextHead: number, length: number | null): Partial<WorkplaneShape> => {
      const along = length === null ? 0 : Math.max(0, length);
      const nextWidth = slot?.alongX !== false ? nextHead + along : nextHead;
      const nextDepth = slot?.alongX === false ? nextHead + along : nextHead;
      return { width: nextWidth, depth: nextDepth, size: resizedShapeSize(nextWidth, nextDepth) };
    };
    const shaft = normalizeScrewHoleShaft(shape.screwHoleShaft, head);
    const shaftProperty: ShapePropertyConfig = {
      id: "screwHoleShaft",
      label: t("prop.screwHoleShaft"),
      value: shaft,
      min: 0.1,
      max: Math.max(0.2, head * 0.95),
      step: 0.1,
      onChange: (value) => onUpdate({ screwHoleShaft: normalizeScrewHoleShaft(value, head) }),
    };
    // A screw size sets shaft, head and its depth or angle at once (ISO 273, DIN 974-1, ISO 15065); the length stays.
    const holeKind = shape.kind;
    const applyScrewHoleSize = (value: string) => {
      if (!isScrewHoleSize(value, holeKind)) return;
      const fields = screwHoleFields(holeKind, value, shape.height);
      // A slot keeps its length: only the head changes.
      if (slot) onUpdate({ ...fields, ...slotSize(fields.width, slot.length) }, { resizeAxis: "width" });
      else onUpdate({ ...fields, ...widthPatch(fields.width), depth: fields.depth, size: resizedShapeSize(fields.width, fields.depth) }, { resizeAxis: "width" });
    };
    const screwHoleSize = screwHoleSizeFor(holeKind, {
      width: head,
      screwHoleShaft: shaft,
      screwHoleHeadDepth: normalizeScrewHoleHeadDepth(shape.screwHoleHeadDepth, shape.height),
      screwHoleAngle: normalizeScrewHoleAngle(shape.screwHoleAngle),
    });
    return [
      {
        type: "select" as const,
        id: "screwHoleSize",
        label: t("prop.screwHoleSize"),
        value: screwHoleSize ?? "custom",
        options: [
          { value: "custom", label: t("port.custom") },
          ...screwHoleSizesFor(holeKind).map((size) => ({ value: size, label: size })),
        ],
        hint: t(holeKind === "counterbore" ? "prop.screwHoleSizeCounterboreHint" : "prop.screwHoleSizeCountersinkHint"),
        onChange: applyScrewHoleSize,
      },
      slot
        ? { id: "width", measures: [slot.alongX ? "length" : "width"], label: t("prop.screwHoleHead"), value: head, min: MIN_SHAPE_SIZE, max: 160, onChange: (value: number) => onUpdate(slotSize(value, slot.length), { resizeAxis: "width" }) }
        : { id: "width", measures: ["width", "length"], label: t("prop.screwHoleHead"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setCylinderDiameter },
      shaftProperty,
      shape.kind === "counterbore"
        ? {
            id: "screwHoleHeadDepth",
            label: t("prop.screwHoleHeadDepth"),
            value: normalizeScrewHoleHeadDepth(shape.screwHoleHeadDepth, shape.height),
            min: 0.1,
            max: Math.max(0.3, shape.height - 0.2),
            step: 0.1,
            onChange: (value) => onUpdate({ screwHoleHeadDepth: normalizeScrewHoleHeadDepth(value, shape.height) }),
          }
        : {
            id: "screwHoleAngle",
            label: t("prop.screwHoleAngle"),
            value: normalizeScrewHoleAngle(shape.screwHoleAngle),
            min: MIN_SCREW_HOLE_ANGLE,
            max: MAX_SCREW_HOLE_ANGLE,
            step: 1,
            onChange: (value) => onUpdate({ screwHoleAngle: normalizeScrewHoleAngle(value) }),
          },
      // A counterbore's rim may be chamfered (Discussion #1632), a countersink's head recessed (Discussion #1531).
      ...(shape.kind === "counterbore"
        ? [{
            id: "screwHoleChamfer",
            label: t("prop.screwHoleChamfer"),
            value: normalizeScrewHoleChamfer(shape.screwHoleChamfer, shape.height, shape.screwHoleHeadDepth, holeKind),
            min: 0,
            max: maxScrewHoleChamfer(shape.height, shape.screwHoleHeadDepth, holeKind),
            step: 0.1,
            hint: t("prop.screwHoleChamferHint"),
            onChange: (value: number) => onUpdate({ screwHoleChamfer: normalizeScrewHoleChamfer(value, shape.height, shape.screwHoleHeadDepth, holeKind) || undefined }),
          }]
        : [{
            id: "screwHoleRecess",
            label: t("prop.screwHoleRecess"),
            value: normalizeScrewHoleRecess(shape.screwHoleRecess, shape.height, holeKind),
            min: 0,
            max: maxScrewHoleRecess(shape.height, holeKind),
            step: 0.1,
            hint: t("prop.screwHoleRecessHint"),
            onChange: (value: number) => onUpdate({ screwHoleRecess: normalizeScrewHoleRecess(value, shape.height, holeKind) || undefined }),
          }]),
      { id: "height", label: t("prop.screwHoleLength"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      // Socket head cap screws are sold by the length under the head (Discussion #1670): the pocket is added to it.
      ...(shape.kind === "counterbore"
        ? [{
            id: "screwHoleLengthBelowHead",
            label: t("prop.screwHoleLengthBelowHead"),
            value: screwHoleLengthBelowHead(shape.height, shape.screwHoleHeadDepth),
            min: 0.2,
            max: Math.max(0.3, 160 - normalizeScrewHoleHeadDepth(shape.screwHoleHeadDepth, shape.height)),
            hint: t("prop.screwHoleLengthBelowHeadHint"),
            onChange: (value: number) => setHeight(screwHoleHeightForLengthBelowHead(value, shape.screwHoleHeadDepth)),
          }]
        : []),
      // A blind one may end in a drill point below its shaft (Discussion #621); the double countersink goes through.
      ...drillPointProperties(shape, onUpdate, workspace),
      // One entry in the library for both: the double countersink is the countersink chamfered on both faces (#621).
      ...(shape.kind === "counterbore"
        ? []
        : [{ type: "toggle" as const, id: "screwHoleBothSides", label: t("prop.screwHoleBothSides"), value: shape.kind === "doubleCountersink", onChange: (value: boolean) => onUpdate({ kind: value ? "doubleCountersink" : "countersink" }) }]),
      // A slot for lining the part up before the screw is tightened (Discussion #1531): on, it starts as long as the head
      // is wide, along the width; off, the hole is round again at the head's diameter.
      {
        type: "toggle" as const,
        id: "screwHoleSlot",
        label: t("prop.screwHoleSlot"),
        value: Boolean(slot),
        onChange: (value: boolean) => {
          const roundHead = Math.min(width, depth);
          if (value) onUpdate({ screwHoleSlot: true, width: roundHead * 2, depth: roundHead, size: resizedShapeSize(roundHead * 2, roundHead) }, { resizeAxis: "width" });
          else onUpdate({ screwHoleSlot: undefined, width: roundHead, depth: roundHead, size: resizedShapeSize(roundHead, roundHead) }, { resizeAxis: "width" });
        },
      },
      ...(slot
        ? [{
            id: "screwHoleSlotLength",
            measures: [slot.alongX ? "width" as const : "length" as const],
            label: t("prop.screwHoleSlotLength"),
            value: slot.length,
            min: 0,
            max: 200,
            step: 0.1,
            hint: t("prop.screwHoleSlotLengthHint"),
            onChange: (value: number) => onUpdate(slotSize(head, value), { resizeAxis: slot.alongX ? "width" : "depth" }),
          }]
        : []),
      ...roundSideProperties(shape, width, depth, onUpdate),
    ];
  }

  if (shape.kind === "finishingWasher") {
    // A finishing washer (#1131): one screw size sets it all; the seat is typed as the head's diameter, kept as its depth.
    const measures = finishingWasherMeasures({ width, height: shape.height, screwHoleShaft: shape.screwHoleShaft, screwHoleHeadDepth: shape.screwHoleHeadDepth, screwHoleAngle: shape.screwHoleAngle });
    const limits = finishingWasherLimits({ width, height: shape.height, screwHoleShaft: shape.screwHoleShaft, screwHoleAngle: shape.screwHoleAngle });
    const angle = normalizeScrewHoleAngle(shape.screwHoleAngle);
    const applySize = (value: string) => {
      if (!isFinishingWasherSize(value)) return;
      const fields = finishingWasherFields(value);
      onUpdate({ ...fields, ...widthPatch(fields.width), depth: fields.depth, size: resizedShapeSize(fields.width, fields.depth) }, { resizeAxis: "width" });
    };
    const size = finishingWasherSizeFor({ width, height: shape.height, screwHoleShaft: measures.shaft * 2, screwHoleHeadDepth: measures.seatDepth, screwHoleAngle: angle });
    return [
      {
        type: "select" as const,
        id: "screwHoleSize",
        label: t("prop.screwHoleSize"),
        value: size ?? "custom",
        options: [
          { value: "custom", label: t("port.custom") },
          ...finishingWasherSizes().map((option) => ({ value: option, label: option })),
        ],
        hint: t("prop.finishingWasherSizeHint"),
        onChange: applySize,
      },
      { id: "width", measures: ["width", "length"], label: t("prop.diameter"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setCylinderDiameter },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      {
        id: "screwHoleShaft",
        label: t("prop.centerHole"),
        value: measures.shaft * 2,
        min: limits.shaft.min,
        max: limits.shaft.max,
        step: 0.1,
        onChange: (value) => {
          const nextShaft = clamp(value, limits.shaft.min, limits.shaft.max);
          const nextLimits = finishingWasherLimits({ width, height: shape.height, screwHoleShaft: nextShaft, screwHoleAngle: angle });
          const nextHead = clamp(measures.seat * 2, nextLimits.head.min, nextLimits.head.max);
          onUpdate({ screwHoleShaft: nextShaft, screwHoleHeadDepth: finishingWasherSeatDepthFor(nextHead, nextShaft, angle) });
        },
      },
      {
        id: "screwHoleHead",
        label: t("prop.screwHoleHead"),
        value: measures.seat * 2,
        min: limits.head.min,
        max: limits.head.max,
        step: 0.1,
        onChange: (value) => {
          const nextHead = clamp(value, limits.head.min, limits.head.max);
          onUpdate({ screwHoleHeadDepth: finishingWasherSeatDepthFor(nextHead, measures.shaft * 2, angle) });
        },
      },
      {
        id: "screwHoleAngle",
        label: t("prop.screwHoleAngle"),
        value: angle,
        min: MIN_SCREW_HOLE_ANGLE,
        max: MAX_SCREW_HOLE_ANGLE,
        step: 1,
        // The head's diameter stays; the seat gets as deep as the new angle needs.
        onChange: (value) => {
          const nextAngle = normalizeScrewHoleAngle(value);
          const nextLimits = finishingWasherLimits({ width, height: shape.height, screwHoleShaft: measures.shaft * 2, screwHoleAngle: nextAngle });
          const nextHead = clamp(measures.seat * 2, nextLimits.head.min, nextLimits.head.max);
          onUpdate({ screwHoleAngle: nextAngle, screwHoleHeadDepth: finishingWasherSeatDepthFor(nextHead, measures.shaft * 2, nextAngle) });
        },
      },
      ...roundSideProperties(shape, width, depth, onUpdate),
    ];
  }

  if (shape.kind === "teardrop") {
    // Changing the diameter keeps the tip angle, so the point stays where the printer needs it.
    const tipAngle = teardropTipAngle(width, shape.height);
    const setDiameter = (value: number) => {
      const patch = widthPatch(value);
      patch.height = teardropHeightForTipAngle(patch.width ?? value, Math.min(tipAngle, MAX_TEARDROP_TIP_ANGLE));
      onUpdate(patch, { resizeAxis: "width" });
    };
    return [
      { id: "width", label: t("prop.teardropDiameter"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setDiameter },
      { id: "length", label: t("prop.teardropLength"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      {
        id: "teardropTipAngle",
        label: t("prop.teardropTipAngle"),
        value: Math.round(Math.min(tipAngle, MAX_TEARDROP_TIP_ANGLE) * 10) / 10,
        min: MIN_TEARDROP_TIP_ANGLE,
        max: MAX_TEARDROP_TIP_ANGLE,
        step: 1,
        onChange: (value) => onUpdate({ height: teardropHeightForTipAngle(width, normalizeTeardropTipAngle(value)) }, { resizeAxis: "height", angle: true }),
      },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ...roundSideProperties(shape, width, width, onUpdate),
    ];
  }

  if (shape.kind === "arrow") {
    // Straight: the box is length x head width. Curved: the box is the circle it runs round, as the Sector's is (Discussion #2961).
    const measures = arrowMeasures({ ...shape, width, depth });
    const curved = measures.style === "curved";
    const style: ShapePropertyConfig = {
      type: "select",
      id: "arrowStyle",
      label: t("prop.arrowStyle"),
      value: measures.style,
      options: [{ value: "straight", label: t("arrow.straight") }, { value: "curved", label: t("arrow.curved") }],
      onChange: (value) => {
        const patch = arrowStylePatch({ ...shape, width, depth }, normalizeArrowStyle(value));
        if (patch.width === undefined && patch.depth === undefined) return onUpdate(patch);
        const nextWidth = patch.width ?? width;
        const nextDepth = patch.depth ?? depth;
        onUpdate({ ...patch, ...footprintPatch(nextWidth, nextDepth) }, { resizeAxis: "width", angle: true });
      },
    };
    const shaft = { id: "arrowShaft", label: t("prop.arrowShaft"), value: measures.shaft, min: MIN_ARROW_SHAFT, max: Math.max(MIN_ARROW_SHAFT, measures.headWidth - 0.1), step: 0.1, onChange: (value: number) => onUpdate({ arrowShaft: value }) };
    const head = { id: "arrowHead", label: t("prop.arrowHead"), value: measures.head, min: MIN_ARROW_HEAD, max: Math.max(MIN_ARROW_HEAD, maxArrowHead({ ...shape, width, depth })), step: 0.1, onChange: (value: number) => onUpdate({ arrowHead: value }) };
    const double: ShapePropertyConfig = { type: "toggle", id: "arrowDouble", label: t("prop.arrowDouble"), value: measures.double, onChange: (value) => onUpdate({ arrowDouble: value }) };
    const height = { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 100, onChange: setHeight };
    if (!curved) {
      return [
        style,
        { id: "width", label: t("prop.length"), value: width, min: MIN_SHAPE_SIZE, max: 200, onChange: setWidth },
        { id: "arrowHeadWidth", measures: ["length"], label: t("prop.arrowHeadWidth"), value: depth, min: MIN_SHAPE_SIZE, max: 200, onChange: setDepth },
        height,
        shaft,
        head,
        double,
      ];
    }
    return [
      style,
      { id: "diameter", label: t("prop.diameter"), value: width, min: MIN_SHAPE_SIZE, max: 200, onChange: (value) => onUpdate(footprintPatch(value, value), { resizeAxis: "width" }) },
      height,
      { id: "arrowAngle", label: t("prop.arrowAngle"), value: measures.angle, min: MIN_ARROW_ANGLE, max: MAX_ARROW_ANGLE, step: 1, onChange: (value) => onUpdate({ arrowAngle: value }) },
      shaft,
      { id: "arrowHeadWidth", label: t("prop.arrowHeadWidth"), value: measures.headWidth, min: 0.2, max: maxArrowHeadWidth(width), typedMax: maxArrowHeadWidth(width), step: 0.1, onChange: (value) => onUpdate({ arrowHeadWidth: value }) },
      head,
      double,
      { type: "toggle", id: "arrowReverse", label: t("prop.arrowReverse"), value: measures.reverse, onChange: (value) => onUpdate({ arrowReverse: value }) },
    ];
  }

  if (shape.kind === "keyhole") {
    // The box gives the head hole (its width), the whole slot (its length) and the pocket's depth (its height); the
    // shank slot and the lip are settings of their own (Discussion #2788). A new head hole keeps how far the head
    // slides, and a new depth keeps the lip, so one change does not move the other measures.
    const measures = keyholeMeasures({ ...shape, width, depth });
    const setHead = (value: number) => {
      const head = Math.max(MIN_SHAPE_SIZE, value);
      onUpdate({ ...footprintPatch(head, head + measures.travel), keyholeShank: normalizeKeyholeShank(measures.shank, head) }, { resizeAxis: "width" });
    };
    const setPocketDepth = (value: number) => {
      const height = Math.max(MIN_SHAPE_SIZE, value);
      onUpdate({ height, keyholeLip: normalizeKeyholeLip(measures.lip, height) }, { resizeAxis: "height" });
    };
    return [
      { id: "keyholeHead", measures: ["width"], label: t("prop.keyholeHead"), value: width, min: MIN_SHAPE_SIZE, max: 100, onChange: setHead },
      { id: "keyholeLength", measures: ["length"], label: t("prop.keyholeLength"), value: depth, min: width, max: 300, onChange: setDepth },
      {
        id: "keyholeShank",
        label: t("prop.keyholeShank"),
        value: measures.shank,
        min: 0.1,
        max: Math.max(0.1, measures.head - MIN_KEYHOLE_MARGIN),
        hint: t("prop.keyholeHint", { head: lenText(Math.max(0, Math.round((measures.head - 0.5) * 10) / 10)), shank: lenText(Math.max(0, Math.round((measures.shank - 0.5) * 10) / 10)) }),
        onChange: (value) => onUpdate({ keyholeShank: normalizeKeyholeShank(value, measures.head) }),
      },
      {
        id: "keyholeLip",
        label: t("prop.keyholeLip"),
        value: measures.lip,
        min: MIN_KEYHOLE_LIP,
        max: Math.max(MIN_KEYHOLE_LIP, shape.height - MIN_KEYHOLE_MARGIN),
        onChange: (value) => onUpdate({ keyholeLip: normalizeKeyholeLip(value, shape.height) }),
      },
      { id: "keyholeDepth", measures: ["height"], label: t("prop.keyholeDepth"), value: shape.height, min: MIN_SHAPE_SIZE, max: 100, onChange: setPocketDepth },
      ...roundSideProperties(shape, width, width, onUpdate),
    ];
  }

  if (shape.kind === "port") {
    // A preset sets the socket's opening at once; a size changed by hand shows as "Custom" (#1049).
    // The outline (round corners, or cut ones as on HDMI and DisplayPort) comes with the preset and stays when the size changes.
    const profile = shape.portProfile;
    const corner = normalizePortCorner(shape.cornerFillet, width, shape.height, profile);
    const clearance = normalizePortClearance(shape.portClearance);
    const preset = portPresetFor(width, shape.height, shape.cornerFillet, profile, clearance);
    const applyPreset = (value: string) => {
      if (!PORT_PRESETS[value as PortPreset]) return;
      const chosen = portPresetSize(value as PortPreset, clearance);
      const patch = { ...widthPatch(chosen.width), height: chosen.height, cornerFillet: chosen.corner, portProfile: chosen.profile };
      // A socket with screw holes (D-Sub 9, Toslink) comes with them, the opening and its holes one group.
      if (PORT_PRESETS[value as PortPreset].screwHoles && view.portPresetWithScrewHoles) view.portPresetWithScrewHoles(patch);
      else onUpdate(patch);
    };
    // Extra room grows the opening on every side by the change, so its middle stays on the socket:
    // an upright opening goes down by the change as it grows by twice that.
    const setClearance = (value: number) => {
      const next = normalizePortClearance(value);
      const change = next - clearance;
      const nextWidth = Math.max(MIN_SHAPE_SIZE, width + 2 * change);
      const nextHeight = Math.max(MIN_SHAPE_SIZE, shape.height + 2 * change);
      const upright = Math.abs(shape.rotationX ?? 0) < 1e-6 && Math.abs(shape.rotationZ ?? 0) < 1e-6;
      onUpdate({
        ...widthPatch(nextWidth),
        height: nextHeight,
        cornerFillet: normalizePortCorner(corner + change, nextWidth, nextHeight, profile),
        portClearance: next > 0 ? next : undefined,
        ...(upright ? { elevation: (shape.elevation ?? 0) - (nextHeight - shape.height) / 2 } : {}),
      });
    };
    return [
      {
        type: "select",
        id: "portPreset",
        label: t("prop.portPreset"),
        value: preset ?? "custom",
        options: [
          ...PORT_PRESET_ORDER.map((key) => ({ value: key, label: t(PORT_PRESET_LABELS[key]) })),
          { value: "custom", label: t("port.custom") },
        ],
        hint: t("prop.portPresetHint"),
        onChange: applyPreset,
      },
      {
        id: "portClearance",
        label: t("prop.portClearance"),
        value: clearance,
        min: 0,
        max: MAX_PORT_CLEARANCE,
        step: 0.05,
        hint: t("prop.portClearanceHint"),
        onChange: setClearance,
      },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 100, onChange: (value) => onUpdate({ ...widthPatch(value), cornerFillet: normalizePortCorner(corner, value, shape.height, profile) }, { resizeAxis: "width" }) },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 100, onChange: (value) => onUpdate({ height: value, cornerFillet: normalizePortCorner(corner, width, value, profile) }, { resizeAxis: "height" }) },
      {
        id: "portCorner",
        label: t("prop.portCorner"),
        value: Math.round(corner * 100) / 100,
        min: 0,
        max: Math.max(0.05, maxPortCorner(width, shape.height, profile)),
        step: 0.05,
        onChange: (value) => onUpdate({ cornerFillet: normalizePortCorner(value, width, shape.height, profile) }),
      },
      { id: "length", label: t("prop.portDepth"), value: depth, min: MIN_SHAPE_SIZE, max: 100, onChange: setDepth },
    ];
  }

  if (shape.kind === "vase") {
    const vase = normalizeVaseSettings(shape.vase);
    // A new choice can change the outline (a hexagon is narrower across its flats): the frame follows it.
    // The body is built on a worker, and the change comes once it is there; while a value is held (a slider dragged)
    // the body is a coarse one, and the full one follows when it is let go (vaseDraft.ts). Laid over what was asked for
    // last, not over this render's: a field left by the same press has just set its own value.
    const setVase = (patch: Partial<VaseSettings>) => applyVaseChange({ id: shape.id, width, depth, height: shape.height }, normalizeVaseSettings({ ...normalizeVaseSettings(vaseAsAsked({ id: shape.id, width, depth, height: shape.height, vase }).vase), ...patch }), (vasePatch) => onUpdate(vasePatch));
    const limits = (key: VaseNumberKey): [number, number] => VASE_LIMITS[key] ?? [0, 100];
    const range = (key: VaseNumberKey, label: MessageKey, step: number, hint?: MessageKey): RangePropertyConfig => {
      const [min, max] = limits(key);
      return { id: `vase.${key}`, label: t(label), value: vase[key], min, max, step, hint: hint ? t(hint) : undefined, onChange: (value) => setVase({ [key]: value }) };
    };
    const percent = (key: VaseNumberKey, label: MessageKey): ShapePropertyConfig => {
      const [min, max] = limits(key);
      return { id: `vase.${key}`, label: t(label), value: Math.round(vase[key] * 100), min: min * 100, max: max * 100, step: 1, onChange: (value) => setVase({ [key]: value / 100 }) };
    };
    const choice = (key: VaseChoiceKey, label: MessageKey, hint?: MessageKey): ShapePropertyConfig => ({
      type: "select",
      id: `vase.${key}`,
      label: t(label),
      value: vase[key],
      options: Object.entries(VASE_CHOICES[key] ?? {}).map(([value, option]) => ({ value, label: t(option) })),
      hint: hint ? t(hint) : undefined,
      onChange: (value) => setVase({ [key]: value }),
    });
    const size = Math.max(width, depth);
    const properties: ShapePropertyConfig[] = [
      {
        id: "diameter",
        label: t("prop.vaseDiameter"),
        value: size,
        min: MIN_SHAPE_SIZE,
        max: 300,
        // Both sides together, so an outline that is not round keeps its proportions.
        onChange: (value) => onUpdate({ width: (width * value) / size, depth: (depth * value) / size, size: value }, { resizeAxis: "width" }),
      },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 400, onChange: setHeight },
    ];
    // What the body is for (drawn as tiles on the form card): choosing a use sets what belongs to it, a body shape of
    // that kind and, where the vase still has a new vase's size, a size that suits it.
    const purpose = choice("purpose", "vase.purpose");
    if (purpose.type === "select") {
      properties.push({
        ...purpose,
        onChange: (value: string) => {
          // The vase it was asked for last, as in setVase: a number just typed, a size drawn on the board a moment ago.
          const asked = vaseAsAsked({ id: shape.id, width, depth, height: shape.height, vase });
          const askedVase = normalizeVaseSettings(asked.vase);
          if (value === askedVase.purpose) return;
          const { patch, size: start } = vasePurposeChoice(askedVase, value, asked);
          const frame = start ? { width: start.width, depth: start.width, height: start.height } : { width, depth, height: shape.height };
          applyVaseChange({ id: shape.id, ...frame }, normalizeVaseSettings({ ...askedVase, ...patch }), (vasePatch) => onUpdate(vasePatch), Boolean(start));
        },
      });
    }
    // The body shapes of the use (the drawn one is always there).
    const profile = choice("profile", "prop.vaseProfile");
    const offered = VASE_PURPOSE_PROFILES[vase.purpose] ?? VASE_PURPOSE_PROFILES.vase;
    properties.push(profile.type === "select" ? { ...profile, options: profile.options.filter((option) => offered.includes(option.value) || option.value === vase.profile) } : profile, choice("section", "prop.vaseSection"));
    if (vase.section === "vieleck") properties.push(range("polySides", "prop.vaseSides", 1), percent("polyRound", "prop.vaseCornerRound"));
    if (vase.section === "welle") properties.push(range("sectionWaves", "prop.vaseWaves", 1), percent("sectionWaveAmp", "prop.vaseWaveDepth"), choice("sectionWaveStyle", "prop.vaseWaveStyle"));
    properties.push(choice("section2", "prop.vaseSection2", "vase.section2Hint"));
    if (vase.section2 === "vieleck") properties.push(range("section2Sides", "prop.vaseSides2", 1), percent("section2Round", "prop.vaseCornerRound2"));
    if (vase.section2 === "welle") properties.push(range("section2Waves", "prop.vaseWaves2", 1), percent("section2WaveAmp", "prop.vaseWaveDepth2"), choice("section2WaveStyle", "prop.vaseWaveStyle2"));
    if (vase.section2 !== "keiner") properties.push(range("section2From", "prop.vaseSection2From", 1), range("section2To", "prop.vaseSection2To", 1));
    // A drawn cross-section: the symmetry that makes the whole outline of the part drawn (card Draw).
    if (vase.section === "gezeichnet" || vase.section2 === "gezeichnet") {
      properties.push(choice("drawSymmetry", "prop.vaseDrawSymmetry", "vase.drawSymmetryHint"));
      if (vase.drawSymmetry === "windmuehle") properties.push(range("drawRepeat", "prop.vaseDrawRepeat", 1));
    }
    // A twist as a curve is drawn (card Draw); evenly, it comes from these sliders.
    properties.push(choice("twistMode", "prop.vaseTwistMode"));
    if (vase.twistMode !== "kurve") {
      properties.push(range("twist", "prop.vaseTwist", 1), range("swayAngle", "prop.vaseSway", 1, "vase.swayHint"));
      if (vase.swayAngle > 0) properties.push(range("swayCount", "prop.vaseSwayCount", 1));
    }
    if (vase.twistMode === "kurve" || vase.twist !== 0 || vase.swayAngle > 0) properties.push(choice("twistAlong", "prop.vaseTwistAlong"));
    // The slicer's vase mode as a switch: on, the vase is the solid body that mode asks for and the slicer prints one
    // wall of it in a spiral; off, it has a real wall and bottom. With it, how the editor draws such a vase: as it is
    // printed (a thin vessel, open at the top) or as the solid it is.
    properties.push({
      type: "toggle",
      id: "vase.body",
      label: t("prop.vaseVaseMode"),
      value: vase.body === "voll",
      hint: t(vase.body === "voll" ? "vase.vaseModeHint" : "vase.bodyHollowHint"),
      // (A hanging or standing shade has a plate of its own, which needs a real wall: in vase mode it stands on a base.)
      onChange: (value) => setVase(value ? { body: "voll", ...(vase.lamp === "haengend" || vase.lamp === "stehend" ? { lamp: "sockel" } : {}) } : { body: "hohl" }),
    });
    if (vase.body === "voll") properties.push({ type: "toggle", id: "vase.printView", sub: true, label: t("prop.vasePrintView"), value: vase.printView === "ja", onChange: (value) => setVase({ printView: value ? "ja" : "nein" }) });
    if (vase.body === "hohl") properties.push(range("wall", "prop.vaseWall", 0.1), range("bottom", "prop.vaseBottom", 0.1, "vase.bottomHint"), choice("innerShape", "prop.vaseInner"));
    // The vase's own edges (Discussion #1965): the rim at the top and the outer edge of the bottom. Facets and the
    // slitted body for the slicer's vase mode keep straight edges, and so does a rim that carries a lid.
    if (vase.effect !== "lowpoly" && (vase.body === "hohl" || vase.reinforce === "keine")) {
      if (vase.body !== "hohl" || vase.lidMode === "keiner") {
        properties.push(choice("rimEdge", "prop.vaseRimEdge", "vase.rimEdgeHint"));
        if (vase.rimEdge !== "gerade") properties.push(range("rimEdgeSize", "lid.topEdgeSize", 0.1));
      }
      properties.push(choice("baseEdge", "prop.vaseBaseEdge", "vase.baseEdgeHint"));
      if (vase.baseEdge !== "gerade") properties.push(range("baseEdgeSize", "lid.topEdgeSize", 0.1));
    }
    properties.push(...vasePatternProperties(vase, setVase, range, percent, choice));
    properties.push(choice("quality", "prop.vaseQuality", "vase.qualityHint"));
    // Bottom and wall, on a card of their own (ids "vaseFloor."): what the core builds into the body besides its form.
    const floor = (config: ShapePropertyConfig): ShapePropertyConfig => ({ ...config, id: config.id.replace(/^vase\./, "vaseFloor.") });
    const hollow = vase.body === "hohl";
    properties.push(floor({
      type: "toggle",
      id: "vase.watertight",
      label: t("prop.vaseWatertight"),
      value: vase.watertight === "ja",
      onChange: (value) => setVase({ watertight: value ? "ja" : "nein" }),
    }));
    // Without a bottom (0 mm and no lamp) there are no drain holes and no foot.
    const open = hollow && vase.lamp === "keine" && vase.bottom === 0;
    // A plant pot has its drainage, saucer, inner pot and wall mount on a card of its own (ids "vasePot."); for a vase
    // they stay with bottom and wall and the accessories.
    const pot = vase.purpose === "topf";
    const potRow = (config: ShapePropertyConfig): ShapePropertyConfig => ({ ...config, id: config.id.replace(/^vase\./, "vasePot.") });
    if (hollow && !open) {
      // How many holes the bottom really takes (Discussion #2402): what does not fit is left out, and a note says why.
      const drainLayout = vase.drainHoles > 0 && vase.lamp === "keine" ? floorLayout(vaseSettingsInFrame(vase, width, depth, shape.height)) : null;
      const drainsBuilt = drainLayout?.drains.length ?? 0;
      // Why holes are left out stands right under the rows that decide it, not only in the print report further down.
      const drainWarning = drainLayout?.drainNotes.length ? drainLayout.drainNotes.map((note) => vaseNote(note, workspace)).join(" ") : undefined;
      const drainTotal = vase.drainHoles > 0 && vase.lamp === "keine" ? t("vase.drainTotal", { count: drainsBuilt }) : undefined;
      if (pot) {
        // A plant pot: the holes are switched on and off, and how many there are is a row of its own.
        properties.push({ type: "toggle", id: "vasePot.drainOn", label: t("prop.vaseDrainHoles"), value: vase.drainHoles > 0, hint: drainTotal, onChange: (value) => setVase({ drainHoles: value ? 3 : 0 }) });
      } else properties.push(floor({ id: "vase.drainHoles", label: t("prop.vaseDrainHoles"), value: vase.drainHoles, min: limits("drainHoles")[0], max: limits("drainHoles")[1], step: 1, hint: t("vase.floorHint"), note: drainTotal, onChange: (value) => setVase({ drainHoles: value }) }));
      const drainRow = pot ? potRow : floor;
      if (vase.drainHoles > 0) {
        // The hole in the middle, with its own diameter, and the holes around it on a circle (Discussion #2402).
        // `drainHoles` counts them all, so switching the middle one keeps the number of holes around.
        const center = vase.drainCenter === "ja" ? 1 : 0;
        const around = vase.drainHoles - center;
        properties.push(drainRow({ type: "toggle", id: "vase.drainCenter", label: t("prop.vaseDrainCenter"), value: center === 1, onChange: (value) => setVase({ drainCenter: value ? "ja" : "nein", drainHoles: Math.max(1, around + (value ? 1 : 0)) }) }));
        if (center) properties.push(drainRow({ ...range("drainCenterDiameter", "prop.vaseDrainCenterDiameter", 0.5), warning: around > 0 ? undefined : drainWarning }));
        if (pot) properties.push(potRow({ id: "vase.drainAround", label: t("prop.vaseDrainAround"), value: around, min: center ? 0 : 1, max: limits("drainHoles")[1] - center, step: 1, onChange: (value) => setVase({ drainHoles: Math.max(1, value + center) }) }));
        if (around > 0) {
          properties.push(
            drainRow(range("drainDiameter", "prop.vaseDrainOuterDiameter", 0.5)),
            drainRow({ ...range("drainRingDiameter", "prop.vaseDrainRing", 0.5, "vase.drainRingHint"), warning: drainWarning }),
            drainRow(range("drainStartAngle", "prop.vaseDrainStartAngle", 1, "vase.drainStartAngleHint")),
          );
        }
        properties.push(drainRow(range("floorSlope", "prop.vaseFloorSlope", 0.1, "vase.floorSlopeHint")));
      }
      if (vase.lamp !== "puck" && vase.lamp !== "sockel") properties.push(floor(range("footHeight", "prop.vaseFootHeight", 1, "vase.footHeightHint")));
    }
    // The recesses for feet stand like the drain holes (Discussion #2440): on a circle of a chosen diameter, starting at
    // a chosen angle. While nobody has set one, a new count keeps them half a step round (vaseFeetCountPatch).
    // With legs there are no recesses for feet, and the sockets of legs to plug in look like them (Discussion #2402):
    // the row says so and where the legs are switched off.
    const legsInstead = vase.legMode === "keine" ? undefined : vase.legMode === "stecken" ? t("vase.feetWithPlugInLegs", { legs: t("prop.vaseLegs"), card: t("inspector.vaseParts"), none: t("vase.legsNone") }) : t("vase.feetWithLegs");
    properties.push(floor({ id: "vase.rubberFeet", label: t("prop.vaseRubberFeet"), value: vase.rubberFeet, min: limits("rubberFeet")[0], max: limits("rubberFeet")[1], step: 1, note: legsInstead, onChange: (value) => setVase(vaseFeetCountPatch(vase, value)) }));
    if (vase.rubberFeet > 0) {
      properties.push(
        floor(range("rubberFootDiameter", "prop.vaseRubberFootDiameter", 0.5)),
        floor(range("rubberFootDepth", "prop.vaseRubberFootDepth", 0.1)),
        floor(range("rubberFootRingDiameter", "prop.vaseRubberFootRing", 0.5, "vase.rubberFootRingHint")),
        floor(range("rubberFootStartAngle", "prop.vaseRubberFootStartAngle", 1, "vase.rubberFootStartAngleHint")),
      );
    }
    if (hollow) {
      properties.push(floor(choice("cutout", "prop.vaseCutout", "vase.cutoutHint")));
      if (vase.cutout !== "keine") {
        properties.push(
          floor(range("cutoutSize", "prop.vaseCutoutSize", 0.5)),
          floor(range("cutoutWeb", "prop.vaseCutoutWeb", 0.5)),
          floor(range("cutoutFrom", "prop.vaseCutoutFrom", 1)),
          floor(range("cutoutTo", "prop.vaseCutoutTo", 1)),
          floor(range("cutoutAspect", "prop.vaseCutoutAspect", 0.05)),
          floor(choice("cutoutEdge", "prop.vaseCutoutEdge")),
        );
        if (vase.cutout === "voronoi") properties.push(floor(range("cutoutSeed", "prop.vaseSeed", 1)));
      }
    } else {
      properties.push(floor(choice("reinforce", "prop.vaseReinforce", "vase.reinforceHint")));
      if (vase.reinforce !== "keine") {
        properties.push(
          floor(range("reinforceCount", "prop.vaseReinforceCount", 1)),
          floor(range("reinforceDepth", vase.reinforce === "rippen" ? "prop.vaseRibReach" : "prop.vaseWallGap", 0.5)),
          floor(range("slitWidth", "prop.vaseSlitWidth", 0.01)),
          floor(range("lineWidth", "prop.vaseLineWidth", 0.01)),
        );
      }
    }
    // A lampshade's rows: with a real wall all kinds; in vase mode, for a lampshade, the ones that need no plate of
    // their own (over an LED puck, on a base, on the wall). A lampshade has them on a card of its own (ids "vaseLamp.").
    const lampRow = vase.purpose === "lampe" ? (config: ShapePropertyConfig): ShapePropertyConfig => ({ ...config, id: config.id.replace(/^vase\./, "vaseLamp.") }) : floor;
    if (hollow || vase.purpose === "lampe") {
      const lampChoice = lampRow(choice("lamp", "prop.vaseLamp", vase.lamp === "sockel" ? "vase.lampBaseHint" : vase.lamp === "wand" ? "vase.lampWallHint" : "vase.lampHint"));
      properties.push(hollow || lampChoice.type !== "select" ? lampChoice : { ...lampChoice, options: lampChoice.options.filter((option) => ["keine", "puck", "sockel", "wand"].includes(option.value)) });
      // A shade on a base: the base's form and size, its light (an LED disc or a screw socket) and the cable's slot.
      if (vase.lamp === "sockel") {
        properties.push(lampRow(choice("lampBaseShape", "prop.vaseLampBaseShape")), lampRow(range("lampBaseHeight", "prop.vaseLampBaseHeight", 1)), lampRow(range("lampBaseWidth", "prop.vaseLampBaseWidth", 1)), lampRow(range("lampBaseRibs", "prop.vaseLampBaseRibs", 1)));
        properties.push(lampRow(choice("lampBaseLight", "prop.vaseLampBaseLight")));
        if (vase.lampBaseLight === "scheibe") properties.push(lampRow(range("lampDisc", "prop.vaseLampDisc", 0.5)), lampRow(range("lampDiscHeight", "prop.vaseLampDiscHeight", 0.5)));
        else {
          properties.push(lampRow(choice("lampSocket", "prop.vaseLampSocket")));
          if (vase.lampSocket === "eigen") properties.push(lampRow(range("lampHole", "prop.vaseLampHole", 0.5)));
        }
      }
      if (vase.lamp === "haengend" || vase.lamp === "stehend") {
        properties.push(lampRow(choice("lampSocket", "prop.vaseLampSocket")));
        if (vase.lampSocket === "eigen") properties.push(lampRow(range("lampHole", "prop.vaseLampHole", 0.5)));
        // The carrier: a closed plate, or a ring round the socket held by spokes.
        properties.push(lampRow(range("lampSpokes", "prop.vaseLampSpokes", 1, "vase.lampSpokesHint")));
        if (vase.lampSpokes >= 2) properties.push(lampRow(range("lampRing", "prop.vaseLampRing", 0.5)), lampRow(range("lampSpokeWidth", "prop.vaseLampSpokeWidth", 0.5)));
      }
      // A shade for the wall: the screws its back plate is hung by (the plate is a part of its own, for a real wall).
      if (vase.lamp === "wand" && hollow) properties.push(lampRow(range("lampWallScrew", "prop.vaseLampWallScrew", 0.1)));
      // The bulb the shade is checked against (the print check says how near it comes to the wall): for a shade with a socket.
      if (vase.lamp === "haengend" || vase.lamp === "stehend" || (vase.lamp === "sockel" && vase.lampBaseLight === "fassung")) {
        properties.push(lampRow(choice("lampBulb", "prop.vaseLampBulb", "vase.lampBulbHint")));
        if (vase.lampBulb === "eigen") properties.push(lampRow(range("lampBulbDiameter", "prop.vaseLampBulbDiameter", 1)), lampRow(range("lampBulbLength", "prop.vaseLampBulbLength", 1)));
      }
      if (vase.lamp === "puck") properties.push(lampRow(range("puckDiameter", "prop.vasePuckDiameter", 1)));
      if (vase.lamp === "sockel" || (hollow && (vase.lamp === "stehend" || vase.lamp === "puck"))) {
        properties.push(lampRow(range("lampNotch", "prop.vaseLampNotch", 0.5)));
        if (vase.lampNotch > 0) properties.push(lampRow(range("lampNotchHeight", "prop.vaseLampNotchHeight", 0.5)));
      }
    }
    // Accessories, on a card of their own (ids "vaseParts."): the legs' sockets, a lid's groove or thread go into the body.
    const part = (config: ShapePropertyConfig): ShapePropertyConfig => ({ ...config, id: config.id.replace(/^vase\./, "vaseParts.") });
    const yesNo = (key: VaseChoiceKey, label: MessageKey, row: (config: ShapePropertyConfig) => ShapePropertyConfig = part): ShapePropertyConfig => row({
      type: "toggle",
      id: `vase.${key}`,
      label: t(label),
      value: vase[key] === "ja",
      onChange: (value) => setVase({ [key]: value ? "ja" : "nein" }),
    });
    properties.push(part(choice("legMode", "prop.vaseLegs")));
    if (vase.legMode !== "keine") {
      properties.push(part({ ...range("legCount", "prop.vaseLegCount", 1), hint: t("vase.legCountHint", { min: limits("legCount")[0], legs: t("prop.vaseLegs"), none: t("vase.legsNone") }) }), part(range("legHeight", "prop.vaseLegHeight", 1)), part(range("legDiameter", "prop.vaseLegDiameter", 0.5)), part(choice("legShape", "prop.vaseLegShape")), part(range("legSplay", "prop.vaseLegSplay", 1)));
      if (vase.legMode !== "staender") properties.push(part(percent("legInset", "prop.vaseLegInset")));
    }
    const potPart = pot ? potRow : part;
    properties.push(potPart(choice("saucerMode", "prop.vaseSaucer", vase.saucerMode === "andock" ? "vase.saucerDockHint" : undefined)));
    if (vase.saucerMode === "schale") {
      // A dish: its form and height first, then the slanted rim; the finer points follow.
      properties.push(
        potPart(choice("saucerForm", "prop.vaseSaucerForm")),
        potPart(range("saucerHeight", "prop.vaseSaucerHeight", 1)),
        potPart(range("saucerRise", "prop.vaseSaucerRise", 1, "vase.saucerRiseHint")),
        potPart(range("saucerGap", "prop.vaseSaucerGap", 0.5)),
        potPart(range("saucerWall", "prop.vaseSaucerWall", 0.1)),
        yesNo("saucerRibs", "prop.vaseSaucerRibs", potPart),
        yesNo("saucerSpout", "prop.vaseSaucerSpout", potPart),
        yesNo("saucerGrip", "prop.vaseSaucerGrip", potPart),
      );
    } else if (vase.saucerMode === "andock") {
      // A docked bowl: how deep it is, its wall, and what holds it (with magnets, their size).
      properties.push(potPart(range("saucerHeight", "prop.vaseSaucerHeight", 1)), potPart(range("saucerWall", "prop.vaseSaucerWall", 0.1)), potPart(choice("saucerHold", "prop.vaseSaucerHold")));
      if (vase.saucerHold === "magnet") properties.push(potPart(range("magnetDiameter", "prop.vaseMagnetDiameter", 0.5)), potPart(range("magnetHeight", "prop.vaseMagnetHeight", 0.5)));
    }
    if (hollow) {
      properties.push(potPart(choice("insertMode", pot ? "prop.vaseInnerPot" : "prop.vaseInsert", pot ? "vase.innerPotHint" : undefined)));
      if (vase.insertMode === "pflanze" || vase.insertMode === "bewaesserung") properties.push(potPart(range("insertWall", "prop.vaseInsertWall", 0.1)));
      if (vase.insertMode === "pflanze") properties.push(potPart(range("insertStandoff", "prop.vaseInsertStandoff", 0.5)));
      if (vase.insertMode === "bewaesserung") properties.push(potPart(range("reservoirHeight", "prop.vaseReservoirHeight", 1)));
      if (vase.insertMode === "stecker") properties.push(potPart(range("frogHole", "prop.vaseFrogHole", 0.5)));
      if (vase.insertMode === "roehrchen") properties.push(potPart(range("tubeDiameter", "prop.vaseTubeDiameter", 0.5)));
      // On the wall: a rail on the pot's flat back, and the holder's screw holes. Not for a lampshade.
      if (vase.lamp === "keine") {
        properties.push(potPart(choice("wallMount", "prop.vaseWallMount", vase.wallMount === "schiene" ? "vase.wallMountHint" : undefined)));
        if (vase.wallMount === "schiene") properties.push(potPart(range("lampWallScrew", "prop.vaseLampWallScrew", 0.1)));
      }
    }
    properties.push(part(choice("lidMode", "prop.vaseLid", "vase.lidHint")));
    if (vase.lidMode === "kanne") {
      // Teapot lid: how much of the top is the lid, or where the joint is from below - the one is the rest of the
      // vase's height to the other, so either may be typed. Both show what is built: at least the lid's top and
      // 2 mm, at most seven tenths of the vase (without integral legs). The rest as for the other lids, and a knob apart.
      const total = shape.height;
      const [lowest, highest] = limits("lidHeight");
      const lidMin = Math.max(lowest, vase.lidThickness + 2);
      const lidMax = Math.max(lidMin, Math.min(highest, vaseSettingsInFrame(vase, size, size, total).height * 0.7));
      const lid = Math.min(Math.max(vase.lidHeight, lidMin), lidMax);
      const tenth = (value: number) => Math.round(value * 10) / 10;
      properties.push(
        part({ id: "vase.lidHeight", label: t("prop.vaseLidHeight"), value: tenth(lid), min: lidMin, max: lidMax, step: 0.5, hint: t("vase.lidHeightHint"), onChange: (value) => setVase({ lidHeight: value }) }),
        part({ id: "vase.lidJoint", label: t("prop.vaseLidJoint"), value: tenth(total - lid), min: tenth(total - lidMax), max: tenth(total - lidMin), step: 0.5, hint: t("vase.lidJointHint"), onChange: (value) => setVase({ lidHeight: tenth(total - value) }) }),
        part(range("lidClearance", "prop.vaseLidClearance", 0.05)),
        part(range("lidThickness", "prop.vaseLidThickness", 0.1)),
        part(range("lidDepth", "prop.vaseLidDepth", 0.5)),
      );
      properties.push(yesNo("lidKnob", "prop.vaseLidKnob"));
    } else if (vase.lidMode !== "keiner") {
      properties.push(part(range("lidClearance", "prop.vaseLidClearance", 0.05)), part(range("lidThickness", "prop.vaseLidThickness", 0.1)), part(range("lidDepth", "prop.vaseLidDepth", 0.5)));
      if (vase.lidMode === "schraube") properties.push(part(range("threadPitch", "prop.vaseThreadPitch", 0.1)), yesNo("lidGrip", "prop.vaseLidGrip"));
    }
    properties.push(part(range("fitClearance", "prop.vaseFitClearance", 0.05, "vase.fitHint")));
    // Printing (ids "vasePrint."): the material weighs it, the line width counts in the slicer's vase mode.
    properties.push({
      type: "select",
      id: "vasePrint.material",
      label: t("prop.vaseMaterial"),
      value: vase.material,
      options: Object.entries(VASE_MATERIALS).map(([value, material]) => ({ value, label: material.label })),
      onChange: (value) => setVase({ material: value }),
    });
    if (vase.body === "voll" && vase.reinforce === "keine") properties.push({ ...range("lineWidth", "prop.vaseLineWidth", 0.01), id: "vasePrint.lineWidth" });
    return properties;
  }

  if (shape.kind === "knurl") {
    const knurl = knurlSettings({ ...shape, width });
    const properties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "knurlPattern",
        label: t("prop.knurlPattern"),
        value: knurl.pattern,
        options: [{ value: "straight", label: t("knurl.straight") }, { value: "diamond", label: t("knurl.diamond") }, { value: "round", label: t("knurl.round") }],
        hint: t(knurl.pattern === "diamond" ? "knurl.diamondHint" : knurl.pattern === "round" ? "knurl.roundHint" : "knurl.straightHint"),
        onChange: (value) => onUpdate({ knurlPattern: normalizeKnurlPattern(value) }),
      },
      { id: "diameter", label: t("prop.diameter"), value: width, min: MIN_KNURL_DIAMETER, max: 160, onChange: (value) => setCylinderDiameter(Math.max(MIN_KNURL_DIAMETER, value)) },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_KNURL_HEIGHT, max: 160, onChange: (value) => setHeight(Math.max(MIN_KNURL_HEIGHT, value)) },
      { id: "knurlCount", label: t("prop.knurlCount"), value: knurl.count, min: MIN_KNURL_COUNT, max: maxKnurlCount(knurl.diameter), step: 1, onChange: (value) => onUpdate({ knurlCount: normalizeKnurlCount(value, knurl.diameter) }) },
      {
        id: "knurlDepth",
        label: t("prop.knurlDepth"),
        value: knurl.depth,
        min: MIN_KNURL_DEPTH,
        // Round grooves stay below half a pitch, or the ridges would bulge (#201).
        max: knurl.pattern === "round" ? Math.min(maxKnurlDepth(knurl.diameter), maxRoundKnurlDepth(knurl.diameter, knurl.count)) : maxKnurlDepth(knurl.diameter),
        step: 0.05,
        onChange: (value) => {
          const depth = normalizeKnurlDepth(value, knurl.diameter);
          onUpdate({ knurlDepth: knurl.pattern === "round" ? Math.min(depth, maxRoundKnurlDepth(knurl.diameter, knurl.count)) : depth });
        },
      },
      { id: "knurlChamfer", label: t("prop.knurlChamfer"), value: knurl.chamfer, min: 0, max: Math.max(0.05, maxKnurlChamfer(knurl.diameter, knurl.height)), step: 0.05, onChange: (value) => onUpdate({ knurlChamfer: normalizeKnurlChamfer(value, knurl.diameter, knurl.height) }) },
    ];
    if (knurl.pattern === "diamond") {
      properties.push({ id: "knurlAngle", label: t("prop.knurlAngle"), value: knurl.angle, min: MIN_KNURL_ANGLE, max: MAX_KNURL_ANGLE, step: 1, onChange: (value) => onUpdate({ knurlAngle: normalizeKnurlAngle(value) }) });
    }
    return properties;
  }

  if (shape.kind === "gridfinity") {
    const plan = gridfinityPlan({ ...shape, depth });
    const needsLargePlate = gridfinityOutlineNeedsLargePlate({ ...shape, depth });
    // The size is whole grid units; every change writes the box they make; a tray's and an outline plate's are free in mm.
    const apply = (next: Parameters<typeof gridfinityShapePatch>[1]) => {
      const patch = gridfinityShapePatch({ ...shape, depth }, next, view.bed);
      onUpdate({ ...patch, size: resizedShapeSize(patch.width, patch.depth) });
    };
    // The edge tool's chamfer on the lip's top, built in (#780), on a bin or a tray with the rim; none on one filled to the lip's top (#1126).
    const lipChamfer = (): ShapePropertyConfig => ({ id: "gridfinityLipChamfer", label: t("prop.gridfinityLipChamfer"), value: gridfinityLipChamfer({ ...shape, depth }), min: 0, max: MAX_GRIDFINITY_LIP_CHAMFER, step: 0.05, hint: t("gridfinity.lipChamferHint"), onChange: (value: number) => onUpdate({ gridfinityLipChamfer: clamp(value, 0, MAX_GRIDFINITY_LIP_CHAMFER) }) });
    const properties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "gridfinityType",
        label: t("prop.gridfinityType"),
        value: plan.type,
        options: [{ value: "bin", label: t("gridfinity.bin") }, { value: "baseplate", label: t("gridfinity.baseplate") }, { value: "tray", label: t("gridfinity.tray") }],
        hint: t(plan.type === "bin" ? "gridfinity.binHint" : plan.strip ? "gridfinity.stripHint" : plan.type === "baseplate" ? "gridfinity.baseplateHint" : plan.rim ? "gridfinity.trayRimTypeHint" : "gridfinity.trayHint"),
        onChange: (value) => apply({ type: normalizeGridfinityType(value) }),
      },
    ];
    if (plan.type === "bin") {
      properties.push({ type: "toggle", id: "gridfinityHalfGrid", label: t("prop.gridfinityHalfGrid"), value: plan.halfGrid, onChange: (value) => apply({ halfGrid: value }) });
    } else if (plan.type === "baseplate") {
      // An outline wider than a plate without the switch keeps it on (#1061). A padding strip (Discussion #2236) has no
      // grid, padding or puzzle of its own and keeps the pockets the plates beside it left it.
      if (!plan.strip) properties.push({ type: "toggle", id: "gridfinityLargePlate", label: t("prop.gridfinityLargePlate"), value: plan.largePlate, disabled: plan.largePlate && needsLargePlate, onChange: (value) => apply({ largePlate: value }) });
      // Magnet holes (Discussion #2236): not on a plate fitted to an outline. The floor's 3.6 mm come with the switch.
      if (!plan.outline) properties.push({ type: "toggle", id: "gridfinityMagnets", label: t("prop.gridfinityMagnets"), value: plan.magnets, onChange: (value) => apply({ magnets: value }) });
      // Swallowtail (#1061): not on a plate fitted to an outline, one piece for its drawer. The floor's 2.4 mm come with the switch.
      if (!plan.outline) properties.push({ type: "toggle", id: "gridfinitySwallowtail", label: t("prop.gridfinitySwallowtail"), value: plan.swallowtail, onChange: (value) => apply({ swallowtail: value }) });
      // Corner pockets only (Discussion #1859): pockets only under the first and last cell of each side; the plate's size stays.
      if (plan.swallowtail && !plan.strip) properties.push({ type: "toggle", id: "gridfinitySwallowtailCorners", label: t("prop.gridfinitySwallowtailCorners"), value: shape.gridfinitySwallowtailCorners === true, hint: t("gridfinity.swallowtailCornersHint"), onChange: (value) => onUpdate({ gridfinitySwallowtailCorners: value }) });
      // Clip notches for ostat's wall clips: not on an outline plate either. The plate's box stays as it is. Padding on every
      // side, as after filling a drawer, leaves no side for a notch (#2294), which is said right under the switch.
      const unnotched = plan.clipNotches && plan.clips.length === 0;
      if (!plan.outline) properties.push({ type: "toggle", id: "gridfinityClipNotches", label: t("prop.gridfinityClipNotches"), value: plan.clipNotches, ...(unnotched ? { hint: t("gridfinity.clipNotchesNone", { button: t("inspector.gridfinityPaddingToLeft") }), showHint: true } : {}), onChange: (value) => onUpdate({ gridfinityClipNotches: value }) });
      // GridFlock's puzzle (yawkat/GridFlock, MIT): Split to fit joins the pieces by it; a piece has it on its cut sides, and
      // its box takes the tabs in (gridfinityPuzzlePatch). The fit runs from loose, 0, to tight, 1.
      // The box grows or shrinks with the tabs' reach; its middle moves with it, so the cells stay put and pieces do not overlap.
      const puzzle = (fields: { gridfinityPuzzle?: boolean; gridfinityPuzzleFit?: number }) => {
        const patch = gridfinityPuzzlePatch({ ...shape, depth }, fields);
        const move = shapeLocalOffset(shape, patch.shift.x, patch.shift.z);
        onUpdate({ ...patch.fields, width: patch.width, depth: patch.depth, size: resizedShapeSize(patch.width, patch.depth), x: shape.x + move.x, z: shape.z + move.z });
      };
      if (!plan.outline && !plan.strip) properties.push({ type: "toggle", id: "gridfinityPuzzle", label: t("prop.gridfinityPuzzle"), value: shape.gridfinityPuzzle === true, onChange: (value) => puzzle({ gridfinityPuzzle: value }) });
      if (!plan.outline && !plan.strip && shape.gridfinityPuzzle === true) properties.push({ id: "gridfinityPuzzleFit", label: t("prop.gridfinityPuzzleFit"), value: gridfinityPuzzleFit(shape), min: 0, max: 1, step: 0.1, hint: t("gridfinity.puzzleFitHint"), onChange: (value) => puzzle({ gridfinityPuzzleFit: Math.round(clamp(value, 0, 1) * 100) / 100 }) });
      // Add clips lays the clips out in front of the plate at once, one to start with, and the count lays them out anew; switched off, they go.
      // A plate with padding on every side has no notches, so there is nothing for clips to join: they are not offered, but can be taken away.
      const onGridfinityClips = view.gridfinityClips;
      if (plan.clipNotches && onGridfinityClips) {
        const clips = gridfinityClipCount(shape);
        properties.push({ type: "toggle", id: "gridfinityClips", label: t("inspector.gridfinityClips"), value: clips > 0, disabled: clips === 0 && unnotched, onChange: (value) => onGridfinityClips(value ? DEFAULT_GRIDFINITY_CLIP_COUNT : 0) });
        if (clips > 0) properties.push({ id: "gridfinityClipCount", label: t("prop.gridfinityClipCount"), value: clips, min: 1, max: MAX_GRIDFINITY_CLIP_COUNT, step: 1, hint: t("gridfinity.clipCountHint"), onChange: (value) => onGridfinityClips(Math.round(clamp(value, 1, MAX_GRIDFINITY_CLIP_COUNT))) });
      }
      // The keys' clearance (#1061): only for the keys Add keys lays out next; the plate stays as it is.
      if (plan.swallowtail) properties.push({ id: "gridfinitySwallowtailClearance", label: t("prop.gridfinitySwallowtailClearance"), value: gridfinitySwallowtailClearance(shape), min: 0, max: MAX_GRIDFINITY_SWALLOWTAIL_CLEARANCE, step: 0.01, hint: t("gridfinity.swallowtailClearanceHint"), onChange: (value) => onUpdate({ gridfinitySwallowtailClearance: clamp(value, 0, MAX_GRIDFINITY_SWALLOWTAIL_CLEARANCE) }) });
    }
    if (plan.outline) {
      // A plate fitted into an outline (#1061): its box is free in mm and the outline stretches with it; switched off,
      // it is a plate of whole units in that box again, the rest padding.
      const limit = gridfinityOutlineLimit(shape);
      const removeOutline = () => {
        const patch = gridfinityOutlineRemovalPatch({ ...shape, depth });
        onUpdate({ ...patch, size: resizedShapeSize(patch.width, patch.depth) });
      };
      properties.push(
        { type: "toggle", id: "gridfinityOutline", label: t("prop.gridfinityOutline"), value: true, onChange: removeOutline },
        { id: "length", label: t("prop.length"), value: plan.size.depth, min: MIN_GRIDFINITY_TRAY_SIZE, max: limit, onChange: setDepth },
        { id: "width", label: t("prop.width"), value: plan.size.width, min: MIN_GRIDFINITY_TRAY_SIZE, max: limit, showHint: plan.cells.length === 0 || needsLargePlate, hint: [plan.cells.length > 0 ? t("gridfinity.outlineCells", { cells: plan.cells.length }) : t("gridfinity.outlineNoCells"), ...(needsLargePlate ? [t("gridfinity.outlineNeedsLargePlate", { size: lenText(gridfinityOutlineLimit({ ...shape, gridfinityLargePlate: false })) })] : [])].join(" "), onChange: setWidth },
      );
    } else if (plan.type === "tray") {
      // A tray (#837) has no grid: its size is free in mm, as a box's, as far as the printer's bed reaches (#1917).
      const trayMax = Math.max(gridfinityTrayMax(view.bed), plan.size.width, plan.size.depth);
      properties.push(
        { id: "length", label: t("prop.length"), value: plan.size.depth, min: MIN_GRIDFINITY_TRAY_SIZE, max: trayMax, onChange: setDepth },
        { id: "width", label: t("prop.width"), value: plan.size.width, min: MIN_GRIDFINITY_TRAY_SIZE, max: trayMax, hint: t("gridfinity.bedLimitHint", { size: lenText(gridfinityTrayMax(view.bed)) }), onChange: setWidth },
        { id: "height", label: t("prop.height"), value: plan.size.height, min: gridfinityTrayMinHeight({ ...shape, depth }), max: MAX_GRIDFINITY_TRAY_HEIGHT, onChange: setHeight },
      );
      // The stacking rim (Discussion #2399): the bin's lip and a hollow foot; switched open on all four sides, no side carries the lip.
      const rimFits = gridfinityTrayRimFits(shape);
      properties.push({ type: "toggle", id: "gridfinityTrayRim", label: t("prop.gridfinityTrayRim"), value: plan.rim, disabled: !rimFits, hint: t(rimFits ? "gridfinity.trayRimHint" : "gridfinity.trayRimOpenHint"), showHint: !rimFits, onChange: (value) => onUpdate({ gridfinityTrayRim: value }) });
      if (plan.lip && !plan.filled) properties.push(lipChamfer());
    } else if (!plan.strip) {
      // A padding strip's size comes from the split, so it has no fields for it. A bin takes as many units as the
      // printer's bed reaches (#1917); a bin already larger, from a drag, a file or the MCP, keeps its units in the field.
      const maxUnits = Math.max(gridfinityMaxUnits(shape, view.bed), plan.type === "bin" ? Math.max(plan.count.x, plan.count.z) : 0);
      const bedHint = plan.type === "bin" ? t("gridfinity.bedLimitHint", { size: lenText(gridfinityBedReach(view.bed)) }) : undefined;
      properties.push(
        { id: "gridfinityUnitsX", measures: ["width"], label: t("prop.gridfinityUnitsX"), value: plan.count.x, min: MIN_GRIDFINITY_UNITS, max: maxUnits, step: 1, hint: plan.halfGrid ? t("gridfinity.halfGridHint") : plan.largePlate ? t("gridfinity.largePlateHint") : undefined, onChange: (value) => apply({ x: Math.round(value) }) },
        { id: "gridfinityUnitsZ", measures: ["length"], label: t("prop.gridfinityUnitsZ"), value: plan.count.z, min: MIN_GRIDFINITY_UNITS, max: maxUnits, step: 1, hint: bedHint, onChange: (value) => apply({ z: Math.round(value) }) },
      );
    }
    if (plan.type === "baseplate" && !plan.outline && !plan.strip) {
      // The drawer it fills (#455): typing a drawer's inside size works out the units and the paddings of that axis.
      const drawer = gridfinityDrawerSize({ ...shape, depth });
      const drawerMax = gridfinityDrawerMax(shape);
      const fit = (axis: "x" | "z", value: number) => {
        const patch = gridfinityDrawerPatch({ ...shape, depth }, axis, value);
        onUpdate({ ...patch, size: resizedShapeSize(patch.width, patch.depth) });
      };
      // A whole unit of the drawer in the padding (Discussion #2663): a note under the row. More units than the plate takes: a
      // smaller drawer and a second plate, and Large plate once. Otherwise Fill the drawer.
      const drawerRoom = gridfinityDrawerRoom({ ...shape, depth });
      const overflows = (axis: "x" | "z") => (drawerRoom[axis]?.units ?? 0) > (drawerRoom[axis]?.takes ?? 0);
      const largePlateAxis = plan.largePlate ? undefined : (["x", "z"] as const).find(overflows);
      const roomNote = (axis: "x" | "z", size: number) => {
        const room = drawerRoom[axis];
        if (!room) return {};
        const [first, second, direction] = axis === "x" ? (["left", "right", "Across"] as const) : (["back", "front", "Deep"] as const);
        const key = `gridfinity.drawerRoom${overflows(axis) ? "" : "Fits"}${room.atLeast ? "AtLeast" : ""}${direction}` as const;
        const note = tPlural(room.units, key, key, { units: room.takes, [first]: room.first.toLocaleString(numberLocale()), [second]: room.second.toLocaleString(numberLocale()) });
        if (overflows(axis)) {
          // In mm in every workspace, as the row reads a typed "mm".
          const secondPlate = t("gridfinity.drawerRoomSecondPlate", { size: room.drawer.toLocaleString(numberLocale()), units: room.takes, plate: (room.drawer - GRIDFINITY_DRAWER_CLEARANCE).toLocaleString(numberLocale()) });
          return { note: [note, secondPlate, ...(axis === largePlateAxis ? [t("gridfinity.drawerRoomLargePlate")] : [])].join(" ") };
        }
        return {
          note,
          after: (disabled: boolean) => (
            <div className="gridfinity-padding-actions">
              <button type="button" className="property-subheading-action" disabled={disabled} onClick={() => fit(axis, size)}>
                {t("inspector.gridfinityFillDrawer")}
              </button>
            </div>
          ),
        };
      };
      properties.push(
        { id: "gridfinityDrawerWidth", label: t("prop.gridfinityDrawerWidth"), value: drawer.width, min: MIN_GRIDFINITY_DRAWER, max: drawerMax, step: 0.1, hint: t("gridfinity.drawerHint", { size: drawerMax.toLocaleString(numberLocale()) }), ...roomNote("x", drawer.width), onChange: (value) => fit("x", value) },
        { id: "gridfinityDrawerDepth", label: t("prop.gridfinityDrawerDepth"), value: drawer.depth, min: MIN_GRIDFINITY_DRAWER, max: drawerMax, step: 0.1, hint: t("gridfinity.outlineFitHint"), ...roomNote("z", drawer.depth), onChange: (value) => fit("z", value) },
      );
      // Padding (#455): a solid border on each side, so the plate fills a drawer that is not whole units; the units stay as they are.
      const walls = [
        { wall: "back", label: "prop.gridfinityPaddingBack" },
        { wall: "front", label: "prop.gridfinityPaddingFront" },
        { wall: "left", label: "prop.gridfinityPaddingLeft" },
        { wall: "right", label: "prop.gridfinityPaddingRight" },
      ] as const;
      const keepDrawer = view.gridfinityKeepDrawer === true;
      const puzzleSides = gridfinityPuzzleSides(shape);
      walls.forEach(({ wall, label }, k) => {
        const key = GRIDFINITY_PADDING_KEYS[wall];
        // With Keep the drawer size a side goes only as far as the opposite one can give or take, and not at all next to a puzzle side: the field's steps and slider stop there (Antigravity, PR #2445).
        const other = ({ back: "front", front: "back", left: "right", right: "left" } as const)[wall];
        const total = Math.round((plan.padding[wall] + plan.padding[other]) * 100) / 100;
        const reach = !keepDrawer ? { min: 0, max: MAX_GRIDFINITY_PADDING } : puzzleSides[wall] || puzzleSides[other] ? { min: plan.padding[wall], max: plan.padding[wall] } : { min: Math.max(0, Math.round((total - MAX_GRIDFINITY_PADDING) * 100) / 100), max: Math.min(MAX_GRIDFINITY_PADDING, total) };
        const update = (value: number) => {
          const patch = keepDrawer ? gridfinityPaddingKeepDrawerPatch({ ...shape, depth }, wall, value) : gridfinityPaddingPatch({ ...shape, depth }, { [wall]: value });
          if (patch) onUpdate({ ...patch, size: resizedShapeSize(patch.width, patch.depth) });
        };
        properties.push({ id: key, label: t(label), value: plan.padding[wall], min: reach.min, max: reach.max, step: 0.1, hint: k === 0 ? t("gridfinity.paddingHint") : undefined, onChange: update });
      });
      if (view.setGridfinityKeepDrawer) {
        const listed = shape.gridfinityPuzzle === true && Boolean(shape.gridfinityPuzzleSides?.length);
        properties.push({ type: "toggle", id: "gridfinityKeepDrawer", label: t("prop.gridfinityKeepDrawer"), value: keepDrawer, hint: [t("gridfinity.keepDrawerHint"), ...(listed ? [t("gridfinity.keepDrawerPuzzleHint")] : [])].join(" "), onChange: view.setGridfinityKeepDrawer });
      }
      // Half cells (Discussion #2078): a row of 21 mm cells in each padding of 21 mm or more; the plate's box stays as it is.
      const on = shape.gridfinityHalfCells === true;
      const hint = on ? (plan.halfCells.length > 0 ? [t("gridfinity.halfCellsCount", { count: plan.halfCells.length }), t("gridfinity.halfCellsHint")] : [t("gridfinity.halfCellsNone")]) : [t("gridfinity.halfCellsHint")];
      properties.push({ type: "toggle", id: "gridfinityHalfCells", label: t("prop.gridfinityHalfCells"), value: on, showHint: on && plan.halfCells.length === 0, hint: hint.join(" "), onChange: (value) => onUpdate({ gridfinityHalfCells: value }) });
      // The outer corners (#856): rounded less, down to square, for a drawer's square corners; the sockets keep theirs.
      properties.push({ id: "gridfinityCornerRadius", label: t("prop.gridfinityCornerRadius"), value: gridfinityCornerRadius({ ...shape, depth }), min: 0, max: GRIDFINITY_BASEPLATE_RADIUS, step: 0.1, hint: t("gridfinity.cornerRadiusHint"), onChange: (value) => onUpdate({ gridfinityCornerRadius: clamp(value, 0, GRIDFINITY_BASEPLATE_RADIUS) }) });
    }
    if (plan.type === "bin") {
      // Label shelves set on a bin under 3 units are not built and their rows are gone (#455): a note under Units high says so
      // where they come back at 3 units.
      const atThree = plan.count.y < MIN_GRIDFINITY_LABEL_HEIGHT_UNITS ? { ...shape, ...gridfinityShapePatch({ ...shape, depth }, { y: MIN_GRIDFINITY_LABEL_HEIGHT_UNITS }) } : null;
      const shelvesTooLow = atThree !== null && gridfinityLabelFits(atThree) && gridfinityLabelShelvesSet(atThree);
      // Wall labels (Discussion #2509) go with the shelves under 3 units, as their rows do.
      const wallsTooLow = atThree !== null && gridfinityLabelOutsidePieces(atThree) !== null;
      // A wall's wedge keeps its room in the box meanwhile, which the note says too.
      const wedgeKept = atThree !== null && Object.values(gridfinityLabelWedgeReach(shape)).some((reach) => reach > 0);
      const tooLow = wallsTooLow ? t("gridfinity.labelOutsideHeightHint") : shelvesTooLow ? t("gridfinity.labelHeightHint") : undefined;
      const unitsHint = wedgeKept ? [...(tooLow ? [tooLow] : []), t("gridfinity.labelWedgeHeightHint")].join(" ") : tooLow;
      // Lip stoppers switched on where every unit line is left out build no stop: a note under the switch says so, as Half cells' does.
      const noStoppers = shape.gridfinityLipStoppers === true && plan.lip && !plan.filled && plan.cells.length >= 2 && gridfinityLipStoppers({ ...shape, depth }) === null;
      properties.push(
        { id: "gridfinityUnitsY", measures: ["height"], label: t("prop.gridfinityUnitsY"), value: plan.count.y, min: MIN_GRIDFINITY_UNITS, max: MAX_GRIDFINITY_HEIGHT_UNITS, step: 1, hint: unitsHint, showHint: true, onChange: (value) => apply({ y: Math.round(value) }) },
        { type: "toggle", id: "gridfinityLip", label: t("prop.gridfinityLip"), value: plan.lip, onChange: (value) => apply({ lip: value }) },
        // A stop on the lip at every unit line (Discussion #2724), on a bin's lip only: a tray of its size would not seat on a rim
        // with them. A bin of one cell has no unit line, so no row; its setting is kept.
        ...(plan.lip && !plan.filled ? [lipChamfer(), ...(plan.cells.length >= 2 ? [{ type: "toggle" as const, id: "gridfinityLipStoppers", label: t("prop.gridfinityLipStoppers"), value: shape.gridfinityLipStoppers === true, hint: noStoppers ? t("gridfinity.lipStoppersNone") : t("gridfinity.lipStoppersHint"), showHint: noStoppers, onChange: (value: boolean) => onUpdate({ gridfinityLipStoppers: value }) }] : [])] : []),
        { type: "toggle", id: "gridfinityMagnets", label: t("prop.gridfinityMagnets"), value: plan.magnets, onChange: (value) => onUpdate({ gridfinityMagnets: value }) },
      );
      // The outer corners above the feet (#856), down to square; no row where open sides leave every corner square.
      if (gridfinityBinCornerFits({ ...shape, depth })) {
        properties.push({ id: "gridfinityBinCornerRadius", label: t("prop.gridfinityCornerRadius"), value: gridfinityBinCornerRadius({ ...shape, depth }), min: 0, max: GRIDFINITY_BIN_RADIUS, step: 0.1, hint: t("gridfinity.binCornerRadiusHint"), onChange: (value) => onUpdate({ gridfinityBinCornerRadius: clamp(value, 0, GRIDFINITY_BIN_RADIUS) }) });
      }
      // Overhang: the body above the feet reaching out beyond the grid on a side, over a baseplate's padding to the
      // drawer's wall. The box grows on that side and the bin moves by half of it, so its feet stay where they are.
      const overhang = plan.overhang;
      const overhangSides = [
        { wall: "back", label: "prop.gridfinityOverhangBack" },
        { wall: "front", label: "prop.gridfinityOverhangFront" },
        { wall: "left", label: "prop.gridfinityOverhangLeft" },
        { wall: "right", label: "prop.gridfinityOverhangRight" },
      ] as const;
      overhangSides.forEach(({ wall, label }, k) => {
        const update = (value: number) => {
          const patch = gridfinityOverhangPatch({ ...shape, depth }, { [wall]: value });
          const move = shapeLocalOffset(shape, patch.shift.x, patch.shift.z);
          onUpdate({ ...patch.fields, width: patch.width, depth: patch.depth, size: resizedShapeSize(patch.width, patch.depth), x: shape.x + move.x, z: shape.z + move.z });
        };
        // A partial opening is cut in the bin's own wall only: on a side with a solid overhang (ring) it stays closed.
        const closedOpening = overhang?.mode === "ring" && plan.notches.some((notch) => overhang.growth[notch.side] > 0);
        const hint = k === 0 ? [t("gridfinity.overhangHint"), ...(overhang ? [t("gridfinity.overhangOptionsHint"), ...(plan.lip ? [t("gridfinity.overhangLipOnGridHint")] : [])] : []), ...(closedOpening ? [t("gridfinity.overhangOpeningHint")] : [])].join(" ") : undefined;
        properties.push({ id: GRIDFINITY_OVERHANG_KEYS[wall], label: t(label), value: overhang?.sides[wall] ?? 0, min: 0, max: MAX_GRIDFINITY_PADDING, step: 0.1, hint, showHint: k === 0 && closedOpening, onChange: update });
      });
      if (overhang) {
        const fields = { ...shape, depth };
        const maxChamfer = gridfinityOverhangChamferMax(fields);
        const steep = gridfinityOverhangSupportSides(fields);
        const sideName = { back: t("gridfinity.sideBack"), front: t("gridfinity.sideFront"), left: t("gridfinity.sideLeft"), right: t("gridfinity.sideRight") };
        const chamferHint = [t("gridfinity.overhangChamferHint"), ...(steep.length > 0 ? [t("gridfinity.overhangSupportsHint", { sides: steep.map((wall) => sideName[wall]).join(", ") })] : [])].join(" ");
        properties.push(
          { id: "gridfinityOverhangChamfer", label: t("prop.gridfinityOverhangChamfer"), value: gridfinityOverhangChamfer(fields), min: 0, max: maxChamfer, step: 0.1, hint: chamferHint, showHint: steep.length > 0, onChange: (value) => onUpdate({ gridfinityOverhangChamfer: clamp(value, 0, maxChamfer) }) },
          { type: "toggle", id: "gridfinityOverhangSolid", label: t("prop.gridfinityOverhangSolid"), value: shape.gridfinityOverhangSolid === true, disabled: plan.lip && shape.gridfinityOverhangLipOnGrid === true, onChange: (value) => onUpdate({ gridfinityOverhangSolid: value }) },
        );
        // Only a bin with a lip has one to keep on the grid.
        if (plan.lip) properties.push({ type: "toggle", id: "gridfinityOverhangLipOnGrid", label: t("prop.gridfinityOverhangLipOnGrid"), value: shape.gridfinityOverhangLipOnGrid === true, onChange: (value) => onUpdate({ gridfinityOverhangLipOnGrid: value }) });
      }
    }
    const fields = { ...shape, depth };
    // A wall label's wedge grows a bin's box on its side (Discussion #2509), so a change to it or to its side's open switch
    // moves the bin by half of it, as an overhang does.
    const wedgePatch = (change: Parameters<typeof gridfinityLabelWedgePatch>[1]) => {
      if (plan.type !== "bin") return onUpdate(change);
      const patch = gridfinityLabelWedgePatch(fields, change);
      // A change that leaves every wedge's reach as it was, such as another side's switch, moves nothing.
      if (patch.width === fields.width && patch.depth === fields.depth) return onUpdate(patch.fields);
      const move = shapeLocalOffset(shape, patch.shift.x, patch.shift.z);
      onUpdate({ ...patch.fields, width: patch.width, depth: patch.depth, size: resizedShapeSize(patch.width, patch.depth), x: shape.x + move.x, z: shape.z + move.z });
    };
    if (gridfinityWallFits(fields)) {
      // Wall thickness (#455): from 0.8 mm up to where the walls meet, where the bin is solid.
      const maxWall = gridfinityWallMaxThickness(fields);
      properties.push({ id: "gridfinityWallThickness", label: t("prop.gridfinityWallThickness"), value: gridfinityWallThickness(fields), min: MIN_GRIDFINITY_WALL_THICKNESS, max: maxWall, step: 0.05, hint: t("gridfinity.wallThicknessHint"), onChange: (value) => onUpdate({ gridfinityWallThickness: clamp(value, MIN_GRIDFINITY_WALL_THICKNESS, maxWall) }) });
    }
    if (gridfinityFloorFits(fields) && !gridfinityWallSolid(fields)) {
      // The floor (#455): raised, it leaves a bin blank to cut shapes into; it decides what room the shelves and scoops have.
      // With the lip it goes on to the lip's top, which fills the lip (#1126); between that and the highest floor a stacked
      // bin clears, the row takes no value: going up it fills the lip, going down it stops where a bin still stacks.
      const maxFloor = gridfinityFloorFullHeight(fields);
      const minFloor = gridfinityFloorMinHeight(fields);
      const stackFloor = gridfinityFloorMaxHeight(fields);
      const hint = plan.lip ? t("gridfinity.floorHeightLipHint", { height: lenText(stackFloor, 2) }) : t("gridfinity.floorHeightHint");
      properties.push({ id: "gridfinityFloorHeight", label: t("prop.gridfinityFloorHeight"), value: gridfinityFloorHeight(fields), min: minFloor, max: maxFloor, step: 0.05, hint, gap: { from: stackFloor, to: maxFloor }, onChange: (value) => onUpdate({ gridfinityFloorHeight: clamp(value, minFloor, maxFloor) }) });
    }
    const { switched } = plan;
    const openFits = gridfinityOpenFits(fields);
    // A bin's side switched open where it cannot open, from an older design or the MCP, still keeps its wall's label off
    // (Discussion #2509): its switch stays to be turned off.
    const staleSwitch = plan.type === "bin" && Object.values(GRIDFINITY_OPEN_WALL_KEYS).some((key) => shape[key] === true);
    if (openFits || staleSwitch) {
      // Open sides (#682): a switch for each side, drawn as a cross seen from above; a side switched open has no shelf or scoop (#455).
      // In the order they are seen, the back on top and the front at the bottom, so Tab goes through them in that order.
      const walls = [
        { wall: "back", label: "prop.gridfinityOpenBack" },
        { wall: "left", label: "prop.gridfinityOpenLeft" },
        { wall: "right", label: "prop.gridfinityOpenRight" },
        { wall: "front", label: "prop.gridfinityOpenFront" },
      ] as const;
      walls.forEach(({ wall, label }) => {
        const key = GRIDFINITY_OPEN_WALL_KEYS[wall];
        if (!openFits && shape[key] !== true) return;
        properties.push({ type: "toggle", id: key, label: t(label), value: shape[key] === true, layout: "sides", area: wall, onChange: (value) => wedgePatch({ [key]: value }) });
      });
      // How far each side switched open is opened (#455): its depth from the lip's top, its width, and where along the side it sits.
      // The rows of each side keep the panel's order, as the padding, shelf and scoop rows do.
      (["back", "front", "left", "right"] as const).filter((wall) => gridfinityOpeningFits(fields, wall)).forEach((wall, k) => {
        const keys = GRIDFINITY_OPENING_KEYS[wall];
        const opening = gridfinityOpening(fields, wall);
        const limits = gridfinityOpeningLimits(fields, wall);
        const update = (changes: Parameters<typeof gridfinityOpeningPatch>[2]) => onUpdate(gridfinityOpeningPatch(fields, wall, changes));
        const places = GRIDFINITY_LABEL_ALIGN_OPTIONS[wall === "back" || wall === "front" ? "across" : "deep"];
        properties.push(
          { id: keys.depth, label: t(keys.depthLabel), value: opening.depth, min: limits.depth.min, max: limits.depth.max, step: 0.5, hint: k === 0 ? t("gridfinity.openingHint") : undefined, onChange: (value) => update({ depth: clamp(value, limits.depth.min, limits.depth.max) }) },
          { id: keys.width, label: t(keys.widthLabel), value: opening.width, min: limits.width.min, max: limits.width.max, step: 0.5, onChange: (value) => update({ width: clamp(value, limits.width.min, limits.width.max) }) },
          { type: "select", id: keys.position, label: t(keys.positionLabel), value: opening.align, options: places.map((option) => ({ value: option.value, label: t(option.label) })), onChange: (value) => update({ align: places.find((option) => option.value === value)?.value ?? "middle" }) },
        );
        if (opening.align !== "middle" && limits.distance > 0) {
          properties.push({ id: keys.distance, label: t(keys.distanceLabel), value: opening.distance, min: 0, max: limits.distance, step: 0.5, onChange: (value) => update({ distance: clamp(value, 0, limits.distance) }) });
        }
      });
      // The notches' corners seen from outside the wall, one setting for every side opened partly, as the shelves share theirs.
      if (plan.notches.length > 0) {
        properties.push(
          {
            type: "select",
            id: "gridfinityOpeningCorner",
            label: t("prop.gridfinityOpeningCorner"),
            value: shape.gridfinityOpeningCorner ?? DEFAULT_GRIDFINITY_LABEL_CORNER,
            options: [{ value: "round", label: t("gridfinity.labelRound") }, { value: "chamfer", label: t("gridfinity.labelChamfer") }],
            onChange: (value) => onUpdate({ gridfinityOpeningCorner: value === "chamfer" ? "chamfer" : "round" }),
          },
          { id: "gridfinityOpeningCornerSize", label: t("prop.gridfinityOpeningCornerSize"), value: gridfinityOpeningCornerSize(fields), min: 0, max: gridfinityOpeningMaxCornerSize(fields), step: 0.5, hint: t("gridfinity.openingCornerHint"), onChange: (value) => onUpdate({ gridfinityOpeningCornerSize: value }) },
        );
      }
    }
    const compartments = gridfinityCompartments(fields);
    // Wall labels (Discussion #2509) do not need the room inside that label shelves do.
    const shelvesFit = gridfinityLabelFits(fields);
    if (shelvesFit || plan.type === "bin") {
      // Label shelves (#455): each wall's switch with its own width, length and position under it, then the corners they share.
      // A bin with dividers has a label in each compartment instead (#554), set in the compartments card; the corners stay here.
      const walls = [
        { wall: "back", label: "prop.gridfinityLabelBack", outside: "prop.gridfinityLabelOutsideBack" },
        { wall: "front", label: "prop.gridfinityLabelFront", outside: "prop.gridfinityLabelOutsideFront" },
        { wall: "left", label: "prop.gridfinityLabelLeft", outside: "prop.gridfinityLabelOutsideLeft" },
        { wall: "right", label: "prop.gridfinityLabelRight", outside: "prop.gridfinityLabelOutsideRight" },
      ] as const;
      const swapLabels = gridfinitySwapLabels(fields);
      walls.forEach(({ wall, label }) => {
        if (!shelvesFit || compartments || switched[wall]) return;
        const keys = GRIDFINITY_LABEL_WALL_KEYS[wall];
        const { on } = keys;
        properties.push({ type: "toggle", id: on, label: t(label), value: shape[on] === true, onChange: (value) => onUpdate({ [on]: value }) });
        if (shape[on] !== true) return;
        const maxWidth = gridfinityLabelMaxWidth(fields, wall);
        const limits = gridfinityLabelLimits(fields, wall);
        // What the geometry builds: 0 for wall to wall, else at least the shortest shelf. A typed length is kept within the wall,
        // a typed width within the bin across it.
        const length = gridfinityLabelLength(fields, wall);
        properties.push(
          { id: keys.width, label: t("prop.gridfinityLabelWidth"), value: gridfinityLabelWidth(fields, wall), min: MIN_GRIDFINITY_LABEL_WIDTH, max: Math.max(MIN_GRIDFINITY_LABEL_WIDTH, maxWidth), step: 0.5, onChange: (value) => onUpdate({ [keys.width]: clamp(value, MIN_GRIDFINITY_LABEL_WIDTH, limits.across) }) },
          { id: keys.length, label: t("prop.gridfinityLabelLength"), value: Math.min(length, limits.length), min: 0, max: limits.length, step: 1, hint: t("gridfinity.labelLengthHint"), onChange: (value) => onUpdate({ [keys.length]: clamp(value, 0, limits.length) }) },
        );
        if (limits.offset > 0) {
          properties.push({ id: keys.offset, label: t("prop.gridfinityLabelOffset"), value: clamp(shape[keys.offset] ?? 0, -limits.offset, limits.offset), min: -limits.offset, max: limits.offset, step: 1, onChange: (value) => onUpdate({ [keys.offset]: value }) });
        }
        // The letters raised on the shelf (#1308).
        properties.push(gridfinityLabelTextProperty(fields, wall, shape[GRIDFINITY_LABEL_TEXT_KEYS[wall]], (text) => onUpdate({ [GRIDFINITY_LABEL_TEXT_KEYS[wall]]: text }), swapLabels));
      });
      if (shelvesFit && gridfinityLabelShelvesSet(fields)) {
        // Square stands for a corner size of 0 (Discussion #2509): the size is offered for round and chamfered corners only, from
        // 0.5 mm or a smaller one already set, and there are no corner rows where the bin leaves them no room.
        const maxCorner = gridfinityLabelMaxCornerSize(plan);
        const cornerSize = gridfinityLabelCornerSize(fields);
        if (maxCorner > 0) {
          properties.push({
            type: "select",
            id: "gridfinityLabelCorner",
            label: t("prop.gridfinityLabelCorner"),
            value: cornerSize === 0 ? "square" : shape.gridfinityLabelCorner ?? DEFAULT_GRIDFINITY_LABEL_CORNER,
            options: [{ value: "square", label: t("gridfinity.labelSquare") }, { value: "round", label: t("gridfinity.labelRound") }, { value: "chamfer", label: t("gridfinity.labelChamfer") }],
            onChange: (value) => onUpdate(value === "square" ? { gridfinityLabelCornerSize: 0 } : { gridfinityLabelCorner: value === "chamfer" ? "chamfer" : "round", ...(cornerSize === 0 ? { gridfinityLabelCornerSize: DEFAULT_GRIDFINITY_LABEL_CORNER_SIZE } : {}) }),
          });
          if (cornerSize > 0) {
            properties.push({ id: "gridfinityLabelCornerSize", label: t("prop.gridfinityLabelCornerSize"), value: cornerSize, min: Math.min(MIN_GRIDFINITY_LABEL_CORNER_SIZE, cornerSize, maxCorner), max: maxCorner, step: 0.5, onChange: (value) => onUpdate({ gridfinityLabelCornerSize: value }) });
          }
        }
        properties.push(
          // Swappable labels (Discussion #2509): a slot in every shelf with room, for a label printed apart.
          { type: "toggle", id: "gridfinityLabelSwap", label: t("prop.gridfinityLabelSwap"), value: shape.gridfinityLabelSwap === true, hint: shape.gridfinityLabelSwap === true && swapLabels.every(({ shelf }) => gridfinityLabelOutsideSlot(shelf)) ? t("gridfinity.labelSwapNoneHint") : undefined, showHint: true, onChange: (value) => onUpdate({ gridfinityLabelSwap: value }) },
        );
      }
      // Wall labels (Discussion #2509), in the shelves' order: each wall's choice of none, a pocket in the wall or a wedge
      // outside it, with a note where it is set but not built, then the wedge's pull and the wall's text, which goes on the
      // label. A label set on a side since switched open or given an overhang keeps its row, to say so and to be taken off.
      const outsideStates = gridfinityLabelOutsideStates(fields, plan);
      const reach = gridfinityLabelWedgeReach(fields);
      walls.forEach(({ wall, outside }) => {
        const state = outsideStates[wall];
        if (state === "unfit") return;
        const key = GRIDFINITY_LABEL_OUTSIDE_KEYS[wall];
        const value = normalizeGridfinityLabelOutside(shape[key]);
        const choices = gridfinityLabelOutsideChoices(fields, plan, wall);
        const offered = (["wall", "wedge"] as const).filter((choice) => choices.includes(choice) || choice === value);
        // A wedge too low or without room keeps its room in the box all the same, which its note says too.
        const note = state === "low" && plan.lip ? "gridfinity.labelWedgeChamferHint" : LABEL_OUTSIDE_STATE_HINTS[state];
        const kept = value === "wedge" && (state === "low" || state === "noRoom");
        const hint = note ? [t(note), ...(kept ? [t("gridfinity.labelWedgeKeptHint")] : [])].join(" ") : value === "wedge" ? t("gridfinity.labelWedgeReachHint", { reach: lenText(reach[wall], 2) }) : undefined;
        properties.push({
          type: "select",
          id: key,
          label: t(outside),
          value: value ?? "none",
          options: [{ value: "none", label: t("gridfinity.labelOutsideNone") }, ...offered.map((choice) => ({ value: choice, label: t(choice === "wall" ? "gridfinity.labelOutsideWall" : "gridfinity.labelOutsideWedge") }))],
          hint,
          showHint: hint !== undefined,
          // A pocket or a wedge chosen turns the side's open switch off: a side switched open takes no wall label.
          onChange: (next) => {
            const chosen = normalizeGridfinityLabelOutside(next);
            const open = GRIDFINITY_OPEN_WALL_KEYS[wall];
            wedgePatch({ [key]: chosen, ...(chosen && shape[open] === true ? { [open]: false } : {}) });
          },
        });
        if (state !== "built") return;
        if (value === "wedge") {
          const pull = GRIDFINITY_LABEL_WEDGE_PULL_KEYS[wall];
          // Nothing between none and the lowest pull: stepping and dragging jump across, and a height typed inside it is the lowest.
          properties.push({ id: pull, label: t("prop.gridfinityLabelWedgePull"), value: normalizeGridfinityLabelWedgePull(shape[pull]), min: 0, max: MAX_GRIDFINITY_LABEL_WEDGE_PULL, step: 0.1, gap: { from: 0, to: MIN_GRIDFINITY_LABEL_WEDGE_PULL, typedUp: true }, hint: t("gridfinity.labelWedgePullHint"), onChange: (value) => onUpdate({ [pull]: normalizeGridfinityLabelWedgePull(value) || undefined }) });
        }
        // A shelf on the same wall has a row for the same text: the outside one needs an id of its own.
        properties.push({ ...gridfinityLabelTextProperty(fields, { outside: wall }, shape[GRIDFINITY_LABEL_TEXT_KEYS[wall]], (text) => onUpdate({ [GRIDFINITY_LABEL_TEXT_KEYS[wall]]: text }), swapLabels), id: `${GRIDFINITY_LABEL_TEXT_KEYS[wall]}Outside` });
      });
      // One angle for all the bin's wedges, once a wall has one.
      if (walls.some(({ wall }) => outsideStates[wall] !== "unfit" && reach[wall] > 0)) {
        properties.push({ id: "gridfinityLabelWedgeAngle", label: t("prop.gridfinityLabelWedgeAngle"), value: normalizeGridfinityLabelWedgeAngle(shape.gridfinityLabelWedgeAngle), min: MIN_GRIDFINITY_LABEL_WEDGE_ANGLE, max: MAX_GRIDFINITY_LABEL_WEDGE_ANGLE, step: GRIDFINITY_LABEL_WEDGE_ANGLE_STEP, hint: t("gridfinity.labelWedgeAngleHint"), onChange: (angle) => wedgePatch({ gridfinityLabelWedgeAngle: normalizeGridfinityLabelWedgeAngle(angle) }) });
      }
      // One font for the letters on every shelf of the bin (#1308), once a shelf that is built has a text: the text's own list.
      // Swappable labels carry their shelf's letters (Discussion #2509), set here all the same.
      const shelfLetters = gridfinityLabelTextPlaces(fields);
      const labelLetters = swapLabels.filter((label) => label.text).map((label) => ({ text: label.text, height: label.room.height }));
      const lettered = [...shelfLetters, ...labelLetters];
      if (lettered.length > 0) {
        properties.push({ ...textFontProperty({ ...shape, font: gridfinityLabelFont(fields), text: lettered[0].text }, (patch) => onUpdate({ gridfinityLabelFont: patch.font })), id: "gridfinityLabelFont" });
        // The letters in a colour of their own, for a 3MF (#1308); picking the bin's own colour clears it. Letters that all
        // went to swappable labels show against the plate unless a colour is set for them, which may be the bin's own
        // (Discussion #2509).
        const onLabelsOnly = labelLetters.length > 0 && shelfLetters.length === 0;
        const letterColor = onLabelsOnly ? normalizeHexColor(shape.gridfinityLabelColor) : gridfinityLabelColor(shape);
        properties.push({
          type: "color",
          id: "gridfinityLabelColor",
          label: t("prop.gridfinityLabelColor"),
          value: onLabelsOnly ? gridfinitySwapLabelLetterColor(shape) : letterColor ?? shape.color,
          hint: letterColor ? undefined : t(onLabelsOnly ? "gridfinity.labelColorContrastHint" : labelLetters.length ? "gridfinity.labelColorMixedHint" : "gridfinity.labelColorSameHint"),
          onChange: (color) => onUpdate({ gridfinityLabelColor: onLabelsOnly ? normalizeHexColor(color) : gridfinityLabelColor({ ...shape, gridfinityLabelColor: color }) }),
          onReset: letterColor ? () => onUpdate({ gridfinityLabelColor: undefined }) : undefined,
        });
        // One capital height for every shelf (#1308), so labels of different lengths match; 0 lets each shelf fill its room.
        const maxLetterSize = Math.max(MIN_GRIDFINITY_LABEL_TEXT_SIZE, ...lettered.map((place) => place.height));
        properties.push({ id: "gridfinityLabelTextSize", label: t("gridfinity.labelTextSize"), value: shape.gridfinityLabelTextSize ?? 0, min: 0, max: maxLetterSize, step: 0.5, hint: t("gridfinity.labelTextSizeHint"), onChange: (value) => onUpdate({ gridfinityLabelTextSize: value > 0 ? Math.max(value, MIN_GRIDFINITY_LABEL_TEXT_SIZE) : undefined }) });
      }
    }
    if (gridfinityScoopFits(fields)) {
      // Finger scoops (#455): a switch for each wall, then the radius they share.
      const walls = [
        { wall: "back", label: "prop.gridfinityScoopBack" },
        { wall: "front", label: "prop.gridfinityScoopFront" },
        { wall: "left", label: "prop.gridfinityScoopLeft" },
        { wall: "right", label: "prop.gridfinityScoopRight" },
      ] as const;
      walls.forEach(({ wall, label }) => {
        if (switched[wall]) return;
        const key = GRIDFINITY_SCOOP_WALL_KEYS[wall];
        properties.push({ type: "toggle", id: key, label: t(label), value: shape[key] === true, onChange: (value) => onUpdate({ [key]: value }) });
      });
      if (walls.some(({ wall }) => shape[GRIDFINITY_SCOOP_WALL_KEYS[wall]] === true && !switched[wall])) {
        const max = Math.max(MIN_GRIDFINITY_SCOOP_RADIUS, gridfinityScoopMaxRadius(fields));
        properties.push({ id: "gridfinityScoopRadius", label: t("prop.gridfinityScoopRadius"), value: gridfinityScoopRadius(fields), min: MIN_GRIDFINITY_SCOOP_RADIUS, max, step: 0.5, hint: gridfinityScoopsLeftOut(fields) ? t("gridfinity.scoopsLeftOutHint") : undefined, showHint: true, onChange: (value) => onUpdate({ gridfinityScoopRadius: clamp(value, MIN_GRIDFINITY_SCOOP_RADIUS, max) }) });
      }
    }
    // A bin's size, walls, floor and scoops stay on top; the rest is folded away in groups below (Discussion #2509).
    return plan.type === "bin" ? gridfinityBinSections(properties) : properties;
  }

  if (shape.kind === "hinge") {
    const plan = hingePlan({ ...shape, depth });
    const maxLeaf = hingeMaxLeafThickness(plan.height, plan.pinRadius * 2, plan.clearance, plan.style, plan.raised);
    return [
      { id: "width", label: t("prop.hingeLength"), value: width, min: MIN_HINGE_WIDTH, max: 300, onChange: setWidth },
      { id: "length", label: t("prop.hingeOpenWidth"), value: depth, min: minimumHingeDepth(plan.height, plan.leaf, plan.clearance, plan.lift), max: 300, onChange: setDepth },
      { id: "height", label: t("prop.hingeKnuckleDiameter"), value: shape.height, min: 2, max: 60, onChange: setHeight },
      {
        type: "select",
        id: "hingeStyle",
        label: t("prop.hingeStyle"),
        value: plan.style,
        options: [{ value: "pin", label: t("hinge.stylePin") }, { value: "pinless", label: t("prop.hingePinless") }, { value: "cone", label: t("hinge.styleCone") }, { value: "liftOff", label: t("hinge.styleLiftOff") }, { value: "snap", label: t("hinge.styleSnap") }],
        hint: plan.style === "cone" ? t("hinge.styleConeHint") : plan.style === "liftOff" ? t("hinge.styleLiftOffHint") : plan.style === "snap" ? t("hinge.styleSnapHint") : undefined,
        // The old "without pin" switch is part of this choice now (#907).
        onChange: (value) => onUpdate({ hingeStyle: value === "cone" || value === "pinless" || value === "liftOff" || value === "snap" ? value : undefined, hingePinless: undefined }),
      },
      // The snap hinge: how much narrower the clips' opening is than the pin, and what that makes it (#1520).
      ...(plan.style === "snap" ? [{
        id: "hingeSnapGrip",
        label: t("prop.hingeSnapGrip"),
        value: plan.snapGrip,
        min: MIN_HINGE_SNAP_GRIP,
        max: MAX_HINGE_SNAP_GRIP,
        step: 0.05,
        hint: t("prop.hingeSnapGripHint", { opening: lenText(2 * plan.snapHalf, 2), pin: lenText(2 * plan.pinRadius, 2) }),
        onChange: (value: number) => onUpdate({ hingeSnapGrip: normalizeHingeSnapGrip(value) }),
      }] : []),
      // As on the lid's hinge (#2405): bores with a point on top, and a piece of filament held tight in A's knuckles.
      ...(plan.style === "cone" || plan.style === "snap" ? [] : [{
        type: "toggle" as const,
        id: "hingeTeardrop",
        label: t("prop.hingeTeardrop"),
        value: shape.hingeTeardrop === true,
        onChange: (value: boolean) => onUpdate({ hingeTeardrop: value ? true : undefined }),
      }]),
      ...(plan.style === "pinless" ? [{
        type: "toggle" as const,
        id: "hingePinTight",
        label: t("prop.hingePinTight"),
        value: shape.hingePinTight === true,
        hint: t("prop.hingePinTightHint", { grip: lenText(filamentPinGrip(plan.clearance), 2), clearance: lenText(plan.clearance, 2) }),
        onChange: (value: boolean) => onUpdate({ hingePinTight: value ? true : undefined }),
      }] : []),
      ...(plan.style === "cone" ? [{
        id: "hingeConeSize",
        label: t("prop.hingeConeSize"),
        value: plan.coneRadius * 2,
        min: 0.6,
        max: Math.max(0.6, hingeLargestConeSize(plan.knuckleLength, plan.height, plan.clearance)),
        step: 0.1,
        hint: t("prop.hingeConeSizeHint"),
        onChange: (value: number) => onUpdate({ hingeConeSize: value }),
      }] : []),
      // A lift-off hinge always has two knuckles.
      ...(plan.style === "liftOff" ? [] : [{
        id: "hingeKnuckles",
        label: t("prop.hingeKnuckles"),
        value: plan.knuckles,
        min: MIN_HINGE_KNUCKLES,
        max: Math.max(MAX_HINGE_KNUCKLES, plan.knuckles),
        step: 2,
        // Typing a count takes the width away: the two ways of saying how many do not mix (#907).
        onChange: (value: number) => onUpdate({ hingeKnuckles: normalizeHingeKnuckles(value, width, plan.clearance), hingeKnuckleWidth: undefined }),
      },
      {
        id: "hingeKnuckleWidth",
        label: t("prop.hingeKnuckleWidth"),
        value: shape.hingeKnuckleWidth ?? 0,
        min: 0,
        max: 100,
        step: 0.5,
        hint: t("prop.hingeKnuckleWidthHint"),
        onChange: (value: number) => onUpdate({ hingeKnuckleWidth: normalizeHingeKnuckleWidth(value) }),
      }]),
      // The cone hinge has no pin: its cones take the pin's place.
      ...(plan.style === "cone" ? [] : [{
        id: "hingePinDiameter",
        label: t("prop.hingePinDiameter"),
        value: plan.pinRadius * 2,
        min: MIN_HINGE_PIN_DIAMETER,
        max: hingeMaxPinDiameter(plan.height, plan.clearance),
        step: 0.1,
        onChange: (value: number) => {
          const pin = normalizeHingePinDiameter(value, plan.height, plan.clearance);
          onUpdate({ hingePinDiameter: pin, hingeLeafThickness: normalizeHingeLeafThickness(plan.leaf, plan.height, pin, plan.clearance, plan.style) });
        },
      }]),
      {
        id: "hingeLeafThickness",
        label: t("prop.hingeLeafThickness"),
        value: plan.leaf,
        min: Math.min(MIN_HINGE_LEAF_THICKNESS, maxLeaf),
        max: maxLeaf,
        step: 0.1,
        onChange: (value) => onUpdate({ hingeLeafThickness: normalizeHingeLeafThickness(value, plan.height, plan.pinRadius * 2, plan.clearance, plan.style) }),
      },
      {
        type: "select",
        id: "hingeLeafStyle",
        label: t("prop.hingeLeafStyle"),
        value: plan.fingers ? "fingers" : plan.raised ? "raised" : "plate",
        options: [{ value: "plate", label: t("hinge.leafPlate") }, { value: "fingers", label: t("hinge.leafFingers") }, { value: "raised", label: t("hinge.leafRaised") }],
        hint: plan.fingers ? t("hinge.leafFingersHint") : plan.raised ? t("hinge.leafRaisedHint") : undefined,
        onChange: (value) => onUpdate({ hingeLeafStyle: value === "fingers" || value === "raised" ? value : undefined }),
      },
      {
        id: "hingeCornerRadius",
        label: t("prop.hingeCornerRadius"),
        value: plan.cornerRadius,
        min: 0,
        max: Math.max(0.5, hingeLargestCornerRadius(plan.fingers ? plan.knuckleLength : width, depth, plan.leafStartB)),
        step: 0.5,
        onChange: (value) => onUpdate({ hingeCornerRadius: value > 0 ? value : undefined }),
      },
      // Fingers are too narrow for a row of screws: they are joined to the model instead.
      ...(plan.fingers ? [] : [{
        id: "hingeScrewHoles",
        label: t("prop.hingeScrewHoles"),
        value: normalizeHingeScrewHoles(shape.hingeScrewHoles),
        min: 0,
        max: MAX_HINGE_SCREW_HOLES,
        step: 1,
        // Asked for and fitting are two things: say so when the leaf takes fewer.
        hint: normalizeHingeScrewHoles(shape.hingeScrewHoles) > plan.screwXs.length ? t("prop.hingeScrewHolesFewer", { count: plan.screwXs.length }) : t("prop.hingeScrewHolesHint"),
        onChange: (value: number) => onUpdate({ hingeScrewHoles: normalizeHingeScrewHoles(value) || undefined }),
      }]),
      ...(!plan.fingers && normalizeHingeScrewHoles(shape.hingeScrewHoles) > 0 ? [
        {
          id: "hingeScrewDiameter",
          label: t("prop.hingeScrewDiameter"),
          value: plan.screwRadius * 2,
          min: MIN_HINGE_SCREW_DIAMETER,
          max: MAX_HINGE_SCREW_DIAMETER,
          step: 0.1,
          onChange: (value: number) => onUpdate({ hingeScrewDiameter: normalizeHingeScrewDiameter(value) }),
        },
        {
          type: "select" as const,
          id: "hingeScrewCountersink",
          label: t("prop.hingeScrewHead"),
          value: plan.screwHead,
          options: [
            { value: "countersunk", label: t("hinge.screwCountersunk") },
            { value: "straight", label: t("hinge.screwStraight") },
            { value: "nut", label: t("hinge.screwNut") },
            { value: "countersunkNut", label: t("hinge.screwCountersunkNut") },
          ],
          hint: plan.screwHead === "countersunk" ? t("hinge.screwCountersunkHint") : plan.screwHead === "straight" ? undefined : t("hinge.screwNutHint"),
          // The choice takes the place of the old countersink switch.
          onChange: (value: string) => onUpdate({ hingeScrewHead: normalizeHingeScrewHead(value), hingeScrewCountersink: undefined }),
        },
        ...(plan.screwHead === "nut" || plan.screwHead === "countersunkNut" ? [{
          id: "hingeNutWidth",
          label: t("prop.hingeNutWidth"),
          value: shape.hingeNutWidth ?? 0,
          min: 0,
          max: MAX_HINGE_NUT_WIDTH,
          typedMax: MAX_HINGE_NUT_WIDTH,
          step: 0.1,
          // What it is now, and how deep the leaf lets the pocket go.
          hint: plan.nutDepth > 0
            ? t("prop.hingeNutWidthHint", { width: lenText(plan.nutWidth, 2), depth: lenText(plan.nutDepth, 2) })
            : t("prop.hingeNutTooThin"),
          onChange: (value: number) => onUpdate({ hingeNutWidth: value > 0 ? value : undefined }),
        }] : []),
        {
          id: "hingeScrewSpacing",
          label: t("prop.hingeScrewSpacing"),
          value: shape.hingeScrewSpacing ?? 0,
          min: 0,
          max: Math.max(1, width),
          step: 0.5,
          hint: t("prop.hingeScrewSpacingHint"),
          onChange: (value: number) => onUpdate({ hingeScrewSpacing: value > 0 ? value : undefined }),
        },
        {
          id: "hingeScrewAcross",
          label: t("prop.hingeScrewAcross"),
          value: shape.hingeScrewAcross ?? 0,
          min: 0,
          max: Math.max(1, depth),
          step: 0.5,
          hint: t("prop.hingeScrewAcrossHint"),
          onChange: (value: number) => onUpdate({ hingeScrewAcross: value > 0 ? value : undefined }),
        },
      ] : []),
      { id: "hingeAngle", label: t("prop.hingeAngle"), value: plan.angle, min: MIN_HINGE_ANGLE, max: MAX_HINGE_ANGLE, step: 1, onChange: (value) => onUpdate({ hingeAngle: normalizeHingeAngle(value) }) },
      {
        id: "hingeClearance",
        label: t("prop.hingeClearance"),
        value: plan.clearance,
        min: MIN_HINGE_CLEARANCE,
        max: MAX_HINGE_CLEARANCE,
        step: 0.05,
        onChange: (value) => {
          const clearance = normalizeHingeClearance(value);
          // Pin and leaf follow the clearance the hinge will get, which a tiny hinge holds below the one asked for.
          const built = hingePlan({ ...shape, hingeClearance: clearance }).clearance;
          const pin = normalizeHingePinDiameter(plan.pinRadius * 2, shape.height, built);
          onUpdate({ hingeClearance: clearance, hingePinDiameter: pin, hingeLeafThickness: normalizeHingeLeafThickness(plan.leaf, shape.height, pin, built, plan.style) });
        },
      },
      ...roundSideProperties(shape, shape.height, shape.height, onUpdate),
    ];
  }

  if (shape.kind === "loft") {
    // Every value as the body shows it; a change keeps the bottom where it stands (#188).
    const m = loftMeasures(shape);
    const change = (next: Partial<LoftMeasures>) => onUpdate(loftShapePatch(shape, next));
    const outlines = [
      { value: "round", label: t("loft.round") },
      { value: "rectangle", label: t("loft.rectangle") },
      { value: "polygon", label: t("loft.polygon") },
    ];
    const end = (bottom: boolean): ShapePropertyConfig[] => {
      const outline = bottom ? m.bottomOutline : m.topOutline;
      const endWidth = bottom ? m.bottomWidth : m.topWidth;
      const endDepth = bottom ? m.bottomDepth : m.topDepth;
      const name = bottom ? "Bottom" : "Top";
      // The end that is as wide as the body holds the number its handle changes, the bottom where both are.
      const widest = (side: "Width" | "Depth", across: number) => Math.abs((bottom ? m[`bottom${side}`] : m[`top${side}`]) - across) < 0.01 && (bottom || Math.abs(m[`bottom${side}`] - across) >= 0.01);
      const properties: ShapePropertyConfig[] = [
        {
          type: "select",
          id: `loft${name}Outline`,
          label: t(bottom ? "prop.loftBottomOutline" : "prop.loftTopOutline"),
          value: outline,
          options: outlines,
          onChange: (value) => change(bottom ? { bottomOutline: normalizeLoftOutline(value) } : { topOutline: normalizeLoftOutline(value) }),
        },
        { id: `loft${name}Width`, measures: widest("Width", width) ? ["width"] : undefined, label: t(bottom ? "prop.loftBottomWidth" : "prop.loftTopWidth"), value: endWidth, min: MIN_LOFT_SIZE, max: 300, onChange: (value) => change(bottom ? { bottomWidth: value } : { topWidth: value }) },
        { id: `loft${name}Depth`, measures: widest("Depth", depth) ? ["length"] : undefined, label: t(bottom ? "prop.loftBottomDepth" : "prop.loftTopDepth"), value: endDepth, min: MIN_LOFT_SIZE, max: 300, typedMax: POSITION_TYPED_LIMIT, onChange: (value) => change(bottom ? { bottomDepth: value } : { topDepth: value }) },
      ];
      if (outline === "rectangle") {
        properties.push({
          id: `loft${name}Corner`,
          label: t(bottom ? "prop.loftBottomCorner" : "prop.loftTopCorner"),
          value: bottom ? m.bottomCorner : m.topCorner,
          min: 0,
          max: Math.max(0.1, Math.min(endWidth, endDepth) / 2),
          step: 0.1,
          onChange: (value) => change(bottom ? { bottomCorner: value } : { topCorner: value }),
        });
      }
      if (outline === "polygon") {
        properties.push({
          id: `loft${name}Sides`,
          label: t(bottom ? "prop.loftBottomSides" : "prop.loftTopSides"),
          value: bottom ? m.bottomSides : m.topSides,
          min: MIN_LOFT_SIDES,
          max: MAX_LOFT_SIDES,
          step: 1,
          onChange: (value) => change(bottom ? { bottomSides: value } : { topSides: value }),
        });
      }
      return properties;
    };
    /*
     * More sections between the ends (#1034): how many, how the body goes through them, and each one's
     * outline, height, size and offset. They set the shape, so twist, tilt and the S-curve step aside.
     */
    const middles = m.middles;
    const sectionRows: ShapePropertyConfig[] = [
      {
        id: "loftSectionCount",
        label: t("prop.loftSectionCount"),
        value: middles.length,
        min: 0,
        max: MAX_LOFT_MIDDLES,
        step: 1,
        hint: t("loft.sectionsHint"),
        onChange: (value) => {
          const next = loftMiddlesWithCount(m, value);
          // A new section is the one the rows show next.
          const added = next.findIndex((middle) => !middles.some((old) => Math.abs(old.at - middle.at) < 1e-9));
          if (next.length > middles.length && added >= 0) view.setLoftSection(added);
          change({ middles: next });
        },
      },
    ];
    if (middles.length) {
      // One section at a time, like the segments of a bent tube: a list of twelve would be long.
      const index = Math.min(Math.max(0, view.loftSection), middles.length - 1);
      const middle = middles[index];
      const setMiddle = (next: Partial<(typeof middles)[number]>) => change({ middles: middles.map((entry, k) => (k === index ? { ...entry, ...next } : entry)) });
      sectionRows.push(
        {
          type: "select",
          id: "loftThrough",
          label: t("prop.loftThrough"),
          value: m.through,
          options: [{ value: "smooth", label: t("loft.throughSmooth") }, { value: "straight", label: t("loft.throughStraight") }],
          hint: t("loft.throughHint"),
          onChange: (value) => change({ through: normalizeLoftThrough(value) }),
        },
        {
          type: "select",
          id: "loftSection",
          label: t("prop.loftSection"),
          value: String(index),
          options: middles.map((_entry, k) => ({ value: String(k), label: t("loft.sectionNumber", { n: k + 1 }) })),
          onChange: (value) => view.setLoftSection(Number(value)),
        },
        { type: "select", id: "loftSectionOutline", label: t("prop.loftSectionOutline"), value: middle.outline, options: outlines, onChange: (value) => setMiddle({ outline: normalizeLoftOutline(value) }) },
        ...(() => {
          const { bottomLip: effB, topLip: effT } = loftEffectiveLips(m, shape.height);
          const transH = Math.max(0.01, shape.height - effB - effT);
          return [{ id: "loftSectionHeight", label: t("prop.loftSectionHeight"), value: Math.round((effB + middle.at * transH) * 100) / 100, min: Math.round((effB + 0.1) * 100) / 100, max: Math.max(effB + 0.2, Math.round((effB + transH - 0.1) * 100) / 100), step: 0.5, hint: t("loft.sectionHeightHint"), onChange: (value: number) => setMiddle({ at: (value - effB) / transH }) }];
        })(),
        { id: "loftSectionWidth", label: t("prop.loftSectionWidth"), value: middle.width, min: MIN_LOFT_SIZE, max: 300, onChange: (value) => setMiddle({ width: value }) },
        { id: "loftSectionDepth", label: t("prop.loftSectionDepth"), value: middle.depth, min: MIN_LOFT_SIZE, max: 300, typedMax: POSITION_TYPED_LIMIT, onChange: (value) => setMiddle({ depth: value }) },
      );
      if (middle.outline === "rectangle") sectionRows.push({ id: "loftSectionCorner", label: t("prop.loftSectionCorner"), value: middle.corner, min: 0, max: Math.max(0.1, Math.min(middle.width, middle.depth) / 2), step: 0.1, onChange: (value) => setMiddle({ corner: value }) });
      if (middle.outline === "polygon") sectionRows.push({ id: "loftSectionSides", label: t("prop.loftSectionSides"), value: middle.sides, min: MIN_LOFT_SIDES, max: MAX_LOFT_SIDES, step: 1, onChange: (value) => setMiddle({ sides: value }) });
      sectionRows.push(
        { id: "loftSectionOffsetX", label: t("prop.loftSectionOffsetX"), value: middle.offsetX, min: -150, max: 150, step: 0.5, onChange: (value) => setMiddle({ offsetX: value }) },
        { id: "loftSectionOffsetZ", label: t("prop.loftSectionOffsetZ"), value: middle.offsetZ, min: -150, max: 150, step: 0.5, onChange: (value) => setMiddle({ offsetZ: value }) },
      );
    }
    const turns: ShapePropertyConfig[] = middles.length ? [] : [
      // The sections turn and tilt evenly on the way up (#205); a tilt keeps the top above the plate.
      { id: "loftTwist", label: t("prop.loftTwist"), value: m.twist, min: -MAX_LOFT_TWIST, max: MAX_LOFT_TWIST, step: 5, onChange: (value) => change({ twist: value }) },
      // The S-curve between the two ends (#271): a hose adapter that flares smoothly, shown as a percentage.
      { id: "loftSmooth", label: t("prop.loftSmooth"), value: Math.round(m.smooth * 100), min: 0, max: 100, step: 5, hint: t("loft.smoothHint"), onChange: (value) => change({ smooth: Math.min(100, Math.max(0, value)) / 100 }) },
    ];
    const tilts: ShapePropertyConfig[] = middles.length ? [] : (() => {
      const tiltLimitX = loftTiltLimit(shape, "x");
      const tiltLimitZ = loftTiltLimit(shape, "z");
      return [
        { id: "loftTiltX", label: t("prop.loftTiltX"), value: m.tiltX, min: -tiltLimitX, max: tiltLimitX, step: 1, onChange: (value) => change({ tiltX: value }) },
        { id: "loftTiltZ", label: t("prop.loftTiltZ"), value: m.tiltZ, min: -tiltLimitZ, max: tiltLimitZ, step: 1, onChange: (value) => change({ tiltZ: value }) },
      ];
    })();
    const rounded = m.bottomOutline === "round" || m.topOutline === "round" || m.bottomCorner > 0 || m.topCorner > 0
      || middles.some((middle) => middle.outline === "round" || (middle.outline === "rectangle" && middle.corner > 0));
    return [
      ...end(true),
      ...sectionRows,
      ...end(false),
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 300, onChange: setHeight },
      { id: "loftOffsetX", label: t("prop.loftOffsetX"), value: m.offsetX, min: -150, max: 150, step: 0.5, onChange: (value) => change({ offsetX: value }) },
      { id: "loftOffsetZ", label: t("prop.loftOffsetZ"), value: m.offsetZ, min: -150, max: 150, step: 0.5, onChange: (value) => change({ offsetZ: value }) },
      { id: "loftWall", label: t("prop.loftWall"), value: m.wall, min: 0, max: Math.max(0.1, loftWallLimits(m).bottom), step: 0.1, onChange: (value) => change({ wall: value }) },
      // A tube can be thicker at one end than at the other (Forum 624069); a solid body has no wall to set.
      ...(m.wall > 0
        ? [{ id: "loftTopWall", label: t("prop.loftTopWall"), value: m.topWall, min: MIN_LOFT_TOP_WALL, max: Math.max(MIN_LOFT_TOP_WALL, loftWallLimits(m).top), step: 0.1, hint: t("loft.topWallHint"), onChange: (value: number) => change({ topWall: value }) }]
        : []),
      ...(() => {
        const { bottomLip: effB, topLip: effT } = loftEffectiveLips(m, shape.height);
        return [
          { id: "loftBottomLip", label: t("prop.loftBottomLip"), value: Math.round(effB * 100) / 100, min: 0, max: Math.round(loftLipLimit(shape.height, effT) * 10) / 10, step: 0.5, hint: t("loft.bottomLipHint"), onChange: (value: number) => change({ bottomLip: value }) },
          { id: "loftTopLip", label: t("prop.loftTopLip"), value: Math.round(effT * 100) / 100, min: 0, max: Math.round(loftLipLimit(shape.height, effB) * 10) / 10, step: 0.5, hint: t("loft.topLipHint"), onChange: (value: number) => change({ topLip: value }) },
        ];
      })(),
      ...turns,
      ...tilts,
      // How finely a circle or a rounded corner is drawn in the view and in the exports (#755); a polygon has its own sides.
      ...(rounded
        ? [{ id: "loftSegments", label: t("prop.loftSegments"), value: m.segments, min: MIN_LOFT_SEGMENTS, max: MAX_LOFT_SEGMENTS, step: 1, hint: t("loft.segmentsHint"), onChange: (value: number) => change({ segments: value }) }]
        : []),
    ];
  }

  if (shape.kind === "screwBoss") {
    const plan = screwBossPlan({ ...shape, depth });
    const outer = plan.radius * 2;
    // A new size or fastener starts from its own measures: the hole follows it again, the post takes its diameter.
    const sizePatch = (fastener: ScrewBossFastener, id: string) => {
      const size = screwBossSize(fastener === "custom" ? "insert" : fastener, id);
      const reach = plan.gussets > 0 ? Math.max(0.5, width / 2 - outer / 2) : 0;
      const footprint = screwBossFootprint(size.outer, plan.gussets, size.outer / 2 + reach);
      return {
        screwBossFastener: fastener,
        screwBossSize: size.id,
        screwBossHole: undefined,
        screwBossHoleDepth: undefined,
        screwBossDiameter: size.outer,
        width: footprint,
        depth: footprint,
        height: Math.max(shape.height, Math.round((size.length + 2.5) * 10) / 10),
      };
    };
    const sizeOption = (size: ReturnType<typeof screwBossSize>) => ({
      value: size.id,
      label: size.fastener === "insert"
        ? t(size.id === "M3S" ? "screwBoss.insertShortOption" : "screwBoss.insertOption", { size: size.id === "M3S" ? "M3" : size.name, hole: lenText(size.hole, 2), length: lenText(size.length, 2) })
        : t("screwBoss.screwOption", { size: size.name, hole: lenText(size.hole, 2) }),
    });
    const wallHint = plan.wall + 1e-6 < plan.minWall
      ? t("screwBoss.wallThin", { wall: lenText(plan.wall, 2), min: lenText(plan.minWall, 2) })
      : t("screwBoss.wall", { wall: lenText(plan.wall, 2) });
    const properties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "screwBossFastener",
        label: t("prop.screwBossFastener"),
        value: plan.fastener,
        options: [{ value: "insert", label: t("screwBoss.insert") }, { value: "selfTapping", label: t("screwBoss.selfTapping") }, { value: "custom", label: t("screwBoss.custom") }],
        onChange: (value) => {
          const fastener = normalizeScrewBossFastener(value);
          onUpdate(fastener === "custom" ? { screwBossFastener: fastener } : sizePatch(fastener, fastener === "selfTapping" ? "K30" : "M3"));
        },
      },
    ];
    if (plan.fastener !== "custom") {
      properties.push({
        type: "select",
        id: "screwBossSize",
        label: t("prop.screwBossSize"),
        value: plan.size.id,
        options: screwBossSizes(plan.fastener).map(sizeOption),
        hint: t(plan.fastener === "insert" ? "screwBoss.insertHint" : "screwBoss.screwHint"),
        onChange: (value) => onUpdate(sizePatch(plan.fastener, String(value))),
      });
    }
    properties.push(
      { id: "screwBossHole", label: t("prop.screwBossHole"), value: plan.holeRadius * 2, min: 0.4, max: Math.max(0.5, outer - 0.8), step: 0.1, hint: plan.fastener === "custom" ? t("screwBoss.customHint") : undefined, onChange: (value) => onUpdate({ screwBossHole: value }) },
      { id: "screwBossHoleDepth", label: t("prop.screwBossHoleDepth"), value: plan.holeDepth, min: 0.2, max: shape.height, step: 0.1, hint: plan.through ? t("screwBoss.through") : undefined, onChange: (value) => onUpdate({ screwBossHoleDepth: value }) },
      {
        id: "screwBossDiameter",
        label: t("prop.screwBossDiameter"),
        value: outer,
        min: plan.holeRadius * 2 + 0.8,
        max: 200,
        step: 0.1,
        hint: wallHint,
        onChange: (value) => {
          const reach = plan.gussets > 0 ? Math.max(0.5, width / 2 - outer / 2) : 0;
          const footprint = screwBossFootprint(value, plan.gussets, value / 2 + reach);
          onUpdate({ screwBossDiameter: value, width: footprint, depth: footprint });
        },
      },
      { id: "height", label: t("prop.height"), value: shape.height, min: 0.5, max: 300, onChange: setHeight },
      {
        id: "screwBossGussets",
        label: t("prop.screwBossGussets"),
        value: plan.gussets,
        min: 0,
        max: MAX_SCREW_BOSS_GUSSETS,
        step: 1,
        hint: Math.round(shape.screwBossGussets ?? 0) > plan.gussets ? t("screwBoss.gussetsNoRoom") : t("screwBoss.gussetsHint"),
        onChange: (value) => {
          const count = Math.max(0, Math.min(MAX_SCREW_BOSS_GUSSETS, Math.round(value)));
          // Gussets start 3 mm long beyond the post; without them the footprint is the post again.
          const footprint = count > 0 ? Math.max(width, outer + 6) : outer;
          onUpdate({ screwBossGussets: count, width: footprint, depth: footprint });
        },
      },
    );
    if (plan.gussets > 0) {
      properties.push(
        { id: "screwBossReach", label: t("prop.screwBossReach"), measures: ["width"], value: width, min: outer + 1, max: 300, step: 0.5, onChange: (value) => onUpdate({ width: value, depth: value }) },
        { id: "screwBossGussetHeight", label: t("prop.screwBossGussetHeight"), value: plan.gussetHeight, min: 0.5, max: Math.max(0.5, shape.height - 0.4), step: 0.1, onChange: (value) => onUpdate({ screwBossGussetHeight: value }) },
        { id: "screwBossGussetThickness", label: t("prop.screwBossGussetThickness"), value: plan.gussetHalf * 2, min: 0.4, max: Math.max(0.4, outer * 0.45), step: 0.1, onChange: (value) => onUpdate({ screwBossGussetThickness: value }) },
      );
    }
    return properties;
  }

  if (shape.kind === "snapFit") {
    const plan = snapFitPlan({ ...shape, depth });
    const percent = (value: number) => (Math.round(value * 1000) / 10).toLocaleString(numberLocale());
    const strainHint = plan.strain > SNAP_FIT_STRAIN_TOUGH
      ? t("snapFit.strainTooMuch", { strain: percent(plan.strain) })
      : plan.strain > SNAP_FIT_STRAIN_PLA
        ? t("snapFit.strainTough", { strain: percent(plan.strain) })
        : t("snapFit.strainFine", { strain: percent(plan.strain) });
    // Where the box has no room for what was asked, the field shows what fits and says so (#2161).
    const limitedTo = (value: number) => t("snapFit.limited", { value: lenText(value, 2) });
    const withLimit = (limited: boolean, note: string, hint?: string) => (limited ? [note, ...(hint ? [hint] : [])].join(" ") : hint);
    const setPart = (value: string) => {
      const part: SnapFitPart = value === "hook" || value === "catch" ? value : "both";
      if (part === plan.part) return;
      // The catch alone is a ledge; back to the hook it takes the hook's own size again.
      if (part === "catch") onUpdate({ snapFitPart: part, ...snapFitCatchBox(plan.undercut, plan.retain) });
      else if (plan.part === "catch") onUpdate({ snapFitPart: part, height: 16, depth: 9 });
      else onUpdate({ snapFitPart: part });
    };
    const properties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "snapFitPart",
        label: t("prop.snapFitPart"),
        value: plan.part,
        options: [{ value: "both", label: t("snapFit.both") }, { value: "hook", label: t("snapFit.hook") }, { value: "catch", label: t("snapFit.catch") }],
        hint: t(plan.part === "both" ? "snapFit.bothHint" : plan.part === "hook" ? "snapFit.hookHint" : "snapFit.catchHint"),
        onChange: setPart,
      },
      { id: "width", label: t("prop.snapFitWidth"), value: width, min: 0.5, max: 200, onChange: setWidth },
    ];
    if (plan.part !== "catch") {
      properties.push(
        { id: "height", label: t("prop.snapFitHeight"), value: shape.height, min: 3, max: 200, onChange: setHeight },
        { id: "length", label: t("prop.snapFitDepth"), value: depth, min: plan.thickness + plan.undercut + 0.5, max: 200, onChange: setDepth },
        { id: "snapFitThickness", label: t("prop.snapFitThickness"), value: plan.thickness, min: 0.4, max: 20, step: 0.1, showHint: plan.limited.thickness || plan.strain > SNAP_FIT_STRAIN_PLA, hint: withLimit(plan.limited.thickness, limitedTo(plan.thickness), strainHint), onChange: (value) => onUpdate({ snapFitThickness: value }) },
      );
    }
    properties.push(
      { id: "snapFitUndercut", label: t("prop.snapFitUndercut"), value: plan.undercut, min: 0.2, max: 10, step: 0.1, showHint: plan.limited.undercut, hint: withLimit(plan.limited.undercut, limitedTo(plan.undercut)), onChange: (value) => onUpdate(plan.part === "catch" ? { snapFitUndercut: value, ...snapFitCatchBox(value, plan.retain) } : { snapFitUndercut: value }) },
    );
    if (plan.part !== "catch") {
      properties.push({ id: "snapFitLeadAngle", label: t("prop.snapFitLeadAngle"), value: plan.lead, min: 10, max: 60, step: 1, showHint: plan.limited.lead, hint: withLimit(plan.limited.lead, t("snapFit.leadLimited", { angle: Math.round(plan.lead) }), t("snapFit.leadHint")), onChange: (value) => onUpdate({ snapFitLeadAngle: value }) });
    }
    properties.push(
      { id: "snapFitRetainAngle", label: t("prop.snapFitRetainAngle"), value: plan.retain, min: 30, max: 90, step: 1, hint: t("snapFit.retainHint"), onChange: (value) => onUpdate(plan.part === "catch" ? { snapFitRetainAngle: value, ...snapFitCatchBox(plan.undercut, value) } : { snapFitRetainAngle: value }) },
    );
    if (plan.part === "both") properties.push({ id: "snapFitClearance", label: t("prop.snapFitClearance"), value: plan.clearance, min: 0, max: 2, step: 0.05, showHint: plan.limited.clearance, hint: withLimit(plan.limited.clearance, limitedTo(plan.clearance)), onChange: (value) => onUpdate({ snapFitClearance: value }) });
    if (plan.part !== "catch") properties.push({ id: "snapFitFoot", label: t("prop.snapFitFoot"), value: plan.foot, min: 0, max: Math.max(0.5, shape.height / 3), step: 0.1, hint: t("snapFit.footHint"), onChange: (value) => onUpdate({ snapFitFoot: value }) });
    return properties;
  }

  if (shape.kind === "latch") {
    // The latch keeps its own size: every change sets the box to what the latch takes (Discussion #2063).
    const plan = latchPlan(shape);
    const fields = { latchPart: plan.part, latchWidth: plan.measures.width, latchGrip: plan.measures.grip, latchSpacing: plan.measures.spacing, latchPinsFitBox: shape.latchPinsFitBox };
    const update = (changes: LatchFields) => {
      const next = { ...fields, ...changes };
      // A wider clip needs its pins further apart: the spacing grows with it but never shrinks of itself.
      onUpdate({ ...next, ...latchBox(next) });
    };
    return [
      {
        type: "select",
        id: "latchPart",
        label: t("prop.snapFitPart"),
        value: plan.part,
        options: LATCH_PARTS.map((part) => ({ value: part, label: t(`latch.${part}`) })),
        hint: t(plan.part === "both" ? "latch.bothHint" : plan.part === "pins" ? "latch.pinsHint" : "latch.clipHint"),
        onChange: (value) => {
          // Without the clip the box is a smaller one: the pins stay where they are in it.
          const switched = latchPartSwitch({ ...shape, width, depth, ...fields }, { latchPart: normalizeLatchPart(value) });
          const next = { ...fields, ...switched };
          const box = latchBox(next);
          const pivot = shape.rotationPivot && switched.x !== undefined ? { rotationPivot: carryShapePivot(shape, { ...shape, ...next, ...box }).rotationPivot } : {};
          onUpdate({ ...next, ...box, ...pivot });
        },
      },
      { id: "latchWidth", label: t("lid.latchWidth"), value: plan.measures.width, min: MIN_LATCH_WIDTH, max: MAX_LATCH_WIDTH, typedMax: MAX_LATCH_WIDTH, step: 0.5, onChange: (value) => update({ latchWidth: value }) },
      { id: "latchGrip", label: t("lid.latchGrip"), value: plan.measures.grip, min: MIN_LATCH_GRIP, max: MAX_LATCH_GRIP, step: 0.05, onChange: (value) => update({ latchGrip: value }) },
      {
        id: "latchSpacing",
        label: t("prop.latchSpacing"),
        value: plan.measures.spacing,
        min: plan.minSpacing,
        max: MAX_LATCH_SPACING,
        step: 0.5,
        hint: t("latch.spacingHint", { min: lenText(plan.minSpacing, 2), pin: lenText(plan.measures.pin * 2, 2) }),
        onChange: (value) => update({ latchSpacing: value }),
      },
    ];
  }

  if (shape.kind === "rib") {
    const style = normalizeRibStyle(shape.ribStyle);
    // On its foot (Discussion #1307) the box's depth is the foot's width, the rib's thickness a field of its own; the
    // depth's field id ("length") goes with the depth, so the dimension on the work area stays the same field.
    const onFoot = shape.ribFoot === true;
    const rib = { ...shape, width, depth };
    const size = ribSize(rib);
    // On an oval foot the box's width is the foot's length in the same way, the rib's own length a field of its own
    // ("ribLength", the width's id staying with the box) that sets the box's width round it.
    const onOval = size.foot?.shape === "oval";
    // A change to the foot or the rib's thickness: the box follows it, an oval foot's length too, so the rib stays as
    // long as it was; it grows round its middle, but a gusset's away from its wall, so the gusset stays where it stands.
    const footPatch = (change: Partial<WorkplaneShape>): Partial<WorkplaneShape> => {
      const patch = { ...change, ...ribLengthKeepingPatch(rib, { ...rib, ...change }) };
      if (patch.width === undefined && patch.depth === undefined) return patch;
      const sized = { ...patch, size: resizedShapeSize(patch.width ?? width, patch.depth ?? depth) };
      return style === "gusset" && patch.width !== undefined && Math.abs(patch.width - width) > 1e-9 ? { ...sized, ...ribGussetWallKeepingPlace(rib, patch.width) } : sized;
    };
    const properties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "ribStyle",
        label: t("prop.ribStyle"),
        value: style,
        options: [{ value: "straight", label: t("rib.straight") }, { value: "gusset", label: t("rib.gusset") }],
        hint: t(style === "gusset" ? "rib.gussetHint" : "rib.straightHint"),
        // A gusset starts as a square corner piece, a rib as a long strip (on an oval foot, its box the foot's length).
        onChange: (value) => onUpdate(value === "gusset" ? { ribStyle: "gusset", width: ribBoxWidth(rib, 10), height: 10 } : { ribStyle: "straight", width: ribBoxWidth(rib, 40), height: 8 }),
      },
      onOval
        ? { id: "ribLength", label: t(style === "gusset" ? "prop.ribGussetFoot" : "prop.ribLength"), value: Math.round(size.width * 100) / 100, min: 0.2, max: 500, onChange: (value) => onUpdate(widthPatch(ribBoxWidth(rib, value)), { resizeAxis: "width" }) }
        : { id: "width", label: t(style === "gusset" ? "prop.ribGussetFoot" : "prop.ribLength"), value: width, min: 0.2, max: 500, onChange: setWidth },
      { id: "height", label: t(style === "gusset" ? "prop.ribGussetLeg" : "prop.height"), value: shape.height, min: 0.2, max: 300, onChange: setHeight },
      onFoot
        ? { id: "ribThickness", label: t("prop.ribThickness"), value: size.thickness, min: 0.2, max: 50, step: 0.1, hint: t("rib.thicknessHint"), onChange: (value) => onUpdate(footPatch(ribThicknessOnFootPatch(rib, value))) }
        : { id: "length", label: t("prop.ribThickness"), value: depth, min: 0.2, max: 50, step: 0.1, hint: t("rib.thicknessHint"), onChange: setDepth },
    ];
    if (style === "straight") {
      properties.push({
        type: "select",
        id: "ribTop",
        label: t("prop.ribTop"),
        value: normalizeRibTop(shape.ribTop),
        options: [{ value: "flat", label: t("rib.topFlat") }, { value: "round", label: t("rib.topRound") }, { value: "chamfer", label: t("rib.topChamfer") }],
        onChange: (value) => onUpdate({ ribTop: normalizeRibTop(value) }),
      });
    }
    // Switched on or off the box follows the foot, centred on the rib (an oval one under a gusset from its wall), so the
    // rib stays where it stands.
    properties.push({ type: "toggle", id: "ribFoot", label: t("prop.ribFoot"), value: onFoot, onChange: (value) => onUpdate(footPatch(ribFootSwitch(rib, value))) });
    if (onFoot) {
      properties.push(
        {
          type: "select",
          id: "ribFootShape",
          label: t("prop.ribFootShape"),
          value: normalizeRibFootShape(shape.ribFootShape),
          options: [{ value: "square", label: t("rib.footSquare") }, { value: "oval", label: t("rib.footOval") }],
          hint: t("rib.footShapeHint"),
          onChange: (value) => onUpdate(footPatch({ ribFootShape: normalizeRibFootShape(value) })),
        },
        { id: "length", label: t("prop.ribFootWidth"), value: depth, min: Math.round((size.thickness + 2 * MIN_RIB_FOOT_OVERHANG) * 100) / 100, max: 100, step: 0.1, hint: t("rib.footHint"), onChange: (value) => onUpdate(footPatch({ depth: value })) },
        { id: "ribFootThickness", label: t("prop.ribFootThickness"), value: size.foot?.thickness ?? MIN_RIB_FOOT_THICKNESS, min: MIN_RIB_FOOT_THICKNESS, max: Math.max(MIN_RIB_FOOT_THICKNESS, shape.height / 2), step: 0.1, hint: t("rib.footThicknessHint"), onChange: (value) => onUpdate({ ribFootThickness: value }) },
      );
    }
    return properties;
  }

  if (shape.kind === "dovetail") {
    const neck = normalizeDovetailNeckWidth(shape.dovetailNeckWidth, width);
    return [
      { id: "width", label: t("prop.dovetailWideEnd"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      {
        id: "dovetailNeckWidth",
        label: t("prop.dovetailNeckWidth"),
        value: neck,
        min: minDovetailNeckWidth(width),
        max: maxDovetailNeckWidth(width),
        step: 0.1,
        onChange: (value) => onUpdate({ dovetailNeckWidth: normalizeDovetailNeckWidth(value, width) }),
      },
      { id: "length", label: t("prop.dovetailLength"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      {
        id: "dovetailClearance",
        label: t("prop.dovetailClearance"),
        value: normalizeDovetailClearance(shape.dovetailClearance),
        min: 0,
        max: MAX_DOVETAIL_CLEARANCE,
        step: 0.05,
        onChange: (value) => onUpdate({ dovetailClearance: normalizeDovetailClearance(value) }),
      },
    ];
  }

  if (shape.kind === "skadis" && normalizeSkadisPart(shape.skadisPart) !== "hook") {
    return skadisPartProperties(shape, width, depth, onUpdate, setWidth, setHeight, workspace);
  }

  if (shape.kind === "skadis") {
    // The depth is plate, hooks and the holder in front together; the plate's thickness is typed, the hooks behind it
    // stay as the board needs them, and a new room or a longer arm keeps the plate as it is.
    const clearance = normalizeSkadisClearance(shape.skadisClearance);
    const style = normalizeSkadisHookStyle(shape.skadisHookStyle);
    const reach = skadisArmReach(shape);
    // With the snap lock (Discussion #2921) the plate is large enough for its tongue, and the hooks sit lower on it.
    const snapLock = skadisHasSnapLock(shape);
    const minimum = skadisHookMinimum(snapLock);
    const plate = skadisPlateThickness(depth, clearance, reach, snapLock);
    const layout = skadisLayout(width, shape.height, clearance, snapLock);
    const marks = skadisHookMarksFor(shape);
    const hint = marks ? skadisHookMarksHint(layout, false, marks) : t("skadis.layoutHint", { hooks: layout.columns.length, pegs: layout.columns.length * layout.pegRows.length });
    const styleLabels: Record<SkadisHookStyle, MessageKey> = {
      standard: "skadis.styleStandard",
      j: "skadis.styleJ",
      double: "skadis.styleDouble",
      fork: "skadis.styleFork",
      shelf: "skadis.styleShelf",
      pins: "skadis.stylePins",
    };
    const rows: ShapePropertyConfig[] = [
      skadisPartChoice(shape, onUpdate, workspace),
      {
        type: "select",
        id: "skadisHookStyle",
        label: t("prop.skadisHookStyle"),
        value: style,
        hint: t(style === "pins" ? "skadis.pinsHint" : "skadis.hookStyleHint"),
        options: SKADIS_HOOK_STYLES.map((value) => ({ value, label: t(styleLabels[value]) })),
        onChange: (value) => {
          const next = normalizeSkadisHookStyle(value);
          const nextReach = skadisArmReach({ skadisHookStyle: next, skadisArm: shape.skadisArm });
          const nextDepth = skadisDepthForPlate(plate, clearance, nextReach, snapLock);
          onUpdate({ skadisHookStyle: next === "standard" ? undefined : next, depth: nextDepth, size: resizedShapeSize(width, nextDepth) });
        },
      },
      { id: "width", label: t("prop.width"), value: width, min: minimum.width, max: 400, hint, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: minimum.height, max: 400, onChange: setHeight },
      {
        id: "skadisPlate",
        label: t("prop.skadisPlate"),
        value: plate,
        min: minimum.plate,
        max: 50,
        step: 0.1,
        onChange: (value) => {
          const nextDepth = skadisDepthForPlate(value, clearance, reach, snapLock);
          onUpdate({ depth: nextDepth, size: resizedShapeSize(width, nextDepth) });
        },
      },
    ];
    if (style !== "standard") {
      // The arm's length (the pins') is part of the depth; the plate keeps its thickness.
      rows.push(
        {
          id: "skadisArm",
          label: t(style === "pins" ? "prop.skadisPinLength" : "prop.skadisArm"),
          value: reach,
          min: MIN_SKADIS_ARM,
          max: MAX_SKADIS_ARM,
          step: 1,
          onChange: (value) => {
            const next = normalizeSkadisArm(value);
            const nextDepth = skadisDepthForPlate(plate, clearance, next, snapLock);
            onUpdate({ skadisArm: next, depth: nextDepth, size: resizedShapeSize(width, nextDepth) }, { resizeAxis: "depth" });
          },
        },
        {
          id: "skadisArmThickness",
          label: t("prop.skadisArmThickness"),
          value: normalizeSkadisArmThickness(shape.skadisArmThickness),
          min: MIN_SKADIS_ARM_THICKNESS,
          max: MAX_SKADIS_ARM_THICKNESS,
          step: 0.5,
          onChange: (value) => onUpdate({ skadisArmThickness: normalizeSkadisArmThickness(value) }),
        },
      );
      if (style === "j") {
        rows.push({
          id: "skadisOpening",
          label: t("prop.skadisOpening"),
          value: normalizeSkadisOpening(shape.skadisOpening),
          min: MIN_SKADIS_OPENING,
          max: MAX_SKADIS_OPENING,
          step: 0.5,
          hint: t("skadis.openingHint"),
          onChange: (value) => onUpdate({ skadisOpening: normalizeSkadisOpening(value) }),
        });
      }
      if (style === "j" || style === "double" || style === "shelf") {
        rows.push({
          id: "skadisTip",
          label: t("prop.skadisTip"),
          value: normalizeSkadisTip(shape.skadisTip),
          min: 0,
          max: MAX_SKADIS_TIP,
          step: 0.5,
          hint: t("skadis.tipHint"),
          onChange: (value) => onUpdate({ skadisTip: normalizeSkadisTip(value) }),
        });
      }
      if (style === "fork") {
        rows.push({
          id: "skadisForkGap",
          label: t("prop.skadisForkGap"),
          value: normalizeSkadisForkGap(shape.skadisForkGap),
          min: MIN_SKADIS_FORK_GAP,
          max: MAX_SKADIS_FORK_GAP,
          step: 0.5,
          onChange: (value) => onUpdate({ skadisForkGap: normalizeSkadisForkGap(value) }),
        });
      }
    }
    rows.push(
      skadisHookMarksRow(shape, layout, false, onUpdate),
      {
        id: "skadisClearance",
        label: t("prop.skadisClearance"),
        value: clearance,
        min: 0,
        max: MAX_SKADIS_CLEARANCE,
        step: 0.05,
        hint: t("skadis.clearanceHint"),
        onChange: (value) => {
          const next = normalizeSkadisClearance(value);
          const nextDepth = skadisDepthForPlate(plate, next, reach, snapLock);
          onUpdate({ skadisClearance: next, depth: nextDepth, size: resizedShapeSize(width, nextDepth) });
        },
      },
      {
        type: "toggle",
        id: "skadisSnapLock",
        label: t("prop.skadisSnapLock"),
        value: snapLock,
        hint: t("skadis.snapLockHint"),
        onChange: (value) => {
          // A plate too small for the tongue grows with it (skadisHookMinimum); switched off, it keeps its size.
          const least = skadisHookMinimum(value);
          const nextWidth = Math.max(least.width, width);
          const nextDepth = skadisDepthForPlate(plate, clearance, reach, value);
          onUpdate({ skadisSnapLock: value ? true : undefined, ...(value ? { width: nextWidth, height: Math.max(least.height, shape.height), depth: nextDepth, size: resizedShapeSize(nextWidth, nextDepth) } : {}) });
        },
      },
      ...skadisRoundingRows(shape, onUpdate, workspace),
    );
    return rows;
  }

  if (shape.kind === "slot") {
    // A smaller second end (#206): typed as its diameter, kept as a share of the large one, so
    // the handles scale both ends together. The centre distance sets the long side.
    const alongX = width >= depth;
    const large = alongX ? depth : width;
    const long = alongX ? width : depth;
    const tapered = taperedSlotOutline(width, depth, shape.slotEndRatio);
    const small = tapered ? tapered.r * 2 : large;
    const centreDistance = long - large / 2 - small / 2;
    const setLong = (value: number) => (alongX ? setWidth(value) : setDepth(value));
    return [
      ...roundSideProperties(shape, Math.min(width, depth), Math.min(width, depth), onUpdate),
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      {
        id: "slotSmallEnd",
        label: t("prop.slotSmallEnd"),
        value: small,
        min: Math.max(0.1, large * MIN_SLOT_END_RATIO),
        max: large,
        step: 0.1,
        onChange: (value) => {
          // The large end and the centre distance stay; the long side follows the small end.
          const ratio = normalizeSlotEndRatio(value / Math.max(0.01, large));
          const nextLong = Math.max(large, centreDistance + large / 2 + (large * ratio) / 2);
          onUpdate(alongX
            ? { slotEndRatio: ratio, width: nextLong, size: resizedShapeSize(nextLong, depth) }
            : { slotEndRatio: ratio, depth: nextLong, size: resizedShapeSize(width, nextLong) });
        },
      },
      {
        id: "slotCentreDistance",
        label: t("prop.slotCentreDistance"),
        value: Math.max(0, centreDistance),
        min: Math.max(0, large / 2 - small / 2 + 0.01),
        max: 160,
        step: 0.1,
        onChange: (value) => setLong(value + large / 2 + small / 2),
      },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ...flareProperties(shape, onUpdate, view.savedFlare),
    ];
  }

  if (shape.kind === "ellipse") {
    return [
      ...roundSideProperties(shape, width, depth, onUpdate),
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ...flareProperties(shape, onUpdate, view.savedFlare),
    ];
  }

  if (shape.kind === "ruler") {
    // Nur die Laenge ist einstellbar - Kreuzbreite und Dicke des Lineals stehen fest.
    return [
      { id: "width", label: t("prop.length"), value: width, min: 30, max: RULER_MAX_LENGTH, onChange: setWidth },
    ];
  }

  if (shape.kind === "sphere") {
    return [
      { id: "steps", label: t("prop.steps"), value: shape.steps ?? 24, min: 6, max: MAX_HIGH_RESOLUTION_STEPS, step: 1, onChange: (steps) => onUpdate({ steps: Math.round(steps) }) },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "torus") {
    const torusTubeHalf = torusTubeThickness(width, depth, torusTubeRatio(shape)) / 2;
    return [
      ...torusSideProperties(shape, width, depth, onUpdate),
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      {
        // Typed in mm, kept as a share of the outer size, so the handles scale the tube along (#981).
        id: "torusTube",
        label: t("prop.torusTube"),
        value: torusTubeThickness(width, depth, torusTubeRatio(shape)),
        min: Math.min(0.2, Math.min(width, depth) * TORUS_MAX_TUBE_RATIO),
        max: Math.min(width, depth) * TORUS_MAX_TUBE_RATIO,
        step: 0.1,
        onChange: (value) => onUpdate({
          torusTubeRatio: Math.min(TORUS_MAX_TUBE_RATIO, Math.max(TORUS_MIN_TUBE_RATIO, value / Math.max(0.01, Math.min(width, depth)))),
        }),
      },
      {
        // How far the tube's cut runs round its own middle, from the inside of the ring up over the top: 180 is the upper half.
        id: "torusAngle",
        label: t("prop.torusAngle"),
        value: normalizeTorusAngle(shape.torusAngle),
        min: MIN_TORUS_ANGLE,
        max: MAX_TORUS_ANGLE,
        step: 1,
        onChange: (value) => {
          const angle = normalizeTorusAngle(Math.round(value));
          onUpdate({ torusAngle: angle < MAX_TORUS_ANGLE ? angle : undefined });
        },
      },
      {
        // How far the ring runs round, as on a clock: from twelve o'clock clockwise; 360 is a whole ring.
        id: "torusRingAngle",
        label: t("prop.torusRingAngle"),
        value: normalizeTorusAngle(shape.torusRingAngle),
        min: MIN_TORUS_ANGLE,
        max: MAX_TORUS_ANGLE,
        step: 1,
        onChange: (value) => {
          const angle = normalizeTorusAngle(Math.round(value));
          onUpdate({ torusRingAngle: angle < MAX_TORUS_ANGLE ? angle : undefined });
        },
      },
      {
        type: "toggle",
        id: "torusHollow",
        label: t("prop.torusHollow"),
        value: shape.torusHollow === true,
        onChange: (hollow) => onUpdate({ torusHollow: hollow || undefined }),
      },
      {
        // The hollow tube's wall, under the switch it belongs to; greyed out while the tube is solid.
        id: "torusWall",
        label: t("prop.torusWall"),
        value: normalizeTorusWall(shape.torusWall, torusTubeHalf),
        min: 0.1,
        max: maxTorusWall(torusTubeHalf),
        step: 0.1,
        disabled: shape.torusHollow !== true,
        onChange: (value) => onUpdate({ torusWall: normalizeTorusWall(value, torusTubeHalf) }),
      },
    ];
  }

  if (shape.kind === "halfSphere" || shape.kind === "paraboloid") {
    return [
      { id: "steps", label: t("prop.steps"), value: shape.steps ?? 32, min: 6, max: MAX_HIGH_RESOLUTION_STEPS, step: 1, onChange: (steps) => onUpdate({ steps: Math.round(steps) }) },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "egg") {
    // The egg's own width and height are what is set; its box follows, and two halves take more room than the closed egg (Discussion #3018).
    const applyEgg = (patch: Partial<WorkplaneShape>) => {
      const next = { ...shape, ...patch };
      const own = eggSize(next);
      const box = eggFootprint(next);
      onUpdate({ ...patch, eggWidth: own.width, eggHeight: own.height, ...box, size: Math.max(box.width, box.depth) });
    };
    const plan = eggPlan(shape);
    const { joint, crack } = plan;
    const inHalves = eggHasHalves(shape);
    return [
      { id: "eggWidth", measures: ["width", "length"], label: t("prop.width"), value: plan.eggWidth, min: joint ? MIN_EGG_HALVES_WIDTH : MIN_EGG_SIZE, max: 300, ...(inHalves ? { hint: t("prop.eggSizeHint") } : {}), onChange: (value) => applyEgg({ eggWidth: value }) },
      { id: "eggHeight", measures: ["height"], label: t("prop.height"), value: plan.eggHeight, min: joint ? MIN_EGG_HALVES_HEIGHT : MIN_EGG_SIZE, max: 400, ...(inHalves ? { hint: t("prop.eggSizeHint") } : {}), onChange: (value) => applyEgg({ eggHeight: value }) },
      {
        type: "select",
        id: "eggParts",
        label: t("prop.eggParts"),
        value: plan.parts,
        options: EGG_PARTS.map((parts) => ({ value: parts, label: t(`eggParts.${parts}`) })),
        hint: t("prop.eggPartsHint"),
        onChange: (value) => applyEgg({ eggParts: normalizeEggParts(value) }),
      },
      ...(crack ? [
        { id: "eggTeeth", label: t("prop.eggTeeth"), value: crack.teeth, min: MIN_EGG_TEETH, max: MAX_EGG_TEETH, step: 1, hint: t("prop.eggTeethHint"), onChange: (value: number) => applyEgg({ eggTeeth: normalizeEggTeeth(value) }) },
        { id: "eggToothHeight", label: t("prop.eggToothHeight"), value: crack.toothHeight, min: plan.eggHeight * MIN_EGG_TOOTH_HEIGHT, max: crack.toothHeightLimit, hint: t("prop.eggToothHeightHint"), onChange: (value: number) => applyEgg({ eggToothHeight: normalizeEggToothHeight(value / plan.eggHeight) }) },
        { id: "eggCrackAt", label: t("prop.eggCrackAt"), value: crack.middle, min: crack.lowest, max: crack.highest, hint: t("prop.eggCrackAtHint"), onChange: (value: number) => applyEgg({ eggCrackAt: normalizeEggCrackAt(value / plan.eggHeight) }) },
      ] : []),
      ...(crack?.groove ? [
        { id: "eggCrackWidth", label: t("prop.eggCrackWidth"), value: crack.groove.width, min: Math.min(MIN_EGG_CRACK_WIDTH, crack.groove.widthLimit), max: crack.groove.widthLimit, step: 0.1, onChange: (value: number) => applyEgg({ eggCrackWidth: normalizeEggCrackWidth(value) }) },
        { id: "eggCrackDepth", label: t("prop.eggCrackDepth"), value: crack.groove.depth, min: Math.min(MIN_EGG_CRACK_DEPTH, crack.groove.depthLimit), max: crack.groove.depthLimit, step: 0.1, onChange: (value: number) => applyEgg({ eggCrackDepth: normalizeEggCrackDepth(value) }) },
      ] : []),
      {
        id: "eggWidest",
        label: t("prop.eggWidest"),
        value: plan.seam,
        min: plan.eggHeight * MIN_EGG_WIDEST,
        max: plan.eggHeight * MAX_EGG_WIDEST,
        hint: t("prop.eggWidestHint"),
        onChange: (value) => applyEgg({ eggWidest: normalizeEggWidest(value / plan.eggHeight) }),
      },
      {
        id: "eggBase",
        label: t("prop.eggBase"),
        value: normalizeEggBase(shape.eggBase) * plan.eggWidth,
        min: 0,
        max: plan.eggWidth * MAX_EGG_BASE,
        hint: t("prop.eggBaseHint"),
        onChange: (value) => applyEgg({ eggBase: normalizeEggBase(value / plan.eggWidth) }),
      },
      {
        id: "eggHole",
        label: t("prop.eggHole"),
        value: plan.holeRadius * 2,
        min: 0,
        max: Math.min(MAX_EGG_HOLE, plan.eggWidth * EGG_HOLE_SHARE),
        step: 0.5,
        hint: t("prop.eggHoleHint"),
        onChange: (value) => applyEgg({ eggHole: normalizeEggHole(value) }),
      },
      ...(inHalves ? [
        { id: "eggWall", label: t("prop.bentTubeWall"), value: plan.wall, min: Math.min(MIN_EGG_WALL, eggWallLimit(plan)), max: Math.min(MAX_EGG_WALL, eggWallLimit(plan)), step: 0.1, hint: t("prop.eggWallHint"), onChange: (value: number) => applyEgg({ eggWall: normalizeEggWall(value) }) },
      ] : []),
      ...(joint ? [
        { id: "eggNeck", label: t("prop.eggNeck"), value: joint.neck, min: MIN_EGG_NECK, max: Math.min(MAX_EGG_NECK, eggNeckLimit(plan.eggHeight, shape.eggWidest)), step: 0.5, hint: t("prop.eggNeckHint"), onChange: (value: number) => applyEgg({ eggNeck: normalizeEggNeck(value) }) },
        ...(joint.kind === "screw" ? [{ id: "eggPitch", label: t("prop.pitch"), value: joint.pitch, min: Math.min(MIN_EGG_PITCH, joint.pitchLimit), max: Math.max(MIN_EGG_PITCH, joint.pitchLimit), step: 0.1, onChange: (value: number) => applyEgg({ eggPitch: normalizeEggPitch(value) }) }] : []),
        { id: "eggGap", label: t("prop.bearingClearance"), value: joint.gap, min: MIN_EGG_GAP, max: joint.gapLimit, step: 0.05, hint: t("prop.eggGapHint"), onChange: (value: number) => applyEgg({ eggGap: normalizeEggGap(value) }) },
      ] : []),
    ];
  }

  if (shape.kind === "head") {
    // The head's measures are kept as shares of its size, so it keeps its look when it is resized; the fields show them in mm (Discussion #2744).
    const crown = normalizeHeadCrown(shape.headCrown);
    return [
      {
        id: "headCrown",
        label: t("prop.headCrown"),
        value: shape.height * crown,
        min: shape.height * 0.2,
        max: shape.height * 0.7,
        hint: t("prop.headCrownHint"),
        onChange: (value) => onUpdate({ headCrown: normalizeHeadCrown(value / Math.max(0.001, shape.height)) }),
      },
      {
        id: "headJaw",
        label: t("prop.headJaw"),
        value: width * normalizeHeadJaw(shape.headJaw),
        min: width * 0.3,
        max: width,
        hint: t("prop.headJawHint"),
        onChange: (value) => onUpdate({ headJaw: normalizeHeadJaw(value / Math.max(0.001, width)) }),
      },
      {
        id: "headNeck",
        label: t("prop.headNeck"),
        value: width * normalizeHeadNeck(shape.headNeck),
        min: width * 0.2,
        max: width,
        // A head made before the straight neck keeps its earlier curve, and the hint that tells of it (Discussion #2833).
        hint: t(shape.headNeckStraight ? "prop.headNeckStraightHint" : "prop.headNeckHint"),
        onChange: (value) => onUpdate({ headNeck: normalizeHeadNeck(value / Math.max(0.001, width)) }),
      },
      {
        id: "headTop",
        label: t("prop.headTop"),
        value: width * normalizeHeadTop(shape.headTop),
        min: 0,
        max: width * 0.9,
        hint: t("prop.headTopHint"),
        onChange: (value) => onUpdate({ headTop: normalizeHeadTop(value / Math.max(0.001, width)) }),
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 400, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 400, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 400, onChange: setHeight },
      ...roundSideProperties(shape, width, depth, onUpdate),
    ];
  }

  if (shape.kind === "curvedCone") {
    // The top is kept as a share of the bottom, so the cone keeps its look when it is resized; the field shows it in mm.
    const top = normalizeCurvedConeTop(shape.curvedConeTop);
    return [
      {
        id: "curvedConeTop",
        label: t("prop.curvedConeTop"),
        value: width * top,
        min: 0,
        max: width,
        hint: t("prop.curvedConeTopHint"),
        onChange: (value) => onUpdate({ curvedConeTop: normalizeCurvedConeTop(value / Math.max(0.001, width)) }),
      },
      {
        id: "curvedConeBend",
        label: t("prop.curvedConeBend"),
        value: Math.round(normalizeCurvedConeBend(shape.curvedConeBend) * 100),
        min: -100,
        max: 100,
        step: 1,
        hint: t("prop.curvedConeBendHint"),
        onChange: (value) => onUpdate({ curvedConeBend: normalizeCurvedConeBend(value / 100) }),
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ...roundSideProperties(shape, width, depth, onUpdate),
    ];
  }

  if (shape.kind === "cone") {
    return [
      {
        id: "topRadius",
        label: t("prop.topRadius"),
        value: shape.topRadius ?? 0,
        min: 0,
        max: 40,
        onChange: (topRadius) => onUpdate(
          shape.baseRadius === 0 && topRadius > 0
            ? { topRadius, width: topRadius * 2, depth: topRadius * 2, size: resizedShapeSize(topRadius * 2, topRadius * 2) }
            : { topRadius },
        ),
        // Width and length are the base circle's; a top wider than the base reaches past them (#1477).
        // On a tip-down cone (baseRadius 0) there is no base circle, so width and length follow the top circle.
        ...(shape.baseRadius === 0
          ? { hint: t("prop.coneTopRadiusTipDownHint") }
          : (shape.topRadius ?? 0) > (shape.baseRadius ?? baseWidth / 2)
            ? { hint: t("prop.coneTopRadiusHint") }
            : {}),
      },
      { id: "baseRadius", label: t("prop.baseRadius"), value: shape.baseRadius ?? baseWidth / 2, min: MIN_SHAPE_SIZE, max: 80, onChange: setBaseRadius },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setConeWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ...roundSideProperties(shape, width, depth, onUpdate),
    ];
  }

  if (shape.kind === "polygon") {
    const sides = shape.sides ?? 6;
    // A flat side in front instead of a corner (Discussion #1787): the corners stand half a side step further round.
    const flat = Boolean(shape.polygonFlat);
    // The Roof (#1931) keeps its three sides and lies on one of them: no side count and no flat side. Its measures
    // are named by the way they run on the plate by withOrientedMeasures (#230), as for any body turned on its side.
    if (shape.polygonRoof) {
      return [
        {
          id: "cornerFillet",
          label: t("prop.cornerFillet"),
          value: normalizePolygonCornerRadius(shape.cornerFillet, width, depth, sides, flat),
          min: 0,
          max: Math.max(0.01, maxPolygonCornerRadius(width, depth, sides, flat)),
          step: 0.1,
          onChange: (value) => onUpdate({ cornerFillet: Math.round(normalizePolygonCornerRadius(value, width, depth, sides, flat) * 1e3) / 1e3 }),
        },
        { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
        { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
        { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ];
    }
    // A hexagon becomes the pocket for a nut (ISO 4032) in one choice: across flats, across corners and height.
    const applyNutPocket = (value: string) => {
      if (!isNutPocketSize(value)) return;
      const pocket = nutPocketFields(value, flat);
      onUpdate({ ...widthPatch(pocket.width), depth: pocket.depth, size: resizedShapeSize(pocket.width, pocket.depth), height: pocket.height }, { resizeAxis: "width" });
    };
    const nutPocketProperty: ShapePropertyConfig[] = Math.round(sides) === 6
      ? [{
          type: "select" as const,
          id: "nutPocketSize",
          label: t("prop.nutPocketSize"),
          value: nutPocketSizeFor(sides, width, depth, shape.height, flat) ?? "custom",
          options: [
            { value: "custom", label: t("port.custom") },
            ...NUT_POCKET_SIZE_ORDER.map((size) => ({ value: size, label: size })),
          ],
          hint: t("prop.nutPocketSizeHint"),
          onChange: applyNutPocket,
        }]
      : [];
    return [
      ...nutPocketProperty,
      {
        id: "sides",
        label: t("prop.sides"),
        value: shape.sides ?? 6,
        min: 3,
        max: 24,
        step: 1,
        onChange: (value) => {
          // Ein Fuenfkant hat ein anderes Verhaeltnis von Breite zu Tiefe als
          // ein Sechskant. Zieht man es nicht mit, wird aus dem gleichseitigen
          // Vieleck beim Umschalten ein gestauchtes.
          const nextSides = Math.round(value);
          const current = regularPolygonAspect(shape.sides ?? 6, polygonFlatAngle(shape.sides, flat));
          const next = regularPolygonAspect(nextSides, polygonFlatAngle(nextSides, flat));
          const nextWidth = Math.max(MIN_SHAPE_SIZE, (width / current.width) * next.width);
          const nextDepth = Math.max(MIN_SHAPE_SIZE, (depth / current.depth) * next.depth);
          onUpdate({ sides: nextSides, width: nextWidth, depth: nextDepth, size: resizedShapeSize(nextWidth, nextDepth) });
        },
      },
      {
        type: "toggle" as const,
        id: "polygonFlat",
        label: t("prop.polygonFlat"),
        hint: t("prop.polygonFlatHint"),
        value: flat,
        onChange: (value: boolean) => {
          // The body stays the one it was, turned by half a side: length and width follow, as when the number
          // of sides changes. An octagon of 26 from corner to corner then reads 24.02 from flat to flat.
          const current = regularPolygonAspect(sides, polygonFlatAngle(sides, flat));
          const next = regularPolygonAspect(sides, polygonFlatAngle(sides, value));
          const nextWidth = Math.max(MIN_SHAPE_SIZE, (width / current.width) * next.width);
          const nextDepth = Math.max(MIN_SHAPE_SIZE, (depth / current.depth) * next.depth);
          onUpdate({
            polygonFlat: value || undefined,
            width: nextWidth,
            depth: nextDepth,
            size: resizedShapeSize(nextWidth, nextDepth),
            ...((shape.cornerFillet ?? 0) > 0 ? { cornerFillet: Math.round(normalizePolygonCornerRadius(shape.cornerFillet, nextWidth, nextDepth, sides, value) * 1e3) / 1e3 } : {}),
          });
        },
      },
      {
        // The corners rounded like a Rounded box's, one radius for all; the dot on the model does the same.
        id: "cornerFillet",
        label: t("prop.cornerFillet"),
        value: normalizePolygonCornerRadius(shape.cornerFillet, width, depth, sides, flat),
        min: 0,
        max: Math.max(0.01, maxPolygonCornerRadius(width, depth, sides, flat)),
        step: 0.1,
        onChange: (value) => onUpdate({ cornerFillet: Math.round(normalizePolygonCornerRadius(value, width, depth, sides, flat) * 1e3) / 1e3 }),
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      ...flareProperties(shape, onUpdate, view.savedFlare),
    ];
  }

  if (shape.kind === "trapezohedron") {
    const sides = normalizeTrapezohedronSides(shape.sides);
    return [
      {
        id: "sides",
        label: t("prop.sides"),
        value: sides,
        min: MIN_TRAPEZOHEDRON_SIDES,
        max: MAX_TRAPEZOHEDRON_SIDES,
        step: 1,
        onChange: (value) => {
          const nextSides = normalizeTrapezohedronSides(value);
          const nextSize = trapezohedronSizeForSides(sides, nextSides, width, depth, MIN_SHAPE_SIZE);
          onUpdate({
            sides: nextSides,
            width: nextSize.width,
            depth: nextSize.depth,
            size: resizedShapeSize(nextSize.width, nextSize.depth),
          });
        },
      },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "pyramid") {
    // Null oben heisst Spitze. Alles darueber schneidet sie ab - das ist
    // dasselbe, was die Verjuengung bei den uebrigen Koerpern tut, nur kann
    // sie es hier nicht: die Spitze liegt auf der Achse, und ein Vielfaches
    // von null bleibt null.
    return [
      { id: "sides", label: t("prop.sides"), value: shape.sides ?? 4, min: 3, max: 24, step: 1, onChange: (sides) => {
        // Length and width follow, as on the Polygon: a triangle in the square of a four-sided base had unequal sides (#2790).
        const patch = pyramidSidesPatch(shape, sides, width, depth, MIN_SHAPE_SIZE);
        onUpdate({ ...patch, size: resizedShapeSize(patch.width, patch.depth) });
      } },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      {
        id: "topLength",
        label: t("prop.topLength"),
        value: normalizePyramidTop(shape.topDepth, depth),
        min: 0,
        max: Math.min(160, depth * 4),
        typedMax: depth * 4,
        onChange: (topDepth) => onUpdate({ topDepth: normalizePyramidTop(topDepth, depth) }),
      },
      {
        id: "topWidth",
        label: t("prop.topWidth"),
        value: normalizePyramidTop(shape.topWidth, width),
        min: 0,
        max: Math.min(160, width * 4),
        typedMax: width * 4,
        onChange: (topWidth) => onUpdate({ topWidth: normalizePyramidTop(topWidth, width) }),
      },
    ];
  }

  if (shape.kind === "wedge") {
    // The slope's angle beside the sizes (Discussion #1714): typed, it sets the height for the width as it stands.
    return [
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      {
        id: "wedgeAngle",
        label: t("prop.wedgeAngle"),
        value: wedgeAngle(width, shape.height),
        min: MIN_WEDGE_ANGLE,
        max: MAX_WEDGE_ANGLE,
        step: 1,
        onChange: (angle) => onUpdate({ height: Math.max(MIN_SHAPE_SIZE, wedgeHeightForAngle(width, angle)) }, { resizeAxis: "height", angle: true }),
      },
    ];
  }

  if (shape.kind === "pictureFrame") {
    // The box stretches the frame; its own settings build it anew. The three sizes say so behind their i, and the first
    // one that is stretched says it openly (Discussion #2980).
    const own = pictureFrameNaturalSize(shape.pictureFrame);
    const stretched = Math.abs(depth - own.depth) > PICTURE_FRAME_STRETCH_TOLERANCE
      ? "length"
      : Math.abs(width - own.width) > PICTURE_FRAME_STRETCH_TOLERANCE
        ? "width"
        : Math.abs(shape.height - own.height) > PICTURE_FRAME_STRETCH_TOLERANCE ? "height" : null;
    const boxHint = (id: "length" | "width" | "height") => ({
      hint: t("pictureFrame.boxHint", { width: t("pictureFrame.artWidth"), height: t("pictureFrame.artHeight") }),
      showHint: stretched === id,
    });
    return [
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 2000, ...boxHint("length"), onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 2000, ...boxHint("width"), onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 400, ...boxHint("height"), onChange: setHeight },
      ...pictureFrameProperties(shape, onUpdate, workspace),
    ];
  }

  if (shape.kind === "archPart") {
    // The box stretches the part; its own settings build it anew.
    return [
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 400, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 400, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 400, onChange: setHeight },
      ...archPartProperties(shape, onUpdate, view),
    ];
  }

  if (shape.kind === "cove") {
    // The hollow's radius beside the sizes: the smallest the sides allow unless one is set, and never below it.
    const land = coveLand(width, shape.height, shape.coveLand);
    const minRadius = coveMinRadius(width, shape.height, land);
    return [
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
      {
        id: "coveRadius",
        label: t("prop.coveRadius"),
        value: coveRadius(width, shape.height, shape.coveRadius, land),
        min: minRadius,
        // The slider reaches four times the smallest, where the hollow is nearly flat; a larger radius can be typed.
        max: minRadius * 4,
        step: 0.1,
        onChange: (radius) => onUpdate({ coveRadius: normalizeCoveRadius(width, shape.height, radius, land) }),
      },
      {
        // The two thin ends cut square, so they can be printed and a fillet has an edge to take.
        id: "coveLand",
        label: t("prop.coveLand"),
        value: land,
        min: 0,
        max: coveMaxLand(width, shape.height),
        step: 0.1,
        onChange: (value) => {
          const next = normalizeCoveLand(width, shape.height, value);
          // The radius is kept if the hollow that is left still takes it, else it becomes the smallest again.
          onUpdate({ coveLand: next, coveRadius: normalizeCoveRadius(width, shape.height, shape.coveRadius, next ?? 0) });
        },
      },
    ];
  }

  if (shape.kind === "roundRoof") {
    return [
      { id: "sides", label: t("prop.sides"), value: shape.sides ?? 64, min: 4, max: MAX_HIGH_RESOLUTION_SIDES, step: 1, onChange: (sides) => onUpdate({ sides: Math.round(sides) }) },
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    ];
  }

  if (shape.kind === "tube" || shape.kind === "ring") {
    const { profile, innerProfile } = tubeProfilesOf(shape);
    const isRoundRound = profile === "round" && innerProfile === "round";
    // The bore as a size of its own (#384), for a bushing on a shaft of a known size. It is the wall
    // seen from the other side: width minus twice the wall, so typing it sets the wall from the width.
    const wall = shape.bevel ?? 4;
    const wallLimit = Math.max(0.5, Math.min(width, depth) / 2 - 0.1);
    // The flat rectangle is the bent tube's; a straight tube is stretched by its width and depth.
    const profileOptions = BENT_TUBE_PROFILE_OPTIONS.filter((option) => option.value !== "rectangle" && option.value !== "uChannel").map((option) => ({ value: option.value, label: t(option.label) }));
    const setOuterProfile = (nextProfile: BentTubeProfile) => {
      const currentSize = tubeProfileSize(profile, width, depth);
      const regular = tubeProfileIsRegular(profile, width, depth);
      let nextWidth: number;
      let nextDepth: number;
      if (regular) {
        const box = tubeProfileFootprint(nextProfile, currentSize);
        nextWidth = box.width;
        nextDepth = box.depth;
      } else {
        const oldAspect = tubeProfileAspect(profile);
        const nextAspect = tubeProfileAspect(nextProfile);
        nextWidth = (width / oldAspect.width) * nextAspect.width;
        nextDepth = (depth / oldAspect.depth) * nextAspect.depth;
      }
      const nextSize = tubeProfileSize(nextProfile, nextWidth, nextDepth);
      const nextLimits = tubeProfileWallLimits(nextProfile, innerProfile, nextSize, roundSideCount(shape.sides, nextWidth, nextDepth));
      const clampedWall = clamp(wall, nextLimits.min, nextLimits.max);
      // Every measure here is worked out for the new profile: "Keep proportions" must not scale the others along by the
      // width's step, or a round tube turned hexagonal grew in depth and height too (Antigravity, round 34).
      // `angle` is the update option that keeps the proportions out while the width's side still anchors.
      onUpdate({
        bentTubeProfile: nextProfile === "round" ? undefined : nextProfile,
        ...footprintPatch(nextWidth, nextDepth),
        ...(innerProfile !== "none" ? { bevel: clampedWall } : {}),
      }, { resizeAxis: "width", angle: true });
    };
    const setInnerProfile = (nextInner: BentTubeInnerProfile) => {
      const currentSize = tubeProfileSize(profile, width, depth);
      const patch: Partial<WorkplaneShape> = {
        bentTubeInnerProfile: nextInner === "round" ? undefined : nextInner,
      };
      if (nextInner !== "none") {
        const nextLimits = tubeProfileWallLimits(profile, nextInner, currentSize, roundSideCount(shape.sides, width, depth));
        patch.bevel = clamp(wall, nextLimits.min, nextLimits.max);
      }
      onUpdate(patch);
    };
    const profileProperties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "bentTubeProfile",
        label: t("prop.bentTubeProfile"),
        value: profile,
        options: profileOptions,
        onChange: (value) => setOuterProfile(value as BentTubeProfile),
      },
      {
        type: "select",
        id: "bentTubeInnerProfile",
        label: t("prop.bentTubeInnerProfile"),
        value: innerProfile,
        options: [{ value: "none", label: t("bentTube.innerNone") }, ...profileOptions],
        onChange: (value) => setInnerProfile(value as BentTubeInnerProfile),
      },
    ];
    if (isRoundRound && Math.abs(width - depth) < 0.01) {
      // A round tube has one outer diameter, and outer, inner and wall follow one another whatever is typed
      // first (see tubeDiameters.ts); the two sides Length and Width only come back for an oval one.
      const inner = tubeInnerDiameter(width, wall);
      const matchedWasher = washerSizeFor(width, inner, shape.height);
      const showWasher = shape.washer === true || matchedWasher !== null;
      const keepWasher = showWasher ? { washer: true as const } : {};
      // The measure typed last stays and the third follows (Discussion #2062).
      const typeMeasure = (measure: TubeMeasure, value: number) => {
        const next = tubeAfterTyped(measure, value, { outer: width, wall }, tubeTyped(shape.id));
        rememberTubeTyped(shape.id, measure, next);
        if (next.outer === width) onUpdate({ bevel: next.wall, ...keepWasher });
        else onUpdate({ ...footprintPatch(next.outer, next.outer), bevel: next.wall, ...keepWasher }, { resizeAxis: "width" });
      };
      const setTubeHeight = showWasher ? (nextHeight: number) => onUpdate({ height: nextHeight, washer: true }, { resizeAxis: "height" }) : setHeight;
      const innerKeepsWall = tubeKeptMeasure("inner", { outer: width, wall }, tubeTyped(shape.id)) === "wall";
      // A washer is a tube of its screw size's measures (ISO 7089, #1052, #2556): one choice sets all three.
      const applyWasher = (value: string) => {
        if (value === "custom") {
          const asset = shapeDefaultsAsset(shape.kind);
          if (!asset) return;
          const fresh = makeShapeFromAsset(asset);
          onUpdate({ ...footprintPatch(shapeWidth(fresh), shapeDepth(fresh)), height: fresh.height, bevel: fresh.bevel, washer: undefined }, { resizeAxis: "width", angle: true });
          return;
        }
        if (!isWasherSize(value)) return;
        const washer = washerTubeFields(value);
        // A standard size sets all three measures: none of them is scaled along by "Keep proportions" (Antigravity, round 34).
        onUpdate({ ...footprintPatch(washer.width, washer.depth), height: washer.height, bevel: washer.bevel, washer: true }, { resizeAxis: "width", angle: true });
      };
      const washerProperty: ShapePropertyConfig[] = showWasher
        ? [{
            type: "select" as const,
            id: "washerSize",
            label: t("prop.washerSize"),
            value: matchedWasher ?? "custom",
            options: [
              ...(matchedWasher === null ? [{ value: "custom", label: t("port.custom") }] : []),
              ...WASHER_SIZE_ORDER.map((size) => ({ value: size, label: size })),
            ],
            hint: t("prop.washerSizeHint"),
            onChange: applyWasher,
          }]
        : [];
      return [
        ...washerProperty,
        ...profileProperties,
        ...roundSideProperties(shape, width, depth, onUpdate),
        {
          id: "outerDiameter",
          label: t("prop.outerDiameter"),
          value: width,
          min: MIN_SHAPE_SIZE,
          max: 160,
          onChange: (value) => typeMeasure("outer", value),
        },
        {
          id: "innerDiameter",
          label: t("prop.innerDiameter"),
          value: inner,
          min: 0.2,
          // With the wall kept the outer diameter grows along, so the slider's end must not move with it.
          max: innerKeepsWall ? 160 : Math.max(0.2, width - 1),
          onChange: (value) => typeMeasure("inner", value),
        },
        { id: "thickness", label: t("prop.bentTubeWall"), value: wall, min: 0.5, max: 20, onChange: (value) => typeMeasure("wall", value) },
        { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setTubeHeight },
        { type: "toggle" as const, id: "tubeBoreHole", label: t("prop.tubeBoreHole"), value: shape.tubeBoreHole === true, onChange: (value: boolean) => onUpdate({ tubeBoreHole: value || undefined }) },
      ];
    }
    if (isRoundRound) {
      return [
        ...profileProperties,
        ...roundSideProperties(shape, width, depth, onUpdate),
        { id: "thickness", label: t("prop.bentTubeWall"), value: wall, min: 0.5, max: 20, onChange: (bevel) => onUpdate({ bevel }) },
        {
          id: "innerDiameter",
          label: t("prop.innerDiameter"),
          value: Math.max(0.2, width - 2 * Math.min(wall, wallLimit)),
          min: 0.2,
          max: Math.max(0.2, width - 1),
          onChange: (inner) => onUpdate({ bevel: clamp((width - inner) / 2, 0.5, wallLimit) }),
        },
        { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
        { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
        { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
        { type: "toggle" as const, id: "tubeBoreHole", label: t("prop.tubeBoreHole"), value: shape.tubeBoreHole === true, onChange: (value: boolean) => onUpdate({ tubeBoreHole: value || undefined }) },
      ];
    }
    // Straight tube with polygonal outer/inner profile or solid inner profile ("none").
    const sidesCount = roundSideCount(shape.sides, width, depth);
    const size = tubeProfileSize(profile, width, depth);
    const wallLimits = tubeProfileWallLimits(profile, innerProfile, size, sidesCount);
    const regular = tubeProfileIsRegular(profile, width, depth);
    const properties: ShapePropertyConfig[] = [...profileProperties];
    if (tubeProfileHasRoundCurve(profile, innerProfile)) {
      properties.push(...roundSideProperties(shape, width, depth, onUpdate));
    }
    if (regular) {
      properties.push({
        id: "outerDiameter",
        label: t(profile === "round" ? "prop.outerDiameter" : "prop.bentTubeAcrossFlats"),
        value: size,
        min: MIN_SHAPE_SIZE,
        max: 160,
        onChange: (nextSize) => {
          const box = tubeProfileFootprint(profile, nextSize);
          const patch: Partial<WorkplaneShape> = footprintPatch(box.width, box.depth);
          if (innerProfile !== "none") {
            const nextLimits = tubeProfileWallLimits(profile, innerProfile, nextSize, roundSideCount(shape.sides, box.width, box.depth));
            patch.bevel = clamp(wall, nextLimits.min, nextLimits.max);
          }
          onUpdate(patch, { resizeAxis: "width" });
        },
      });
    } else {
      properties.push(
        { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
        { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
      );
    }
    if (innerProfile !== "none") {
      if (regular && (innerProfile === profile || innerProfile === "round")) {
        const innerSize = tubeProfileInnerSize(profile, innerProfile, size, wall, sidesCount) ?? 0.2;
        const minInner = tubeProfileInnerSize(profile, innerProfile, size, wallLimits.max, sidesCount) ?? 0.2;
        const maxInner = tubeProfileInnerSize(profile, innerProfile, size, wallLimits.min, sidesCount) ?? Math.max(0.2, size - 0.4);
        properties.push({
          id: "innerDiameter",
          label: t(innerProfile === "round" ? "prop.innerDiameter" : "prop.bentTubeInnerAcrossFlats"),
          value: innerSize,
          min: minInner,
          max: maxInner,
          step: 0.1,
          onChange: (nextInner) => onUpdate({ bevel: tubeProfileWallForInnerSize(profile, innerProfile, size, nextInner, sidesCount) }),
        });
      }
      properties.push({
        id: "thickness",
        label: t("prop.bentTubeWall"),
        value: clamp(wall, wallLimits.min, wallLimits.max),
        min: wallLimits.min,
        max: wallLimits.max,
        step: 0.1,
        onChange: (nextWall) => onUpdate({ bevel: clamp(nextWall, wallLimits.min, wallLimits.max) }),
      });
    }
    properties.push({ id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight });
    if (innerProfile !== "none") {
      properties.push({ type: "toggle" as const, id: "tubeBoreHole", label: t("prop.tubeBoreHole"), value: shape.tubeBoreHole === true, onChange: (value: boolean) => onUpdate({ tubeBoreHole: value || undefined }) });
    }
    return properties;
  }

  if (shape.kind === "spring") {
    /*
     * The form switch (#1076): a flat spring lies on the plate, so the switch
     * also gives it a strip's measures, and back to the coil a coil's.
     */
    const spiral = shape.springForm === "flat" && shape.springPattern === "spiral";
    const formNow = spiral ? "spiral" : normalizeSpringForm(shape.springForm);
    const formSelect = {
      type: "select" as const,
      id: "springForm",
      label: t("prop.springForm"),
      value: formNow,
      options: [{ value: "coil", label: t("spring.coil") }, { value: "flat", label: t("spring.flat") }, { value: "spiral", label: t("spring.spiral") }],
      onChange: (form: string) => {
        if (form === formNow) return;
        if (form === "spiral") {
          const next = { springEnds: normalizeFlatSpringEnds(shape.springEnds), springWire: DEFAULT_SPIRAL_SPRING_WIRE, springTurns: DEFAULT_SPIRAL_SPRING_TURNS, springInner: DEFAULT_SPIRAL_SPRING_INNER };
          const box = spiralSpringDimensions(next);
          onUpdate({ springForm: "flat", springPattern: "spiral", ...next, ...box, size: resizedShapeSize(box.width, box.depth) });
        } else if (form === "flat") {
          const { width: nextWidth, depth: nextDepth, height: nextHeight } = FLAT_SPRING_DIMENSIONS;
          onUpdate({ springForm: "flat", springPattern: undefined, width: nextWidth, depth: nextDepth, height: nextHeight, size: resizedShapeSize(nextWidth, nextDepth), springWire: DEFAULT_FLAT_SPRING_WIRE, springTurns: DEFAULT_FLAT_SPRING_TURNS });
        } else {
          const coil = shapeAssetDefaultDimensions("spring");
          onUpdate({ springForm: undefined, width: coil.width, depth: coil.depth, height: coil.height, size: resizedShapeSize(coil.width, coil.depth), springWire: DEFAULT_SPRING_WIRE, springTurns: DEFAULT_SPRING_TURNS });
        }
      },
    };
    if (spiral) {
      const settings = spiralSpringSettings(shape, width);
      const wireLimits = spiralSpringWireLimits(width, settings.ends);
      const turnLimits = spiralSpringTurnLimits(width, settings.wire, settings.ends);
      const innerLimits = spiralSpringInnerLimits(width, settings.wire, settings.turns, settings.ends);
      // Every change settles the other values into what fits, and the depth follows so that nothing is stretched.
      const change = (next: SpiralSpringFields, nextWidth = width) => {
        const fitted = spiralSpringSettings({ springEnds: settings.ends, springWire: settings.wire, springTurns: settings.turns, springInner: settings.inner, springHand: settings.hand, ...next }, nextWidth);
        const fields = { springEnds: fitted.ends, springWire: fitted.wire, springTurns: fitted.turns, springInner: fitted.inner, springHand: fitted.hand };
        const nextDepth = spiralSpringDepth(fields, nextWidth);
        return { ...fields, width: nextWidth, depth: nextDepth, size: resizedShapeSize(nextWidth, nextDepth) };
      };
      return [
        formSelect,
        {
          type: "select",
          id: "springEnds",
          label: t("prop.springEnds"),
          value: settings.ends,
          options: [{ value: "eye", label: t("spring.eye") }, { value: "tab", label: t("spring.tab") }, { value: "none", label: t("spring.none") }],
          onChange: (value) => onUpdate(change({ springEnds: normalizeFlatSpringEnds(value) })),
        },
        {
          id: "turns",
          label: t("prop.turns"),
          value: settings.turns,
          min: turnLimits.min,
          max: turnLimits.max,
          step: 1,
          onChange: (turns) => onUpdate(change({ springTurns: turns })),
        },
        {
          id: "wire",
          label: t("prop.band"),
          value: settings.wire,
          min: wireLimits.min,
          max: wireLimits.max,
          step: 0.1,
          hint: t("spring.spiralGap", { gap: lenText(spiralSpringGap(shape, width), 2) }),
          onChange: (value) => onUpdate(change({ springWire: value })),
        },
        {
          id: "innerDiameter",
          label: t("prop.innerDiameter"),
          value: settings.inner,
          min: innerLimits.min,
          max: innerLimits.max,
          step: 0.1,
          onChange: (value) => onUpdate(change({ springInner: value })),
        },
        {
          type: "select",
          id: "springHand",
          label: t("prop.springHand"),
          value: settings.hand,
          options: [{ value: "right", label: t("spring.right") }, { value: "left", label: t("spring.left") }],
          onChange: (value) => onUpdate({ springHand: normalizeSpringHand(value) }),
        },
        {
          id: "quality",
          label: t("prop.quality"),
          value: normalizeSpringQuality(shape.springQuality),
          min: MIN_SPRING_QUALITY,
          max: MAX_SPRING_QUALITY,
          step: 4,
          onChange: (quality) => onUpdate({ springQuality: normalizeSpringQuality(quality) }),
        },
        {
          id: "width",
          label: t("prop.width"),
          value: width,
          min: MIN_SHAPE_SIZE,
          max: 480,
          onChange: (value) => onUpdate(change({}, value), { resizeAxis: "width" }),
        },
        {
          id: "height",
          label: t("prop.height"),
          value: shape.height,
          min: MIN_SHAPE_SIZE,
          max: 160,
          onChange: (value) => onUpdate({ height: value }, { resizeAxis: "height" }),
        },
      ];
    }
    if (shape.springForm === "flat") {
      const flat = flatSpringSettings(shape, width, depth);
      const wireLimits = flatSpringWireLimits(width, depth, flat.pattern, flat.ends);
      const turnLimits = flatSpringTurnLimits(width, depth, flat.wire, flat.pattern, flat.ends);
      // As with the coil: band and turns move into what the new measures or settings hold.
      const fit = (nextWidth: number, nextDepth: number, pattern = flat.pattern, ends = flat.ends) => {
        const wire = normalizeFlatSpringWire(flat.wire, nextWidth, nextDepth, pattern, ends);
        return { springWire: wire, springTurns: normalizeFlatSpringTurns(flat.turns, nextWidth, nextDepth, wire, pattern, ends) };
      };
      return [
        formSelect,
        {
          type: "select",
          id: "springPattern",
          label: t("prop.springPattern"),
          value: flat.pattern,
          options: [{ value: "round", label: t("spring.round") }, { value: "zigzag", label: t("spring.zigzag") }, { value: "square", label: t("spring.square") }],
          onChange: (value) => {
            const pattern = normalizeFlatSpringPattern(value);
            onUpdate({ springPattern: pattern, ...fit(width, depth, pattern) });
          },
        },
        {
          type: "select",
          id: "springEnds",
          label: t("prop.springEnds"),
          value: flat.ends,
          options: [{ value: "eye", label: t("spring.eye") }, { value: "tab", label: t("spring.tab") }, { value: "none", label: t("spring.none") }],
          onChange: (value) => {
            const ends = normalizeFlatSpringEnds(value);
            onUpdate({ springEnds: ends, ...fit(width, depth, flat.pattern, ends) });
          },
        },
        {
          id: "turns",
          label: t("prop.bends"),
          value: flat.turns,
          min: turnLimits.min,
          max: turnLimits.max,
          step: 1,
          onChange: (turns) => onUpdate({ springTurns: normalizeFlatSpringTurns(turns, width, depth, flat.wire, flat.pattern, flat.ends) }),
        },
        {
          id: "wire",
          label: t("prop.band"),
          value: flat.wire,
          min: wireLimits.min,
          max: wireLimits.max,
          step: 0.1,
          onChange: (value) => {
            const wire = normalizeFlatSpringWire(value, width, depth, flat.pattern, flat.ends);
            onUpdate({ springWire: wire, springTurns: normalizeFlatSpringTurns(flat.turns, width, depth, wire, flat.pattern, flat.ends) });
          },
        },
        {
          id: "quality",
          label: t("prop.quality"),
          value: normalizeSpringQuality(shape.springQuality),
          min: MIN_SPRING_QUALITY,
          max: MAX_SPRING_QUALITY,
          step: 4,
          onChange: (quality) => onUpdate({ springQuality: normalizeSpringQuality(quality) }),
        },
        {
          id: "length",
          measures: ["width"],
          label: t("prop.length"),
          value: width,
          min: MIN_SHAPE_SIZE,
          max: 480,
          onChange: (value) => onUpdate({ width: value, size: resizedShapeSize(value, depth), ...fit(value, depth) }, { resizeAxis: "width" }),
        },
        {
          id: "width",
          measures: ["length"],
          label: t("prop.width"),
          value: depth,
          min: MIN_SHAPE_SIZE,
          max: 160,
          onChange: (value) => onUpdate({ depth: value, size: resizedShapeSize(width, value), ...fit(width, value) }, { resizeAxis: "depth" }),
        },
        {
          id: "height",
          label: t("prop.height"),
          value: shape.height,
          min: MIN_SHAPE_SIZE,
          max: 160,
          onChange: (value) => onUpdate({ height: value }, { resizeAxis: "height" }),
        },
      ];
    }
    const across = Math.max(width, depth);
    const settings = springSettings(shape, across, shape.height);
    const wireLimits = springWireLimits(across, shape.height);
    const turnLimits = springTurnLimits(across, shape.height, settings.wire);
    /*
     * Draht und Windungen haengen an den Massen: eine flachere Feder traegt
     * weniger Windungen, eine duennere weniger Draht. Wer an den Massen zieht,
     * bekommt sie deshalb gleich mit in die neuen Grenzen gerueckt, statt
     * einen Koerper zu sehen, der sich selbst durchdringt.
     */
    const fit = (nextWidth: number, nextDepth: number, nextHeight: number) => {
      const reach = Math.max(nextWidth, nextDepth);
      const wire = normalizeSpringWire(settings.wire, reach, nextHeight);
      return { springWire: wire, springTurns: normalizeSpringTurns(settings.turns, reach, nextHeight, wire) };
    };
    return [
      formSelect,
      {
        id: "turns",
        label: t("prop.turns"),
        value: settings.turns,
        min: turnLimits.min,
        max: turnLimits.max,
        step: 1,
        onChange: (turns) => onUpdate({ springTurns: normalizeSpringTurns(turns, across, shape.height, settings.wire) }),
      },
      {
        id: "wire",
        label: t("prop.wire"),
        value: settings.wire,
        min: wireLimits.min,
        max: wireLimits.max,
        step: 0.1,
        onChange: (value) => {
          const wire = normalizeSpringWire(value, across, shape.height);
          onUpdate({ springWire: wire, springTurns: normalizeSpringTurns(settings.turns, across, shape.height, wire) });
        },
      },
      {
        type: "select",
        id: "springHand",
        label: t("prop.springHand"),
        value: settings.hand,
        options: [{ value: "right", label: t("spring.right") }, { value: "left", label: t("spring.left") }],
        onChange: (hand) => onUpdate({ springHand: normalizeSpringHand(hand) }),
      },
      {
        id: "quality",
        label: t("prop.quality"),
        value: settings.quality,
        min: MIN_SPRING_QUALITY,
        max: MAX_SPRING_QUALITY,
        step: 4,
        onChange: (quality) => onUpdate({ springQuality: normalizeSpringQuality(quality) }),
      },
      {
        id: "length",
        label: t("prop.length"),
        value: depth,
        min: MIN_SHAPE_SIZE,
        max: 160,
        onChange: (value) => onUpdate({ depth: value, size: resizedShapeSize(width, value), ...fit(width, value, shape.height) }, { resizeAxis: "depth" }),
      },
      {
        id: "width",
        label: t("prop.width"),
        value: width,
        min: MIN_SHAPE_SIZE,
        max: 160,
        onChange: (value) => onUpdate({ width: value, size: resizedShapeSize(value, depth), ...fit(value, depth, shape.height) }, { resizeAxis: "width" }),
      },
      {
        id: "height",
        label: t("prop.height"),
        value: shape.height,
        min: MIN_SHAPE_SIZE,
        max: 160,
        onChange: (value) => onUpdate({ height: value, ...fit(width, depth, value) }, { resizeAxis: "height" }),
      },
    ];
  }

  if (shape.kind === "thread") {
    const settings = threadSettings(shape);
    // A size of the menu only as it is tapered (#1267): a straight thread at an NPT size's measures is a free one.
    const standard = threadStandardSize(settings);
    const standardSeries = standard ? threadSeriesFor(standard) : null;
    const pitchLimits = threadPitchLimits(settings.diameter);
    const headLimits = threadHeadHeightLimits(settings);
    const chamferLimits = threadChamferLimits(settings);
    const headChamferLimits = threadHeadChamferLimits(settings);
    const headDiameterLimits = threadHeadDiameterLimits(settings);
    const driveSizeLimits = threadDriveSizeLimits(settings);
    const driveDepthLimits = threadDriveDepthLimits(settings);
    const collarHeightLimits = threadCollarHeightLimits(settings);
    const collarDiameterLimits = threadCollarDiameterLimits(settings);
    // Zollgewinde werden in Gaengen je Zoll gedacht, nicht in Millimetern.
    const inchPitch = threadUsesInchPitch(settings.diameter);
    // "Frei" steht vorn, sonst sieht man es erst ganz unten nach allen Reihen (Discussion #1142).
    const sizeOptions = [
      { value: "custom", label: t("thread.customSize") },
      ...THREAD_SIZE_GROUPS.flatMap((group) => group.sizes.map((size) => ({
        value: size.id,
        label: size.id,
        group: t(THREAD_SERIES_TEXT[group.series].group),
      }))),
    ];
    // Die Hoehe des Koerpers bleibt Kopf plus Gewinde; abgefragt wird aber das
    // Gewinde, weil ein Mass, das den Kopf mitzaehlt, niemandem etwas sagt.
    const threadLength = Math.max(MIN_SHAPE_SIZE, shape.height - settings.headHeight - settings.collarHeight);
    /**
     * Breite und Tiefe stehen nicht mehr zur Wahl - sie folgen dem Durchmesser
     * und der Rolle. Wer am Durchmesser dreht, bekommt einen runden Koerper in
     * der richtigen Groesse, und der Kopf waechst mit, solange er auf seinem
     * Normmass steht.
     */
    const applyThread = (patch: Partial<ThreadSettings>, nextLength?: number, resetHeight = false) => {
      const next: ThreadSettings = { ...settings, ...patch };
      // "round" is a nut's shape only, as in threadSettings.
      if (next.role === "screw" && next.head === "round") next.head = "cylinder";
      next.diameter = normalizeThreadDiameter(next.diameter);
      next.pitch = normalizeThreadPitch(next.pitch, next.diameter);
      next.clearance = normalizeThreadClearance(next.clearance, next);
      next.boltClearance = normalizeThreadBoltClearance(next.boltClearance);
      next.axialClearance = normalizeThreadAxialClearance(next.axialClearance, next.pitch);
      // A size from the menu is one thread (#1348); otherwise the starts stay, as far as the new measures allow.
      next.starts = normalizeThreadStarts(patch.starts ?? (patch.taper || next.taper ? 1 : next.starts), next.diameter, next.pitch, next.taper);
      // The own profile keeps its proportions when the pitch changes: the depth goes with it, unless it is set in the same step.
      if (patch.pitch !== undefined && patch.depth === undefined && settings.profile === "custom") next.depth = settings.depth * (next.pitch / settings.pitch);
      next.flankAngle = normalizeThreadFlankAngle(next.flankAngle);
      next.depth = normalizeThreadDepth(next.depth, next.pitch, next.diameter, next.flankAngle);
      next.quality = normalizeThreadQuality(next.quality);
      next.chamfer = normalizeThreadChamfer(next.chamfer, { role: next.role, diameter: next.diameter, pitch: next.pitch, profile: next.profile, clearance: next.clearance });
      next.chamferLow = normalizeThreadChamfer(next.chamferLow, { role: next.role, diameter: next.diameter, pitch: next.pitch, profile: next.profile, clearance: next.clearance });
      const headBase = { role: next.role, head: next.head, diameter: next.diameter, pitch: next.pitch };
      next.headHeight = patch.headHeight !== undefined
        ? normalizeThreadHeadHeight(next.headHeight, headBase)
        : threadHeadHeightAfter(settings, { ...headBase, headHeight: next.headHeight });
      // Kopfbreite und Antrieb (#1052): gesetzte Werte bleiben, ungesetzte
      // folgen der Groesse. Eine andere Kopfform misst anders (Sechskant ueber
      // die Schluesselflaechen), ein anderer Antrieb auch - dann gilt wieder
      // das Normmass.
      const headSize = { ...headBase, headHeight: next.headHeight };
      const headChanged = next.head !== settings.head;
      const driveChanged = next.drive !== settings.drive;
      // The wings and the star knob (Discussion #2498). Another shape of the nut takes its standard size again.
      const gripInput = {
        threadNutSize: patch.nutSize ?? (headChanged ? undefined : shape.threadNutSize),
        threadWingWidth: patch.wingWidth ?? (headChanged ? undefined : shape.threadWingWidth),
        threadKnobLobes: patch.knobLobes ?? shape.threadKnobLobes,
        threadKnobNotch: patch.knobNotch ?? shape.threadKnobNotch,
      };
      const driveInput = {
        ...gripInput,
        threadHeadDiameter: patch.headDiameter ?? (headChanged ? undefined : shape.threadHeadDiameter),
        threadDrive: patch.drive ?? (headChanged ? undefined : shape.threadDrive),
        threadDriveSize: patch.driveSize ?? (headChanged || driveChanged ? undefined : shape.threadDriveSize),
        threadDriveDepth: patch.driveDepth ?? (headChanged ? undefined : shape.threadDriveDepth),
      };
      // A Torx bit the head has no wall for any more gives way to the next smaller one (#1052); a size just typed stays.
      if (patch.driveSize === undefined) driveInput.threadDriveSize = threadDriveSizeAfter(settings, driveInput, headSize);
      const driveFields = threadDriveFields(driveInput, headSize);
      Object.assign(next, threadDriveSettings({ ...gripInput, ...driveFields }, headSize));
      const gripHead = { ...headSize, headDiameter: next.headDiameter, clearance: next.clearance, chamfer: next.chamfer, chamferLow: next.chamferLow };
      const gripFields = threadGripFields(gripInput, gripHead);
      Object.assign(next, threadGripSettings(gripFields, gripHead));
      // The collar (#1152) keeps its height on another head and stays within the head's width.
      const collarHead = { ...gripHead, nutSize: next.nutSize, wingWidth: next.wingWidth, knobLobes: next.knobLobes, knobNotch: next.knobNotch };
      const collarFields = threadCollarFields({
        threadCollarHeight: patch.collarHeight ?? shape.threadCollarHeight,
        threadCollarDiameter: patch.collarDiameter ?? shape.threadCollarDiameter,
      }, collarHead);
      Object.assign(next, threadCollarSettings(collarFields, collarHead));
      // Die Kopffase haengt am Kopf: wer den Kopf flacher zieht oder auf
      // Senkkopf umschaltet, darf keine Fase behalten, die es dort nicht gibt.
      next.headChamfer = normalizeThreadHeadChamfer(next.headChamfer, { ...headSize, headDiameter: next.headDiameter, drive: next.drive, driveSize: next.driveSize, clearance: next.clearance, chamfer: next.chamfer, chamferLow: next.chamferLow, profile: next.profile, collarHeight: next.collarHeight, collarDiameter: next.collarDiameter, quality: next.quality });
      const footprint = threadNaturalFootprint(next);
      const update: Partial<WorkplaneShape> = {
        threadRole: next.role,
        threadHead: next.head,
        threadHand: next.hand,
        threadProfile: next.profile,
        threadTaper: next.taper ? true : undefined,
        threadDiameter: next.diameter,
        threadPitch: next.pitch,
        threadStarts: next.starts > 1 ? next.starts : undefined,
        threadClearance: next.clearance,
        threadBoltClearance: next.boltClearance,
        threadAxialClearance: next.axialClearance,
        // Only an own profile has them; a shape that had set them keeps them while another profile is chosen.
        threadDepth: next.profile === "custom" ? next.depth : shape.threadDepth,
        threadFlankAngle: next.profile === "custom" ? next.flankAngle : shape.threadFlankAngle,
        threadQuality: next.quality,
        threadHeadHeight: next.headHeight,
        threadChamfer: next.chamfer,
        threadChamferBottom: next.chamferLow,
        threadHeadChamfer: next.headChamfer,
        ...driveFields,
        ...gripFields,
        ...collarFields,
        width: footprint.width,
        depth: footprint.depth,
        size: resizedShapeSize(footprint.width, footprint.depth),
        height: resetHeight
          ? threadNaturalHeight(next)
          : Math.max(MIN_SHAPE_SIZE, (nextLength ?? threadLength) + next.headHeight + next.collarHeight),
      };
      // Ein Gewindeloch ist zum Abziehen da, alles andere ist Material.
      if (next.role === "bore") update.hole = true;
      else if (settings.role === "bore") update.hole = false;
      onUpdate(update);
    };
    const properties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "threadRole",
        label: t("inspector.threadRole"),
        value: settings.role,
        options: THREAD_ROLE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })),
        // A rod and a tapped hole are both a thread of any length: switching between them keeps
        // the length. A nut and a screw have their standard measure.
        onChange: (role) => {
          const nextRole = normalizeThreadRole(role);
          const freeLength = (value: ThreadRole) => value === "rod" || value === "bore";
          applyThread({ role: nextRole }, undefined, !(freeLength(settings.role) && freeLength(nextRole)));
        },
      },
    ];
    if (settings.role === "screw") {
      properties.push({
        type: "select",
        id: "threadHead",
        label: t("inspector.threadHead"),
        value: settings.head,
        options: THREAD_HEAD_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })),
        onChange: (head) => applyThread({ head: normalizeThreadHead(head) }),
      }, {
        type: "select",
        id: "threadDrive",
        label: t("inspector.threadDrive"),
        value: settings.drive,
        options: THREAD_DRIVE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })),
        onChange: (drive) => applyThread({ drive: normalizeThreadDrive(drive, settings.head) }),
      });
    }
    if (settings.role === "nut") {
      properties.push({
        type: "select",
        id: "threadNutShape",
        label: t("inspector.threadNutShape"),
        value: threadNutShape(settings.head),
        options: THREAD_NUT_SHAPE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })),
        onChange: (head) => applyThread({ head: normalizeThreadHead(head) }),
      });
    }
    properties.push(
      {
        type: "select",
        id: "threadSize",
        label: t("prop.threadSize"),
        value: standard ? standard.id : "custom",
        options: sizeOptions,
        hint: standardSeries ? t(THREAD_SERIES_TEXT[standardSeries].hint) : undefined,
        onChange: (value) => {
          const chosen = threadSizeById(value);
          // Eine G-Groesse bringt ihr Whitworth-Profil mit, eine M-, UNC- oder
          // UNF-Groesse das Spitzgewinde, ein Flaschenhals sein eigenes Profil;
          // Trapez und Rund bleiben stehen.
          if (chosen) applyThread({ ...threadSizeSettings(chosen, settings.profile, standard), starts: 1 });
        },
      },
      {
        id: "diameter",
        label: t("prop.diameter"),
        value: settings.diameter,
        min: MIN_THREAD_DIAMETER,
        max: MAX_THREAD_DIAMETER,
        step: 0.1,
        onChange: (diameter) => applyThread({ diameter }),
      },
      {
        id: "threadLength",
        measures: ["height"],
        // Eine Mutter hat keine Gewindelaenge, sie hat eine Hoehe.
        label: settings.role === "nut" ? t("prop.height") : t("prop.length"),
        value: threadLength,
        min: MIN_SHAPE_SIZE,
        max: 160,
        onChange: (length) => applyThread({}, length),
      },
    );
    const pushCollar = (hint?: string) => {
      if (collarHeightLimits.max <= 0) return;
      properties.push({
        id: "collarHeight",
        label: t("prop.collarHeight"),
        value: settings.collarHeight,
        min: collarHeightLimits.min,
        max: collarHeightLimits.max,
        step: 0.1,
        hint,
        onChange: (collarHeight) => applyThread({ collarHeight }),
      });
      if (settings.collarHeight > 0) {
        properties.push({
          id: "collarDiameter",
          label: t("prop.collarDiameter"),
          value: settings.collarDiameter,
          min: collarDiameterLimits.min,
          max: collarDiameterLimits.max,
          step: 0.1,
          onChange: (collarDiameter) => applyThread({ collarDiameter }),
        });
      }
    };
    // The wings' width, the knob's points and notches (Discussion #2498), on a nut and on a screw's head alike.
    const pushGrip = () => {
      if (settings.head === "wing" || settings.head === "hammer") {
        const limits = threadWingWidthLimits(settings);
        properties.push({
          id: "wingWidth",
          label: t(settings.head === "hammer" ? "prop.headWidth" : "prop.wingWidth"),
          value: settings.wingWidth,
          min: limits.min,
          max: limits.max,
          step: 0.1,
          onChange: (wingWidth) => applyThread({ wingWidth }),
        });
      }
      if (settings.head === "knob") {
        const limits = threadKnobNotchLimits(settings);
        properties.push({
          id: "knobLobes",
          label: t("prop.knobLobes"),
          value: settings.knobLobes,
          min: MIN_KNOB_LOBES,
          max: MAX_KNOB_LOBES,
          step: 1,
          onChange: (knobLobes) => applyThread({ knobLobes: Math.round(knobLobes) }),
        }, {
          id: "knobNotch",
          label: t("prop.knobNotch"),
          value: settings.knobNotch,
          min: limits.min,
          max: limits.max,
          step: 0.1,
          hint: t("prop.knobNotchHint"),
          onChange: (knobNotch) => applyThread({ knobNotch }),
        });
      }
    };
    if (settings.role === "nut" && (settings.head === "wing" || settings.head === "knob" || settings.head === "round")) {
      const limits = threadNutSizeLimits(settings);
      properties.push({
        id: "nutSize",
        label: t(settings.head === "wing" ? "prop.headSpan" : settings.head === "round" ? "prop.outerDiameter" : "prop.knobDiameter"),
        value: settings.nutSize,
        min: limits.min,
        max: limits.max,
        step: 0.1,
        hint: t(settings.head === "round" ? "prop.roundNutSizeHint" : "prop.nutSizeHint"),
        onChange: (nutSize) => applyThread({ nutSize }),
      });
      pushGrip();
    }
    // A nut's collar (#1175) stands on its top face, the height above it counted apart from the body's.
    if (settings.role === "nut") pushCollar();
    if (settings.role === "screw") {
      properties.push({
        id: "headHeight",
        label: t("prop.headHeight"),
        value: settings.headHeight,
        min: headLimits.min,
        max: headLimits.max,
        step: 0.1,
        onChange: (headHeight) => applyThread({ headHeight }),
      });
      // Den Senkkopf legt seine Hoehe fest; Zylinder- und Sechskantkopf haben eine eigene Breite (#1052).
      if (settings.head !== "countersunk") {
        properties.push({
          id: "headDiameter",
          label: t(settings.head === "hex" || settings.head === "square" || settings.head === "flange" ? "prop.headAcrossFlats" : settings.head === "wing" ? "prop.headSpan" : settings.head === "hammer" ? "prop.headLength" : "prop.headDiameter"),
          value: settings.headDiameter,
          min: headDiameterLimits.min,
          max: headDiameterLimits.max,
          step: 0.1,
          onChange: (headDiameter) => applyThread({ headDiameter }),
        });
      }
      pushGrip();
      // A collar between head and thread (#1152): a spacer under a star knob, a shoulder under a head.
      pushCollar(t("prop.collarHeightHint"));
      if (settings.drive !== "none") {
        // The bit or key it is turned with sets the size, with room for it (#1052); slot and Phillips have no such list.
        const bit = threadDriveBitOf(settings.drive, settings.driveSize);
        // A bit a saved screw already has is named too, though the list would no longer offer it on this head.
        const offered = threadDriveBitsFor(settings);
        const bits = THREAD_DRIVE_BITS[settings.drive].filter((entry) => entry === bit || offered.includes(entry));
        if (bits.length) {
          properties.push({
            type: "select",
            id: "driveBit",
            label: t("prop.driveBit"),
            value: bit ? bit.id : "custom",
            options: [
              { value: "custom", label: t("thread.customSize") },
              ...bits.map((entry) => ({ value: entry.id, label: entry.millimetres ? `${entry.size.toLocaleString(numberLocale())} mm` : entry.id })),
            ],
            hint: t("prop.driveBitHint"),
            onChange: (value) => {
              const chosen = bits.find((entry) => entry.id === value);
              if (chosen) applyThread({ driveSize: threadDriveSizeForBit(chosen) });
            },
          });
        }
        properties.push({
          id: "driveSize",
          label: t("prop.driveSize"),
          value: settings.driveSize,
          min: driveSizeLimits.min,
          max: driveSizeLimits.max,
          step: 0.05,
          hint: t(DRIVE_SIZE_HINT[settings.drive]),
          onChange: (driveSize) => applyThread({ driveSize }),
        }, {
          id: "driveDepth",
          label: t("prop.driveDepth"),
          value: settings.driveDepth,
          min: driveDepthLimits.min,
          max: driveDepthLimits.max,
          step: 0.05,
          onChange: (driveDepth) => applyThread({ driveDepth }),
        });
      }
    }
    /*
     * Die Aussenfase gibt es am Schraubenkopf und an der Mutter: beide haben
     * eine scharfe Aussenkante an beiden Stirnflaechen, und beide sind in
     * Wirklichkeit dort gefast. Der Senkkopf ist schon ein Kegel - dort gibt
     * es nichts zu brechen, und die Grenze sagt das mit einem Hoechstwert von
     * null.
     */
    if (headChamferLimits.max > 0) {
      properties.push({
        id: "headChamfer",
        label: t(settings.role === "nut" ? "prop.rimChamfer" : "prop.headChamfer"),
        value: settings.headChamfer,
        min: headChamferLimits.min,
        max: headChamferLimits.max,
        step: 0.05,
        onChange: (headChamfer) => applyThread({ headChamfer }),
      });
    }
    properties.push(
      inchPitch
        ? {
          // Eine eigene Kennung: unter "pitch" galt die Gangzahl als Laenge,
          // trug "mm" und wurde in einem Zoll-Arbeitsbereich umgerechnet.
          id: "threadsPerInch",
          label: t("prop.threadsPerInch"),
          value: pitchToThreadsPerInch(settings.pitch),
          min: Math.max(4, Math.ceil(pitchToThreadsPerInch(pitchLimits.max))),
          max: Math.min(80, Math.floor(pitchToThreadsPerInch(pitchLimits.min))),
          step: 1,
          onChange: (perInch) => applyThread({ pitch: threadsPerInchToPitch(Math.round(perInch)) }),
        }
        : {
          id: "pitch",
          // With several starts (#1348) this is the distance from thread to thread, not how far one climbs.
          label: t(settings.starts > 1 ? "prop.threadDivision" : "prop.pitch"),
          value: settings.pitch,
          min: pitchLimits.min,
          max: pitchLimits.max,
          step: 0.05,
          onChange: (pitch) => applyThread({ pitch }),
        },
      // Starts (#1348): threads side by side, as on a lead screw. A tapered thread has one.
      ...(settings.taper ? [] : [{
        id: "threadStarts",
        label: t("prop.threadStarts"),
        value: settings.starts,
        min: 1,
        max: threadStartsLimit(settings.diameter, settings.pitch),
        step: 1,
        hint: settings.starts > 1
          ? t("thread.startsLeadHint", { lead: lenText(settings.pitch * settings.starts, 2), starts: settings.starts, pitch: lenText(settings.pitch, 2) })
          : t("thread.startsHint"),
        onChange: (starts: number) => applyThread({ starts: Math.round(starts) }),
      }]),
      {
        type: "select",
        id: "threadHand",
        label: t("prop.threadHand"),
        value: settings.hand,
        options: [{ value: "right", label: t("thread.right") }, { value: "left", label: t("thread.left") }],
        onChange: (hand) => applyThread({ hand: normalizeThreadHand(hand) }),
      },
      {
        type: "select",
        id: "threadProfile",
        label: t("prop.threadProfile"),
        value: settings.profile,
        options: THREAD_PROFILE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })),
        onChange: (profile) => applyThread({ profile: normalizeThreadProfile(profile) }),
      },
      // Tapered 1 in 16, as NPT (Discussion #1267): any profile; an NPT size turns it on.
      {
        type: "toggle",
        id: "threadTaper",
        label: t("prop.threadTaper"),
        value: settings.taper,
        onChange: (taper) => applyThread({ taper }),
      },
    );
    if (settings.profile === "custom") {
      const depthLimits = threadDepthLimits(settings.pitch, settings.diameter, settings.flankAngle);
      // Depth and core diameter are one measure said two ways: core = diameter - 2 x depth.
      properties.push(
        {
          id: "threadFlankAngle",
          label: t("prop.threadFlankAngle"),
          value: settings.flankAngle,
          min: MIN_THREAD_FLANK_ANGLE,
          max: MAX_THREAD_FLANK_ANGLE,
          step: 1,
          hint: t("thread.flankAngleHint"),
          onChange: (flankAngle) => applyThread({ flankAngle }),
        },
        {
          id: "threadDepth",
          label: t("prop.threadDepth"),
          value: settings.depth,
          min: depthLimits.min,
          max: depthLimits.max,
          step: 0.05,
          onChange: (depth) => applyThread({ depth }),
        },
        {
          id: "threadCoreDiameter",
          label: t("prop.threadCoreDiameter"),
          value: settings.diameter - 2 * settings.depth,
          min: settings.diameter - 2 * depthLimits.max,
          max: settings.diameter - 2 * depthLimits.min,
          step: 0.05,
          onChange: (core) => applyThread({ depth: (settings.diameter - core) / 2 }),
        },
      );
    }
    if (settings.role === "bore" || settings.role === "nut") {
      properties.push({
        id: "clearance",
        label: t("prop.clearance"),
        value: settings.clearance,
        min: MIN_THREAD_CLEARANCE,
        // A small nut has less room between its thread and its flats than the full play.
        max: threadClearanceLimit(settings),
        step: 0.05,
        hint: t("thread.clearanceHint"),
        onChange: (clearance) => applyThread({ clearance }),
      });
      // The play along the axis (#256): the tooth of the part gets thinner, the diameter stays.
      properties.push({
        id: "axialClearance",
        label: t("prop.axialClearance"),
        value: settings.axialClearance,
        min: 0,
        max: threadAxialClearanceLimit(settings.pitch),
        step: 0.05,
        hint: t("thread.axialClearanceHint"),
        onChange: (axialClearance) => applyThread({ axialClearance }),
      });
    } else {
      // Stange und Schraube: das Spiel macht den Bolzen duenner, fuer eine
      // Mutter aus Metall, die selbst keins hat.
      properties.push({
        id: "boltClearance",
        label: t("prop.clearance"),
        value: settings.boltClearance,
        min: MIN_THREAD_BOLT_CLEARANCE,
        max: MAX_THREAD_BOLT_CLEARANCE,
        step: 0.05,
        hint: t("thread.boltClearanceHint"),
        onChange: (boltClearance) => applyThread({ boltClearance }),
      });
    }
    // A screw has a chamfer at its tip only. Every other thread has two ends, each with a chamfer of its own.
    properties.push({
      id: "chamfer",
      label: settings.role === "screw" ? t("prop.chamfer") : t("prop.threadChamferTop"),
      value: settings.chamfer,
      min: chamferLimits.min,
      max: chamferLimits.max,
      step: 0.05,
      onChange: (chamfer) => applyThread({ chamfer }),
    });
    if (settings.role !== "screw") {
      properties.push({
        id: "chamferBottom",
        label: t("prop.threadChamferBottom"),
        value: settings.chamferLow,
        min: chamferLimits.min,
        max: chamferLimits.max,
        step: 0.05,
        onChange: (chamferLow) => applyThread({ chamferLow }),
      });
    }
    properties.push({
      id: "quality",
      label: t("prop.quality"),
      value: settings.quality,
      min: MIN_THREAD_QUALITY,
      max: MAX_THREAD_QUALITY,
      step: 6,
      onChange: (quality) => applyThread({ quality }),
    });
    return properties;
  }

  if (shape.kind === "pulley") {
    // A pulley (Discussions #1319 and #2603): GT2 timing belt, V-groove or round rope groove, with optional
    // thrust rings or a ball bearing seat. Every change carries the box it gives, so nothing else rescales it.
    const measures = pulleyMeasures(shape);
    const applyPulley = (patch: Partial<WorkplaneShape>) => onUpdate({ ...patch, ...pulleyFootprint({ ...shape, ...patch }) });
    // A bore or hub asked far too wide: what the pulley then allows is its limit.
    const boreLimit = pulleyMeasures({ ...shape, pulleyBearing: "none", centerHoleSize: 1e6 }).shaftLimit;
    const hubLimit = 2 * pulleyMeasures({ ...shape, pulleyHubDiameter: 1e6 }).hubRadius;
    const pulleyProperties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "pulleyGroove",
        label: t("prop.pulleyGroove"),
        value: measures.groove,
        options: [
          { value: "gt2", label: t("prop.pulleyGrooveGt2") },
          { value: "v", label: t("prop.pulleyGrooveV") },
          { value: "round", label: t("prop.pulleyGrooveRound") },
        ],
        hint: t("inspector.pulleyGrooveHint"),
        onChange: (value) => {
          const next = normalizePulleyGroove(value);
          applyPulley({
            pulleyGroove: next === "gt2" ? undefined : next,
            ...(next !== "gt2" && shape.pulleyDiameter === undefined ? { pulleyDiameter: DEFAULT_PULLEY_DIAMETER } : {}),
            ...(next === "v" && shape.pulleyGrooveAngle === undefined ? { pulleyGrooveAngle: DEFAULT_PULLEY_GROOVE_ANGLE } : {}),
            ...(next === "v" && shape.pulleyGrooveDepth === undefined ? { pulleyGrooveDepth: DEFAULT_PULLEY_GROOVE_DEPTH } : {}),
            ...(next === "v" && shape.pulleyGrooveWidth === undefined ? { pulleyGrooveWidth: DEFAULT_PULLEY_GROOVE_WIDTH } : {}),
            ...(next === "round" && shape.pulleyRopeDiameter === undefined ? { pulleyRopeDiameter: DEFAULT_PULLEY_ROPE_DIAMETER } : {}),
          });
        },
      },
    ];

    if (measures.groove === "gt2") {
      pulleyProperties.push(
        {
          id: "teeth",
          measures: ["width", "length"],
          label: t("prop.teeth"),
          value: measures.teeth,
          min: MIN_PULLEY_TEETH,
          max: MAX_PULLEY_TEETH,
          step: 1,
          hint: t("inspector.pulleyHint", { outside: lenText(Math.round(measures.outsideRadius * 200) / 100, 2), pitch: lenText(Math.round(pulleyPitchDiameter(measures.teeth) * 100) / 100, 2) }),
          onChange: (value) => applyPulley({ teeth: normalizePulleyTeeth(value) }),
        },
        {
          id: "pulleyBeltWidth",
          measures: ["height"],
          label: t("prop.pulleyBeltWidth"),
          value: measures.beltWidth,
          min: MIN_PULLEY_BELT_WIDTH,
          max: MAX_PULLEY_BELT_WIDTH,
          typedMax: MAX_PULLEY_BELT_WIDTH,
          step: 0.5,
          hint: t("inspector.pulleyBeltHint"),
          onChange: (value) => applyPulley({ pulleyBeltWidth: value }),
        },
      );
    } else if (measures.groove === "v") {
      pulleyProperties.push(
        {
          id: "pulleyDiameter",
          measures: ["width", "length"],
          label: t("prop.pulleyDiameter"),
          value: measures.grooveDiameter,
          min: MIN_PULLEY_DIAMETER,
          max: MAX_PULLEY_DIAMETER,
          step: 0.5,
          hint: t("inspector.pulleyDiameterHint", { outside: lenText(Math.round(measures.outsideRadius * 200) / 100, 2) }),
          onChange: (value) => applyPulley({ pulleyDiameter: value }),
        },
        {
          id: "pulleyGrooveAngle",
          label: t("prop.pulleyGrooveAngle"),
          value: measures.grooveAngle,
          min: MIN_PULLEY_GROOVE_ANGLE,
          max: MAX_PULLEY_GROOVE_ANGLE,
          step: 1,
          hint: t("inspector.pulleyGrooveAngleHint"),
          onChange: (value) => applyPulley({ pulleyGrooveAngle: value }),
        },
        {
          id: "pulleyGrooveDepth",
          label: t("prop.pulleyGrooveDepth"),
          value: measures.grooveDepth,
          min: MIN_PULLEY_GROOVE_DEPTH,
          max: MAX_PULLEY_GROOVE_DEPTH,
          step: 0.5,
          hint: t("inspector.pulleyGrooveDepthHint"),
          onChange: (value) => applyPulley({ pulleyGrooveDepth: value }),
        },
        {
          id: "pulleyGrooveWidth",
          measures: ["height"],
          label: t("prop.pulleyGrooveWidth"),
          value: measures.grooveWidth,
          min: MIN_PULLEY_GROOVE_WIDTH,
          max: MAX_PULLEY_GROOVE_WIDTH,
          typedMax: MAX_PULLEY_GROOVE_WIDTH,
          step: 0.5,
          hint: t("inspector.pulleyGrooveWidthHint"),
          onChange: (value) => applyPulley({ pulleyGrooveWidth: value }),
        },
      );
    } else {
      pulleyProperties.push(
        {
          id: "pulleyDiameter",
          measures: ["width", "length"],
          label: t("prop.pulleyDiameter"),
          value: measures.grooveDiameter,
          min: MIN_PULLEY_DIAMETER,
          max: MAX_PULLEY_DIAMETER,
          step: 0.5,
          hint: t("inspector.pulleyDiameterHint", { outside: lenText(Math.round(measures.flangeRadius * 200) / 100, 2) }),
          onChange: (value) => applyPulley({ pulleyDiameter: value }),
        },
        {
          id: "pulleyRopeDiameter",
          measures: ["height"],
          label: t("prop.pulleyRopeDiameter"),
          value: measures.ropeDiameter,
          min: MIN_PULLEY_ROPE_DIAMETER,
          max: MAX_PULLEY_ROPE_DIAMETER,
          step: 0.5,
          hint: t("inspector.pulleyRopeHint", { radius: lenText(Math.round(measures.ropeGrooveRadius * 100) / 100, 2) }),
          onChange: (value) => applyPulley({ pulleyRopeDiameter: value }),
        },
      );
    }

    const bearingHint = measures.bearingFit === "tooWide"
      ? t("inspector.pulleyBearingTooWide", { min: lenText(Math.ceil(measures.bearingMinDiameter * 10) / 10) })
      : measures.bearingFit === "tooThin"
        ? t("inspector.pulleyBearingTooThin", { min: lenText(Math.ceil(measures.bearingMinHeight * 10) / 10) })
        : t("inspector.pulleyBearingHint");

    pulleyProperties.push({
      type: "select",
      id: "pulleyBearing",
      label: t("prop.pulleyBearing"),
      value: measures.bearingKind,
      options: [
        { value: "none", label: t("prop.pulleyBearingNone") },
        ...PULLEY_BEARING_SPECS.map((spec) => ({ value: spec.id, label: `${spec.id} (${spec.bore} × ${spec.od} × ${spec.width} mm)` })),
      ],
      hint: bearingHint,
      onChange: (value) => {
        const next = normalizePulleyBearing(value);
        applyPulley({ pulleyBearing: next === "none" ? undefined : next, ...(next === "none" ? { pulleyBearingCount: undefined } : {}) });
      },
    });

    if (measures.bearingKind !== "none") {
      const spec = pulleyBearingSpec(measures.bearingKind);
      const countWanted = normalizePulleyBearingCount(shape.pulleyBearingCount);
      const doubleMin = spec ? 2 * spec.width + MIN_BEARING_SHOULDER : 0;
      pulleyProperties.push(
        {
          type: "select",
          id: "pulleyBearingCount",
          label: t("prop.pulleyBearingCount"),
          value: String(countWanted),
          options: [
            { value: "1", label: t("prop.pulleyBearingOne") },
            { value: "2", label: t("prop.pulleyBearingTwo") },
          ],
          hint: countWanted === 2 && !measures.bearingDoubleFits && measures.bearingFit === "ok"
            ? t("inspector.pulleyBearingDoubleTooThin", { min: lenText(Math.ceil(doubleMin * 10) / 10) })
            : t("inspector.pulleyBearingCountHint"),
          onChange: (value) => applyPulley({ pulleyBearingCount: value === "2" ? 2 : undefined }),
        },
        {
          id: "boreClearance",
          label: t("prop.pulleyBearingClearance"),
          value: normalizeBoreClearance(shape.boreClearance),
          min: 0,
          max: MAX_BORE_CLEARANCE,
          step: 0.05,
          hint: t("inspector.pulleyBearingClearanceHint"),
          onChange: (value) => {
            const clearance = normalizeBoreClearance(value);
            applyPulley({ boreClearance: clearance > 0 ? clearance : undefined });
          },
        },
      );
    } else {
      pulleyProperties.push(
        {
          id: "centerHole",
          label: t("prop.centerHole"),
          value: measures.shaftDiameter,
          min: 0,
          max: boreLimit,
          step: 0.1,
          onChange: (value) => applyPulley({ centerHoleSize: Math.min(value, boreLimit) }),
        },
        ...shaftBoreProperties(shape, measures.shaftDiameter, boreLimit, (patch) => applyPulley(patch.centerHoleSize === undefined ? patch : { ...patch, centerHoleSize: Math.min(patch.centerHoleSize, boreLimit) }), workspace),
      );
    }

    pulleyProperties.push({
      id: "pulleyFlange",
      label: t("prop.pulleyFlange"),
      value: measures.flange,
      min: 0,
      max: MAX_PULLEY_FLANGE,
      step: 0.1,
      hint: t("inspector.pulleyFlangeHint"),
      onChange: (value) => applyPulley({ pulleyFlange: value }),
    });
    if (measures.flange > 0 && measures.groove !== "v") {
      pulleyProperties.push({
        id: "pulleyFlangeRise",
        label: t("prop.pulleyFlangeRise"),
        value: measures.flangeRadius - measures.outsideRadius,
        min: MIN_PULLEY_FLANGE_RISE,
        max: MAX_PULLEY_FLANGE_RISE,
        step: 0.1,
        onChange: (value) => applyPulley({ pulleyFlangeRise: value }),
      });
    }
    pulleyProperties.push({
      id: "pulleyHubHeight",
      label: t("prop.pulleyHubHeight"),
      value: measures.hubHeight,
      min: 0,
      max: MAX_PULLEY_HUB_HEIGHT,
      step: 0.5,
      hint: t("inspector.pulleyHubHint"),
      onChange: (value) => applyPulley({ pulleyHubHeight: value }),
    });
    if (measures.hubHeight > 0) {
      pulleyProperties.push({
        id: "pulleyHubDiameter",
        label: t("prop.pulleyHubDiameter"),
        value: 2 * measures.hubRadius,
        min: MIN_SHAPE_SIZE,
        max: hubLimit,
        step: 0.1,
        onChange: (value) => applyPulley({ pulleyHubDiameter: Math.min(value, hubLimit) }),
      });
    }

    if (measures.bearingKind === "none") {
      pulleyProperties.push({
        type: "toggle",
        id: "pulleyThrustRing",
        label: t("prop.pulleyThrustRing"),
        value: Boolean(shape.pulleyThrustRing),
        hint: t("inspector.pulleyThrustRingHint"),
        onChange: (enabled) => applyPulley({
          pulleyThrustRing: enabled ? true : undefined,
          ...(enabled && shape.pulleyThrustRingHeight === undefined ? { pulleyThrustRingHeight: DEFAULT_PULLEY_THRUST_RING_HEIGHT } : {}),
        }),
      });
      if (shape.pulleyThrustRing && measures.thrustRingHeight > 0) {
        const ringMin = Math.ceil(measures.thrustRingMinDiameter * 10) / 10;
        const ringMax = Math.max(ringMin, Math.floor(measures.thrustRingMaxDiameter * 10) / 10);
        pulleyProperties.push(
          {
            id: "pulleyThrustRingHeight",
            label: t("prop.pulleyThrustRingHeight"),
            value: measures.thrustRingHeight,
            min: MIN_PULLEY_THRUST_RING_HEIGHT,
            max: MAX_PULLEY_THRUST_RING_HEIGHT,
            step: 0.1,
            hint: t("inspector.pulleyThrustRingHeightHint"),
            onChange: (value) => applyPulley({ pulleyThrustRingHeight: value }),
          },
          {
            id: "pulleyThrustRingDiameter",
            label: t("prop.pulleyThrustRingDiameter"),
            value: Math.round(2 * measures.thrustRingRadius * 100) / 100,
            min: ringMin,
            max: ringMax,
            step: 0.5,
            hint: t("inspector.pulleyThrustRingDiameterHint"),
            onChange: (value) => applyPulley({ pulleyThrustRingDiameter: value }),
          },
        );
      }
    }

    return pulleyProperties;
  }

  if (shape.kind === "bearing") {
    const measures = bearingMeasures(shape);
    const applyBearing = (patch: Partial<WorkplaneShape>) => onUpdate({ ...patch, ...bearingFootprint({ ...shape, ...patch }) });
    const matchedPreset = BEARING_PRESETS.find((preset) => (
      Math.abs(preset.bore - measures.bore) < 1e-3 &&
      Math.abs(preset.outerDiameter - measures.outerDiameter) < 1e-3 &&
      Math.abs(preset.width - measures.width) < 1e-3
    ));
    const wallText = lenText(Math.round(Math.min(measures.wallInner, measures.wallOuter) * 100) / 100, 2);
    const bearingProperties: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "bearingPreset",
        label: t("prop.bearingPreset"),
        value: matchedPreset?.id ?? "custom",
        options: [
          ...BEARING_PRESETS.map((preset) => ({
            value: preset.id,
            label: `${preset.id} (${preset.bore} × ${preset.outerDiameter} × ${preset.width} mm)`,
          })),
          ...(matchedPreset ? [] : [{ value: "custom", label: t("prop.bearingPresetCustom") }]),
        ],
        hint: t("inspector.bearingPresetHint"),
        onChange: (value) => {
          const preset = BEARING_PRESETS.find((entry) => entry.id === value);
          if (!preset) return;
          applyBearing({
            bearingBore: preset.bore,
            bearingOuterDiameter: preset.outerDiameter,
            bearingWidth: preset.width,
          });
        },
      },
      {
        id: "bearingBore",
        label: t("prop.bearingBore"),
        value: measures.bore,
        min: MIN_BEARING_BORE,
        max: Math.max(MIN_BEARING_BORE, Math.floor(measures.maxBore * 10) / 10),
        step: 0.5,
        hint: t("inspector.bearingBoreHint", { wall: wallText }),
        onChange: (value) => applyBearing({ bearingBore: value }),
      },
      {
        id: "bearingOuterDiameter",
        measures: ["width", "length"],
        label: t("prop.bearingOuterDiameter"),
        value: measures.outerDiameter,
        min: MIN_BEARING_OUTER_DIAMETER,
        max: MAX_BEARING_OUTER_DIAMETER,
        step: 0.5,
        hint: t("inspector.bearingOuterDiameterHint"),
        onChange: (value) => applyBearing({ bearingOuterDiameter: value }),
      },
      {
        id: "bearingWidth",
        measures: ["height"],
        label: t("prop.bearingWidth"),
        value: measures.width,
        min: MIN_BEARING_WIDTH,
        max: MAX_BEARING_WIDTH,
        // Typed past its end it was stored as typed, while the body stops here.
        typedMax: MAX_BEARING_WIDTH,
        step: 0.5,
        hint: t("inspector.bearingWidthHint"),
        onChange: (value) => applyBearing({ bearingWidth: value }),
      },
      {
        id: "bearingClearance",
        label: t("prop.bearingClearance"),
        value: measures.clearance,
        min: MIN_BEARING_CLEARANCE,
        max: Math.max(MIN_BEARING_CLEARANCE, Math.floor(measures.maxClearance * 100) / 100),
        step: 0.05,
        hint: t("inspector.bearingClearanceHint"),
        onChange: (value) => applyBearing({ bearingClearance: value }),
      },
      {
        id: "bearingRidgeDepth",
        label: t("prop.bearingRidgeDepth"),
        value: measures.ridgeDepth,
        min: MIN_BEARING_RIDGE_DEPTH,
        max: Math.max(MIN_BEARING_RIDGE_DEPTH, Math.floor(measures.maxRidgeDepth * 100) / 100),
        step: 0.1,
        hint: measures.interlock > 0.05
          ? t("inspector.bearingRidgeDepthHint", { interlock: lenText(Math.round(measures.interlock * 100) / 100, 2) })
          : t("inspector.bearingRidgeDepthLooseHint"),
        onChange: (value) => applyBearing({ bearingRidgeDepth: value }),
      },
    ];
    return bearingProperties;
  }

  if (shape.kind === "patties") {
    // Patties, the pattern plate: a pattern of figures on a plate, all of it from these settings. The rows follow
    // the pattern - each one shows only what it reads - and the first says what came of it.
    const settings = pattiesSettingsOfShape(shape);
    const set = (change: Partial<PattiesSettings>) => {
      // The plate's size as it is now: an outline that is even stays even when it changes (#2055).
      const patch = pattiesShapePatch({ patties: shape.patties, width: baseWidth, depth: baseDepth }, change);
      onUpdate(patch.width !== undefined && patch.depth !== undefined
        ? { patties: patch.patties, width: patch.width, depth: patch.depth, size: resizedShapeSize(patch.width, patch.depth) }
        : { patties: patch.patties });
    };
    const uses = (field: Parameters<typeof pattiesPatternUses>[1]) => pattiesPatternUses(settings.pattern, field);
    const fan = settings.outline === "fan";
    const rings = !fan && settings.layout === "polar";
    const plated = settings.mode !== "pieces";
    const fixed = pattiesPatternFixed(settings.pattern);
    const result = pattiesFigures(pattiesPlanOfShape(shape, baseWidth, baseDepth, shape.height));
    const countHint = result.tooMany
      ? t("patties.tooManyHint")
      : result.figures === 0
        ? t(fixed ? "patties.noFiguresFixedHint" : "patties.noFiguresHint")
        : t("patties.figuresHint", { count: String(result.figures), share: String(Math.round(result.share * 100)) });
    const resultHint = settings.pattern === "pegboard" ? `${t("patties.pegboardHint")} ${countHint}` : countHint;
    const vessel = pattiesFan(settings);
    const sidesLabel: Partial<Record<PattiesSettings["pattern"], MessageKey>> = {
      dots: "prop.pattiesSides.dots",
      petals: "prop.pattiesSides.petals",
      waves: "prop.pattiesSides.waves",
      weave: "prop.pattiesSides.weave",
    };
    const amountLabel: Partial<Record<PattiesSettings["pattern"], MessageKey>> = {
      dots: "prop.pattiesAmount.dots",
      petals: "prop.pattiesAmount.petals",
      scales: "prop.pattiesAmount.scales",
      waves: "prop.pattiesAmount.waves",
      cells: "prop.pattiesAmount.cells",
      diamonds: "prop.pattiesAmount.diamonds",
      herringbone: "prop.pattiesAmount.herringbone",
      rays: "prop.pattiesAmount.rays",
    };
    // One's own figure is offered once there is one: it stays with the plate while a ready one is shown.
    const motifs = PATTIES_MOTIFS.filter((value) => value !== "custom" || Boolean(settings.motifLoops?.length));
    const shownMotif = settings.motif === "custom" && !settings.motifLoops?.length ? "heart" : settings.motif;
    const rows: ShapePropertyConfig[] = [
      {
        type: "select",
        id: "pattiesPattern",
        label: t("prop.pattiesPattern"),
        // One list for every shape there is (Discussion #2055): first the patterns whose shapes fill the plate
        // together, then the ready figures that are laid out in rows or rings, each under its own heading. A figure
        // stands in the list as "motif:" and its name; one's own is offered once there is one.
        value: settings.pattern === "motif" ? `${MOTIF_CHOICE}${shownMotif}` : settings.pattern,
        options: [
          ...PATTIES_PATTERNS.filter((value) => value !== "motif").map((value) => ({ value, label: t(`patties.pattern.${value}`), group: t("patties.group.patterns") })),
          ...motifs.map((value) => ({ value: `${MOTIF_CHOICE}${value}`, label: t(`patties.motif.${value}`), group: t("patties.group.figures") })),
        ],
        hint: resultHint,
        // A pattern starts from the settings that make it look like itself; the plate, its outline and the way
        // it is built stay as they are. Going from one figure to another keeps the rest of the figures' settings.
        onChange: (value) => {
          if (!value.startsWith(MOTIF_CHOICE)) {
            set({ ...PATTIES_PRESETS[value as PattiesSettings["pattern"]], pattern: value as PattiesSettings["pattern"] });
            return;
          }
          const motif = value.slice(MOTIF_CHOICE.length) as PattiesSettings["motif"];
          set(settings.pattern === "motif" ? { motif } : { ...PATTIES_PRESETS.motif, pattern: "motif", motif });
        },
        // The button that loads one's own figure stands right under the list, not at the end of the settings
        // (Discussion #2055).
        after: settings.pattern === "motif"
          ? (disabled) => <PattiesMotifLoader key={`pattiesMotifLoader-${shape.id}`} disabled={disabled} onLoaded={(motifLoops) => set({ motif: "custom", motifLoops })} />
          : undefined,
      },
      {
        type: "select",
        id: "pattiesMode",
        label: t("prop.pattiesMode"),
        value: settings.mode,
        options: PATTIES_MODES.map((value) => ({ value, label: t(`patties.mode.${value}`) })),
        hint: t(`patties.modeHint.${settings.mode}`),
        onChange: (value) => set({ mode: value as PattiesSettings["mode"] }),
      },
      {
        type: "select",
        id: "pattiesOutline",
        label: t("prop.pattiesOutline"),
        value: settings.outline,
        options: PATTIES_OUTLINES.map((value) => ({ value, label: t(`patties.outline.${value}`) })),
        hint: fan
          ? t(vessel.straight ? "patties.fanStraightHint" : "patties.fanHint", { width: lenNum(vessel.width), depth: lenText(vessel.depth) })
          : undefined,
        onChange: (value) => set({ outline: value as PattiesSettings["outline"] }),
      },
    ];
    if (settings.outline === "polygon" || settings.outline === "star") {
      rows.push({
        id: "pattiesCorners",
        label: t(settings.outline === "star" ? "prop.pattiesPoints" : "prop.pattiesCorners"),
        value: settings.corners,
        min: PATTIES_MIN_CORNERS,
        max: PATTIES_MAX_CORNERS,
        step: 1,
        onChange: (value) => set({ corners: clamp(Math.round(value), PATTIES_MIN_CORNERS, PATTIES_MAX_CORNERS) }),
      });
    }
    if (fan) {
      rows.push(
        { id: "pattiesFanTop", label: t("prop.pattiesFanTop"), value: settings.fanTop, min: PATTIES_MIN_FAN, max: 200, step: 0.5, onChange: (value) => set({ fanTop: clamp(value, PATTIES_MIN_FAN, PATTIES_MAX_FAN) }) },
        { id: "pattiesFanBottom", label: t("prop.pattiesFanBottom"), value: settings.fanBottom, min: PATTIES_MIN_FAN, max: 200, step: 0.5, onChange: (value) => set({ fanBottom: clamp(value, PATTIES_MIN_FAN, PATTIES_MAX_FAN) }) },
        { id: "pattiesFanSide", label: t("prop.pattiesFanSide"), value: settings.fanSide, min: PATTIES_MIN_FAN, max: 300, step: 0.5, onChange: (value) => set({ fanSide: clamp(value, PATTIES_MIN_FAN, PATTIES_MAX_FAN) }) },
      );
    } else {
      rows.push({
        type: "select",
        id: "pattiesLayout",
        label: t("prop.pattiesLayout"),
        value: settings.layout,
        options: PATTIES_LAYOUTS.map((value) => ({ value, label: t(`patties.layout.${value}`) })),
        onChange: (value) => set({ layout: value as PattiesSettings["layout"] }),
      });
    }
    // A pattern with measures of its own takes as many figures as fit, and its bars are what its grid leaves.
    if (!fixed) {
      rows.push({
        id: "pattiesCount",
        label: t(rings ? "prop.pattiesCountRing" : "prop.pattiesCount"),
        value: settings.count,
        min: PATTIES_MIN_COUNT,
        max: PATTIES_MAX_COUNT,
        step: 1,
        onChange: (value) => set({ count: value }),
      });
    }
    if (uses("rows")) {
      rows.push({ id: "pattiesRows", label: t("prop.pattiesRows"), value: settings.rows, min: 0, max: PATTIES_MAX_ROWS, step: 1, hint: t(settings.pattern === "rays" ? "patties.ringsHint" : "patties.rowsHint"), onChange: (value) => set({ rows: value }) });
    }
    if (!fixed) {
      rows.push({
        id: "pattiesGap",
        label: t("prop.pattiesGap"),
        value: settings.gap,
        // Grooves between raised figures are not printed, so they go thinner than a printed bar (Discussion #2676).
        min: pattiesMinGap(settings.mode),
        max: 6,
        step: PATTIES_GAP_STEP,
        hint: t(settings.pattern === "petals" ? "patties.gapPetalsHint" : settings.mode === "raised" ? "patties.gapRaisedHint" : "patties.gapHint"),
        onChange: (value) => set({ gap: clamp(value, pattiesMinGap(settings.mode), PATTIES_MAX_GAP) }),
      });
    }
    if (uses("alternate")) {
      rows.push({
        type: "select",
        id: "pattiesAlternate",
        label: t("prop.pattiesAlternate"),
        value: settings.alternate,
        options: PATTIES_ALTERNATES.map((value) => ({ value, label: t(`patties.alternate.${value}`) })),
        hint: t("patties.alternateHint"),
        onChange: (value) => set({ alternate: value as PattiesSettings["alternate"] }),
      });
    }
    if (uses("cell")) {
      rows.push({
        type: "select",
        id: "pattiesCell",
        label: t("prop.pattiesCell"),
        value: settings.cell,
        options: PATTIES_CELLS.map((value) => ({ value, label: t(`patties.cell.${value}`) })),
        onChange: (value) => set({ cell: value as PattiesSettings["cell"] }),
      });
    }
    const sidesKey = sidesLabel[settings.pattern];
    if (uses("sides") && sidesKey) {
      const least = pattiesMinSides(settings.pattern);
      rows.push({ id: "pattiesSides", label: t(sidesKey), value: Math.max(least, settings.sides), min: least, max: PATTIES_MAX_SIDES, step: 1, onChange: (value) => set({ sides: value }) });
    }
    const amountKey = amountLabel[settings.pattern];
    if (uses("amount") && amountKey) {
      rows.push({ id: "pattiesAmount", label: t(amountKey), value: settings.amount, min: 0, max: 100, step: 1, onChange: (value) => set({ amount: value }) });
    }
    if (uses("roundness") && !(settings.pattern === "warp" && settings.cell === "ellipse")) {
      rows.push({ id: "pattiesRoundness", label: t("prop.pattiesRoundness"), value: settings.roundness, min: 0, max: 100, step: 1, onChange: (value) => set({ roundness: value }) });
    }
    if (uses("turn")) {
      rows.push({ id: "pattiesTurn", label: t("prop.pattiesTurn"), value: settings.turn, min: -180, max: 180, step: 1, onChange: (value) => set({ turn: value }) });
    }
    if (uses("bulge")) {
      rows.push({ id: "pattiesBulge", label: t("prop.pattiesBulge"), value: settings.bulge, min: -100, max: 100, step: 1, hint: t("patties.bulgeHint"), onChange: (value) => set({ bulge: value }) });
    }
    if (uses("focus")) {
      // The focus is where the bulge has its middle; rays have no bulge and start from it. Rays round a ring or up
      // a vessel start from the ring's own middle.
      if (uses("bulge") ? settings.bulge !== 0 : !rings && !fan) {
        // Round a ring the pattern has no left and right, only nearer the middle and nearer the rim.
        if (!rings) rows.push({ id: "pattiesFocusX", label: t("prop.pattiesFocusX"), value: settings.focusX, min: -100, max: 100, step: 1, onChange: (value) => set({ focusX: value }) });
        rows.push({ id: "pattiesFocusY", label: t(rings ? "prop.pattiesFocusRing" : "prop.pattiesFocusY"), value: settings.focusY, min: -100, max: 100, step: 1, onChange: (value) => set({ focusY: value }) });
      }
    }
    // Shake (Discussion #1975): every figure moved, turned and resized by its own chance.
    const shaken = uses("shake") && (settings.shakeMove > 0 || settings.shakeTurn > 0 || settings.shakeSize > 0);
    if (uses("shake")) {
      rows.push(
        { id: "pattiesShakeMove", label: t("prop.pattiesShakeMove"), value: settings.shakeMove, min: 0, max: 100, step: 1, hint: t("patties.shakeHint"), onChange: (value) => set({ shakeMove: clamp(value, 0, 100) }) },
        { id: "pattiesShakeTurn", label: t("prop.pattiesShakeTurn"), value: settings.shakeTurn, min: 0, max: PATTIES_MAX_SHAKE_TURN, step: 1, onChange: (value) => set({ shakeTurn: clamp(value, 0, PATTIES_MAX_SHAKE_TURN) }) },
        { id: "pattiesShakeSize", label: t("prop.pattiesShakeSize"), value: settings.shakeSize, min: 0, max: 100, step: 1, onChange: (value) => set({ shakeSize: clamp(value, 0, 100) }) },
      );
    }
    if (uses("seed") || shaken) {
      rows.push({ id: "pattiesSeed", label: t("prop.pattiesSeed"), value: settings.seed, min: 0, max: PATTIES_MAX_SEED, step: 1, hint: t(uses("seed") ? "patties.seedHint" : "patties.shakeSeedHint"), onChange: (value) => set({ seed: value }) });
    }
    if (rings) {
      rows.push({ id: "pattiesHub", label: t("prop.pattiesHub"), value: settings.hub, min: 0, max: PATTIES_MAX_HUB, step: 1, onChange: (value) => set({ hub: value }) });
    }
    if (plated) {
      rows.push({ id: "pattiesFrame", label: t("prop.pattiesFrame"), value: settings.frame, min: 0, max: 20, step: 0.1, onChange: (value) => set({ frame: clamp(value, 0, PATTIES_MAX_FRAME) }) });
    }
    if (settings.mode === "raised" || settings.mode === "sunk") {
      rows.push({
        id: "pattiesBase",
        label: t("prop.pattiesBase"),
        value: pattiesBaseThickness(settings, shape.height),
        min: PATTIES_MIN_BASE,
        max: Math.max(PATTIES_MIN_BASE, Math.min(PATTIES_MAX_BASE, shape.height - PATTIES_MIN_BASE)),
        step: 0.1,
        hint: t(settings.mode === "raised" ? "patties.baseRaisedHint" : "patties.baseSunkHint", { step: lenText(shape.height - pattiesBaseThickness(settings, shape.height), 2) }),
        onChange: (value) => set({ base: clamp(value, PATTIES_MIN_BASE, PATTIES_MAX_BASE) }),
      });
    }
    if (pattiesTiltApplies(settings.mode)) {
      rows.push({ id: "pattiesTilt", label: t("prop.pattiesTilt"), value: settings.tilt, min: -PATTIES_MAX_TILT, max: PATTIES_MAX_TILT, step: 1, hint: t("patties.tiltHint"), onChange: (value) => set({ tilt: clamp(value, -PATTIES_MAX_TILT, PATTIES_MAX_TILT) }) });
    }
    if (uses("chamfer")) {
      rows.push({ id: "pattiesChamfer", label: t("prop.pattiesChamfer"), value: settings.chamfer, min: 0, max: 10, step: 0.1, hint: t(settings.mode === "raised" ? "patties.chamferRaisedHint" : "patties.chamferHint"), onChange: (value) => set({ chamfer: clamp(value, 0, PATTIES_MAX_CHAMFER) }) });
    }
    if (!rings) {
      rows.push({ type: "toggle", id: "pattiesSeamless", label: t("prop.pattiesSeamless"), value: settings.seamless, hint: t("patties.seamlessHint"), onChange: (value) => set({ seamless: value }) });
    }
    rows.push(
      { type: "toggle", id: "pattiesCutEdge", label: t("prop.pattiesCutEdge"), value: settings.cutEdge, hint: t("patties.cutEdgeHint"), onChange: (value) => set({ cutEdge: value }) },
      { id: "length", label: t("prop.length"), value: depth, min: 5, max: 200, onChange: setDepth },
      { id: "width", label: t("prop.width"), value: width, min: 5, max: 200, onChange: setWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: PATTIES_MIN_HEIGHT, max: 20, step: 0.1, onChange: setHeight },
    );
    return rows;
  }

  if (shape.kind === "hirth") {
    // A Hirth joint (#1016): teeth round the ring, their height at the rim and the bore. Changing the
    // teeth or the size keeps the angle between the flanks; only the tooth height changes it.
    const teeth = normalizeHirthTeeth(shape.teeth);
    const toothHeight = normalizeHirthToothHeight(shape.toothSize, baseWidth, baseDepth, shape.height, teeth);
    const bore = normalizeHirthBore(shape.centerHoleSize, baseWidth, baseDepth);
    // Saw teeth (Discussion #1320): one flank steep, up to a straight step, the other the rest of the tooth.
    const steepFlank = normalizeHirthSteepFlank(shape.hirthSteepFlank);
    const split = hirthSplit(baseWidth, baseDepth, teeth, toothHeight, steepFlank, shape.hirthReverse);
    const sawProperties: ShapePropertyConfig[] = steepFlank === undefined ? [] : [
      {
        id: "hirthSteepFlank",
        label: t("prop.hirthSteepFlank"),
        value: steepFlank,
        min: MIN_HIRTH_STEEP_FLANK,
        max: MAX_HIRTH_STEEP_FLANK,
        step: 1,
        onChange: (value) => onUpdate({ hirthSteepFlank: normalizeHirthSteepFlank(value) ?? DEFAULT_HIRTH_STEEP_FLANK }),
      },
      {
        type: "toggle",
        id: "hirthReverse",
        label: t("prop.hirthReverse"),
        value: shape.hirthReverse === true,
        onChange: (value) => onUpdate({ hirthReverse: value || undefined }),
      },
    ];
    const keepAngle = (patch: Partial<WorkplaneShape>, nextTeeth = teeth, options?: ShapeInspectorUpdateOptions) => {
      const nextWidth = patch.width ?? baseWidth;
      const nextDepth = patch.depth ?? baseDepth;
      const scale = (Math.min(nextWidth, nextDepth) / Math.max(MIN_SHAPE_SIZE, Math.min(baseWidth, baseDepth))) * (teeth / nextTeeth);
      onUpdate({
        ...patch,
        toothSize: normalizeHirthToothHeight(toothHeight * scale, nextWidth, nextDepth, shape.height, nextTeeth),
        centerHoleSize: normalizeHirthBore(bore, nextWidth, nextDepth),
      }, options);
    };
    return [
      {
        id: "teeth",
        label: t("prop.teeth"),
        value: teeth,
        min: MIN_HIRTH_TEETH,
        max: MAX_HIRTH_TEETH,
        step: 1,
        hint: steepFlank === undefined || split === 0.5
          ? t("inspector.hirthHint", { angle: plainNumber(hirthFlankAngle(baseWidth, baseDepth, teeth, toothHeight)), step: plainNumber(360 / teeth) })
          : t("inspector.hirthSawHint", { angle: plainNumber(hirthGentleFlankAngle(baseWidth, baseDepth, teeth, toothHeight, split)), step: plainNumber(360 / teeth) }),
        onChange: (value) => {
          const nextTeeth = normalizeHirthTeeth(value);
          keepAngle({ teeth: nextTeeth }, nextTeeth);
        },
      },
      {
        id: "toothSize",
        label: t("prop.hirthToothHeight"),
        value: toothHeight,
        min: MIN_HIRTH_TOOTH_HEIGHT,
        max: hirthToothHeightLimit(baseWidth, baseDepth, shape.height),
        step: 0.1,
        onChange: (value) => onUpdate({ toothSize: normalizeHirthToothHeight(value, baseWidth, baseDepth, shape.height, teeth) }),
      },
      {
        type: "select",
        id: "hirthProfile",
        label: t("prop.hirthProfile"),
        value: steepFlank === undefined ? "symmetric" : "saw",
        options: [{ value: "symmetric", label: t("hirth.profileSymmetric") }, { value: "saw", label: t("hirth.profileSaw") }],
        onChange: (value) => onUpdate({ hirthSteepFlank: value === "saw" ? steepFlank ?? DEFAULT_HIRTH_STEEP_FLANK : undefined }),
      },
      ...sawProperties,
      {
        id: "centerHole",
        label: t("prop.centerHole"),
        value: bore,
        min: 0,
        max: hirthBoreLimit(baseWidth, baseDepth),
        step: 0.1,
        onChange: (value) => onUpdate({ centerHoleSize: normalizeHirthBore(value, baseWidth, baseDepth) }),
      },
      ...shaftBoreProperties(shape, bore, hirthBoreLimit(baseWidth, baseDepth), (patch) => onUpdate(patch.centerHoleSize === undefined ? patch : { ...patch, centerHoleSize: normalizeHirthBore(patch.centerHoleSize, baseWidth, baseDepth) }), workspace),
      // Round like a cylinder: stretched, the teeth would no longer interlock all round.
      {
        id: "diameter",
        label: t("prop.diameter"),
        value: width,
        min: MIN_SHAPE_SIZE,
        max: 160,
        onChange: (value) => {
          const patch = widthPatch(value);
          keepAngle({ ...patch, depth: patch.width ?? value }, teeth, { resizeAxis: "width" });
        },
      },
      {
        id: "height",
        label: t("prop.height"),
        value: shape.height,
        min: MIN_HIRTH_BASE + MIN_HIRTH_TOOTH_HEIGHT,
        max: 160,
        // The teeth reach down to the bottom at most: on a lower joint they give way first.
        onChange: (height) => onUpdate({ height, toothSize: normalizeHirthToothHeight(toothHeight, baseWidth, baseDepth, height, teeth) }, { resizeAxis: "height" }),
      },
    ];
  }

  if (shape.kind === "gear") {
    const gearType = normalizeGearType(shape.gearType);
    // Ring gears, racks, worms and worm wheels (#201, #2603) have no straight teeth.
    const modular = gearTypeIsModular(gearType);
    const isRingOrRack = gearTypeIsRingOrRack(gearType);
    const isWorm = gearTypeIsWorm(gearType);
    const isRatchet = gearType === "ratchet";
    const gearProfile = gearToothProfile(shape);
    // Involute and round teeth are set by module (#201); the pressure angle is the involute's own.
    const involute = gearProfile !== "simple";
    const teeth = shape.teeth ?? DEFAULT_GEAR_TEETH;
    const ratchetMeasures = isRatchet ? ratchetGearMeasures(width, depth, shape) : null;
    const module = gearModuleOf({ ...shape, width, depth });
    const gearModuleMin = minGearModule({ ...shape, width, depth });
    const wormStarts = normalizeWormStarts(shape.wormStarts);
    const wormMinFactor = minWormDiameterFactor(wormStarts);
    const wormDiameterFactor = normalizeWormDiameterFactor(shape.wormDiameterFactor, wormStarts);
    const wormHand = normalizeWormHand(shape.wormHand);
    const wormThroated = normalizeWormThroated(shape.wormThroated);
    const wormLeadAngle = wormLeadAngleDegrees(wormStarts, wormDiameterFactor);
    const wormPitch = wormPitchDiameter(module, wormDiameterFactor, wormStarts);
    const wormCentre = wormCentreDistance(module, wormDiameterFactor, teeth, wormStarts);
    // A gear set by module stays round: its size is module x (teeth + 2) both ways, round teeth module x (teeth + 1.2);
    // a ring gear adds its rim, a rack is teeth x pitch long and keeps its depth.
    const setInvoluteSize = (nextModule: number, nextTeeth = teeth, patch: Partial<WorkplaneShape> = {}) => {
      const next = gearSizeForModule(nextModule, { ...shape, ...patch, width, depth }, nextTeeth);
      const profile = { ...shape, ...patch, teeth: nextTeeth };
      onUpdate({
        ...patch,
        teeth: nextTeeth,
        width: next.width,
        depth: next.depth,
        size: Math.max(next.width, next.depth),
        centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, next.width, next.depth, shape.toothSize, profile),
      }, { resizeAxis: "width" });
    };
    const setGearWidth = (value: number) => {
      if (gearType === "rack") return setInvoluteSize(rackModule(value, teeth));
      if (involute) return setInvoluteSize(gearModuleOf({ ...shape, width: value, depth: value }));
      if (isRatchet) {
        const centerHoleSize = normalizeGearCenterHoleSize(shape.centerHoleSize, value, depth, shape.toothSize, shape);
        return onUpdate({ width: value, size: resizedShapeSize(value, depth), centerHoleSize }, { resizeAxis: "width" });
      }
      const toothSize = normalizeGearToothSize(shape.toothSize, value, depth);
      const toothWidth = normalizeGearToothWidth(shape.toothWidth, value, depth, shape.teeth);
      const centerHoleSize = normalizeGearCenterHoleSize(shape.centerHoleSize, value, depth, toothSize, shape);
      onUpdate({ width: value, size: resizedShapeSize(value, depth), toothSize, toothWidth, centerHoleSize }, { resizeAxis: "width" });
    };
    const setGearDepth = (value: number) => {
      // A rack's depth is its bar: free, as long as the teeth and a little bar fit in.
      if (gearType === "rack") {
        const nextDepth = Math.max(rackMinDepth(module, gearProfile), value);
        return onUpdate({ depth: nextDepth, size: Math.max(width, nextDepth) }, { resizeAxis: "depth" });
      }
      if (involute) return setInvoluteSize(gearModuleOf({ ...shape, width: value, depth: value }));
      if (isRatchet) {
        const centerHoleSize = normalizeGearCenterHoleSize(shape.centerHoleSize, width, value, shape.toothSize, shape);
        return onUpdate({ depth: value, size: resizedShapeSize(width, value), centerHoleSize }, { resizeAxis: "depth" });
      }
      const toothSize = normalizeGearToothSize(shape.toothSize, width, value);
      const toothWidth = normalizeGearToothWidth(shape.toothWidth, width, value, shape.teeth);
      const centerHoleSize = normalizeGearCenterHoleSize(shape.centerHoleSize, width, value, toothSize, shape);
      onUpdate({ depth: value, size: resizedShapeSize(width, value), toothSize, toothWidth, centerHoleSize }, { resizeAxis: "depth" });
    };
    const toothPitch = gearToothPitch(width, depth, teeth);
    const toothSize = normalizeGearToothSize(shape.toothSize ?? DEFAULT_GEAR_TOOTH_SIZE, width, depth);
    const centerHoleLimits = gearCenterHoleLimits(width, depth, toothSize, shape);
    const pitchDiameter = module * teeth;
    const properties: ShapePropertyConfig[] = [
      ...(!isWorm && !isRatchet ? [{
        type: "select" as const,
        id: "gearProfile",
        label: t("prop.gearProfile"),
        value: gearProfile,
        options: [
          { value: "involute", label: t("gear.profileInvolute") },
          { value: "round", label: t("gear.profileRound") },
          ...(modular ? [] : [{ value: "simple", label: t("gear.profileSimple") }]),
        ],
        hint: gearType === "rack"
          ? t(gearProfile === "round" ? "gear.rackRoundHint" : "gear.rackHint", { pitchLength: lenText(Math.PI * module, 2), module: plainNumber(module), offset: lenText(gearAddendum(gearProfile) * module, 2) })
          : gearType === "internal"
            ? t(gearProfile === "round" ? "gear.internalRoundHint" : "gear.internalHint", { pitch: lenText(pitchDiameter, 2), module: plainNumber(module) })
            : gearProfile === "involute"
              ? t("gear.involuteHint", { pitch: lenText(pitchDiameter, 2), module: plainNumber(module) })
              : gearProfile === "round"
                ? t("gear.roundHint", { pitch: lenText(pitchDiameter, 2), module: plainNumber(module) })
                : t("gear.simpleHint"),
        onChange: (value: string) => {
          if (value === "involute" || value === "round") {
            // Between involute and round the module stays; from simple teeth the size stays as
            // near as a whole tenth of a module allows.
            const nextModule = involute ? module : Math.max(0.1, Math.round(involuteGearModule(width, depth, teeth, value) * 10) / 10);
            const next = gearSizeForModule(nextModule, { ...shape, gearProfile: value, width, depth }, teeth);
            onUpdate({
              gearProfile: value,
              gearPressureAngle: normalizeGearPressureAngle(shape.gearPressureAngle),
              gearBacklash: shape.gearBacklash ?? DEFAULT_GEAR_BACKLASH,
              width: next.width,
              depth: next.depth,
              size: Math.max(next.width, next.depth),
              centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, next.width, next.depth, shape.toothSize, { ...shape, teeth, gearProfile: value }),
            });
          } else {
            onUpdate({ gearProfile: "simple", centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, width, depth, toothSize, { ...shape, gearProfile: "simple" }) });
          }
        },
      }] : []),
      ...(gearType !== "worm" ? [{
        id: "teeth",
        label: t("prop.teeth"),
        value: teeth,
        min: MIN_GEAR_TEETH,
        max: MAX_GEAR_TEETH,
        step: 1,
        onChange: (value: number) => {
          const nextTeeth = normalizeGearTeeth(value);
          if (involute) return setInvoluteSize(module, nextTeeth);
          if (isRatchet) {
            return onUpdate({
              teeth: nextTeeth,
              centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, width, depth, shape.toothSize, { ...shape, teeth: nextTeeth }),
            });
          }
          onUpdate({
            teeth: nextTeeth,
            toothWidth: normalizeGearToothWidth(shape.toothWidth, width, depth, nextTeeth),
          });
        },
      }] : []),
    ];
    if (involute) {
      properties.push(
        {
          id: "gearModule",
          label: t("prop.gearModule"),
          value: module,
          min: gearModuleMin,
          max: 10,
          step: 0.05,
          onChange: (nextModule) => setInvoluteSize(Math.max(gearModuleMin, nextModule)),
        },
        ...(gearProfile === "involute" ? [{
          id: "gearPressureAngle",
          label: t("prop.gearPressureAngle"),
          value: normalizeGearPressureAngle(shape.gearPressureAngle),
          min: MIN_GEAR_PRESSURE_ANGLE,
          max: MAX_GEAR_PRESSURE_ANGLE,
          step: 0.5,
          onChange: (gearPressureAngle: number) => onUpdate({ gearPressureAngle: normalizeGearPressureAngle(gearPressureAngle) }),
        }] : []),
        {
          id: "gearBacklash",
          label: t("prop.gearBacklash"),
          value: normalizeGearBacklash(shape.gearBacklash, module),
          min: 0,
          max: Math.min(MAX_GEAR_BACKLASH, module * 0.5),
          step: 0.05,
          onChange: (gearBacklash) => onUpdate({ gearBacklash: normalizeGearBacklash(gearBacklash, module) }),
        },
      );
      // The ring gear's rim grows its outside; the module stays.
      if (gearType === "internal") properties.push({
        id: "gearRim",
        label: t("prop.gearRim"),
        value: normalizeGearRim(shape.gearRim),
        min: MIN_GEAR_RIM,
        max: MAX_GEAR_RIM,
        step: 0.1,
        onChange: (gearRim) => setInvoluteSize(module, teeth, { gearRim: normalizeGearRim(gearRim) }),
      });
      if (isWorm) {
        properties.push(
          {
            id: "wormStarts",
            label: t("prop.wormStarts"),
            value: wormStarts,
            min: MIN_WORM_STARTS,
            max: MAX_WORM_STARTS,
            step: 1,
            hint: gearType === "worm"
              ? t("gear.wormHint", { pitch: lenText(wormPitch, 2), leadAngle: plainNumber(Math.round(wormLeadAngle * 10) / 10) })
              : t("gear.wormWheelHint", { ratio: `${teeth}:${wormStarts}`, distance: lenText(wormCentre, 2), leadAngle: plainNumber(Math.round(wormLeadAngle * 10) / 10) }),
            onChange: (value) => {
              const nextStarts = normalizeWormStarts(value);
              const nextFactor = normalizeWormDiameterFactor(wormDiameterFactor, nextStarts);
              if (gearType === "worm" && nextFactor !== wormDiameterFactor) {
                setInvoluteSize(module, teeth, { wormStarts: nextStarts, wormDiameterFactor: nextFactor });
              } else {
                onUpdate({ wormStarts: nextStarts, ...(nextFactor !== wormDiameterFactor ? { wormDiameterFactor: nextFactor } : {}) });
              }
            },
          },
          {
            id: "wormDiameterFactor",
            label: t("prop.wormDiameterFactor"),
            value: wormDiameterFactor,
            min: wormMinFactor,
            max: MAX_WORM_DIAMETER_FACTOR,
            step: 0.5,
            hint: t("inspector.wormDiameterFactorHint", { pitch: lenText(wormPitch, 2), minQ: plainNumber(wormMinFactor) }),
            onChange: (value) => {
              const nextFactor = normalizeWormDiameterFactor(value, wormStarts);
              if (gearType === "worm") setInvoluteSize(module, teeth, { wormDiameterFactor: nextFactor });
              else onUpdate({ wormDiameterFactor: nextFactor });
            },
          },
          {
            type: "select",
            id: "wormHand",
            label: t("prop.wormHand"),
            value: wormHand,
            options: [
              { value: "right", label: t("thread.right") },
              { value: "left", label: t("thread.left") },
            ],
            hint: t("inspector.wormHandHint"),
            onChange: (value) => onUpdate({ wormHand: normalizeWormHand(value) }),
          },
        );
        if (gearType === "wormWheel") {
          properties.push({
            type: "toggle",
            id: "wormThroated",
            label: t("prop.wormThroated"),
            value: wormThroated,
            hint: t("inspector.wormThroatedHint"),
            onChange: (value) => setInvoluteSize(module, teeth, { wormThroated: value }),
          });
        }
      }
    }
    if (isRatchet && ratchetMeasures) {
      properties.push(
        {
          id: "ratchetToothDepth",
          label: t("prop.ratchetToothDepth"),
          value: ratchetMeasures.toothDepthFraction,
          min: MIN_RATCHET_TOOTH_DEPTH,
          max: MAX_RATCHET_TOOTH_DEPTH,
          step: 0.05,
          hint: t("inspector.ratchetToothDepthHint", { depth: lenText(Math.round(ratchetMeasures.toothDepth * 100) / 100, 2) }),
          onChange: (value) => {
            const nextDepth = normalizeRatchetToothDepth(value);
            onUpdate({
              ratchetToothDepth: nextDepth,
              centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, width, depth, shape.toothSize, { ...shape, ratchetToothDepth: nextDepth }),
            });
          },
        },
        {
          type: "select",
          id: "ratchetDirection",
          label: t("prop.ratchetDirection"),
          wide: true,
          value: ratchetMeasures.direction,
          options: [
            { value: "clockwise", label: t("gear.ratchetClockwise") },
            { value: "anticlockwise", label: t("gear.ratchetAnticlockwise") },
          ],
          hint: t("inspector.ratchetDirectionHint"),
          onChange: (value) => onUpdate({ ratchetDirection: normalizeRatchetDirection(value) }),
        },
      );
    }
    if (!involute && !isRatchet) properties.push(
      {
        id: "toothSize",
      label: t("prop.toothSize"),
        value: toothSize,
        min: 0.2,
        max: Math.max(0.2, Math.min(width, depth) * 0.22),
        step: 0.1,
        onChange: (value) => {
          const nextToothSize = normalizeGearToothSize(value, width, depth);
          onUpdate({
            toothSize: nextToothSize,
            centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, width, depth, nextToothSize, shape),
          });
        },
      },
      {
        id: "toothWidth",
      label: t("prop.toothWidth"),
        value: normalizeGearToothWidth(shape.toothWidth, width, depth, teeth),
        min: toothPitch * 0.12,
        max: toothPitch * 0.82,
        step: 0.1,
        onChange: (toothWidth) => onUpdate({ toothWidth: normalizeGearToothWidth(toothWidth, width, depth, teeth) }),
      },
    );
    if (gearTypeHasHelix(shape.gearType)) {
      properties.push({
        id: "helixAngle",
      label: t("prop.helixAngle"),
        value: normalizeGearHelixAngle(shape.helixAngle ?? DEFAULT_GEAR_HELIX_ANGLE),
        min: MIN_GEAR_HELIX_ANGLE,
        max: MAX_GEAR_HELIX_ANGLE,
        step: 1,
        onChange: (helixAngle) => onUpdate({ helixAngle: normalizeGearHelixAngle(helixAngle) }),
      });
    }
    // A bevel gear's teeth can turn while they taper, a spiral bevel gear (Discussion #1299); 0 keeps them straight.
    if (normalizeGearType(shape.gearType) === "bevel") {
      properties.push({
        id: "bevelHelixAngle",
        label: t("prop.helixAngle"),
        value: normalizeBevelHelixAngle(shape.bevelHelixAngle),
        min: MIN_GEAR_HELIX_ANGLE,
        max: MAX_GEAR_HELIX_ANGLE,
        step: 1,
        onChange: (bevelHelixAngle) => onUpdate({ bevelHelixAngle: normalizeBevelHelixAngle(bevelHelixAngle) || undefined }),
      });
    }
    // A ring gear's or a rack's teeth can run at a slant, to run with a helical or herringbone gear (Discussion #1627);
    // 0 keeps them straight.
    if (isRingOrRack) {
      properties.push({
        id: "ringRackHelixAngle",
        label: t("prop.helixAngle"),
        value: normalizeRingRackHelixAngle(shape.ringRackHelixAngle),
        min: MIN_GEAR_HELIX_ANGLE,
        max: MAX_GEAR_HELIX_ANGLE,
        step: 1,
        hint: t("inspector.ringRackHelixHint"),
        onChange: (ringRackHelixAngle) => onUpdate({ ringRackHelixAngle: normalizeRingRackHelixAngle(ringRackHelixAngle) || undefined }),
      });
      if (ringRackIsHelical(shape)) properties.push({
        type: "toggle",
        id: "ringRackHerringbone",
        label: t("prop.ringRackHerringbone"),
        value: shape.ringRackHerringbone === true,
        onChange: (ringRackHerringbone) => onUpdate({ ringRackHerringbone: ringRackHerringbone || undefined }),
      });
    }
    // The ring gear's turn is drawn in steps like a helical gear's; the rack's slant needs none.
    if (gearTypeHasHelix(shape.gearType) || isWorm || (normalizeGearType(shape.gearType) === "bevel" && bevelGearIsSpiral(shape.bevelHelixAngle)) || (gearType === "internal" && ringRackIsHelical(shape))) {
      properties.push({
        id: "quality",
      label: t("prop.quality"),
        value: normalizeGearHelixQuality(shape.helixQuality ?? DEFAULT_GEAR_HELIX_QUALITY),
        min: MIN_GEAR_HELIX_QUALITY,
        max: MAX_GEAR_HELIX_QUALITY,
        step: 1,
        onChange: (helixQuality) => onUpdate({ helixQuality: normalizeGearHelixQuality(helixQuality) }),
      });
    }
    // A ring gear is a bore itself, a rack has none.
    if (!isRingOrRack) {
      const centerHoleSize = normalizeGearCenterHoleSize(shape.centerHoleSize, width, depth, toothSize, shape);
      properties.push({
        id: "centerHole",
        label: t("prop.centerHole"),
        value: centerHoleSize,
        min: centerHoleLimits.min,
        max: centerHoleLimits.max,
        step: 0.1,
        onChange: (centerHoleSize) => onUpdate({ centerHoleSize: normalizeGearCenterHoleSize(centerHoleSize, width, depth, toothSize, shape) }),
      }, ...shaftBoreProperties(shape, centerHoleSize, centerHoleLimits.max, (patch) => onUpdate(patch.centerHoleSize === undefined ? patch : { ...patch, centerHoleSize: normalizeGearCenterHoleSize(patch.centerHoleSize, width, depth, toothSize, shape) }), workspace, gearType !== "worm" ? teeth : undefined));
    }
    properties.push(
      { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setGearDepth },
      { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setGearWidth },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    );
    return properties;
  }

  if (shape.kind === "text") {
    const isCurved = Boolean(shape.textCurved);
    // On a curve of its own (Discussion #1853): no circle, so no radius, no column and no closed ring.
    const ownPath = isCurved ? shape.textPath : undefined;
    const properties: ShapePropertyConfig[] = [
      {
        type: "text",
        id: "text",
        label: t("prop.text"),
        value: shape.text ?? "TEXT",
        maxLength: MAX_TEXT_LENGTH,
        onChange: (text) => {
          const nextText = limitedText(text);
          // Other words keep the letter size and the box follows the letters (#871): only the width was
          // changed before, and the letters were stretched to fill the old depth. There is no width cap
          // any more: a long text simply gets longer, and Letter size makes it smaller (Facebook, 07.11.2026).
          const sized = textWordsPatch(shape, nextText);
          // The baseline stays where it was (#871), so a tail reaches below the line instead of the letters sitting on the bottom of the box.
          const shift = textBaselineKeepShift(shape, { ...shape, text: nextText, ...sized } as WorkplaneShape);
          onUpdate({ text: nextText, ...sized, ...(shift ? { x: shape.x + shift.x, z: shape.z + shift.z } : {}) });
        },
      },
      textFontProperty(shape, onUpdate, true),
      // The letter size (#215): how big the letters are seen from above, as on a name tag; Height is the thickness.
      { id: "letterSize", label: t("nameTag.letterSize"), value: textLetterSize(shape), min: MIN_LETTER_SIZE, max: 60, typedMax: MAX_LETTER_SIZE, step: 0.5, hint: t("nameTag.letterSizeHint"), onChange: (size) => onUpdate(textLetterSizePatch(shape, size)) },
      { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 40, hint: t("prop.textHeightHint"), onChange: setHeight },
      ...textFillProperties(shape, onUpdate),
      // The edge of the letters (#499), on the top as on a name tag, the bottom or both; it takes the place of the bevel.
      ...textEdgeProperties(shape, onUpdate),
      // A fill mode or the silhouette draws the letters flat; bevel and segments belong to the filled letters.
      ...(textHasFill(shape) || textHasEdge(shape) ? [] : [
        { id: "bevel", label: t("prop.bevel"), value: shape.bevel ?? 0, min: 0, max: 8, onChange: (bevel: number) => onUpdate({ bevel }) },
        { id: "segments", label: t("prop.segments"), value: shape.segments ?? 0, min: 0, max: 24, step: 1, onChange: (segments: number) => onUpdate({ segments: Math.round(segments) }) },
      ] satisfies ShapePropertyConfig[]),
      // The space between the letters (#594), in per cent of the letter size; the letters keep their size and the box follows.
      {
        id: "textSpacing",
        label: t("prop.textSpacing"),
        value: shape.textSpacing ?? 0,
        min: MIN_TEXT_SPACING,
        max: MAX_TEXT_SPACING,
        step: 1,
        hint: t("prop.textSpacingHint"),
        onChange: (spacing: number) => onUpdate(textSpacingPatch(shape, spacing)),
      },
      // Automatic kerning (#1297): pairs such as AY or To move closer; the letters keep their size and the box follows.
      ...(shape.textVertical ? [] : [{
        type: "toggle",
        id: "textKerning",
        label: t("prop.textKerning"),
        value: Boolean(shape.textKerning),
        onChange: (kerning: boolean) => onUpdate(textKerningPatch(shape, kerning)),
      } satisfies ShapePropertyConfig]),
      // The letters stacked top to bottom (#981). Straight: the box turns upright and the letters keep their size. Curved: the
      // column runs along the circle at its left side, the letters standing upright; the box follows in curvedTextPatch.
      ...(ownPath ? [] : [{
        type: "toggle",
        id: "textVertical",
        label: t("prop.textVertical"),
        value: Boolean(shape.textVertical),
        onChange: (vertical: boolean) => {
          if (isCurved) {
            onUpdate({ textVertical: vertical || undefined });
            return;
          }
          const next = { ...shape, textVertical: vertical || undefined } as WorkplaneShape;
          onUpdate({ textVertical: vertical || undefined, ...(shape.textStretch ? {} : textLetterSizePatch(next, textLetterSize(shape))) });
        },
      } satisfies ShapePropertyConfig]),
      // Straight text (#382): the letters keep their proportions in the box, or are stretched to fill it.
      ...(isCurved ? [] : [{
        type: "toggle",
        id: "textStretch",
        label: t("prop.textStretch"),
        value: Boolean(shape.textStretch),
        onChange: (textStretch: boolean) => onUpdate({ textStretch: textStretch || undefined }),
      } satisfies ShapePropertyConfig]),
      {
        type: "toggle",
        id: "textCurved",
        label: t("prop.textCurved"),
        value: isCurved && !ownPath,
        // Radius, letter size and the box follow in curvedTextPatch.
        onChange: (textCurved) => onUpdate({ textCurved, ...(ownPath ? { textPath: undefined } : {}) }),
      },
      {
        type: "toggle",
        id: "textPath",
        label: t("prop.textPath"),
        value: Boolean(ownPath),
        hint: ownPath ? t("prop.textPathHint") : undefined,
        onChange: (on) => onUpdate(on ? { textPath: startingTextPath(shape), textInward: undefined } : { textPath: undefined, textCurved: false }),
      },
    ];
    if (isCurved) {
      properties.push(
        ...(ownPath ? [] : [{
          id: "textRadius",
          label: t("prop.textRadius"),
          value: shape.textRadius ?? 30,
          min: 5,
          max: 500,
          step: 1,
          // The letters stay where they sit; only their bend changes (#981).
          onChange: (textRadius: number) => onUpdate(curvedRadiusPatch(shape, textRadius)),
        } satisfies ShapePropertyConfig]),
        // Narrower or wider letters on the arc (#1196); straight text stretches with its box instead.
        {
          id: "textLetterWidth",
          label: t("prop.textLetterWidth"),
          value: shape.textLetterWidth ?? 100,
          min: MIN_TEXT_LETTER_WIDTH,
          max: MAX_TEXT_LETTER_WIDTH,
          step: 5,
          hint: t("prop.textLetterWidthHint"),
          // Its id ends in "Width", so the field takes values past the slider: keep them within what a design may hold.
          onChange: (percent: number) => {
            const letterWidth = clamp(percent, MIN_TEXT_LETTER_WIDTH, MAX_TEXT_LETTER_WIDTH);
            onUpdate({ textLetterWidth: Math.round(letterWidth) === 100 ? undefined : letterWidth });
          },
        },
        // All the way round (#1840): the line closes the circle, every gap alike; a column of upright letters has no such thing.
        ...(shape.textVertical || ownPath ? [] : [{
          type: "toggle",
          id: "textFullCircle",
          label: t("prop.textFullCircle"),
          value: Boolean(shape.textFullCircle),
          onChange: (textFullCircle: boolean) => onUpdate({ textFullCircle: textFullCircle || undefined }),
        } satisfies ShapePropertyConfig]),
        ...(ownPath ? [{
          type: "toggle",
          id: "textPathUpright",
          label: t("prop.textPathUpright"),
          value: Boolean(ownPath.upright),
          onChange: (upright: boolean) => onUpdate({ textPath: { points: ownPath.points, ...(ownPath.closed ? { closed: true } : {}), ...(upright ? { upright: true } : {}) } }),
        } satisfies ShapePropertyConfig] : []),
        // Upright letters have no other side of the curve and no upside down.
        ...(ownPath?.upright ? [] : [{
          type: "toggle",
          id: "textInward",
          // A column of upright letters (#981) runs along the circle's left side, or its right side with this on.
          label: ownPath ? t("prop.textPathOtherSide") : shape.textVertical ? t("prop.textInwardColumn") : t("prop.textInward"),
          value: Boolean(shape.textInward),
          onChange: (textInward: boolean) => onUpdate({ textInward }),
        } satisfies ShapePropertyConfig]),
        // Upside down turns a line of letters round; a column of upright letters has no such thing.
        ...(shape.textVertical || ownPath?.upright ? [] : [{
          type: "toggle",
          id: "textFlipped",
          label: t("prop.textFlipped"),
          value: Boolean(shape.textFlipped),
          onChange: (textFlipped: boolean) => onUpdate({ textFlipped }),
        } satisfies ShapePropertyConfig]),
      );
    }
    return properties;
  }

  return [
    { id: "length", label: t("prop.length"), value: depth, min: MIN_SHAPE_SIZE, max: 160, onChange: setDepth },
    { id: "width", label: t("prop.width"), value: width, min: MIN_SHAPE_SIZE, max: 160, onChange: setWidth },
    { id: "height", label: t("prop.height"), value: shape.height, min: MIN_SHAPE_SIZE, max: 160, onChange: setHeight },
    // A tube with rounded or chamfered ends keeps its switch (#1067).
    ...(tubeBeforeEdgeTreatments(shape) ? [{ type: "toggle" as const, id: "tubeBoreHole", label: t("prop.tubeBoreHole"), value: shape.tubeBoreHole === true, onChange: (value: boolean) => onUpdate({ tubeBoreHole: value || undefined }) }] : []),
  ];
}

/**
 * How a text is filled (#215), as similar tools list it: one list - filled, outline, outer line,
 * inner line - and, for a line, its width and corners right under it. The silhouette and "Wider"
 * (the filled letters grown by the line width, its corners beside it) are rarer and sit under
 * "More" (TEXT_FILL_MORE_IDS). The box follows the fill (textFillPatch), the letters stay as
 * they are.
 */
const TEXT_FILL_MORE_IDS = new Set(["textWiderCorners", "textSilhouette", "textWider"]);
const TEXT_FILL_IN_VIEW_IDS = new Set(["textFill", "textLineWidth", "textCorners"]);

/**
 * The letters' edge, round or chamfered, how large (#499) and on which end: the top, as the name tag
 * has it, the bottom - for letters cut out of a body, whose chamfered floor prints without bridges -
 * or both.
 */
function textEdgeProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig[] {
  // A text longer than MAX_EDGED_TEXT_LENGTH takes no letter edge (its build would take a minute): the field is greyed
  // out and says why; a setting it had stays, and comes back once the text is short enough again.
  if (!textAllowsEdge(shape)) {
    return [{
      type: "select",
      id: "textEdge",
      label: t("nameTag.letterEdge"),
      value: "none",
      options: [{ value: "none", label: t("nameTag.edge.none") }],
      hint: t("nameTag.letterEdgeTooLong", { max: MAX_EDGED_TEXT_LENGTH }),
      disabled: true,
      onChange: () => undefined,
    }];
  }
  const edge = normalizeTextEdge(shape.textEdge);
  const side = textEdgeSide(edge);
  const withSide = (next: TextEdgeSide) => (next === "top" ? {} : { side: next });
  const maxSize = Math.max(MIN_TEXT_EDGE, maxTextEdgeSize(shape.height, side));
  // A solid text whose thin letters would start above the underside says so; a hole just cuts shallower there.
  const footFloats = edge && side !== "top" && !shape.hole && textEdgeFootFloats(shape) === true;
  return [
    {
      type: "select",
      id: "textEdge",
      label: t("nameTag.letterEdge"),
      value: edge?.kind ?? "none",
      options: (["none", "round", "chamfer"] as const).map((value) => ({ value, label: t(`nameTag.edge.${value}`) })),
      onChange: (value) => onUpdate({ textEdge: value === "round" || value === "chamfer" ? { kind: value, size: edge?.size ?? Math.min(0.4, shape.height), ...withSide(side) } : undefined }),
    },
    ...(edge ? [{
      type: "select",
      id: "textEdgeSide",
      label: t("prop.textEdgeSide"),
      value: side,
      options: TEXT_EDGE_SIDES.map((value) => ({ value, label: t(`prop.textEdgeSide.${value}`) })),
      // Both ends on a long text build slowly (SLOW_BOTH_EDGES_LENGTH): said first, before what the side is good for.
      hint: [
        textEdgeBuildsSlowly(shape) ? t("prop.textEdgeBothSlow", { max: SLOW_BOTH_EDGES_LENGTH }) : null,
        side === "top" ? null : edge.kind === "round" ? t("prop.textEdgeSideRoundHint") : t("prop.textEdgeSideChamferHint"),
      ].filter(Boolean).join(" ") || undefined,
      // Both ends take at most half the height each: the size comes down with it.
      onChange: (value: string) => {
        const next = isTextEdgeSide(value) ? value : "top";
        onUpdate({ textEdge: { kind: edge.kind, size: Math.min(edge.size, Math.max(MIN_TEXT_EDGE, maxTextEdgeSize(shape.height, next))), ...withSide(next) } });
      },
    } satisfies ShapePropertyConfig, {
      id: "textEdgeSize",
      label: t("nameTag.letterEdgeSize"),
      value: edge.size,
      min: MIN_TEXT_EDGE,
      max: maxSize,
      step: 0.05,
      hint: footFloats ? t("prop.textEdgeFootFloats") : undefined,
      onChange: (size: number) => onUpdate({ textEdge: { kind: edge.kind, size, ...withSide(side) } }),
    } satisfies ShapePropertyConfig] : []),
  ];
}

function textFillProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig[] {
  const stroke = normalizeSketchStroke(shape.textStroke);
  const setStroke = (textStroke: SketchStroke | undefined) => onUpdate({ textStroke });
  const wider = stroke?.align === "grow";
  const fill: ShapePropertyConfig = {
    type: "select",
    id: "textFill",
    label: t("prop.textFill"),
    value: textFillChoice(stroke),
    options: TEXT_FILL_CHOICES.map(({ choice }) => ({ value: choice, label: t(`prop.textFill.${choice}`) })),
    hint: wider ? t("prop.sketchFill.growHint") : (stroke || shape.textSilhouette) && (shape.bevel ?? 0) > 0 ? t("prop.textFillHint") : undefined,
    onChange: (value) => setStroke(textStrokeForChoice(value as TextFillChoice, stroke)),
  };
  const lineWidth: ShapePropertyConfig[] = stroke ? [{
    id: "textLineWidth",
    label: t(wider ? "textLayers.grow" : "prop.sketchLineWidth"),
    value: stroke.width,
    min: MIN_SKETCH_STROKE_WIDTH,
    max: 50,
    step: 0.1,
    onChange: (width) => setStroke({ ...stroke, width: Math.min(MAX_SKETCH_STROKE_WIDTH, Math.max(MIN_SKETCH_STROKE_WIDTH, width)) }),
  }] : [];
  const corners: ShapePropertyConfig[] = stroke ? [{
    type: "select",
    // A line's corners stand under the list; "Wider"'s go with its switch under "More".
    id: textLineSettingsInView(stroke) ? "textCorners" : "textWiderCorners",
    label: t("sketch.strokeJoin"),
    value: stroke.join,
    options: SKETCH_STROKE_JOINS.map((join) => ({ value: join, label: t(`sketch.strokeJoin.${join}`) })),
    onChange: (join) => setStroke({ ...stroke, join: join as SketchStrokeJoin }),
  }] : [];
  return [
    fill,
    ...lineWidth,
    ...(wider ? [] : corners),
    {
      type: "toggle",
      id: "textSilhouette",
      label: t("prop.sketchSilhouette"),
      value: Boolean(shape.textSilhouette),
      onChange: (value) => onUpdate({ textSilhouette: value || undefined }),
    },
    {
      type: "toggle",
      id: "textWider",
      label: t("prop.textWider"),
      value: wider,
      onChange: (value) => setStroke(textStrokeWider(value, stroke)),
    },
    ...(wider ? corners : []),
  ];
}

/**
 * How an extruded sketch body is filled, without opening the sketch (#197, as the usual SVG
 * fill modes): the area, a stroke outside, inside or centred on its lines with a width and
 * corners, and the silhouette that leaves its holes out. The editor builds the body again.
 */
function sketchFillProperties(profile: SketchProfile, onUpdate: ShapeInspectorUpdate): ShapePropertyConfig[] {
  const stroke = normalizeSketchStroke(profile.stroke);
  const update = (patch: Partial<SketchProfile>) => {
    const next: SketchProfile = { ...profile, ...patch };
    if (!next.stroke) delete next.stroke;
    if (!next.silhouette) delete next.silhouette;
    onUpdate({ sketchProfile: next });
  };
  const fill: ShapePropertyConfig = {
    type: "select",
    id: "sketchFill",
    label: t("prop.sketchFill"),
    value: stroke ? stroke.align : "area",
    options: [
      { value: "area", label: t("prop.sketchFill.area") },
      { value: "outside", label: t("prop.sketchFill.outside") },
      { value: "inside", label: t("prop.sketchFill.inside") },
      { value: "center", label: t("prop.sketchFill.center") },
      { value: "grow", label: t("prop.sketchFill.grow") },
      { value: "shrink", label: t("prop.sketchFill.shrink") },
    ],
    hint: stroke?.align === "grow" ? t("prop.sketchFill.growHint") : stroke?.align === "shrink" ? t("prop.sketchFill.shrinkHint") : undefined,
    onChange: (value) => update({
      stroke: value === "area" ? undefined : { ...(stroke ?? DEFAULT_SKETCH_STROKE), align: value as SketchStrokeAlign },
    }),
  };
  const silhouette: ShapePropertyConfig = {
    type: "toggle",
    id: "sketchSilhouette",
    label: t("prop.sketchSilhouette"),
    value: Boolean(profile.silhouette),
    onChange: (value) => update({ silhouette: value || undefined }),
  };
  if (!stroke) return [fill, silhouette];
  return [
    fill,
    {
      id: "sketchLineWidth",
      label: t("prop.sketchLineWidth"),
      value: stroke.width,
      min: MIN_SKETCH_STROKE_WIDTH,
      max: 50,
      step: 0.1,
      onChange: (width) => update({ stroke: { ...stroke, width: Math.min(MAX_SKETCH_STROKE_WIDTH, Math.max(MIN_SKETCH_STROKE_WIDTH, width)) } }),
    },
    // A wall's top run in to a cutting edge (#982); a wider or narrower area has no wall to sharpen.
    ...(stroke.align === "grow" || stroke.align === "shrink" ? [] : [{
      id: "sketchCuttingEdge",
      label: t("prop.sketchCuttingEdge"),
      value: stroke.edge ?? 0,
      min: 0,
      max: Math.max(0, stroke.width - 0.05),
      step: 0.1,
      hint: t("prop.sketchCuttingEdgeHint"),
      onChange: (edge: number) => {
        const { edge: _edge, ...rest } = stroke;
        update({ stroke: edge >= MIN_SKETCH_STROKE_EDGE && edge < stroke.width ? { ...rest, edge } : rest });
      },
    } satisfies ShapePropertyConfig]),
    {
      type: "select",
      id: "sketchCorners",
      label: t("sketch.strokeJoin"),
      value: stroke.join,
      options: SKETCH_STROKE_JOINS.map((join) => ({ value: join, label: t(`sketch.strokeJoin.${join}`) })),
      onChange: (join) => update({ stroke: { ...stroke, join: join as SketchStrokeJoin } }),
    },
    silhouette,
  ];
}

/**
 * The text's font: the built-in ones, then the fonts of one's own this browser keeps or the open
 * design brought along, and "Your own fonts …" to add one. A font the design names but nobody
 * has here shows as missing; its text is drawn in Multilanguage meanwhile.
 */
function textFontProperty(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, previewFont = false): ShapePropertyConfig {
  const current = shape.font ?? "Multilanguage";
  // The words of the text itself, so the list shows how they will look.
  const sample = typeof shape.text === "string" ? shape.text : "";
  const builtIn = t("font.builtInGroup");
  const own = t("font.customGroup");
  const options: SelectPropertyOption[] = [
    ...TEXT_FONT_OPTIONS.map((value) => ({ value, label: value, group: builtIn })),
    ...customFontList().map((font) => ({ value: font.id, label: font.name, group: own })),
  ];
  if (!options.some((option) => option.value === current)) options.push({ value: current, label: textFontLabel(current) ?? t("font.missing"), group: own });
  options.push({ value: FONT_MANAGER_OPTION, label: t("font.manage"), group: own });
  return {
    type: "select",
    id: "font",
    label: t("prop.font"),
    value: current,
    options,
    fontSample: sample,
    previewFont,
    onChange: (font) => {
      if (font === FONT_MANAGER_OPTION) requestFontManager();
      else onUpdate({ font });
    },
  };
}

/**
 * The text raised on a Gridfinity shelf (#1308), the wall's or a compartment's, at most 24 characters; empty is none.
 * A label in a wall's outside (Discussion #2509) takes its wall's text. A note under it says when its letters would come
 * out under 3 mm and are left out.
 */
function gridfinityLabelTextProperty(fields: GridfinityShapeFields, shelf: GridfinityLabelTextPlace["shelf"], value: string | undefined, onChange: (text: string | undefined) => void, labels?: ReturnType<typeof gridfinitySwapLabels>, target?: string): ShapePropertyConfig {
  return {
    type: "text",
    id: typeof shelf === "string" ? GRIDFINITY_LABEL_TEXT_KEYS[shelf] : gridfinityLabelOutsideSlot(shelf) ? GRIDFINITY_LABEL_TEXT_KEYS[shelf.outside] : "gridfinityCompartmentLabelText",
    label: t("prop.text"),
    value: value ?? "",
    hint: gridfinityLabelTextLeftOut(fields, shelf, labels) ? t(gridfinityLabelOutsideSlot(shelf) ? "gridfinity.labelOutsideTextTooSmallHint" : gridfinityShelfSwapLabel(fields, shelf, labels) ? "gridfinity.labelSwapTextTooSmallHint" : "gridfinity.labelTextTooSmallHint") : undefined,
    showHint: true,
    target,
    onChange: (text) => onChange(text.slice(0, MAX_GRIDFINITY_LABEL_TEXT_LENGTH) || undefined),
  };
}

/** The fonts a text stuck on a surface can take: the built-in ones, then the fonts of one's own this browser keeps. */
function surfaceTextFontOptions(current: string): SelectPropertyOption[] {
  const builtIn = t("font.builtInGroup");
  const own = t("font.customGroup");
  const options: SelectPropertyOption[] = [
    ...SURFACE_TEXT_FONTS.map((value) => ({ value, label: value, group: builtIn })),
    ...customFontList().map((font) => ({ value: font.id, label: font.name, group: own })),
  ];
  if (!options.some((option) => option.value === current)) options.push({ value: current, label: textFontLabel(current) ?? t("font.missing"), group: own });
  return options;
}

/** The wording of the three plain measures, in the language shown now. */
const MEASURE_LABELS = () => ({ width: t("prop.width"), height: t("prop.height"), length: t("prop.length") });

function getShapeProperties(shape: WorkplaneShape, onUpdate: ShapeInspectorUpdate, workspace: WorkplaneWorkspaceSettings, view: ShapePropertyView = NO_PROPERTY_VIEW): ShapePropertyConfig[] {
  const customLimit = workspace.shapeCustomizations[shape.kind]?.maxDimension;
  // A body turned by right angles names its measures by the way they run now (#230).
  const oriented = orientedMeasures(shape);
  const printer = printerPresetById(workspace.printer);
  const own = sizesFirst(shape.kind, getShapePropertiesWithAppLimits(shape, onUpdate, { ...view, savedFlare: workspace.shapeCustomizations[shape.kind], bed: printer ? { width: printer.width, depth: printer.depth } : null }, workspace));
  // Each size says which way it runs now, so the handle that changes it finds its row (Discussion #2245).
  const properties = withOrientedMeasures(own, oriented, MEASURE_LABELS()).map((property) => {
    if (property.type && property.type !== "range") return property;
    const runs = measureRuns(property.id, oriented, property.measures).join(" ");
    return runs ? { ...property, runs } : property;
  });
  if (customLimit === undefined) return properties;
  return properties.map((property) => {
    if (property.type === "text" || property.type === "select") return property;
    if (["length", "width", "height", "diameter", "threadLength"].includes(property.id)) return { ...property, max: customLimit };
    if (["topRadius", "baseRadius"].includes(property.id)) return { ...property, max: customLimit / 2 };
    return property;
  });
}

/**
 * The snap step in mm (0 when the grid is off). A length slider dragged with the mouse snaps to it, so a
 * height comes out in whole millimetres instead of 0.81 steps of one pixel; typing and the arrow keys stay exact.
 */
const SliderSnapContext = createContext(0);
/** The selected body's id (or ids), so an open field drops its draft if the selection changes before blur. */
export const ShapeTargetContext = createContext<string | null>(null);

/** The same for a row that belongs to one of several things on the body, chosen in the panel: a bin's compartment, a divider. */
function useRowTarget(target: string | undefined) {
  const body = useContext(ShapeTargetContext);
  return target === undefined ? body : `${body}:${target}`;
}

/** The most parts a group's card lists with their own colours; a bigger group is coloured in its own editing. */
const PART_COLOR_LIMIT = 12;

/**
 * A part's colour swatch: the system colour picker, taken once the picker is closed (its "change"), so dragging in the
 * picker makes one undo step, not one for every shade passed on the way.
 */
function PartColorInput({ color, disabled, onCommit }: { color: string; disabled: boolean; onCommit: (color: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    if (input.value !== color) input.value = color;
    const changed = () => {
      if (/^#[0-9a-f]{6}$/i.test(input.value) && input.value.toLowerCase() !== color.toLowerCase()) commitRef.current(input.value.toLowerCase());
    };
    input.addEventListener("change", changed);
    return () => input.removeEventListener("change", changed);
  }, [color]);
  return <input ref={ref} type="color" defaultValue={color} disabled={disabled} />;
}

export function ShapeInspector({
  shape,
  snap,
  snapOpen,
  workspace,
  onUpdate: onUpdateShape,
  onSnapChange,
  onSnapOpenChange,
  onUnitsChange,
  showStuds,
  onObjectSnapChange,
  onSnapHighlightChange,
  onEditSketch,
  onOpenGroup,
  boxActions,
  onCentreTextOnCircle,
  onHullKeepHolesChange,
  onGroupHoleDiameters,
  canSeparateParts = false,
  onSeparateParts,
  onTakeRotationAsZero,
  onAlignFrameToFace,
  alignFrameActive = false,
  onWrapAroundCylinder,
  deformZones = 0,
  onDeformKeepingZones,
  onWrapPreview,
  wrapBodyShape,
  onSurfaceTexture,
  onRemoveSurfaceTexture,
  surfaceTextureOpen,
  onSurfaceTextureOpenChange,
  surfaceFacePicking,
  surfacePickedFaces,
  surfaceFacesShown,
  surfaceTextureLook,
  onSurfaceTextureLookChange,
  onSurfaceFacePick,
  surfaceRegionDrawing,
  surfaceDrawnRegion,
  onSurfaceRegionDraw,
  onVaseAccessories,
  onVaseAssembled,
  vaseAssemblyReport,
  onGridfinityKeys,
  onPattiesSvg,
  onGridfinitySplit,
  gridfinityFreePlates = null,
  onBoltSplit,
  pictureFrameSplit = null,
  onPictureFrameSplit,
  onGridfinityClips,
  onGridfinityLabels,
  onLayerText,
  onTextTags,
  onTextBlock,
  onFixKeyringTab,
  onPortPresetWithScrewHoles,
  uChannelHasLid,
  onUChannelLid,
  textLayerStack: nameTagStack,
  iconTag,
  qrCode,
  gridfinityLabelText,
  sbcBoard,
  fan,
  foldingHandle,
  frenchCleat,
  energyChain,
  toolInsert,
  referenceImage,
  onArchPartCutout,
  onInteractionActiveChange,
  onSnapGridAwayChange,
  proportionLock = false,
  onProportionLockChange,
  growFromCenter = false,
  onGrowFromCenterChange,
  onBentTubeSegmentChange,
  onShapeDefaultsChange,
  onBrickFitForAll,
}: {
  shape: WorkplaneShape;
  snap: GridSize;
  snapOpen: boolean;
  workspace: WorkplaneWorkspaceSettings;
  onUpdate: ShapeInspectorUpdate;
  onSnapChange: Dispatch<SetStateAction<GridSize>>;
  onSnapOpenChange: Dispatch<SetStateAction<boolean>>;
  onUnitsChange?: (units: string) => void;
  showStuds?: boolean;
  onObjectSnapChange?: (enabled: boolean) => void;
  onSnapHighlightChange?: (enabled: boolean) => void;
  onEditSketch?: () => void;
  /** Opens a group so its parts can be changed one by one. */
  onOpenGroup?: () => void;
  /**
   * A hollowed box, its lid or its loose insert: what the three have to do with each other, and the two tools that change
   * them, one tap away. `part` is what is selected, `bodyName` the box; a handler that is missing has no button.
   */
  boxActions?: { part: "box" | "lid" | "insert"; bodyName: string; hasLid: boolean; onHollow?: () => void; onLid?: () => void } | null;
  /** Curved text (#2196): moves its circle's centre onto the middle of the body it lies on. */
  onCentreTextOnCircle?: () => void;
  /** A hull built again with its parts' holes kept open or filled (Discussion #1440). */
  onHullKeepHolesChange?: (keepHoles: boolean) => void;
  /** The round holes of a group set to a new diameter, all or one (groupHoles.ts); built again by the editor. */
  onGroupHoleDiameters?: (change: GroupHoleChange) => void;
  canSeparateParts?: boolean;
  onSeparateParts?: () => void;
  /** Puts this mesh's turn into its points, so its angles read 0 (Discussion #2067); left out where it cannot be done. */
  onTakeRotationAsZero?: () => void;
  onAlignFrameToFace?: () => void;
  alignFrameActive?: boolean;
  /** Wraps this body around a cylinder of the given diameter (#106). */
  onWrapAroundCylinder?: (diameter: number, inward: boolean, fullCircle: boolean, standing: boolean) => void;
  /** How many keep-shape zones reach into the body, and applying its taper, twist and lean around them (keepShapeZone.ts). */
  deformZones?: number;
  onDeformKeepingZones?: () => void;
  /** The cylinder the wrap card shows while it is open (Discussion #2580); null when it closes. */
  onWrapPreview?: (preview: CylinderWrapPreview | null) => void;
  /** The body as it is, without the source of a parametric shape laid over it: the wrap goes by its mesh. */
  wrapBodyShape?: WorkplaneShape;
  /** Lays a surface texture onto this body; resolves when it is on (or could not be made). */
  onSurfaceTexture?: (settings: SurfaceTextureSettings) => Promise<void> | void;
  onRemoveSurfaceTexture?: () => void;
  /** Whether the surface texture card is open, when the editor holds it (the toolbar opens it too). */
  surfaceTextureOpen?: boolean;
  onSurfaceTextureOpenChange?: (open: boolean) => void;
  /** Whether faces of this body are being picked for its texture with clicks in the view, and the faces picked so far. */
  surfaceFacePicking?: boolean;
  surfacePickedFaces?: SurfaceTextureFace[] | null;
  /** The picked faces are lit for a look only: clicks in the view do not change them (Discussion #1607). */
  surfaceFacesShown?: boolean;
  /** The textured body is drawn in a plain grey for a better look at its relief (Discussion #1972), and switching that. */
  surfaceTextureLook?: boolean;
  onSurfaceTextureLookChange?: (look: boolean) => void;
  /** Starts picking faces from these (null: stops), on the faces as the given edge angle bounds them; review only lights them. */
  onSurfaceFacePick?: (faces: SurfaceTextureFace[] | null, edgeAngle: number, review?: boolean) => void;
  /** Whether a region is being drawn on this body for its texture (Discussion #1579), and the region drawn last. */
  surfaceRegionDrawing?: boolean;
  surfaceDrawnRegion?: { region: SurfaceTextureRegion } | null;
  /** Starts drawing a region on the body in the view (false: stops). */
  onSurfaceRegionDraw?: (drawing: boolean) => void;
  /** Lays this vase's accessories out beside it, ready to print. */
  onVaseAccessories?: () => void;
  /** Puts the vase's accessories together round it, to look at how they fit. */
  onVaseAssembled?: () => void;
  /** What the check found when the vase's accessories were put together: a line per collision (none: they fit). */
  vaseAssemblyReport?: string[];
  /** Lays this Swallowtail baseplate's keys out in front of it, ready to print (#1061). */
  onGridfinityKeys?: () => void;
  /** Saves this pattern plate's edge and figures as a drawing for a cutter. */
  onPattiesSvg?: () => void;
  /** Splits this baseplate into plates that fit the printer, with their keys (#1388), the seams staggered or not (Discussion #2242), the padding as separate strips or not (Discussion #2236), each piece on a build plate of its own or not (Discussion #2242). */
  onGridfinitySplit?: (staggered: boolean, strips: boolean, ownPlates: boolean) => void;
  /** How many build plates the split can still give pieces of their own; null where it cannot (Discussion #2242). */
  gridfinityFreePlates?: number | null;
  /** A screw or rod split lengthwise and laid flat for printing, with centring pins or without (lib/boltSplit.ts). */
  onBoltSplit?: (pins: boolean, filament: boolean) => void;
  /**
   * A picture frame against the plate (LayerlingEditor's pictureFrameSplit): how many pieces Split's Fit printer would
   * cut it into, 1 when it fits whole, null when no plan was found; and opening Split in that mode.
   */
  pictureFrameSplit?: { pieces: number | null } | null;
  onPictureFrameSplit?: () => void;
  /** Lays so many clips out in front of this baseplate, ready to print, for its clip notches; 0 takes them away. */
  onGridfinityClips?: (count: number) => void;
  /** Lays this bin's swappable labels out in front of it, ready to print (Discussion #2509). */
  onGridfinityLabels?: () => void;
  /** Splits a text into layers, or builds a layered text again with new words, font or layers (#215). */
  onLayerText?: (patch: TextLayerPatch) => void;
  /** One tag like this text or stack per name, laid out in rows (#215). */
  onTextTags?: (names: string[], gap: number) => void;
  /** Several lines of text under one another, one text each, left, centred or right (#1207). */
  onTextBlock?: (lines: string[], options: TextBlockOptions) => void;
  /** Fixes a key ring tab of its own to the nearest tag in one click, where it was put (#598). */
  onFixKeyringTab?: () => void;
  /** Puts a D-Sub opening's two screw holes beside it, as holes of their own. */
  onPortPresetWithScrewHoles?: (patch: Partial<WorkplaneShape>) => void;
  /** The U channel's snap-on lid (Discussion #2929): whether the selected channel has one, and making or removing it. */
  uChannelHasLid?: boolean;
  onUChannelLid?: (on: boolean) => void;
  /** The selected name tag's words, font and layers, read from its layers as they stand (#215). */
  textLayerStack?: NameTagStack | null;
  /** The icon tag card's wiring, for a sketch body or an icon tag; null for anything else. */
  iconTag?: IconTagControls | null;
  /** The QR code card's wiring (#553), for a QR code; null for anything else. */
  qrCode?: QrCodeControls | null;
  /** A swappable label's Text field (Discussion #2509): its own text, else its shelf's. */
  gridfinityLabelText?: GridfinityLabelTextControls | null;
  /** The SBC board card's wiring (#1098), for an SBC board; null for anything else. */
  sbcBoard?: SbcBoardControls | null;
  /** The fan card's wiring (Discussion #1962), for a fan; null for anything else. */
  fan?: FanControls | null;
  /** The folding handle card's wiring (Discussion #1897), for a folding handle; null for anything else. */
  foldingHandle?: FoldingHandleControls | null;
  frenchCleat?: FrenchCleatControls | null;
  /** The energy chain card's wiring, for an energy chain; null for anything else. */
  energyChain?: EnergyChainControls | null;
  /** The tool insert card's wiring (Discussion #2427), for a tool insert; null for anything else. */
  toolInsert?: ToolInsertControls | null;
  /** The reference image card's wiring (#680), for a reference image; null for anything else. */
  referenceImage?: ReferenceImageControls | null;
  /** Lays a building part's cutout beside it (archPartCutoutShape); missing where that cannot be done. */
  onArchPartCutout?: () => void;
  onInteractionActiveChange?: (active: boolean) => void;
  /** The snap control lives in the expanded panel; collapsed, the workplane shows its own. */
  /** Called with true while the inspector does not carry the snap grid control (collapsed, or floating), so the workplane shows it. */
  onSnapGridAwayChange?: (away: boolean) => void;
  /** With the lock on, changing one of width, depth and height scales the other two by the same factor. */
  proportionLock?: boolean;
  onProportionLockChange?: (locked: boolean) => void;
  /** With the switch on, every size change keeps the body's middle in place (Discussion #2671). */
  growFromCenter?: boolean;
  onGrowFromCenterChange?: (on: boolean) => void;
  /** The segment the bent tube's settings are about, or null when none is shown; the workplane lights it up on the tube. */
  onBentTubeSegmentChange?: (shapeId: string, segment: number | null) => void;
  /** Saves the shape's values as the defaults of its kind, or removes them (null): the same "Shape defaults" the settings hold. */
  onShapeDefaultsChange?: (kind: WorkplaneShape["kind"], entry: ShapeCustomization | null) => void;
  /** Gives every building brick of the design this fit and keeps it for new ones (Discussion #2995). */
  onBrickFitForAll?: (fit: number) => void;
}) {
  useLanguage();
  const solidColor = shape.color;
  // Picking one colour for a group means one colour for all of it, as in similar tools.
  const singleColorPatch: Partial<WorkplaneShape> = canToggleGroupColors(shape) ? { multicolor: false } : {};
  // A group or bundle showing its parts in their own colours: the solid parts, each with its colour, to change it right
  // here (a cut group shows one mesh, so only groups whose parts stay apart). Up to a dozen, so the card stays short.
  // A name tag's or an icon tag's layers have their colours in the tag's own card (#215): not shown twice. A fan's
  // parts are its openings and screw holes drawn on it, coloured to show them: nothing to pick there (Discussion #1962).
  const partColors = !shape.hole && !shape.layeredText && !shape.layeredIcon && !shape.fan && !shape.foldingHandle && !shape.frenchCleat && !shape.energyChain && groupShowsPartColors(shape) && (shape.groupOperation === "bundle" || !shape.importedMesh)
    ? (shape.groupedShapes ?? [])
        .filter((part) => !part.hole && !isNonSolidShape(part))
        .slice(0, PART_COLOR_LIMIT + 1)
        .map((part) => ({ id: part.id, name: displayShapeName(part), color: /^#[0-9a-f]{6}$/i.test(part.color) ? part.color.toLowerCase() : "#888888" }))
    : [];
  if (partColors.length > PART_COLOR_LIMIT || partColors.length < 2) partColors.length = 0;
  const locked = Boolean(shape.locked);
  // Lock shape (#1277): where the part stands and how it turns stay free; its size, settings and name do not.
  const shapeLocked = Boolean(shape.shapeLocked);
  const holdsLock = holdsShapeLock(shape);
  const innerShapeLocked = !shapeLocked ? firstInnerShapeLocked(shape) : null;
  const shapeLockMessage = innerShapeLocked
    ? t("status.shapeLockRefusedInner", { name: displayShapeName(innerShapeLocked) })
    : t("status.shapeLockRefused");
  const frozen = locked || holdsLock;
  const heldGroup = groupHeld(shape);
  const separatePartsBlocked = shape.groupOperation === "bundle" ? heldGroup : frozen;
  // A baseplate larger than the chosen printer's bed is offered the split (#1388), unless a single cell does not fit it either.
  const [boltPins, setBoltPins] = useState(true);
  const [boltFilament, setBoltFilament] = useState(false);
  const [gridfinityStaggered, setGridfinityStaggered] = useState(false);
  const [gridfinityStrips, setGridfinityStrips] = useState(false);
  // Keep the drawer size (Discussion #2242) is the panel's, as Staggered seams is, and not saved with the plate.
  const [gridfinityKeepDrawer, setGridfinityKeepDrawer] = useState(false);
  // One piece per build plate (Discussion #2242) is the panel's too.
  const [gridfinityOwnPlates, setGridfinityOwnPlates] = useState(false);
  const boltSplit = onBoltSplit && boltSplitFits(shape) ? { pinDiameter: boltPinDiameter(shape) } : null;
  const gridfinityFields = { ...shape, depth: shapeDepth(shape) };
  const splitPrinter = onGridfinitySplit ? printerPresetById(workspace.printer) : null;
  const gridfinitySplit = splitPrinter ? gridfinityPlateSplit(gridfinityFields, splitPrinter) : null;
  // Padding as separate parts (Discussion #2236) is offered where a side's padding is wide enough for a strip, greyed out
  // where the plate's joins or half cells rule it out; the split with strips is worked out only once it is ticked.
  const stripsOffered = gridfinitySplit !== null && Object.values(gridfinityStripSides(gridfinityFields)).some(Boolean);
  const stripsFit = stripsOffered && gridfinityStripsFit(gridfinityFields);
  const splitStrips = gridfinityStrips && stripsFit;
  // Staggered seams (Discussion #2242) are offered where the split has pieces meeting at a crossing and its columns can take turns.
  const gridfinityStaggeredSplit = splitPrinter && gridfinitySplit ? gridfinityPlateSplit(gridfinityFields, splitPrinter, true, splitStrips) : null;
  const staggerSeams = gridfinityStaggered && gridfinityStaggeredSplit !== null;
  const gridfinitySplitChosen = staggerSeams ? gridfinityStaggeredSplit : splitStrips ? gridfinityPlateSplit(gridfinityFields, splitPrinter, false, true) : null;
  // One piece per build plate (Discussion #2242) is offered where the split has pieces, as many as a design can hold plates
  // at most, and greyed out where the design has fewer plates free than that.
  const splitPieceCount = (gridfinitySplitChosen ?? gridfinitySplit)?.length ?? 0;
  const ownPlatesOffered = gridfinityFreePlates !== null && splitPieceCount > 1 && splitPieceCount <= MAX_BUILD_PLATES;
  const ownPlatesFit = ownPlatesOffered && splitPieceCount <= gridfinityFreePlates;
  const ownPlates = gridfinityOwnPlates && ownPlatesFit;
  // Padding to one side in one click (Discussion #2078), greyed out where it changes nothing or the plate's size.
  const gridfinityPaddingMoves = shape.kind === "gridfinity" && Object.values(gridfinityPlan(gridfinityFields).padding).some((value) => value > 0)
    ? ([
      { wall: "back", label: "inspector.gridfinityPaddingToBack" },
      { wall: "front", label: "inspector.gridfinityPaddingToFront" },
      { wall: "left", label: "inspector.gridfinityPaddingToLeft" },
      { wall: "right", label: "inspector.gridfinityPaddingToRight" },
    ] as const).map(({ wall, label }) => ({ wall, label, patch: gridfinityPaddingToSidePatch(gridfinityFields, wall) }))
    : null;
  // A calculation typed into a field (#180) is noted just before the field's change and rides
  // along in that one change, so undo takes value and formula back together. A note nobody
  // picks up is dropped again right after.
  const pendingFormulaRef = useRef<{ id: string; text: string | null } | null>(null);
  const noteFormula = (id: string, text: string | null | undefined) => {
    pendingFormulaRef.current = text === undefined ? null : { id, text };
  };
  const onUpdate: ShapeInspectorUpdate = (patch, options) => {
    const pending = pendingFormulaRef.current;
    pendingFormulaRef.current = null;
    onUpdateShape(pending ? { ...patch, formulas: withFieldFormula(shape.formulas, pending.id, pending.text) } : patch, options);
  };
  // The section of a loft the rows are about (#1034), back to the first for another body.
  const [loftSection, setLoftSection] = useState(0);
  useEffect(() => setLoftSection(0), [shape.id]);
  // Grade 2 braille (Discussion #2947): liblouis is loaded on demand when switching to Grade 2 or editing a Grade 2 shape.
  const [brailleGradeError, setBrailleGradeError] = useState<string | null>(null);
  const [, setBrailleLiblouisTick] = useState(0);
  const brailleReqIdRef = useRef(0);
  const braillePendingGradeRef = useRef<BrailleGrade | null>(null);
  const brailleShapeRef = useRef(shape);
  brailleShapeRef.current = shape;
  const brailleOnUpdateRef = useRef(onUpdate);
  brailleOnUpdateRef.current = onUpdate;
  useEffect(() => {
    brailleReqIdRef.current += 1;
    braillePendingGradeRef.current = null;
    setBrailleGradeError(null);
    return () => {
      brailleReqIdRef.current += 1;
      braillePendingGradeRef.current = null;
    };
  }, [shape.id, shape.brailleText, shape.brailleGrade, shape.brailleCells]);
  useEffect(() => {
    if (shape.kind !== "braille" || shape.brailleGrade !== "grade2") return;
    const unsub = onLiblouisReady(() => setBrailleLiblouisTick((tick) => tick + 1));
    if (!isLiblouisLoaded()) {
      void loadLiblouis().catch(() => {
        // Stored brailleCells keep the existing geometry intact even if liblouis is unavailable offline.
      });
    }
    return unsub;
  }, [shape.kind, shape.brailleGrade]);
  const onBrailleTextOrGrade = useCallback((change: { brailleGrade?: BrailleGrade; brailleText?: string }) => {
    const current = brailleShapeRef.current;
    const nextGrade = normalizeBrailleGrade(change.brailleGrade ?? braillePendingGradeRef.current ?? current.brailleGrade);
    const nextText = change.brailleText !== undefined ? normalizeBrailleText(change.brailleText) : normalizeBrailleText(current.brailleText);
    const baseText = normalizeBrailleText(current.brailleText);
    const baseGrade = normalizeBrailleGrade(current.brailleGrade);
    const baseCells = current.brailleCells;
    brailleReqIdRef.current += 1;
    const reqId = brailleReqIdRef.current;
    setBrailleGradeError(null);
    if (nextGrade !== "grade2") {
      braillePendingGradeRef.current = null;
      brailleOnUpdateRef.current(brailleSettingsPatch(current, { ...change, brailleGrade: nextGrade, brailleCells: undefined }));
      return;
    }
    const sync = translateBrailleGrade2Sync(nextText);
    if (sync) {
      braillePendingGradeRef.current = null;
      brailleOnUpdateRef.current(brailleSettingsPatch(current, { ...change, brailleGrade: "grade2", brailleText: nextText, brailleCells: sync.cells }));
      return;
    }
    braillePendingGradeRef.current = "grade2";
    void translateBrailleGrade2(nextText).then(
      (result) => {
        if (brailleReqIdRef.current !== reqId) return;
        braillePendingGradeRef.current = null;
        const latest = brailleShapeRef.current;
        if (
          latest.id !== current.id ||
          normalizeBrailleText(latest.brailleText) !== baseText ||
          normalizeBrailleGrade(latest.brailleGrade) !== baseGrade ||
          latest.brailleCells !== baseCells
        ) {
          return;
        }
        brailleOnUpdateRef.current(brailleSettingsPatch(latest, { ...change, brailleGrade: "grade2", brailleText: nextText, brailleCells: result.cells }));
      },
      () => {
        if (brailleReqIdRef.current !== reqId) return;
        braillePendingGradeRef.current = null;
        setBrailleGradeError(t("braille.grade2LoadError"));
      },
    );
  }, []);
  const printerPlay = usePrinterPlay();
  // A vase's panel shows what was asked for last while its body is still on the way (vaseDraft.ts), so a dragged
  // slider follows the hand; the rows are built from that, and a change is laid over it.
  const pendingVase = usePendingVase(shape.kind === "vase" ? shape.id : undefined);
  const pendingVaseSize = usePendingVaseSize(shape.kind === "vase" ? shape.id : undefined);
  const shownShape = pendingVase ? { ...shape, ...pendingVaseSize, vase: pendingVase } : shape;
  // A vase's value taken hold of (a slider dragged, a number being typed): the vase is built coarse meanwhile and in
  // full when it is let go; the editor counts the hold as over once the full body is there, so it is one step to undo.
  const reportHold = useRef(onInteractionActiveChange);
  reportHold.current = onInteractionActiveChange;
  // The panel has one hold, over when the last of its rows in use lets go: a slider is pressed before the field typed in ends.
  const vaseHold = useRef<VaseHold | null>(null);
  const vaseRowsInUse = useRef(0);
  const holdVase = useCallback((active: boolean) => {
    vaseRowsInUse.current = Math.max(0, vaseRowsInUse.current + (active ? 1 : -1));
    if (active) {
      vaseHold.current = beginVaseDraft(shape.id, () => reportHold.current?.(false));
      reportHold.current?.(true);
      // In Safari a slider takes no focus: the field typed in before would go on holding the vase once it is let go.
      const field = document.activeElement;
      if (vaseRowsInUse.current > 1 && field instanceof HTMLInputElement && field.type === "text") field.blur();
    } else if (!vaseRowsInUse.current) vaseHold.current?.end();
  }, [shape.id]);
  // Another vase selected keeps the rows, the one in use too: the hold was for the vase before.
  useEffect(() => () => vaseHold.current?.end(), [shape.id]);
  // A socket's group with its screw holes (D-Sub 9, Toslink) shows its opening's settings, as any opening does (#2950):
  // every change builds the group again, with the new socket's screw holes or as the opening alone.
  const portInGroup = onPortPresetWithScrewHoles ? portOfScrewHoleGroup(shape) : null;
  const properties = withFitTestNotes(portInGroup
    ? getShapeProperties(portInGroup, (patch) => onPortPresetWithScrewHoles?.(patch), workspace, { loftSection, setLoftSection })
    : getShapeProperties(shownShape, onUpdate, workspace, { loftSection, setLoftSection, portPresetWithScrewHoles: onPortPresetWithScrewHoles, uChannelHasLid, uChannelLid: onUChannelLid, gridfinityClips: onGridfinityClips, keepProportions: proportionLock, gridfinityKeepDrawer, setGridfinityKeepDrawer, onBrailleTextOrGrade, brailleGradeError }), portInGroup ? portInGroup.kind : shape.kind, printerPlay);
  const tiltedMeasures = orientedMeasures(shape).kind === "tilted";
  // A shape with settings of its own that got a fillet or chamfer shows only its measures now; the note names it
  // and says how its settings come back (#1689). A plain box had nothing more, so it gets no note.
  const kindBeforeEdgeTreatments = (() => {
    const before = shapeBeforeEdgeTreatments(shape);
    if (!before) return null;
    const now = new Set(properties.map((property) => property.id));
    const own = getShapePropertiesWithAppLimits(before, () => undefined);
    if (!own.some((property) => !now.has(property.id))) return null;
    // The feature that made it a mesh, the first in the list: taking it back takes back the newer ones too. It was always
    // "Fillet, Chamfer or Hollow", also for a body with only a surface texture (Discussion #2253).
    const first = shape.edgeTreatmentHistory![0].feature;
    return {
      shape: shapeKindLabel(before),
      feature: edgeHistoryLabel({ kind: first.kind, amount: first.amount, endAmount: first.endAmount, concave: first.concave, outward: first.outward, edgeCount: first.edgeCount, faceCount: first.faceCount }, workspace),
    };
  })();
  // What each value would be on a shape of this kind made new, with the saved defaults: the
  // small arrow next to a changed value takes it back there.
  const tubeIsWasher = isTubeWasher(shape);
  const propertyDefaults = useMemo(() => shapePropertyDefaults(shape.kind, workspace, shape.kind === "gridfinity" ? normalizeGridfinityType(shape.gridfinityType) : undefined, printerPlay, tubeIsWasher, shape.vesaSpacing), [shape.kind, workspace, shape.gridfinityType, printerPlay, tubeIsWasher, shape.vesaSpacing]);
  const savedDefaults = workspace.shapeCustomizations[shape.kind];
  const defaultsToSave = shapeDefaultsFromShape(shape, workspace.shapeCustomizations, printerPlay);
  const sameDefaults = JSON.stringify(defaultsToSave ?? null) === JSON.stringify(savedDefaults && Object.keys(savedDefaults).length > 0 ? savedDefaults : null);
  const gearType = shape.kind === "gear" ? normalizeGearType(shape.gearType) : null;
  const isThread = shape.kind === "thread";
  /*
   * Wo die Verjuengung nichts ausrichtet, steht auch keine Karte dafuer. Welche
   * Arten das sind, steht in `shapeSupportsTaper` - dieselbe Antwort bekommt
   * die MCP-Bruecke, damit nicht eine Stelle anbietet, was die andere wegwirft.
   */
  const shapeIgnoresTaper = !shapeSupportsTaper(shape.kind);
  // A name tag only gets distorted by taper, twist and lean: its cards stay away (#225). A plain text keeps them (#238).
  const showTaperCards = !shapeIgnoresTaper && !shape.layeredText;
  const threadRoleProperty = isThread ? findSelectProperty(properties, "threadRole") : null;
  const threadHeadProperty = isThread ? findSelectProperty(properties, "threadHead") : null;
  const threadNutShapeProperty = isThread ? findSelectProperty(properties, "threadNutShape") : null;
  const threadDriveProperty = isThread ? findSelectProperty(properties, "threadDrive") : null;
  // A vase: its measures here, its form and pattern and its bottom and wall on cards of their own.
  const vaseFormProperties = shape.kind === "vase" ? properties.filter((property) => property.id.startsWith("vase.") && property.id !== "vase.purpose") : [];
  const vase = normalizeVaseSettings(shownShape.vase);
  const vaseLampProperties = shape.kind === "vase" ? properties.filter((property) => property.id.startsWith("vaseLamp.")) : [];
  const vasePotProperties = shape.kind === "vase" ? properties.filter((property) => property.id.startsWith("vasePot.")) : [];
  const vasePurposeProperty = shape.kind === "vase" ? findSelectProperty(properties, "vase.purpose") : null;
  const vasePatternRows = shape.kind === "vase" ? properties.filter((property) => property.id.startsWith("vasePattern.") || property.id.startsWith("vasePatternMore.")) : [];
  const vaseFloorProperties = shape.kind === "vase" ? properties.filter((property) => property.id.startsWith("vaseFloor.")) : [];
  const vasePrintProperties = shape.kind === "vase" ? properties.filter((property) => property.id.startsWith("vasePrint.")) : [];
  const vasePartProperties = shape.kind === "vase" ? properties.filter((property) => property.id.startsWith("vaseParts.")) : [];
  const primaryProperties = shape.kind === "vase"
    ? properties.filter((property) => !property.id.startsWith("vase"))
    : shape.kind === "gear"
    ? properties.filter((property) => ["centerHole", "boreShaft", "boreForm", "boreTeeth", "boreFlat", "boreRotation", "boreClearance", "length", "width", "height"].includes(property.id))
    : isThread
      ? properties.filter((property) => ["threadSize", "diameter", "threadLength", "headHeight", "headDiameter", "nutSize", "wingWidth", "knobLobes", "knobNotch", "collarHeight", "collarDiameter", "driveBit", "driveSize", "driveDepth", "headChamfer"].includes(property.id))
      : properties.filter((property) => shape.kind !== "text" || !TEXT_FILL_MORE_IDS.has(property.id));
  // A text's fill (#215): the list and the line width in view, the rest under "More" right below them.
  const textFillMore = shape.kind === "text" ? properties.filter((property) => TEXT_FILL_MORE_IDS.has(property.id)) : [];
  const textFillEnd = primaryProperties.reduce((end, property, index) => (TEXT_FILL_IN_VIEW_IDS.has(property.id) ? index + 1 : end), 0);
  // Keep proportions goes right under the last size slider it governs, not above the whole list.
  const showKeepProportions = !portInGroup && Boolean(onProportionLockChange) && primaryProperties.some((property) => property.id === "height") && primaryProperties.some((property) => ["width", "length", "diameter", "outerDiameter", "starOuterSize"].includes(property.id));
  // A counterbore's length below the head (#1670) is its height told another way, so it stays with Total length.
  // A building part's own width, height and relief follow the switch too (Discussion #2855), so it stands under them.
  const keepProportionsAfter = primaryProperties.reduce((last, property, index) => (["height", "width", "length", "diameter", "outerDiameter", "starOuterSize", "screwHoleLengthBelowHead", "archPartWidth", "archPartHeight", "archPartRelief"].includes(property.id) ? index : last), -1) + 1;
  const threadProperties = isThread
    ? properties.filter((property) => ["pitch", "threadsPerInch", "threadStarts", "threadHand", "threadProfile", "threadTaper", "threadFlankAngle", "threadDepth", "threadCoreDiameter", "clearance", "axialClearance", "boltClearance", "chamfer", "chamferBottom", "quality"].includes(property.id))
    : [];
  const gearTeethProperties = shape.kind === "gear"
    ? properties.filter((property) => ["gearProfile", "teeth", "gearModule", "gearPressureAngle", "gearBacklash", "gearRim", "wormStarts", "wormDiameterFactor", "wormHand", "wormThroated", "ratchetToothDepth", "ratchetDirection", "toothSize", "toothWidth"].includes(property.id))
    : [];
  const gearHelixProperties = shape.kind === "gear"
    ? properties.filter((property) => ["helixAngle", "bevelHelixAngle", "ringRackHelixAngle", "ringRackHerringbone", "quality"].includes(property.id))
    : [];
  const taper = shapeTaperDimensions(shape);
  const taperDimensionMax = shapeDimensionLimit(workspace, shape.kind, DEFAULT_TAPER_DIMENSION_MAX);
  // Keep proportions (#1229): length and width of one end change together, in the ratio they have now.
  // Top and bottom stay apart, or there would be nothing left to taper.
  const taperKeepsProportions = shape.taperKeepProportions === true;
  const taperPartner = (changed: number, before: number, partner: number) =>
    taperKeepsProportions ? Math.min(taperDimensionMax, Math.max(MIN_SHAPE_SIZE, partner * (changed / Math.max(MIN_SHAPE_SIZE, before)))) : partner;
  const taperProperties: ShapePropertyConfig[] = shapeIgnoresTaper ? [] : [
    {
      id: "topLength",
      label: t("prop.topLength"),
      value: taper.topDepth,
      min: MIN_SHAPE_SIZE,
      max: taperDimensionMax,
      onChange: (taperTopDepth) => onUpdate({ taperTopDepth, taperTopWidth: taperPartner(taperTopDepth, taper.topDepth, taper.topWidth), taperTopScale: undefined }),
    },
    {
      id: "topWidth",
      label: t("prop.topWidth"),
      value: taper.topWidth,
      min: MIN_SHAPE_SIZE,
      max: taperDimensionMax,
      onChange: (taperTopWidth) => onUpdate({ taperTopWidth, taperTopDepth: taperPartner(taperTopWidth, taper.topWidth, taper.topDepth), taperTopScale: undefined }),
    },
    {
      id: "bottomLength",
      label: t("prop.bottomLength"),
      value: taper.bottomDepth,
      min: MIN_SHAPE_SIZE,
      max: taperDimensionMax,
      onChange: (taperBottomDepth) => onUpdate({ taperBottomDepth, taperBottomWidth: taperPartner(taperBottomDepth, taper.bottomDepth, taper.bottomWidth), taperBottomScale: undefined }),
    },
    {
      id: "bottomWidth",
      label: t("prop.bottomWidth"),
      value: taper.bottomWidth,
      min: MIN_SHAPE_SIZE,
      max: taperDimensionMax,
      onChange: (taperBottomWidth) => onUpdate({ taperBottomWidth, taperBottomDepth: taperPartner(taperBottomWidth, taper.bottomWidth, taper.bottomDepth), taperBottomScale: undefined }),
    },
    {
      type: "toggle",
      id: "taperKeepProportions",
      label: t("inspector.keepProportions"),
      value: taperKeepsProportions,
      onChange: (keep) => onUpdate({ taperKeepProportions: keep || undefined }),
    },
  ];
  /*
   * Twist and lean take the same shapes taper does - shapeIgnoresTaper
   * already answers that question, so this reuses it rather than asking
   * shapeSupportsExtrudeDeform a second time for the same shape.
   */
  const twistProperties: ShapePropertyConfig[] = shapeIgnoresTaper ? [] : [
    {
      id: "extrudeTwist",
      label: t("prop.twist"),
      value: shape.extrudeTwist ?? 0,
      min: -720,
      max: 720,
      step: 1,
      onChange: (extrudeTwist) => onUpdate({ extrudeTwist }),
      ...(twistUnseen(shape) ? { hint: t("prop.twistRoundHint") } : {}),
    },
    {
      id: "extrudeTopOffsetX",
      label: t("prop.widthOffset"),
      value: shape.extrudeTopOffsetX ?? 0,
      min: -80,
      max: 80,
      step: 0.5,
      onChange: (extrudeTopOffsetX) => onUpdate({ extrudeTopOffsetX }),
    },
    {
      id: "extrudeTopOffsetZ",
      label: t("prop.lengthOffset"),
      value: shape.extrudeTopOffsetZ ?? 0,
      min: -80,
      max: 80,
      step: 0.5,
      onChange: (extrudeTopOffsetZ) => onUpdate({ extrudeTopOffsetZ }),
    },
  ];
  /*
   * Slope along (slopeAlong.ts): the far end's height in millimetres and as an
   * angle, the side it goes down to and how much the top curves. The angle is
   * the straight line's from end to end, so it stays the same when only the
   * curve changes.
   */
  /*
   * A textured body is a mesh, so its slope and narrowing can no longer change (Issue #2918): they were simply gone.
   * They are shown greyed instead, read from the body under the texture, with a line on how to change them.
   */
  // Only a body under the texture that could slope or narrow and carries a slope, side drop or narrowing value is rebuilt,
  // and memoized by shape so inspector re-renders (card toggles, typing, hover) do not clone and restore it again.
  const textureBase = useMemo(() => {
    if (shapeSupportsSlope(shape)) return null;
    const entry = surfaceTextureEntry(shape);
    const before = entry?.before;
    if (!before || !shapeSupportsSlope(before)) return null;
    const hasDeformField =
      (typeof before.slopeEnd === "number" && Number.isFinite(before.slopeEnd))
      || (typeof before.sideDrop === "number" && Number.isFinite(before.sideDrop) && before.sideDrop > 0)
      || (typeof before.narrowEnd === "number" && Number.isFinite(before.narrowEnd));
    return hasDeformField ? shapeUnderSurfaceTexture(shape) : null;
  }, [shape]);
  const slopeUnderTexture = Boolean(textureBase && (shapeHasSlope(textureBase) || shapeHasSideDrop(textureBase)));
  const narrowUnderTexture = Boolean(textureBase && shapeHasNarrow(textureBase));
  const wrapBodies = useMemo(() => [wrapBodyShape ?? shape], [wrapBodyShape, shape]);
  const deformBody = textureBase && (slopeUnderTexture || narrowUnderTexture) ? textureBase : shape;
  const slopeShown = shapeSupportsSlope(shape) || slopeUnderTexture;
  const slopeSide = normalizeSlopeSide(deformBody.kind, deformBody.slopeSide);
  const slopeLength = slopeAlongWidth(slopeSide) ? shapeWidth(deformBody) : shapeDepth(deformBody);
  const slopeEndValue = slopeEndHeight(deformBody);
  const slopeFrom = normalizeSlopeFrom(deformBody.slopeFrom);
  // From the middle the angle is the line's from the middle to an end: over half the length.
  const slopeRun = slopeFrom === "middle" ? slopeLength / 2 : slopeLength;
  const slopeAngle = (Math.atan2(deformBody.height - slopeEndValue, Math.max(1e-6, slopeRun)) * 180) / Math.PI;
  const slopeMaxAngle = (Math.atan2(deformBody.height - Math.min(SLOPE_MIN_END, deformBody.height), Math.max(1e-6, slopeRun)) * 180) / Math.PI;
  const slopeProperties: ShapePropertyConfig[] = !slopeShown ? [] : [
    {
      type: "select",
      id: "slopeSide",
      label: t("prop.slopeSide"),
      value: slopeSide,
      options: slopeSidesFor(deformBody.kind).map((side) => ({ value: side, label: t(`slope.side.${side}`) })),
      onChange: (value) => onUpdate({ slopeSide: normalizeSlopeSide(deformBody.kind, value), slopeEnd: deformBody.slopeEnd ?? deformBody.height }),
    },
    {
      id: "slopeEnd",
      label: t("prop.slopeEnd"),
      value: slopeEndValue,
      min: Math.min(SLOPE_MIN_END, deformBody.height),
      max: deformBody.height,
      step: 0.1,
      hint: t("slope.endHint"),
      onChange: (slopeEnd) => onUpdate({ slopeEnd: Math.min(deformBody.height, Math.max(Math.min(SLOPE_MIN_END, deformBody.height), slopeEnd)), slopeSide: deformBody.slopeSide ?? slopeSide }),
    },
    {
      id: "slopeAngle",
      label: t("prop.slopeAngle"),
      value: Math.round(slopeAngle * 100) / 100,
      min: 0,
      max: Math.floor(slopeMaxAngle * 100) / 100,
      step: 0.5,
      onChange: (angle) => {
        const drop = Math.tan((Math.min(89.9, Math.max(0, angle)) * Math.PI) / 180) * slopeRun;
        onUpdate({ slopeEnd: Math.max(Math.min(SLOPE_MIN_END, deformBody.height), deformBody.height - drop), slopeSide: deformBody.slopeSide ?? slopeSide });
      },
    },
    {
      id: "slopeCurve",
      label: t("prop.slopeCurve"),
      value: Math.round(normalizeSlopeCurve(deformBody.slopeCurve) * 100),
      min: -100,
      max: 100,
      step: 1,
      hint: t("slope.curveHint"),
      onChange: (percent) => onUpdate({ slopeCurve: normalizeSlopeCurve(percent / 100), slopeEnd: deformBody.slopeEnd ?? deformBody.height, slopeSide: deformBody.slopeSide ?? slopeSide }),
    },
    {
      type: "select",
      id: "slopeFrom",
      label: t("prop.slopeFrom"),
      value: slopeFrom,
      hint: slopeFrom === "arch" ? t("slope.fromArchHint") : t("slope.fromHint"),
      options: [{ value: "end", label: t("slope.from.end") }, { value: "middle", label: t("slope.from.middle") }, { value: "arch", label: t("slope.from.arch") }],
      onChange: (value) => onUpdate({ slopeFrom: normalizeSlopeFrom(value), slopeEnd: deformBody.slopeEnd ?? deformBody.height, slopeSide: deformBody.slopeSide ?? slopeSide }),
    },
    {
      id: "sideDrop",
      label: t("prop.sideDrop"),
      value: Math.min(maxSideDrop(deformBody.height), Math.max(0, deformBody.sideDrop ?? 0)),
      min: 0,
      max: Math.floor(maxSideDrop(deformBody.height) * 100) / 100,
      step: 0.1,
      hint: t("slope.sideDropHint"),
      onChange: (sideDrop) => onUpdate({ sideDrop: Math.min(maxSideDrop(deformBody.height), Math.max(0, sideDrop)) }),
    },
    {
      id: "sideCurve",
      label: t("prop.sideCurve"),
      value: Math.round(normalizeSlopeCurve(deformBody.sideCurve) * 100),
      min: -100,
      max: 100,
      step: 1,
      hint: t("slope.sideCurveHint"),
      onChange: (percent) => onUpdate({ sideCurve: normalizeSlopeCurve(percent / 100) }),
    },
  ];
  const slopeDefaults: PropertyDefaultValues = new Map<string, number | string | boolean>([["slopeEnd", deformBody.height], ["slopeAngle", 0], ["slopeCurve", 0], ["sideDrop", 0], ["sideCurve", 0], ["slopeFrom", "end"]]);
  /*
   * Narrow along (slopeAlong.ts): seen from above, both long sides run in towards one
   * end - its width, where along the length it starts and how much the sides curve.
   */
  const narrowSide = normalizeSlopeSide(deformBody.kind, deformBody.narrowSide);
  const narrowFull = narrowCrossWidth({ ...deformBody, narrowSide });
  const narrowBoth = narrowBothEnds(deformBody);
  const narrowKeep = { narrowEnd: deformBody.narrowEnd ?? narrowFull, narrowSide: deformBody.narrowSide ?? narrowSide, narrowBoth: deformBody.narrowBoth };
  const narrowShown = shapeSupportsNarrow(shape) || narrowUnderTexture;
  // Both ends (Discussion #2764) are a choice of their own per axis: back and front, or left and right (a round roof or a wedge only the first).
  const narrowAxes = slopeSidesFor(deformBody.kind).includes("left") ? (["backFront", "leftRight"] as const) : (["backFront"] as const);
  const narrowChoice = narrowBoth ? (slopeAlongWidth(narrowSide) ? "leftRight" : "backFront") : narrowSide;
  const narrowProperties: ShapePropertyConfig[] = !narrowShown ? [] : [
    {
      type: "select",
      id: "narrowSide",
      label: t("prop.narrowSide"),
      value: narrowChoice,
      options: [
        ...slopeSidesFor(deformBody.kind).map((side) => ({ value: side, label: t(`slope.side.${side}`) })),
        ...narrowAxes.map((axis) => ({ value: axis, label: narrowAxes.length > 1 ? t(`narrow.both.${axis}`) : t("narrow.both.ends") })),
      ],
      onChange: (value) => {
        const both = value === "backFront" || value === "leftRight";
        const side = normalizeSlopeSide(deformBody.kind, value === "backFront" ? "back" : value === "leftRight" ? "left" : value);
        // The other axis has another full width: a narrowing that was set keeps its share of it.
        const full = narrowCrossWidth({ ...deformBody, narrowSide: side });
        const share = deformBody.narrowEnd === undefined ? 1 : narrowEndWidth({ ...deformBody, narrowSide }) / Math.max(1e-9, narrowFull);
        onUpdate({ narrowSide: side, narrowBoth: both || undefined, narrowEnd: Math.round(full * share * 100) / 100 });
      },
    },
    {
      id: "narrowEnd",
      label: t("prop.narrowEnd"),
      // The body keeps a sliver of 0.01 mm at a point; the field shows the 0 that was typed.
      value: Math.min(narrowFull, Math.max(0, deformBody.narrowEnd ?? narrowFull)),
      min: 0,
      max: narrowFull,
      step: 0.1,
      hint: t("narrow.endHint"),
      onChange: (narrowEnd) => onUpdate({ ...narrowKeep, narrowEnd: Math.min(narrowFull, Math.max(0, narrowEnd)) }),
    },
    {
      id: "narrowStart",
      label: t("prop.narrowStart"),
      value: Math.round(normalizeNarrowStart(deformBody.narrowStart) * 100),
      min: 0,
      max: 95,
      step: 1,
      hint: narrowBoth ? t("narrow.startBothHint") : t("narrow.startHint"),
      onChange: (percent) => onUpdate({ ...narrowKeep, narrowStart: normalizeNarrowStart(percent / 100) }),
    },
    {
      id: "narrowCurve",
      label: t("prop.slopeCurve"),
      value: Math.round(normalizeSlopeCurve(deformBody.narrowCurve) * 100),
      min: -100,
      max: 100,
      step: 1,
      hint: t("narrow.curveHint"),
      onChange: (percent) => onUpdate({ ...narrowKeep, narrowCurve: normalizeSlopeCurve(percent / 100) }),
    },
  ];
  const narrowDefaults: PropertyDefaultValues = new Map<string, number | string | boolean>([["narrowEnd", narrowFull], ["narrowStart", 0], ["narrowCurve", 0]]);
  /*
   * Wo der Koerper steht, zum Eintippen: X und Y auf der Platte (die Mitte
   * seines Rahmens, mit denselben Vorzeichen wie die Masse auf der
   * Arbeitsflaeche), Z als Hoehe seiner Unterkante. Die Regler reichen so weit
   * wie das Ziehen, eine Plattengroesse ueber jeden Rand.
   */
  const [positionOpen, setPositionOpen] = useInspectorCard("position", false);
  // Where X and Y measure from (#973): the middle of the body, or its left and front edges, as the angle ruler's
  // corner does. Z is its bottom either way. Kept in this browser with the cards.
  const [positionAtEdge, setPositionAtEdge] = useInspectorCard("positionAtEdge", false);
  // Or from the point the body turns about, so a part imported in place is placed by its file's origin (Discussion #2698).
  const [positionAtPivot, setPositionAtPivot] = useInspectorCard("positionAtPivot", false);
  const positionFrom: "centre" | "edge" | "pivot" = positionAtPivot ? "pivot" : positionAtEdge ? "edge" : "centre";
  const choosePositionFrom = (from: "centre" | "edge" | "pivot") => {
    setPositionAtPivot(from === "pivot");
    setPositionAtEdge(from === "edge");
  };
  // The box of a tilted body or of the edges is measured only while the Position card shows it, and once for
  // both (Antigravity round 40): a body of a million triangles is read corner by corner.
  const tiltedForUnderside = Boolean(shape.rotationX ?? 0) || Boolean(shape.rotationZ ?? 0);
  const positionBox = useMemo(
    // From the pivot, neither the edges nor the underside are read (Antigravity round 1 of #2698).
    () => (positionOpen && positionFrom !== "pivot" && (positionFrom === "edge" || tiltedForUnderside) ? meshAabb(shape) : null),
    [positionFrom, positionOpen, shape, tiltedForUnderside],
  );
  const undersideBelow = positionBox && tiltedForUnderside ? undersideOffsetFromBox(shape, positionBox) : 0;
  // Which slots the bin's labels go into (Discussion #2509), slots in its shelves or its walls' pockets or wedges, for the
  // hints and Add labels: worked out once per change of the shape.
  const slotKinds = useMemo(() => {
    const labels = shape.kind === "gridfinity" ? gridfinitySwapLabels({ ...shape, depth: shapeDepth(shape) }) : [];
    const outside = labels.filter(({ shelf }) => gridfinityLabelOutsideSlot(shelf)).length;
    return { shelves: labels.length > outside, walls: outside > 0 };
  }, [shape]);
  const plateOffsetX = useMemo(() => plateOffsetOfShape(workspace, shape), [shape, workspace]);
  const plateOffsetZ = useMemo(() => plateOffsetZOfShape(workspace, shape), [shape, workspace]);
  const reachX = workspace.width * 1.5;
  const reachY = workspace.depth * 1.5;
  // Up, the slider reaches as far as the plate does and the printer is high; any number can be typed (#425).
  const reachZ = positionReach(workspace, printerPresetById(workspace.printer)?.height);
  const positionProperties: RangePropertyConfig[] = [
    // X and Y count from the middle of the body's own build plate (Discussion #456); on the first plate, as always.
    { id: "positionX", label: t("prop.positionX"), value: shape.x - plateOffsetX, min: -reachX, max: reachX, step: 0.5, onChange: (x) => onUpdate({ x: x + plateOffsetX }) },
    // Y counts towards the back, right-handed (#182); inside, z runs towards the viewer.
    { id: "positionY", label: t("prop.positionY"), value: displayY(shape.z - plateOffsetZ), min: -reachY, max: reachY, step: 0.5, onChange: (y) => onUpdate({ z: insideZ(y) + plateOffsetZ }) },
    // Z is the height of the underside as the body stands, also tilted (Discussion #1303).
    { id: "positionZ", label: t("prop.positionZ"), value: (shape.elevation ?? 0) + undersideBelow, min: -Math.max(180, reachZ), max: reachZ, step: 0.5, onChange: (z) => onUpdate({ elevation: z - undersideBelow }) },
  ];
  // The body's turn about X, Y and Z, as it is drawn. A new angle turns it
  // about its centre, or about its own pivot if it has one.
  const turnTo = (patch: Pick<Partial<WorkplaneShape>, "rotation" | "rotationX" | "rotationZ">) => {
    const before = shapePivotWorld(shape);
    const turned = { ...shape, ...patch };
    const after = shapePivotWorld(turned);
    if (!before || !after) {
      onUpdate(patch);
      return;
    }
    onUpdate({
      ...patch,
      x: shape.x + before.x - after.x,
      z: shape.z + before.z - after.z,
      elevation: (shape.elevation ?? 0) + before.y - after.y,
    });
  };
  const rotationProperties: ShapePropertyConfig[] = [
    { id: "rotateX", label: t("prop.rotateX"), value: signedDegrees(shape.rotationX ?? 0), min: -180, max: 180, step: 1, onChange: (rotationX) => turnTo({ rotationX }) },
    // Named like the position: Y runs across the plate (depth), Z is up.
    { id: "rotateY", label: t("prop.rotateY"), value: signedDegrees(displayYTurn(shape.rotationZ ?? 0)), min: -180, max: 180, step: 1, onChange: (yTurn) => turnTo({ rotationZ: insideZTurn(yTurn) }) },
    { id: "rotateZ", label: t("prop.rotateZ"), value: signedDegrees(shape.rotation ?? 0), min: -180, max: 180, step: 1, onChange: (rotation) => turnTo({ rotation }) },
  ];
  // The point this body turns about, in the same coordinates as its position: its own pivot, or else its centre.
  // The fields show it before a pivot is set, and a number typed in sets one there (Discussion #2699).
  const ownPivot = Boolean(shape.rotationPivot);
  const pivot = shapePivotOrCentre(shape);
  const movePivot = (change: Partial<{ x: number; y: number; z: number }>) => {
    onUpdate({ rotationPivot: shapePivotFromWorld(shape, { ...pivot, ...change }) });
  };
  const pivotProperties: ShapePropertyConfig[] = [
    // Counted from the middle of the body's build plate, as its position is.
    { id: "pivotX", label: t("prop.pivotX"), value: pivot.x - plateOffsetX, min: -reachX, max: reachX, step: 0.5, onChange: (x) => movePivot({ x: x + plateOffsetX }) },
    { id: "pivotY", label: t("prop.pivotY"), value: displayY(pivot.z - plateOffsetZ), min: -reachY, max: reachY, step: 0.5, onChange: (y) => movePivot({ z: insideZ(y) + plateOffsetZ }) },
    { id: "pivotZ", label: t("prop.pivotZ"), value: pivot.y, min: -Math.max(180, reachZ), max: reachZ, step: 0.5, onChange: (y) => movePivot({ y }) },
  ];
  const isSketchRevolve = shape.sketchOperation === "revolve" || Boolean(shape.sketchRevolve);
  // Docked at the right edge until its title bar is dragged; then it floats where it was dropped.
  const movable = useMovablePanel<HTMLElement>(INSPECTOR_POSITION_KEY, INSPECTOR_PANEL);
  const inspectorRef = movable.panelRef;
  const [propertiesOpen, setPropertiesOpen] = useInspectorCard("properties", true);
  const [textFillMoreOpen, setTextFillMoreOpen] = useState(false);
  const edges = positionFrom === "edge" && positionOpen ? positionBox : null;
  const atPivot = positionFrom === "pivot";
  // From the pivot: X, Y and Z are where the body's pivot (or its centre) stands, and a number typed in moves the body
  // so that its pivot comes there; the pivot stays where it is on the body (Discussion #2698).
  const moveByPivot = (change: Partial<{ x: number; y: number; z: number }>) => {
    onUpdate({
      ...(change.x !== undefined ? { x: shape.x + change.x - pivot.x } : {}),
      ...(change.z !== undefined ? { z: shape.z + change.z - pivot.z } : {}),
      ...(change.y !== undefined ? { elevation: (shape.elevation ?? 0) + change.y - pivot.y } : {}),
    });
  };
  const shownPositionProperties = atPivot
    ? positionProperties.map((property): RangePropertyConfig => {
        if (property.id === "positionX") return { ...property, label: t("prop.positionXPivot"), value: pivot.x - plateOffsetX, onChange: (x) => moveByPivot({ x: x + plateOffsetX }) };
        if (property.id === "positionY") return { ...property, label: t("prop.positionYPivot"), value: displayY(pivot.z - plateOffsetZ), onChange: (y) => moveByPivot({ z: insideZ(y) + plateOffsetZ }) };
        return { ...property, label: t("prop.positionZPivot"), value: pivot.y, onChange: (y) => moveByPivot({ y }) };
      })
    : edges
    ? positionProperties.map((property): RangePropertyConfig => {
        if (property.id === "positionX") {
          const offset = shape.x - edges.minX;
          return { ...property, label: t("prop.positionXEdge"), value: edges.minX - plateOffsetX, onChange: (x) => onUpdate({ x: x + plateOffsetX + offset }) };
        }
        if (property.id === "positionY") {
          // Y runs towards the back, so the front edge is the smaller Y.
          const front = Math.min(displayY(edges.minZ - plateOffsetZ), displayY(edges.maxZ - plateOffsetZ));
          const offset = displayY(shape.z - plateOffsetZ) - front;
          return { ...property, label: t("prop.positionYEdge"), value: front, onChange: (y) => onUpdate({ z: insideZ(y + offset) + plateOffsetZ }) };
        }
        return property;
      })
    : positionProperties;
  const [rotationOpen, setRotationOpen] = useInspectorCard("rotation", false);
  const [taperOpen, setTaperOpen] = useInspectorCard("taper", false);
  const [twistOpen, setTwistOpen] = useInspectorCard("twist", false);
  const [slopeOpen, setSlopeOpen] = useInspectorCard("slope", false);
  const [narrowOpen, setNarrowOpen] = useInspectorCard("narrow", false);
  const [gearTeethOpen, setGearTeethOpen] = useInspectorCard("gearTeeth", true);
  const [vaseFormOpen, setVaseFormOpen] = useInspectorCard("vaseForm", true);
  const [vasePatternOpen, setVasePatternOpen] = useInspectorCard("vasePattern", true);
  const [vasePotOpen, setVasePotOpen] = useInspectorCard("vasePot", true);
  const [vaseLampOpen, setVaseLampOpen] = useInspectorCard("vaseLamp", true);
  const [vaseFloorOpen, setVaseFloorOpen] = useInspectorCard("vaseFloor", false);
  const [vasePartsOpen, setVasePartsOpen] = useInspectorCard("vaseParts", false);
  const [vasePrintOpen, setVasePrintOpen] = useInspectorCard("vasePrint", false);
  // The window to draw the vase in; another body selected closes it.
  const [vaseDrawOpen, setVaseDrawOpen] = useState(false);
  useEffect(() => setVaseDrawOpen(false), [shape.id]);
  const [threadOpen, setThreadOpen] = useInspectorCard("thread", true);
  const [gearHelixOpen, setGearHelixOpen] = useInspectorCard("gearHelix", true);
  const [colorOpen, setColorOpen] = useState(false);
  const { colors: recentColors, remember: rememberColor } = useRecentColors(SOLID_COLORS);
  const { colors: keptColors, toggle: toggleKeptColor } = useKeptColors();
  const [minimized, setMinimized] = useState(false);
  const colorCardRef = useRef<HTMLDivElement>(null);
  const colorCardOpen = colorOpen && (shape.groupOperation === "bundle" || !isNonSolidShape(shape)) && !shape.hole;
  const colorHover = useColorCardHoverPreview(colorCardOpen && !minimized && !frozen && !movable.dragging, [shape.id], shape.id, colorCardRef);
  // The surface texture card opened from the toolbar is shown, not left in a folded panel.
  useEffect(() => {
    if (surfaceTextureOpen) setMinimized(false);
  }, [surfaceTextureOpen]);
  // Renaming here works like the pencil in the object list; bind the draft to its shape so a selection change before blur cannot rename the next body.
  const [nameDraft, setNameDraft] = useState<{ shapeId: string; value: string } | null>(null);
  const activeNameDraft = nameDraft && nameDraft.shapeId === shape.id ? nameDraft.value : null;
  const nameInputRef = useRef<HTMLInputElement>(null);
  const commitName = () => {
    const name = activeNameDraft === null ? undefined : renamedShapeName(shape, activeNameDraft);
    if (name !== undefined) onUpdate(typedNamePatch(shape, name));
    setNameDraft(null);
  };

  useEffect(() => () => onInteractionActiveChange?.(false), [onInteractionActiveChange]);
  // The snap grid control belongs to the inspector only while it is docked and open.
  const snapGridAway = minimized || movable.moved;
  useEffect(() => {
    onSnapGridAwayChange?.(snapGridAway);
    return () => onSnapGridAwayChange?.(false);
  }, [snapGridAway, onSnapGridAwayChange]);
  useLayoutEffect(() => {
    inspectorRef.current?.scrollTo({ top: 0, left: 0 });
  }, [isSketchRevolve, shape.id]);
  useEffect(() => setNameDraft(null), [shape.id]);
  const editingName = activeNameDraft !== null;
  useEffect(() => {
    if (editingName) nameInputRef.current?.select();
  }, [editingName]);

  return (
    <ShapeTargetContext.Provider value={shape.id}>
    <SliderSnapContext.Provider value={snapGridStep(snap)}>
    <aside
      ref={inspectorRef}
      className={`shape-inspector ${isSketchRevolve ? "sketch-revolve-inspector" : ""} ${shape.kind === "gear" ? "gear-inspector" : ""} ${minimized ? "minimized" : ""} ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={t("inspector.settingsFor", { name: displayShapeName(shape) })}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="shape-inspector-header movable" title={t("inspector.moveHint")} {...movable.handleProps}>
        <button
          className="inspector-header-icon"
          aria-label={minimized ? t("inspector.expand") : t("inspector.minimize")}
          aria-expanded={!minimized}
          onClick={() => setMinimized((current) => !current)}
        >
          {minimized ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
        <div className="inspector-name">
          {activeNameDraft !== null ? (
            <input
              ref={nameInputRef}
              className="inspector-name-input"
              value={activeNameDraft}
              aria-label={t("outliner.rename")}
              onChange={(event) => setNameDraft({ shapeId: shape.id, value: event.target.value })}
              onBlur={commitName}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitName();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  setNameDraft(null);
                }
              }}
            />
          ) : (
            <>
              {/* One long word ("Schwalbenschwanz") cannot wrap; it gets a smaller size instead. */}
              <strong className={displayShapeName(shape).split(/\s+/).some((word) => word.length > 11) ? "long-word" : undefined}>{displayShapeName(shape)}</strong>
              <button className="inspector-rename-button" title={frozen ? (locked ? t("editor.needs.locked") : shapeLockMessage) : t("outliner.rename")} aria-label={t("outliner.rename")} disabled={frozen} onClick={() => setNameDraft({ shapeId: shape.id, value: displayShapeName(shape) })}>
                <Pencil size={14} />
              </button>
            </>
          )}
        </div>
        <div className="inspector-header-actions">
          <GuideHelpLink chapter={guideChapterForShape(shape)} section={guideSectionForShape(shape)} className="inspector-help-link" />
          <button className={locked ? "inspector-header-icon active" : "inspector-header-icon"} aria-label={locked ? t("outliner.unlock") : t("outliner.lock")} aria-keyshortcuts="Control+L" title={t("camera.shortcut", { label: locked ? t("outliner.unlock") : t("outliner.lock"), keys: comboLabel("Ctrl+L") })} onClick={() => onUpdate({ locked: !locked })}>
            {locked ? <Lock size={16} /> : <Unlock size={16} />}
          </button>
          {locked && !holdsLock ? null : (
            <button className={holdsLock ? "inspector-header-icon active" : "inspector-header-icon"} aria-label={holdsLock ? t("contextMenu.unlockShape") : t("contextMenu.lockShape")} aria-keyshortcuts="Control+Shift+L" title={t("camera.shortcut", { label: holdsLock ? t("contextMenu.unlockShape") : t("contextMenu.lockShapeHint"), keys: comboLabel("Ctrl+Shift+L") })} data-testid="inspector-shape-lock" onClick={() => onUpdate({ shapeLocked: !holdsLock })}>
              {holdsLock ? <ShieldCheck size={16} /> : <Shield size={16} />}
            </button>
          )}
          <button className={shape.hidden ? "inspector-header-icon active" : "inspector-header-icon"} aria-label={shape.hidden ? t("outliner.show") : t("outliner.hide")} aria-keyshortcuts="Control+H" title={t("camera.shortcut", { label: shape.hidden ? t("outliner.show") : t("outliner.hide"), keys: comboLabel("Ctrl+H") })} onClick={() => onUpdate({ hidden: !shape.hidden })}>
            {shape.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>

      {!minimized ? (
        <>
      {/* A name tag (#215): its card first and open; for a plain text the way there first. */}
      {nameTagStack && onLayerText && onTextTags ? (
        <NameTagCard
          key={`name-tag-${shape.id}`}
          shapeId={shape.id}
          stack={nameTagStack}
          layerSteps={tagHasLayerSteps(shape)}
          size={{ width: shape.width, depth: shape.depth, height: shape.height }}
          workspace={workspace}
          disabled={frozen}
          onLayerText={onLayerText}
          onTextTags={onTextTags}
          onInteractionActiveChange={onInteractionActiveChange}
        />
      ) : null}
      {shape.keyringTab && onFixKeyringTab ? <KeyringTabFixButton disabled={frozen} onFix={onFixKeyringTab} /> : null}
      {shape.kind === "text" && onLayerText ? <MakeLayersButton disabled={frozen} onLayerText={onLayerText} /> : null}
      {qrCode ? <QrCodeCard key={`qr-code-${shape.id}`} shapeId={shape.id} controls={qrCode} disabled={frozen} /> : null}
      {/* A swappable label's own text (Discussion #2509), in place of its shelf's. */}
      {gridfinityLabelText ? (
        <div className="property-card" data-help-section-all="gridfinity">
          <div className="property-list cylinder-wrap-body">
            <TextProperty
              type="text"
              label={t("prop.text")}
              value={gridfinityLabelText.value}
              hint={t(gridfinityLabelText.lettersLeftOut ? "gridfinity.labelSwapTextTooSmallHint" : "gridfinity.labelOwnTextHint")}
              showHint={gridfinityLabelText.lettersLeftOut}
              disabled={frozen || !gridfinityLabelText.ready}
              onChange={gridfinityLabelText.onChange}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          </div>
        </div>
      ) : null}
      {energyChain ? <EnergyChainCard key={`energy-chain-${shape.id}`} shapeId={shape.id} controls={energyChain} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} /> : null}
      {toolInsert ? <ToolInsertCard key={`tool-insert-${shape.id}`} shapeId={shape.id} controls={toolInsert} workspace={workspace} disabled={frozen} /> : null}
      {foldingHandle ? <FoldingHandleCard key={`folding-handle-${shape.id}`} shapeId={shape.id} controls={foldingHandle} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} /> : null}
      {frenchCleat ? <FrenchCleatCard key={`french-cleat-${shape.id}`} shapeId={shape.id} controls={frenchCleat} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} /> : null}
      {shape.kind === "archPart" ? <ArchPartCard key={`arch-part-${shape.id}`} shape={shape} disabled={frozen} onUpdate={onUpdate} onAddCutout={onArchPartCutout} /> : null}
      {fan ? <FanCard key={`fan-${shape.id}`} shapeId={shape.id} controls={fan} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} /> : null}
      {sbcBoard ? <SbcBoardCard key={`sbc-board-${shape.id}`} shapeId={shape.id} controls={sbcBoard} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} /> : null}
      {referenceImage ? <ReferenceImageCard key={`reference-image-${shape.id}`} shapeId={shape.id} controls={referenceImage} workspace={workspace} locked={frozen} onInteractionActiveChange={onInteractionActiveChange} /> : null}
      {iconTag?.isTag ? (
        <IconTagCard key={`icon-tag-${shape.id}`} shapeId={shape.id} controls={iconTag} layerSteps={tagHasLayerSteps(shape)} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
      ) : iconTag ? (
        <MakeIconLayersButton disabled={frozen} onLayer={iconTag.onLayer} />
      ) : null}
      {shape.groupOperation === "bundle" || !isNonSolidShape(shape) ? (
      <div className="shape-state-card" role="group" aria-label={t("inspector.shapeMode")}>
        <button
          className={!shape.hole ? "active solid-choice" : "solid-choice"}
          onClick={() => {
            const wasHole = Boolean(shape.hole);
            // Sending the colour too would paint it onto every part of a group or bundle and lose their own colours.
            onUpdate(shape.groupedShapes?.length ? { hole: false } : { hole: false, color: solidColor });
            setColorOpen((open) => (wasHole ? false : !open));
          }}
          disabled={frozen}
          aria-pressed={!shape.hole}
          aria-expanded={colorOpen && !shape.hole}
        >
          <span className="large-solid-swatch" style={{ "--swatch": solidColor } as CSSProperties} />
          <span>{t("inspector.solid")} <span className="key-hint">(S)</span></span>
        </button>
        <button
          className={shape.hole ? "active hole-choice" : "hole-choice"}
          onClick={() => {
            onUpdate({ hole: true });
            setColorOpen(false);
          }}
          disabled={frozen}
          aria-pressed={shape.hole}
        >
          <span className="large-hole-swatch" />
          <span>{t("inspector.hole")} <span className="key-hint">(H)</span></span>
        </button>
        {/* Stays in place for a hole, only greyed out, so the card does not jump. */}
        <ToggleProperty
          label={`${t("inspector.transparent")} (T)`}
          value={Boolean(shape.transparent) && !shape.hole}
          disabled={locked || Boolean(shape.hole)}
          onChange={(transparent) => onUpdate({ transparent: transparencySetting(shape, transparent) })}
        />
        {canToggleGroupColors(shape) && !shape.energyChain ? (
          <ToggleProperty
            label={`${t("inspector.multicolor")} (${comboLabel("Shift+M")})`}
            value={groupShowsPartColors(shape)}
            disabled={frozen}
            onChange={(multicolor) => {
              rememberGroupMulticolor([shape], multicolor);
              onUpdate(multicolorByHand(multicolor));
            }}
          />
        ) : null}
        {/* Under Multicolor: each part's own colour, to change one part without opening the group (a two-colour plate's base or top). */}
        {partColors.length ? (
          <div className="part-colors" role="group" aria-label={t("inspector.partColors")}>
            <span>{t("inspector.partColors")}</span>
            {partColors.map((part) => (
              <label key={part.id} className="part-color-row">
                <PartColorInput
                  color={part.color}
                  disabled={frozen}
                  onCommit={(color) => onUpdate({ groupedShapes: shape.groupedShapes!.map((child) => (child.id === part.id ? { ...child, color } : child)) })}
                />
                <span>{part.name}</span>
              </label>
            ))}
          </div>
        ) : null}
      </div>
      ) : null}

      {colorCardOpen ? (
        <div
          ref={colorCardRef}
          className="color-card"
          aria-label={t("inspector.shapeColor")}
          data-help-section-all="colorCard"
          onPointerLeave={() => colorHover.clear()}
          onPointerCancel={() => colorHover.clear()}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) colorHover.clear();
          }}
        >
          <div className="color-card-header">
            <span>{t("inspector.color")}</span>
            <HexColorField
              color={solidColor}
              disabled={frozen}
              onCommit={(color) => {
                colorHover.clear();
                onUpdate({ color, hole: false, ...singleColorPatch });
                rememberColor(color);
              }}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          </div>
          <div className="color-grid">
            {SOLID_COLORS.map((color) => (
              <button
                key={color}
                className={solidColor.toLowerCase() === color.toLowerCase() && !shape.hole ? "selected" : ""}
                type="button"
                style={{ "--shape-swatch": color } as CSSProperties}
                title={color.toUpperCase()}
                aria-label={t("aria.setColor", { color })}
                disabled={frozen}
                onPointerEnter={(event) => colorHover.enter(color, event)}
                onPointerLeave={() => colorHover.leave(color)}
                onPointerCancel={() => colorHover.leave(color)}
                onClick={() => {
                  colorHover.clear();
                  onUpdate({ color, hole: false, ...singleColorPatch });
                  setColorOpen(false);
                }}
              />
            ))}
            <label className={frozen ? "custom-color disabled" : "custom-color"} title={t("inspector.customColor")}>
              <CustomColorInput
                color={solidColor}
                disabled={frozen}
                onCommit={(color) => {
                  colorHover.clear();
                  onUpdate({ color, hole: false, ...singleColorPatch });
                  rememberColor(color);
                }}
                onInteractionActiveChange={onInteractionActiveChange}
              />
              <span>{t("inspector.custom")}</span>
            </label>
          </div>
          <ColorKeepRows
            recent={recentColors}
            kept={keptColors}
            current={shape.hole ? null : solidColor}
            palette={SOLID_COLORS}
            disabled={frozen}
            isSelected={(color) => solidColor.toLowerCase() === color && !shape.hole}
            onPick={(color) => {
              colorHover.clear();
              onUpdate({ color, hole: false, ...singleColorPatch });
              if (!keptColors.includes(color)) rememberColor(color);
              setColorOpen(false);
            }}
            onToggleKeep={(color) => {
              colorHover.clear();
              toggleKeptColor(color);
            }}
            onPreviewEnter={(color, event) => colorHover.enter(color, event)}
            onPreviewLeave={(color) => colorHover.leave(color)}
          />
          <FinishRows
            shape={shape}
            disabled={frozen}
            onFinish={(finish) => {
              colorHover.clear();
              onUpdate({ finish, hole: false });
            }}
            onPreset={(finish, color) => {
              colorHover.clear();
              onUpdate({ color, finish, hole: false, ...singleColorPatch });
            }}
          />
        </div>
      ) : null}

      {shape.kind === "vase" ? (
        <button className="edit-sketch-button" type="button" disabled={frozen} aria-pressed={vaseDrawOpen} onClick={() => setVaseDrawOpen((open) => !open)}>
          <Pencil size={17} strokeWidth={2.5} />
          <span>{t("inspector.vaseDraw")}</span>
        </button>
      ) : null}
      {shape.kind === "vase" && vaseDrawOpen ? (
        <VaseDrawingWindow key={`vase-draw-${shape.id}`} shape={shape} disabled={frozen} onUpdate={onUpdate} onInteractionActiveChange={onInteractionActiveChange} onClose={() => setVaseDrawOpen(false)} />
      ) : null}

      {(shape.sketchProfile || (shape.kind === "text" && shape.textPath)) && onEditSketch ? (
        <button className="edit-sketch-button" type="button" disabled={frozen} onClick={onEditSketch}>
          {t(shape.textPath ? "inspector.editTextPath" : "inspector.editSketch")}
        </button>
      ) : null}

      {boxActions && (boxActions.onHollow || boxActions.onLid) ? (
        <div className="box-actions-card" data-testid="box-actions">
          <strong>{t(boxActions.part === "lid" ? "boxActions.titleLid" : boxActions.part === "insert" ? "boxActions.titleInsert" : "boxActions.title")}</strong>
          {boxActions.part !== "box" ? <span>{t("boxActions.belongsTo", { name: boxActions.bodyName })}</span> : null}
          <div className="box-actions-buttons">
            {boxActions.onHollow ? (
              <button type="button" data-testid="box-action-hollow" disabled={frozen} onClick={boxActions.onHollow}>{t("boxActions.hollow")}</button>
            ) : null}
            {boxActions.onLid ? (
              <button type="button" data-testid="box-action-lid" disabled={frozen} onClick={boxActions.onLid}>{t(boxActions.hasLid ? "boxActions.lidChange" : "boxActions.lidMake")}</button>
            ) : null}
          </div>
        </div>
      ) : null}

      {shape.kind === "text" && shape.textCurved && !shape.textPath && onCentreTextOnCircle ? (
        <button className="inspector-action-button" type="button" disabled={frozen} title={t("inspector.textCentreOnCircleHint")} onClick={onCentreTextOnCircle}>
          {t("inspector.textCentreOnCircle")}
        </button>
      ) : null}

      {onOpenGroup ? (
        <button
          className={`inspector-action-button${heldGroup ? " disabled" : ""}`}
          type="button"
          aria-disabled={heldGroup || undefined}
          title={heldGroup ? (locked ? t("editor.needs.locked") : t("status.shapeLockRefused")) : undefined}
          onClick={onOpenGroup}
        >
          {t(shape.groupOperation === "bundle" ? "group.editBundle" : "group.edit")} (E)
        </button>
      ) : null}

      {/* A hull keeps its parts' holes open or fills them (Discussion #1440); switching builds it again. */}
      {shape.groupOperation === "hull" && !shape.hole && onHullKeepHolesChange ? (
        <div className="property-card" data-help-section-all="intersection">
          <div className="property-list cylinder-wrap-body">
            <ToggleProperty
              label={t("inspector.hullKeepHoles")}
              value={Boolean(shape.hullKeepHoles)}
              disabled={frozen}
              onChange={onHullKeepHolesChange}
            />
            <p className="cylinder-wrap-hint">
              {t(shape.hullKeepHoles ? "inspector.hullKeepHolesOnHint" : "inspector.hullKeepHolesOffHint")}
              <GuideHelpLink section="intersection" className="inspector-help-link" />
            </p>
          </div>
        </div>
      ) : null}

      {/* The group's round holes: one diameter for all of them, or each its own (groupHoles.ts). */}
      {onGroupHoleDiameters ? (
        <GroupHolesCard shape={shape} workspace={workspace} disabled={frozen} onChange={onGroupHoleDiameters} onInteractionActiveChange={onInteractionActiveChange} />
      ) : null}

      {/* What the group does with its parts when it is resized (Discussion #526): two long choices, side by side. */}
      {offersGroupResize(shape) ? (
        <div className="property-card" data-help-section-all="groupResize">
          <div className="property-list cylinder-wrap-body">
            <div className="name-tag-sides group-resize-choice" role="radiogroup" aria-label={t("inspector.groupResize")}>
              <span>{t("inspector.groupResize")}</span>
              {(["stretch", "keepParts"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={(shape.groupResize ?? "stretch") === mode}
                  className={(shape.groupResize ?? "stretch") === mode ? "active" : ""}
                  disabled={frozen}
                  onClick={() => onUpdate({ groupResize: normalizeGroupResize(mode) })}
                >
                  {t(mode === "keepParts" ? "inspector.groupResizeKeepParts" : "inspector.groupResizeStretch")}
                </button>
              ))}
            </div>
            {shape.groupResize === "keepParts" ? (
              <p className="cylinder-wrap-hint">
                {t(groupCanKeepParts(shape) ? "inspector.groupResizeKeepPartsHint" : "inspector.groupResizeStretchedHint")}
                <GuideHelpLink section="groupResize" className="inspector-help-link" />
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {canSeparateParts && onSeparateParts ? (
        <button
          className={`inspector-action-button${separatePartsBlocked ? " disabled" : ""}`}
          type="button"
          aria-disabled={separatePartsBlocked || undefined}
          title={separatePartsBlocked ? (locked ? t("editor.needs.locked") : shapeLockMessage) : undefined}
          onClick={onSeparateParts}
        >
          <Split size={17} strokeWidth={2.5} />
          <span>{t("inspector.separateParts")}</span>
        </button>
      ) : null}

      {shape.groupOperation === "bundle" ? (
        <p className="inspector-bundle-note">{t(nameTagStack || iconTag?.isTag ? "nameTag.bundleNote" : "inspector.bundleNote")}</p>
      ) : null}

      {onTextTags && shape.kind === "text" ? (
        <NameListCard key={`names-${shape.id}`} shapeId={shape.id} disabled={frozen} onTextTags={onTextTags} onInteractionActiveChange={onInteractionActiveChange} />
      ) : null}

      {onTextBlock ? (
        <TextBlockCard key={`lines-${shape.id}`} shapeId={shape.id} text={shape.text ?? ""} workspace={workspace} disabled={frozen} onTextBlock={onTextBlock} onInteractionActiveChange={onInteractionActiveChange} />
      ) : null}

      {cylinderToEllipsePatch(shape) ? (
        <button
          className="inspector-action-button"
          type="button"
          disabled={frozen}
          title={t("inspector.makeEllipseHint")}
          onClick={() => {
            const patch = cylinderToEllipsePatch(shape);
            if (patch) onUpdate(patch);
          }}
        >
          <span>{t("inspector.makeEllipse")}</span>
        </button>
      ) : null}

      {/* Every part of a plain shape's properties leads to the guide's section about them; the special shapes keep the answers of their own (#424). */}
      <div className={`property-card ${propertiesOpen ? "" : "collapsed"}`} data-help-section-all={guideSectionForShape(shape) === "shapeSettings" ? "shapeSettings" : undefined}>
        <button
          className="property-card-header"
          type="button"
          aria-expanded={propertiesOpen}
          aria-controls={`properties-${shape.id}`}
          data-linked-card="properties"
          onClick={() => setPropertiesOpen((open) => !open)}
        >
          <span className="property-card-title"><SlidersHorizontal size={20} strokeWidth={2.4} aria-hidden="true" />{t("inspector.properties")}</span>
          <ChevronUp className={propertiesOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
        </button>
        {propertiesOpen ? (
          <div className="property-list" id={`properties-${shape.id}`}>
            {gearType ? (
              <GearTypeSelector
                value={gearType}
                disabled={frozen}
                onChange={(nextType) => {
                  // The module stays across the types (#201): a ring gear adds its rim round the same
                  // teeth, a rack lays them out straight with a 3 mm bar, a gear is module x (teeth + 2) again.
                  const profile = gearToothProfile({ gearType: nextType, gearProfile: shape.gearProfile });
                  // A bevel or ratchet gear can have a smaller root radius than the previous type: clamp any larger centre hole.
                  const clampedHole = (nextWidth: number, nextDepth: number): Partial<WorkplaneShape> => (nextType === "bevel" || nextType === "ratchet") && shape.centerHoleSize !== undefined
                    ? { centerHoleSize: normalizeGearCenterHoleSize(shape.centerHoleSize, nextWidth, nextDepth, shape.toothSize, { ...shape, gearType: nextType, gearProfile: profile }) }
                    : {};
                  if (!gearUsesModule(profile)) {
                    const ratchetPatch: Partial<WorkplaneShape> = nextType === "ratchet"
                      ? {
                        ratchetToothDepth: normalizeRatchetToothDepth(shape.ratchetToothDepth ?? DEFAULT_RATCHET_TOOTH_DEPTH),
                        ratchetDirection: normalizeRatchetDirection(shape.ratchetDirection ?? DEFAULT_RATCHET_DIRECTION),
                      }
                      : {};
                    return onUpdate({ gearType: nextType, ...ratchetPatch, ...clampedHole(shape.width ?? shape.size, shape.depth ?? shape.width ?? shape.size) });
                  }
                  const module = gearModuleOf(shape);
                  const rim = normalizeGearRim(shape.gearRim ?? DEFAULT_GEAR_RIM);
                  const nextWormStarts = normalizeWormStarts(shape.wormStarts ?? DEFAULT_WORM_STARTS);
                  const wormPatch: Partial<WorkplaneShape> = gearTypeIsWorm(nextType) ? {
                    wormStarts: nextWormStarts,
                    wormDiameterFactor: normalizeWormDiameterFactor(shape.wormDiameterFactor ?? DEFAULT_WORM_DIAMETER_FACTOR, nextWormStarts),
                    wormHand: normalizeWormHand(shape.wormHand ?? DEFAULT_WORM_HAND),
                    ...(nextType === "wormWheel" ? { wormThroated: normalizeWormThroated(shape.wormThroated ?? DEFAULT_WORM_THROATED) } : {}),
                  } : {};
                  const next = gearSizeForModule(module, { ...shape, ...wormPatch, gearType: nextType, gearProfile: profile, gearRim: rim, depth: nextType === "rack" ? rackToothHeight(module, profile) + DEFAULT_GEAR_RIM : shape.depth }, shape.teeth);
                  onUpdate({
                    gearType: nextType,
                    gearProfile: profile,
                    gearPressureAngle: normalizeGearPressureAngle(shape.gearPressureAngle),
                    gearBacklash: shape.gearBacklash ?? DEFAULT_GEAR_BACKLASH,
                    gearRim: nextType === "internal" ? rim : shape.gearRim,
                    ...wormPatch,
                    ...(nextType === "worm" && shape.height < 16 ? { height: DEFAULT_WORM_LENGTH } : {}),
                    width: next.width,
                    depth: next.depth,
                    size: Math.max(next.width, next.depth),
                    centerHoleSize: shape.centerHoleSize !== undefined
                      ? normalizeGearCenterHoleSize(shape.centerHoleSize, next.width, next.depth, shape.toothSize, { ...shape, ...wormPatch, gearType: nextType, gearProfile: profile })
                      : shape.centerHoleSize,
                  });
                }}
              />
            ) : null}
            {threadRoleProperty ? (
              <IconOptionSelector
                label={t("inspector.threadRole")}
                columns={2}
                value={threadRoleProperty.value}
                disabled={frozen}
                options={THREAD_ROLE_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                  preview: <ThreadRolePreview role={option.value} />,
                }))}
                onChange={threadRoleProperty.onChange}
              />
            ) : null}
            {/* A rod or screw is the bolt at full size: cut as a hole it leaves no play (#1039). */}
            {threadRoleProperty && shape.hole && (threadRoleProperty.value === "rod" || threadRoleProperty.value === "screw") ? (
              <>
                <p className="cylinder-wrap-hint">{t("inspector.threadBoltAsHoleHint")}</p>
                <button className="inspector-action-button" type="button" disabled={frozen} onClick={() => threadRoleProperty.onChange("bore")}>
                  <RefreshCw size={17} strokeWidth={2.5} />
                  <span>{t("inspector.threadMakeTappedHole")}</span>
                </button>
              </>
            ) : null}
            {threadHeadProperty ? (
              <IconOptionSelector
                label={t("inspector.threadHead")}
                columns={3}
                value={threadHeadProperty.value}
                disabled={frozen}
                options={THREAD_HEAD_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                  preview: <ThreadHeadPreview head={option.value} />,
                }))}
                onChange={threadHeadProperty.onChange}
              />
            ) : null}
            {threadNutShapeProperty ? (
              <IconOptionSelector
                label={t("inspector.threadNutShape")}
                columns={3}
                value={threadNutShapeProperty.value}
                disabled={frozen}
                options={THREAD_NUT_SHAPE_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                  preview: <ThreadNutShapePreview shape={option.value} />,
                }))}
                onChange={threadNutShapeProperty.onChange}
              />
            ) : null}
            {threadDriveProperty ? (
              <IconOptionSelector
                label={t("inspector.threadDrive")}
                columns={2}
                value={threadDriveProperty.value}
                disabled={frozen}
                options={THREAD_DRIVE_OPTIONS.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                  preview: <ThreadDrivePreview drive={option.value} />,
                }))}
                onChange={threadDriveProperty.onChange}
              />
            ) : null}
            {textFillMore.length ? (
              <>
                <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={primaryProperties.slice(0, textFillEnd)} defaults={propertyDefaults?.main} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
                {/* A text's rarer fill settings (#215) fold away under "More". */}
                <button className="name-tag-more" type="button" aria-expanded={textFillMoreOpen} onClick={() => setTextFillMoreOpen((open) => !open)}>
                  <ChevronDown className={textFillMoreOpen ? "open" : ""} size={15} strokeWidth={2.6} />
                  <span>{t(textFillMoreOpen ? "inspector.less" : "inspector.more")}</span>
                </button>
                {textFillMoreOpen ? (
                  <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={textFillMore} defaults={propertyDefaults?.main} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
                ) : null}
                <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={primaryProperties.slice(textFillEnd)} defaults={propertyDefaults?.main} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
              </>
            ) : (
              <>
                <ShapePropertyRows formulas={portInGroup ? undefined : shape.formulas} onFormula={portInGroup ? undefined : noteFormula} properties={showKeepProportions ? primaryProperties.slice(0, keepProportionsAfter) : primaryProperties} defaults={propertyDefaults?.main} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
                {showKeepProportions ? (
                  <>
                    <ToggleProperty label={t("inspector.keepProportions")} value={proportionLock} disabled={frozen} onChange={onProportionLockChange!} />
                    {onGrowFromCenterChange ? <ToggleProperty label={t("inspector.growFromCenter")} value={growFromCenter} disabled={frozen} onChange={onGrowFromCenterChange} /> : null}
                    {keepProportionsAfter < primaryProperties.length ? (
                      <ShapePropertyRows formulas={portInGroup ? undefined : shape.formulas} onFormula={portInGroup ? undefined : noteFormula} properties={primaryProperties.slice(keepProportionsAfter)} defaults={propertyDefaults?.main} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
                    ) : null}
                  </>
                ) : null}
              </>
            )}
            {textFillMore.length && showKeepProportions ? (
              <>
                <ToggleProperty label={t("inspector.keepProportions")} value={proportionLock} disabled={frozen} onChange={onProportionLockChange!} />
                {onGrowFromCenterChange ? <ToggleProperty label={t("inspector.growFromCenter")} value={growFromCenter} disabled={frozen} onChange={onGrowFromCenterChange} /> : null}
              </>
            ) : null}
            {/* The fields take more than millimetres (Facebook group, Car'OS): said in small print where the sizes are. */}
            {primaryProperties.some((property) => isPlainMeasure(property, MEASURE_LABELS())) ? (
              <p className="cylinder-wrap-hint field-input-hint">{t("prop.fieldInputHint")}</p>
            ) : null}
            {/* Only the plain Length, Width and Height need the note; a Head diameter means the same at any angle (#1634). */}
            {tiltedMeasures && primaryProperties.some((property) => isPlainMeasure(property, MEASURE_LABELS())) ? (
              <>
                <p className="cylinder-wrap-hint">{t("prop.tiltedMeasures")}</p>
                {(() => {
                  // What the tilted body measures in space, read only: its own measures cannot say how high it stands (#1730).
                  const box = alignBounds(shape);
                  const size = (value: number) => shownNumber(formatPropertyNumber(millimetersToDisplay(value, workspace), workspace.accuracy, 0.1));
                  return (
                    <p className="cylinder-wrap-hint">
                      {t("prop.tiltedOverall", { length: size(box.maxZ - box.minZ), width: size(box.maxX - box.minX), height: size(box.maxY - box.minY), unit: lengthDisplayUnit(workspace).label })}
                    </p>
                  );
                })()}
              </>
            ) : null}
            {kindBeforeEdgeTreatments ? (
              <p className="cylinder-wrap-hint">{t("prop.settingsBeforeEdgeFeature", {
                shape: kindBeforeEdgeTreatments.shape,
                feature: kindBeforeEdgeTreatments.feature,
                list: t("edge.featureHistory"),
                undo: t("edge.revertAction"),
              })}</p>
            ) : null}
            {gridfinityPaddingMoves ? (
              <>
                <p className="cylinder-wrap-hint">{t("gridfinity.paddingToSideHint")}</p>
                <div className="gridfinity-padding-actions">
                  {gridfinityPaddingMoves.map(({ wall, label, patch }) => (
                    <button key={wall} type="button" className="property-subheading-action" disabled={frozen || patch === null} onClick={() => patch && onUpdate({ ...patch, size: resizedShapeSize(patch.width, patch.depth) })}>
                      {t(label)}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            {shape.kind === "gridfinity" && normalizeGridfinityType(shape.gridfinityType) === "baseplate" && gridfinityPlan({ ...shape, depth: shapeDepth(shape) }).magnets ? (
              <p className="cylinder-wrap-hint">{t("gridfinity.magnetsPlateHint")}</p>
            ) : null}
            {shape.kind === "gridfinity" && gridfinityPlan({ ...shape, depth: shapeDepth(shape) }).clipNotches ? (
              <p className="cylinder-wrap-hint">{t("gridfinity.clipNotchesHint")}</p>
            ) : null}
            {slotKinds.shelves || slotKinds.walls ? (
              <>
                {slotKinds.shelves ? <p className="cylinder-wrap-hint">{t("gridfinity.labelSwapHint")}</p> : null}
                {slotKinds.walls ? <p className="cylinder-wrap-hint">{t("gridfinity.labelOutsideHint")}</p> : null}
                {onGridfinityLabels ? (
                  <button className="inspector-action-button" type="button" disabled={frozen} onClick={onGridfinityLabels}>
                    <Plus size={17} strokeWidth={2.5} />
                    <span>{t("inspector.gridfinityLabels")}</span>
                  </button>
                ) : null}
              </>
            ) : null}
            {shape.kind === "gridfinity" && gridfinityPlan({ ...shape, depth: shapeDepth(shape) }).swallowtail ? (
              <>
                <p className="cylinder-wrap-hint">{t("gridfinity.swallowtailHint")}</p>
                {onGridfinityKeys ? (
                  <button className="inspector-action-button" type="button" disabled={frozen} onClick={onGridfinityKeys}>
                    <Plus size={17} strokeWidth={2.5} />
                    <span>{t("inspector.gridfinityKeys")}</span>
                  </button>
                ) : null}
              </>
            ) : null}
            {shape.kind === "patties" && onPattiesSvg ? (
              <>
                <p className="cylinder-wrap-hint">{t("patties.svgHint")}</p>
                {/* Saving a drawing changes nothing, so a locked plate offers it too. */}
                <button className="inspector-action-button" type="button" data-testid="patties-svg" onClick={onPattiesSvg}>
                  <Download size={17} strokeWidth={2.5} />
                  <span>{t("inspector.pattiesSvg")}</span>
                </button>
              </>
            ) : null}
            {shape.kind === "brick" && onBrickFitForAll ? (
              <>
                <button className="inspector-action-button" type="button" disabled={frozen} data-testid="brick-fit-for-all" onClick={() => onBrickFitForAll(brickSettings(shape).brickPlay)}>
                  <CopyCheck size={17} strokeWidth={2.5} />
                  <span>{t("brick.playForAll")}</span>
                </button>
                <p className="cylinder-wrap-hint">{t("brick.playForAllHint")}</p>
              </>
            ) : null}
            {boltSplit && onBoltSplit ? (
              <>
                <p className="cylinder-wrap-hint">{t("inspector.boltSplitHint")}</p>
                <label className="check-property bolt-split-pins">
                  <input type="checkbox" checked={boltPins} disabled={frozen} data-testid="bolt-split-pins" onChange={(event) => setBoltPins(event.currentTarget.checked)} />
                  <span>{t("inspector.boltSplitPins")}</span>
                </label>
                {boltPins ? (
                  <label className="check-property bolt-split-filament">
                    <input type="checkbox" checked={boltFilament} disabled={frozen} data-testid="bolt-split-filament" onChange={(event) => setBoltFilament(event.currentTarget.checked)} />
                    <span>{t("inspector.boltSplitFilament")}</span>
                  </label>
                ) : null}
                {boltPins ? <p className="cylinder-wrap-hint">{boltFilament ? t("inspector.boltSplitFilamentHint") : t("inspector.boltSplitPinsHint", { diameter: formatInspectorLength(boltSplit.pinDiameter, workspace, 2) })}</p> : null}
                <button className="inspector-action-button" type="button" disabled={frozen} data-testid="bolt-split" onClick={() => onBoltSplit(boltPins, boltPins && boltFilament)}>
                  <Scissors size={17} strokeWidth={2.5} />
                  <span>{t("inspector.boltSplit")}</span>
                </button>
              </>
            ) : null}
            {shape.kind === "pictureFrame" && pictureFrameSplit && onPictureFrameSplit ? (
              <>
                <p className="cylinder-wrap-hint" data-testid="picture-frame-split-hint">
                  {pictureFrameSplit.pieces === 1
                    ? t("pictureFrame.splitWhole")
                    : pictureFrameSplit.pieces
                      ? t("pictureFrame.splitPieces", { count: pictureFrameSplit.pieces })
                      : t("pictureFrame.splitHint")}
                </p>
                <button className="inspector-action-button" type="button" disabled={frozen} data-testid="picture-frame-split" onClick={onPictureFrameSplit}>
                  <Scissors size={17} strokeWidth={2.5} />
                  <span>{t("pictureFrame.split")}</span>
                </button>
              </>
            ) : null}
            {splitPrinter && gridfinitySplit ? (
              <>
                <p className="cylinder-wrap-hint">{gridfinitySplitChosen?.length === 1 ? t("gridfinity.splitStripsWholeHint", { printer: `${splitPrinter.vendor} ${splitPrinter.model}`, size: formatInspectorLength(MIN_GRIDFINITY_STRIP, workspace) }) : t(gridfinityPlateSplitsWithPuzzle(shape) ? (shape.gridfinitySwallowtail === true ? "gridfinity.splitHintPuzzleKeys" : "gridfinity.splitHintPuzzle") : gridfinityPlateSplitsWithClips(shape) ? "gridfinity.splitHintClips" : "gridfinity.splitHint", { count: (gridfinitySplitChosen ?? gridfinitySplit).length, printer: `${splitPrinter.vendor} ${splitPrinter.model}` })}</p>
                {gridfinityStaggeredSplit ? (
                  <label className="check-property gridfinity-split-staggered">
                    <input type="checkbox" checked={gridfinityStaggered} disabled={frozen} data-testid="gridfinity-split-staggered" onChange={(event) => setGridfinityStaggered(event.currentTarget.checked)} />
                    <span>{t("inspector.gridfinitySplitStaggered")}</span>
                  </label>
                ) : null}
                {stripsOffered ? (
                  <>
                    <label className="check-property gridfinity-split-strips">
                      <input type="checkbox" checked={splitStrips} disabled={frozen || !stripsFit} data-testid="gridfinity-split-strips" onChange={(event) => setGridfinityStrips(event.currentTarget.checked)} />
                      <span>{t("inspector.gridfinitySplitStrips")}</span>
                    </label>
                    {!stripsFit ? <p className="cylinder-wrap-hint">{t("gridfinity.splitStripsNone")}</p> : splitStrips && gridfinitySplitChosen && gridfinitySplitChosen.length > 1 ? <p className="cylinder-wrap-hint">{t("gridfinity.splitStripsHint", { size: formatInspectorLength(MIN_GRIDFINITY_STRIP, workspace) })}</p> : null}
                  </>
                ) : null}
                {ownPlatesOffered ? (
                  <>
                    <label className="check-property gridfinity-split-own-plates">
                      <input type="checkbox" checked={ownPlates} disabled={frozen || !ownPlatesFit} data-testid="gridfinity-split-own-plates" onChange={(event) => setGridfinityOwnPlates(event.currentTarget.checked)} />
                      <span>{t("inspector.gridfinitySplitOwnPlates")}</span>
                    </label>
                    {!ownPlatesFit ? <p className="cylinder-wrap-hint">{t("gridfinity.splitOwnPlatesFull", { count: splitPieceCount, free: gridfinityFreePlates })}</p> : ownPlates ? <p className="cylinder-wrap-hint">{t("gridfinity.splitOwnPlatesHint")}</p> : null}
                  </>
                ) : null}
                <button className="inspector-action-button" type="button" disabled={frozen} onClick={() => onGridfinitySplit?.(staggerSeams, splitStrips, ownPlates)}>
                  <Grid3x3 size={17} strokeWidth={2.5} />
                  <span>{t("inspector.gridfinitySplit")}</span>
                </button>
              </>
            ) : null}
            {/* The Roof (#1931) is a polygon underneath: its sizes saved as defaults would turn every new polygon into a triangle.
                A Washer (#2556) is a tube underneath: its sizes would turn every new tube into a flat washer. */}
            {onShapeDefaultsChange && propertyDefaults && !shape.polygonRoof && !shape.washer ? (
              <div className="property-defaults-actions">
                <button type="button" disabled={frozen || sameDefaults} title={t("inspector.saveDefaultsHint")} onClick={() => onShapeDefaultsChange(shape.kind, defaultsToSave)}>
                  {t("inspector.saveDefaults")}
                </button>
                <button type="button" disabled={!savedDefaults || Object.keys(savedDefaults).length === 0} title={t("inspector.resetDefaultsHint")} onClick={() => onShapeDefaultsChange(shape.kind, null)}>
                  {t("inspector.resetDefaults")}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {shape.kind === "gridfinity" ? (
        <GridfinityCompartmentsCard shape={shape} workspace={workspace} locked={frozen} defaults={propertyDefaults?.compartments} onUpdate={onUpdate} onInteractionActiveChange={onInteractionActiveChange} />
      ) : null}
      <div className={`property-card ${positionOpen ? "" : "collapsed"}`}>
        <button
          className="property-card-header"
          type="button"
          aria-expanded={positionOpen}
          aria-controls={`position-${shape.id}`}
          data-linked-card="position"
          onClick={() => setPositionOpen((open) => !open)}
        >
          <span className="property-card-title"><Move3d size={20} strokeWidth={2.4} aria-hidden="true" />{t("inspector.position")}</span>
          <ChevronUp className={positionOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
        </button>
        {positionOpen ? (
          <div className="property-list" id={`position-${shape.id}`}>
            <div className="name-tag-sides position-from" role="radiogroup" aria-label={t("inspector.positionFrom")}>
              <span>{t("inspector.positionFrom")}</span>
              {(["centre", "edge", "pivot"] as const).map((from) => (
                <button key={from} type="button" role="radio" aria-checked={positionFrom === from} className={positionFrom === from ? "active" : ""} onClick={() => choosePositionFrom(from)}>
                  {t(from === "edge" ? "inspector.positionEdge" : from === "pivot" ? "inspector.positionPivot" : "inspector.positionCentre")}
                </button>
              ))}
            </div>
            {/* A formula is written for the middle; at the edges and the pivot the fields take plain numbers. */}
            <ShapePropertyRows formulas={edges || atPivot ? undefined : shape.formulas} onFormula={edges || atPivot ? undefined : noteFormula} properties={shownPositionProperties} workspace={workspace} disabled={locked} onInteractionActiveChange={onInteractionActiveChange} />
            <div className="property-subheading">
              <span>{t("inspector.pivot")}</span>
              {ownPivot ? (
                <button type="button" className="property-subheading-action" disabled={locked} onClick={() => onUpdate({ rotationPivot: undefined })}>
                  {t("inspector.pivotRemove")}
                </button>
              ) : null}
            </div>
            <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={pivotProperties} workspace={workspace} disabled={locked} onInteractionActiveChange={onInteractionActiveChange} />
          </div>
        ) : null}
      </div>
      <div className={`property-card ${rotationOpen ? "" : "collapsed"}`} data-help-section-all="rotating">
        <button
          className="property-card-header"
          type="button"
          aria-expanded={rotationOpen}
          aria-controls={`rotation-${shape.id}`}
          data-linked-card="rotation"
          onClick={() => setRotationOpen((open) => !open)}
        >
          <span className="property-card-title"><Rotate3d size={20} strokeWidth={2.4} aria-hidden="true" />{t("inspector.rotation")}</span>
          <ChevronUp className={rotationOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
        </button>
        {rotationOpen ? (
          <div className="property-list" id={`rotation-${shape.id}`}>
            <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={rotationProperties} workspace={workspace} disabled={locked} onInteractionActiveChange={onInteractionActiveChange} />
            <div className="property-rotation-actions">
              <button type="button" className="property-subheading-action" disabled={locked || !shapeIsTurned(shape)} onClick={() => turnTo({ rotation: 0, rotationX: 0, rotationZ: 0 })}>
                {t("inspector.rotationReset")}
              </button>
              {onTakeRotationAsZero ? (
                <button type="button" className="property-subheading-action" title={t("inspector.rotationAsZeroHint")} disabled={frozen || !shapeIsTurned(shape)} onClick={onTakeRotationAsZero}>
                  {t("inspector.rotationAsZero")}
                </button>
              ) : null}
              {onAlignFrameToFace ? (
                <button type="button" className={`property-subheading-action${alignFrameActive ? " active" : ""}`} title={t("inspector.alignFrameHint")} disabled={frozen} aria-pressed={alignFrameActive} onClick={onAlignFrameToFace}>
                  {t("inspector.alignFrame")}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      {shape.kind === "bentTube" && !shape.bentTubeLid ? (
        <BentTubeSegmentsCard
          key={`bent-tube-segments-${shape.id}`}
          shape={shape}
          workspace={workspace}
          locked={frozen}
          onUpdate={onUpdate}
          onInteractionActiveChange={onInteractionActiveChange}
          onSegmentChange={onBentTubeSegmentChange}
        />
      ) : null}
      {showTaperCards ? (
        <div className={`property-card ${taperOpen ? "" : "collapsed"}`} data-help-section-all="shapeSettings">
          <button
            className="property-card-header"
            type="button"
            aria-expanded={taperOpen}
            aria-controls={`taper-${shape.id}`}
            onClick={() => setTaperOpen((open) => !open)}
          >
            <span className="property-card-title"><Cone size={20} strokeWidth={2.4} aria-hidden="true" />{t("inspector.taper")}</span>
            <ChevronUp className={taperOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
          </button>
          {taperOpen ? (
            <div className="property-list" id={`taper-${shape.id}`}>
              <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={taperProperties} defaults={propertyDefaults?.taper} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
              {deformZones > 0 && onDeformKeepingZones && hasZoneDeform(shape) ? (
                <div className="keep-shape-zone-deform">
                  <p className="cylinder-wrap-hint">{t("inspector.deformZonesHint", { count: deformZones })}</p>
                  <button className="inspector-action-button" type="button" disabled={frozen} data-testid="deform-keeping-zones" onClick={onDeformKeepingZones}>
                    <span>{t("inspector.deformKeepingZones")}</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {showTaperCards ? (
        <div className={`property-card ${twistOpen ? "" : "collapsed"}`} data-help-section-all="shapeSettings">
          <button
            className="property-card-header"
            type="button"
            aria-expanded={twistOpen}
            aria-controls={`twist-${shape.id}`}
            onClick={() => setTwistOpen((open) => !open)}
          >
            <span className="property-card-title"><Spline size={20} strokeWidth={2.4} aria-hidden="true" />{t("inspector.twist")}</span>
            <ChevronUp className={twistOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
          </button>
          {twistOpen ? (
            <div className="property-list" id={`twist-${shape.id}`}>
              <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={twistProperties} defaults={propertyDefaults?.twist} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
              {deformZones > 0 && onDeformKeepingZones && hasZoneDeform(shape) ? (
                <div className="keep-shape-zone-deform">
                  <p className="cylinder-wrap-hint">{t("inspector.deformZonesHint", { count: deformZones })}</p>
                  <button className="inspector-action-button" type="button" disabled={frozen} data-testid="deform-keeping-zones" onClick={onDeformKeepingZones}>
                    <span>{t("inspector.deformKeepingZones")}</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {slopeShown ? (
        <div className={`property-card ${slopeOpen ? "" : "collapsed"}`} data-help-section-all="shapeSettings">
          <button
            className="property-card-header"
            type="button"
            data-linked-card="slope"
            aria-expanded={slopeOpen}
            aria-controls={`slope-${shape.id}`}
            onClick={() => setSlopeOpen((open) => !open)}
          >
            <span className="property-card-title"><TrendingDown size={20} strokeWidth={2.4} aria-hidden="true" />{t("inspector.slope")}</span>
            <ChevronUp className={slopeOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
          </button>
          {slopeOpen ? (
            <div className="property-list" id={`slope-${shape.id}`}>
              <ShapePropertyRows formulas={deformBody.formulas} onFormula={noteFormula} properties={slopeProperties} defaults={slopeDefaults} workspace={workspace} disabled={frozen || slopeUnderTexture} onInteractionActiveChange={onInteractionActiveChange} />
              {slopeUnderTexture ? <p className="cylinder-wrap-hint">{t("inspector.deformUnderTexture")}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {narrowShown ? (
        <div className={`property-card ${narrowOpen ? "" : "collapsed"}`} data-help-section-all="shapeSettings">
          <button
            className="property-card-header"
            type="button"
            data-linked-card="narrow"
            aria-expanded={narrowOpen}
            aria-controls={`narrow-${shape.id}`}
            onClick={() => setNarrowOpen((open) => !open)}
          >
            <span className="property-card-title"><Shrink size={20} strokeWidth={2.4} aria-hidden="true" />{t("inspector.narrow")}</span>
            <ChevronUp className={narrowOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
          </button>
          {narrowOpen ? (
            <div className="property-list" id={`narrow-${shape.id}`}>
              <ShapePropertyRows formulas={deformBody.formulas} onFormula={noteFormula} properties={narrowProperties} defaults={narrowDefaults} workspace={workspace} disabled={frozen || narrowUnderTexture} onInteractionActiveChange={onInteractionActiveChange} />
              {narrowUnderTexture ? <p className="cylinder-wrap-hint">{t("inspector.deformUnderTexture")}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {onWrapAroundCylinder ? (
        <CylinderWrapCard
          key={shape.id}
          id={shape.id}
          bodies={wrapBodies}
          workspace={workspace}
          disabled={frozen}
          onWrap={onWrapAroundCylinder}
          onPreview={onWrapPreview}
          onInteractionActiveChange={onInteractionActiveChange}
        />
      ) : null}

      {onSurfaceTexture ? (
        <SurfaceTextureCard
          key={`surface-${shape.id}`}
          shape={shape}
          workspace={workspace}
          disabled={frozen}
          onApply={onSurfaceTexture}
          onRemove={onRemoveSurfaceTexture}
          open={surfaceTextureOpen}
          onOpenChange={onSurfaceTextureOpenChange}
          onInteractionActiveChange={onInteractionActiveChange}
          facePicking={surfaceFacePicking}
          pickedFaces={surfacePickedFaces}
          facesShown={surfaceFacesShown}
          onFacePick={onSurfaceFacePick}
          textureLook={surfaceTextureLook}
          onTextureLookChange={onSurfaceTextureLookChange}
          regionDrawing={surfaceRegionDrawing}
          drawnRegion={surfaceDrawnRegion}
          onRegionDraw={onSurfaceRegionDraw}
          maskMode={offersSurfaceTextureMask(shape) ? shape.surfaceTextureMask ?? "none" : undefined}
          onMaskChange={(value) => onUpdate(value === "none" ? { surfaceTextureMask: undefined } : { surfaceTextureMask: value, transparent: true })}
        />
      ) : null}

      {offersKeepShapeZone(shape) ? (
        <div className="property-card keep-shape-zone-card" data-help-section-all="scaleByPercent">
          <div className="property-list">
            <label className="check-property">
              <input
                type="checkbox"
                checked={Boolean(shape.keepShapeZone)}
                disabled={frozen}
                data-testid="keep-shape-zone"
                // A zone turns see-through, as a texture mask does, so the part it keeps shows through it.
                onChange={(event) => onUpdate(event.currentTarget.checked ? { keepShapeZone: true, transparent: true } : { keepShapeZone: undefined })}
              />
              <span>{t("inspector.keepShapeZone")}</span>
            </label>
            {shape.keepShapeZone ? (
              <p className="cylinder-wrap-hint">
                {t("inspector.keepShapeZoneHint")}
                <GuideHelpLink section="scaleByPercent" className="inspector-help-link" />
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {isThread ? (
        <div className={`property-card ${threadOpen ? "" : "collapsed"}`}>
          <button
            className="property-card-header"
            type="button"
            aria-expanded={threadOpen}
            aria-controls={`thread-${shape.id}`}
            onClick={() => setThreadOpen((open) => !open)}
          >
            <span>{t("inspector.thread")}</span>
            <ChevronUp className={threadOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
          </button>
          {threadOpen ? (
            <div className="property-list" id={`thread-${shape.id}`}>
              <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={threadProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
            </div>
          ) : null}
        </div>
      ) : null}
      {shape.kind === "vase" ? (
        <>
          <div className={`property-card ${vaseFormOpen ? "" : "collapsed"}`}>
            <button className="property-card-header" type="button" aria-expanded={vaseFormOpen} aria-controls={`vase-form-${shape.id}`} onClick={() => setVaseFormOpen((open) => !open)}>
              <span>{t("inspector.vaseForm")}</span>
              <ChevronUp className={vaseFormOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
            </button>
            {vaseFormOpen ? (
              <div className="property-list" id={`vase-form-${shape.id}`}>
                {vasePurposeProperty ? (
                  <IconOptionSelector
                    label={vasePurposeProperty.label}
                    value={vasePurposeProperty.value}
                    columns={3}
                    disabled={frozen}
                    options={vasePurposeProperty.options.map((option) => {
                      const Icon = VASE_PURPOSE_ICONS[option.value] ?? Amphora;
                      return { value: option.value, label: option.label, preview: <Icon strokeWidth={1.6} aria-hidden="true" /> };
                    })}
                    onChange={vasePurposeProperty.onChange}
                  />
                ) : null}
                <ShapePropertyRows properties={vaseFormProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={holdVase} />
              </div>
            ) : null}
          </div>
          {vasePotProperties.length ? (
            <div className={`property-card ${vasePotOpen ? "" : "collapsed"}`}>
              <button className="property-card-header" type="button" aria-expanded={vasePotOpen} aria-controls={`vase-pot-${shape.id}`} onClick={() => setVasePotOpen((open) => !open)}>
                <span>{t("vase.purposePot")}</span>
                <ChevronUp className={vasePotOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
              </button>
              {vasePotOpen ? (
                <div className="property-list" id={`vase-pot-${shape.id}`}>
                  <ShapePropertyRows properties={vasePotProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={holdVase} />
                  {onVaseAccessories && (vase.saucerMode !== "keine" || vase.insertMode !== "keine" || vase.wallMount !== "keine") ? (
                    <>
                      <VaseAssembly shape={shape} disabled={frozen} report={vaseAssemblyReport} onAssemble={onVaseAssembled} />
                      <button className="inspector-action-button" type="button" disabled={frozen} onClick={onVaseAccessories}>
                        <Plus size={17} strokeWidth={2.5} />
                        <span>{t("inspector.vasePartsMake")}</span>
                      </button>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
          {vaseLampProperties.length ? (
            <div className={`property-card ${vaseLampOpen ? "" : "collapsed"}`}>
              <button className="property-card-header" type="button" aria-expanded={vaseLampOpen} aria-controls={`vase-lamp-${shape.id}`} onClick={() => setVaseLampOpen((open) => !open)}>
                <span>{t("prop.vaseLamp")}</span>
                <ChevronUp className={vaseLampOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
              </button>
              {vaseLampOpen ? (
                <div className="property-list" id={`vase-lamp-${shape.id}`}>
                  <ShapePropertyRows properties={vaseLampProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={holdVase} />
                  {onVaseAccessories && (vase.lamp === "sockel" || (vase.lamp === "wand" && vase.body === "hohl")) ? (
                    <>
                      <VaseAssembly shape={shape} disabled={frozen} report={vaseAssemblyReport} onAssemble={onVaseAssembled} />
                      <button className="inspector-action-button" type="button" disabled={frozen} onClick={onVaseAccessories}>
                        <Plus size={17} strokeWidth={2.5} />
                        <span>{t(vase.lamp === "wand" ? "vase.lampWallMake" : "vase.lampBaseMake")}</span>
                      </button>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
          <VasePatternCard
            shape={shownShape}
            rows={vasePatternRows}
            workspace={workspace}
            disabled={frozen}
            open={vasePatternOpen}
            onOpenChange={setVasePatternOpen}
            onUpdate={onUpdate}
            onInteractionActiveChange={holdVase}
          />
          <div className={`property-card ${vaseFloorOpen ? "" : "collapsed"}`}>
            <button className="property-card-header" type="button" aria-expanded={vaseFloorOpen} aria-controls={`vase-floor-${shape.id}`} onClick={() => setVaseFloorOpen((open) => !open)}>
              <span>{t("inspector.vaseFloor")}</span>
              <ChevronUp className={vaseFloorOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
            </button>
            {vaseFloorOpen ? (
              <div className="property-list" id={`vase-floor-${shape.id}`}>
                <ShapePropertyRows properties={vaseFloorProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={holdVase} />
              </div>
            ) : null}
          </div>
          <div className={`property-card ${vasePartsOpen ? "" : "collapsed"}`}>
            <button className="property-card-header" type="button" aria-expanded={vasePartsOpen} aria-controls={`vase-parts-${shape.id}`} onClick={() => setVasePartsOpen((open) => !open)}>
              <span>{t("inspector.vaseParts")}</span>
              <ChevronUp className={vasePartsOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
            </button>
            {vasePartsOpen ? (
              <div className="property-list" id={`vase-parts-${shape.id}`}>
                <ShapePropertyRows properties={vasePartProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={holdVase} />
                {onVaseAccessories ? (
                  <>
                    <p className="cylinder-wrap-hint">{t("inspector.vasePartsHint")}</p>
                    <VaseAssembly shape={shape} disabled={frozen} report={vaseAssemblyReport} onAssemble={onVaseAssembled} />
                    <button className="inspector-action-button" type="button" disabled={frozen} onClick={onVaseAccessories}>
                      <Plus size={17} strokeWidth={2.5} />
                      <span>{t("inspector.vasePartsMake")}</span>
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className={`property-card ${vasePrintOpen ? "" : "collapsed"}`}>
            <button className="property-card-header" type="button" aria-expanded={vasePrintOpen} aria-controls={`vase-print-${shape.id}`} onClick={() => setVasePrintOpen((open) => !open)}>
              <span>{t("inspector.vasePrint")}</span>
              <ChevronUp className={vasePrintOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
            </button>
            {vasePrintOpen ? (
              <div className="property-list" id={`vase-print-${shape.id}`}>
                <ShapePropertyRows properties={vasePrintProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={holdVase} />
                <VasePrintReport shape={shape} workspace={workspace} />
              </div>
            ) : null}
          </div>
        </>
      ) : null}
      {shape.kind === "gear" ? (
        <div className={`property-card ${gearTeethOpen ? "" : "collapsed"}`}>
          <button
            className="property-card-header"
            type="button"
            aria-expanded={gearTeethOpen}
            aria-controls={`gear-teeth-${shape.id}`}
            onClick={() => setGearTeethOpen((open) => !open)}
          >
            <span>{t("inspector.teeth")}</span>
            <ChevronUp className={gearTeethOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
          </button>
          {gearTeethOpen ? (
            <div className="property-list" id={`gear-teeth-${shape.id}`}>
              <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={gearTeethProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
            </div>
          ) : null}
        </div>
      ) : null}
      {gearHelixProperties.length ? (
        <div className={`property-card ${gearHelixOpen ? "" : "collapsed"}`}>
          <button
            className="property-card-header"
            type="button"
            aria-expanded={gearHelixOpen}
            aria-controls={`gear-helix-${shape.id}`}
            onClick={() => setGearHelixOpen((open) => !open)}
          >
            <span>{t("inspector.helix")}</span>
            <ChevronUp className={gearHelixOpen ? "" : "collapsed"} size={25} strokeWidth={2.8} />
          </button>
          {gearHelixOpen ? (
            <div className="property-list" id={`gear-helix-${shape.id}`}>
              <ShapePropertyRows formulas={shape.formulas} onFormula={noteFormula} properties={gearHelixProperties} workspace={workspace} disabled={frozen} onInteractionActiveChange={onInteractionActiveChange} />
            </div>
          ) : null}
        </div>
      ) : null}
      {!movable.moved ? (
        <div className="inspector-snap-dock">
          <SnapGridControl units={workspace.units} scale={workspace.scale} showStuds={showStuds || hasBrickShape([shape])} onUnitsChange={onUnitsChange} customGrids={workspace.customSnapGrids} snap={snap} snapOpen={snapOpen} onSnapChange={onSnapChange} onSnapOpenChange={onSnapOpenChange} objectSnap={workspace.objectSnap} onObjectSnapChange={onObjectSnapChange} snapHighlight={workspace.snapHighlight} onSnapHighlightChange={onSnapHighlightChange} />
        </div>
      ) : null}
        </>
      ) : null}
    </aside>
    </SliderSnapContext.Provider>
    </ShapeTargetContext.Provider>
  );
}

/**
 * The chain of segments of a bent tube. One segment is edited at a time; the
 * sliders are the same range rows as everywhere else, so a drag shows a live
 * preview and ends in a single undo step.
 */
export type TextLayerPatch = { text?: string; font?: string; letterSize?: number; /** Letters stacked top to bottom (#981). */ vertical?: boolean; /** The name on two lines, broken at the first space (Discussion #2604). */ twoLines?: boolean; /** The layers under the letters as a rectangle (Discussion #2604). */ plate?: boolean; layers?: TextLayer[]; keyring?: NameTagKeyring | null; /** Optional second key ring hole (Discussion #2690). */ keyring2?: NameTagKeyring | null; /** "Free" (#598): the hole comes off the tag and a key ring tab of its own is put beside it. */ keyringTab?: boolean; /** Laid in flush (#215), or stacked again (null). */ flush?: TagFlush | null; /** Text on the back (tagBack.ts), or none (null). */ back?: TagBack | null; /** A logo beside the letters (Discussion #2604), or none (null). */ logo?: TextLogo | null; /** A cable channel on the underside (Discussion #2887), or none (null). */ cable?: TagCable | null };

/**
 * A key ring tab of its own (#598): once it is in place, one click fixes it to the nearest tag
 * where it is, so the hole goes through the tag's layers and the ear stays with the tag.
 */
function KeyringTabFixButton({ disabled, onFix }: { disabled: boolean; onFix: () => void }) {
  return (
    <div className="name-tag-start">
      <button className="inspector-action-button name-tag-start-button" type="button" disabled={disabled} onClick={onFix}>
        <Link2 size={17} strokeWidth={2.5} />
        <span>{t("nameTag.keyringTabFix")}</span>
      </button>
      <p className="name-tag-hint">{t("nameTag.keyringTabFixHint")}</p>
    </div>
  );
}

/**
 * A plain text's way to a name tag (#215), first in its settings so a beginner finds it: one
 * click splits it into a name tag's layers, at a name tag's letter size - as the library's Name tag.
 */
function MakeLayersButton({ disabled, onLayerText }: { disabled: boolean; onLayerText: (patch: TextLayerPatch) => void }) {
  return (
    <div className="name-tag-start">
      <button className="inspector-action-button name-tag-start-button" type="button" disabled={disabled} onClick={() => onLayerText({ layers: [...NAME_TAG_LAYERS], letterSize: NAME_TAG_LETTER_SIZE })}>
        <Layers size={17} strokeWidth={2.5} />
        <span>{t("nameTag.makeLayers")}</span>
      </button>
      <p className="name-tag-hint">
        {t("nameTag.makeLayersHint")}
        <GuideHelpLink chapter="text" section="textLayers" className="inspector-help-link" />
      </p>
    </div>
  );
}

/**
 * A measure in a narrow table cell (#215): a text field read as the other measure fields are, in
 * the chosen unit, set on Enter or on leaving it; the arrow keys step it by a tenth at once.
 */
export function CompactMeasureField({ label, value, min, max, workspace, disabled, onChange, onInteractionActiveChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  workspace: WorkplaneWorkspaceSettings;
  disabled?: boolean;
  onChange: (value: number) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const targetId = useContext(ShapeTargetContext);
  const inputRef = useRef<HTMLInputElement>(null);
  const editingTargetRef = useRef<string | null>(null);
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const step = displayStepFromMillimeters(0.1, workspace);
  const shown = formatPropertyNumber(millimetersToDisplay(value, workspace), workspace.accuracy, step);
  const [draft, setDraftState] = useState<string | null>(null);
  // Kept in step with `draft` synchronously so rapid arrow steps and batched blur commits never read a stale render value.
  const draftRef = useRef<string | null>(null);
  const setDraft = (next: string | null) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const openedWithRef = useRef<string | null>(null);
  // Escape leaves the field: its blur runs at once, with the text typed still in this render's draft, and must not hand it on.
  const cancelledRef = useRef(false);
  useEffect(() => {
    if (editingTargetRef.current === null || editingTargetRef.current === targetId) return;
    editingTargetRef.current = null;
    cancelledRef.current = true;
    openedWithRef.current = null;
    setDraft(null);
    holdInteraction(false);
    inputRef.current?.blur();
  }, [targetId, holdInteraction]);
  const set = (display: number) => onChange(clamp(displayToMillimeters(display, workspace), min, max));
  const commit = () => {
    editingTargetRef.current = null;
    holdInteraction(false);
    if (cancelledRef.current) {
      cancelledRef.current = false;
      openedWithRef.current = null;
      setDraft(null);
      return;
    }
    const currentDraft = draftRef.current;
    const baseline = openedWithRef.current ?? shown;
    openedWithRef.current = null;
    if (currentDraft === null) return;
    setDraft(null);
    const parsed = parseLengthInput(currentDraft, workspace);
    if (currentDraft !== baseline && Number.isFinite(parsed)) set(parsed);
  };
  return (
    <input
      ref={inputRef}
      className="name-tag-measure"
      type="text"
      inputMode="decimal"
      data-wheel-step="length"
      aria-label={label}
      title={label}
      value={draft ?? shown}
      disabled={disabled}
      onFocus={(event) => {
        cancelledRef.current = false;
        editingTargetRef.current = targetId;
        holdInteraction(true);
        openedWithRef.current = shown;
        setDraft(shown);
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
          editingTargetRef.current = null;
          cancelledRef.current = true;
          openedWithRef.current = null;
          setDraft(null);
          event.currentTarget.blur();
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          const parsed = draftRef.current !== null ? parseLengthInput(draftRef.current, workspace) : Number.NaN;
          const current = Number.isFinite(parsed) ? parsed : millimetersToDisplay(value, workspace);
          const next = Math.round((current + (event.key === "ArrowUp" ? step : -step)) * 1e6) / 1e6;
          set(next);
          const nextShown = formatPropertyNumber(millimetersToDisplay(clamp(displayToMillimeters(next, workspace), min, max), workspace), workspace.accuracy, step);
          openedWithRef.current = nextShown;
          setDraft(nextShown);
        }
      }}
    />
  );
}

/**
 * The name list (#215): one name per line, up to 100, and the button that makes a tag of each,
 * NAME_TAG_GAP apart - no gap to set, one field less.
 */
export function NameListFields({ disabled, onTextTags, onInteractionActiveChange }: {
  disabled: boolean;
  onTextTags: (names: string[], gap: number) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const [names, setNames] = useState("");
  const nameList = namesFromList(names);
  return (
    <>
      <label className="text-layers-names">
        <span>{t("textLayers.names")}</span>
        <textarea
          value={names}
          rows={4}
          placeholder={t("textLayers.namesPlaceholder")}
          disabled={disabled}
          onChange={(event) => setNames(event.currentTarget.value)}
          onFocus={() => holdInteraction(true)}
          onBlur={() => holdInteraction(false)}
        />
        <small>{t("textLayers.namesHint")}</small>
      </label>
      <button className="inspector-action-button" type="button" disabled={disabled || nameList.length === 0} onClick={() => onTextTags(nameList, NAME_TAG_GAP)}>
        <Tags size={17} strokeWidth={2.5} />
        <span>{nameList.length === 0 ? t("nameTag.makeTagsNone") : tPlural(nameList.length, "nameTag.makeTagsOne", "nameTag.makeTags")}</span>
      </button>
    </>
  );
}

/**
 * The text block (#1207): the lines of a sign, poster or plaque, each made a text of its own under the one above,
 * lined up on the left, the middle or the right, each line the same size or smaller than the last. The field starts
 * with the text's own words as the first line.
 */
export function TextBlockCard({ shapeId, text, workspace, disabled, onTextBlock, onInteractionActiveChange }: {
  shapeId: string;
  text: string;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onTextBlock: (lines: string[], options: TextBlockOptions) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) holdInteraction(false);
  }, [open, holdInteraction]);
  const [value, setValue] = useState(`${text}\n`);
  const [align, setAlign] = useState<TextBlockAlign>("center");
  const [gap, setGap] = useState(DEFAULT_TEXT_BLOCK_GAP);
  const [step, setStep] = useState(100);
  const lines = textBlockLines(value);
  const properties: ShapePropertyConfig[] = [
    {
      type: "select",
      id: "textBlockAlign",
      label: t("textBlock.align"),
      value: align,
      options: TEXT_BLOCK_ALIGNS.map((option) => ({ value: option, label: t(`textBlock.align.${option}`) })),
      onChange: (next) => setAlign(TEXT_BLOCK_ALIGNS.includes(next as TextBlockAlign) ? next as TextBlockAlign : "center"),
    },
    { id: "textBlockGap", label: t("textBlock.gap"), value: gap, min: 0, max: MAX_TEXT_BLOCK_GAP, step: 0.5, onChange: (next) => setGap(clamp(next, 0, MAX_TEXT_BLOCK_GAP)) },
    { id: "textBlockStep", label: t("textBlock.step"), value: step, min: MIN_TEXT_BLOCK_STEP, max: MAX_TEXT_BLOCK_STEP, step: 5, hint: t("textBlock.stepHint"), onChange: (next) => setStep(clamp(next, MIN_TEXT_BLOCK_STEP, MAX_TEXT_BLOCK_STEP)) },
  ];
  return (
    <div className={`property-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`text-block-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("textBlock.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list text-layers-body" id={`text-block-${shapeId}`}>
          <label className="text-layers-names">
            <span>{t("textBlock.lines")}</span>
            <textarea
              value={value}
              rows={4}
              placeholder={t("textBlock.linesPlaceholder")}
              disabled={disabled}
              onChange={(event) => setValue(event.currentTarget.value)}
              onFocus={() => holdInteraction(true)}
              onBlur={() => holdInteraction(false)}
            />
            <small>{t("textBlock.linesHint", { max: MAX_TEXT_BLOCK_LINES })}</small>
          </label>
          <ShapePropertyRows properties={properties} workspace={workspace} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} />
          <button className="inspector-action-button" type="button" disabled={disabled || lines.length < 2} onClick={() => onTextBlock(lines, { align, gap, step })}>
            <AlignCenter size={17} strokeWidth={2.5} />
            <span>{lines.length < 2 ? t("textBlock.makeNone") : t("textBlock.make", { count: lines.length })}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** A plain text keeps the name list (#215): a tag of the text per name, folded away below. */
function NameListCard({ shapeId, disabled, onTextTags, onInteractionActiveChange }: {
  shapeId: string;
  disabled: boolean;
  onTextTags: (names: string[], gap: number) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`property-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`name-list-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("textLayers.names")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list text-layers-body" id={`name-list-${shapeId}`}>
          <NameListFields disabled={disabled} onTextTags={onTextTags} onInteractionActiveChange={onInteractionActiveChange} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * The rows of a layered tag (#215), a name tag's or an icon tag's: one per layer from the top down -
 * colour, how much wider than the top, its corners, height, without holes - with "+" and "–".
 * The top row is the letters or the icon themselves and has no width or corners of its own.
 */
/**
 * A name tag or an icon tag laid in flush (#215): one switch for the whole tag, and under it how deep the colours are set
 * into the bottom layer. Flush, all layers end on one flat top - the face prints smooth face down on the plate; the bottom
 * layer's height is the tag's thickness and the other heights wait for the tag to be stacked again.
 */
function TagFlushRows({ flush, layers, workspace, disabled, onChange, onInteractionActiveChange }: {
  flush: TagFlush | null;
  layers: TextLayer[];
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (flush: TagFlush | null) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const bottomHeight = layers[layers.length - 1]?.height ?? 0;
  const deepest = Math.max(MIN_FLUSH_DEPTH, Math.min(MAX_FLUSH_DEPTH, bottomHeight - MIN_FLUSH_FLOOR));
  return (
    <>
      <ToggleProperty label={t("nameTag.flush")} value={Boolean(flush)} disabled={disabled || layers.length < 2} onChange={(on) => onChange(on ? { depth: flush?.depth ?? DEFAULT_FLUSH_DEPTH } : null)} />
      {/* Off, one line says what the switch does (Discussion #2059); on, the longer note under the slider does. */}
      {flush ? null : <p className="property-hint">{t("nameTag.flushShortHint")}</p>}
      {flush ? (
        <>
          <RangeProperty id="flushDepth" label={t("nameTag.flushDepth")} value={flushDepthFor(flush.depth, bottomHeight)} min={MIN_FLUSH_DEPTH} max={deepest} step={0.1} hint={t("nameTag.flushDepthHint")} workspace={workspace} disabled={disabled} onChange={(depth) => onChange({ depth })} onInteractionActiveChange={onInteractionActiveChange} />
          <p className="property-hint">{t("nameTag.flushHint")}</p>
        </>
      ) : null}
    </>
  );
}

/** Shows the tag's front or its back in the 3D view (WorkplaneViewport): the back turned over like a page of a book. */
export const TagSideViewContext = createContext<((side: "front" | "back") => void) | null>(null);

/**
 * Front | Back at the top of the name tag and the icon tag cards: the back has its own text (tagBack.ts). Back shows the
 * tag turned over in the 3D view (only the tag, in its place), and Front, or leaving the card, shows it as it is again. A
 * dot on Back says there is text on it. Once the tag can have no back text any more (undo brings its cable channel back, or
 * curves its letters), the card and the 3D view return to the front: typing on would have taken the channel off.
 */
function useTagSide(backAllowed = true) {
  const showSide = useContext(TagSideViewContext);
  const [side, setSide] = useState<"front" | "back">("front");
  const sideRef = useRef(side);
  sideRef.current = side;
  useEffect(() => () => { if (sideRef.current === "back") showSide?.("front"); }, [showSide]);
  useEffect(() => {
    if (backAllowed || sideRef.current === "front") return;
    setSide("front");
    showSide?.("front");
  }, [backAllowed, showSide]);
  const choose = (next: "front" | "back") => {
    if (next === sideRef.current) return;
    setSide(next);
    showSide?.(next);
  };
  return { side: backAllowed ? side : "front", choose };
}

function TagSideSwitch({ side, hasBack, backDisabled = false, onChange }: { side: "front" | "back"; hasBack: boolean; /** No back text now (a name tag's cable channel runs there, Discussion #2887). */ backDisabled?: boolean; onChange: (side: "front" | "back") => void }) {
  return (
    <div className="tag-side-switch" role="tablist" aria-label={t("tagBack.sides")}>
      {(["front", "back"] as const).map((entry) => (
        <button key={entry} type="button" role="tab" aria-selected={side === entry} className={side === entry ? "active" : ""} disabled={entry === "back" && backDisabled && !hasBack} onClick={() => onChange(entry)}>
          {entry === "front" ? t("tagBack.front") : t("tagBack.back")}
          {entry === "back" && hasBack ? <span className="tag-side-dot" aria-label={t("tagBack.hasText")} /> : null}
        </button>
      ))}
    </div>
  );
}

/**
 * The back's own settings (tagBack.ts), under Back on the tag cards: a box for the lines (Enter starts a new one, the
 * lines are centred), the capitals' height, how deep the letters are sunk in and, if wanted, a colour that fills them.
 * Without any text the measures are greyed out.
 */
export function TagBackFields({ back, layers, flush, font, followsTag, workspace, disabled, onChange, onInteractionActiveChange }: {
  back: TagBack | null;
  layers: TextLayer[];
  flush: TagFlush | null;
  /** The name tag's own font; the icon tag's back takes the usual one. */
  font?: string;
  /** A name tag's back takes the tag's font unless one is picked for the back itself: the list then starts with that choice. */
  followsTag?: boolean;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (back: TagBack | null) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const [draft, setDraft] = useState(back?.text ?? "");
  // What the text, size, depth and fill are once the text is written, kept while the box is empty.
  const [kept, setKept] = useState({ size: back?.size ?? DEFAULT_BACK_SIZE, depth: back?.depth ?? DEFAULT_BACK_DEPTH, fill: back?.fill, ownFont: back?.ownFont });
  const timer = useRef<number | null>(null);
  const inFlightRef = useRef<string[]>([]);
  const backKey = (value: TagBack | null | undefined) => {
    const normalized = value ? normalizeTagBack(value) : undefined;
    return normalized ? JSON.stringify({ ...normalized, font: undefined, clipped: undefined, fitted: undefined }) : "";
  };
  useEffect(() => {
    const incoming = backKey(back);
    const match = inFlightRef.current.indexOf(incoming);
    if (match >= 0) {
      inFlightRef.current.splice(0, match + 1);
      // A build of an earlier text can land while newer typing or a slider change still waits to be written (an icon tag is
      // built a moment later, off the card's own timer): the waiting change is newer and goes on; the box keeps it.
      if (timer.current !== null) return;
    } else {
      // An external change (such as Undo) while a local timer is pending wins and cancels the waiting write.
      inFlightRef.current = [];
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
    }
    setDraft(back?.text ?? "");
    if (back) setKept({ size: back.size, depth: back.depth, fill: back.fill, ownFont: back.ownFont });
  }, [back?.text, back?.size, back?.depth, back?.fill, back?.ownFont]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  const bottomHeight = layers[layers.length - 1]?.height ?? 0;
  const pocket = flush && layers.length > 1 ? flushDepthFor(flush.depth, bottomHeight) : 0;
  const deepest = tagBackMaxDepth(bottomHeight, pocket);
  const write = (text: string, settings = kept) => {
    if (!tagBackLines(text).length) {
      if (back) {
        inFlightRef.current.push("");
        onChange(null);
      }
      return;
    }
    const next: TagBack = { text, size: settings.size, depth: settings.depth, ...(settings.ownFont ? { font: settings.ownFont, ownFont: settings.ownFont } : font ? { font } : {}), ...(settings.fill ? { fill: settings.fill } : {}) };
    const nextKey = backKey(next);
    if (back && backKey(back) === nextKey) return;
    inFlightRef.current.push(nextKey);
    onChange(next);
  };
  // A waiting change outlives a build landing meanwhile, so its timer writes with the newest render's back and onChange:
  // the older ones compare against a back that is gone, and a name tag's older onChange builds from the older body.
  const writeRef = useRef(write);
  writeRef.current = write;
  // The tag is built again a moment after typing stops, and at once when the box is left.
  const typed = (text: string) => {
    setDraft(text);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      writeRef.current(text);
    }, 350);
  };
  const settle = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    write(draft);
  };
  // A slider shows its value at once; the tag is built again once it rests a moment, not at every step of a drag.
  const change = (patch: Partial<typeof kept>) => {
    const settings = { ...kept, ...patch };
    setKept(settings);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      writeRef.current(draft, settings);
    }, 250);
  };
  const empty = !tagBackLines(draft).length;
  // The font of the back: the tag's own unless another is picked here ("" in the list), shown in the words of the text.
  const fontProperty = textFontProperty({ font: kept.ownFont ?? (followsTag ? "" : undefined), text: tagBackLines(draft)[0] ?? "" } as WorkplaneShape, (patch) => {
    if (typeof patch.font === "string") change({ ownFont: patch.font || undefined });
  });
  if (followsTag && fontProperty.type === "select") fontProperty.options = [{ value: "", label: t("tagBack.fontSame") }, ...fontProperty.options.filter((option) => option.value !== "")];
  return (
    <div className="tag-back">
        <>
          <label className="text-layers-names tag-back-text">
            <span>{t("tagBack.text")}</span>
            <textarea
              value={draft}
              rows={3}
              maxLength={MAX_BACK_LENGTH}
              placeholder={t("tagBack.placeholder")}
              disabled={disabled}
              onChange={(event) => typed(event.currentTarget.value)}
              onFocus={() => holdInteraction(true)}
              onBlur={() => {
                holdInteraction(false);
                settle();
              }}
            />
            <small>{t("tagBack.textHint")}</small>
          </label>
          <ShapePropertyRows properties={[{ ...fontProperty, id: "tagBackFont", label: t("tagBack.font") }]} workspace={workspace} disabled={disabled || empty} onInteractionActiveChange={onInteractionActiveChange} />
          {back?.clipped && !empty ? <p className="name-tag-hint icon-tag-card-error" role="alert">{t("tagBack.clipped")}</p> : null}
          {back?.fitted !== undefined && !back.clipped && !empty ? <p className="name-tag-hint">{t("tagBack.fitted", { size: formatInspectorLength(back.fitted, workspace, 2) })}</p> : null}
          <RangeProperty id="tagBackSize" label={t("tagBack.size")} value={kept.size} min={MIN_BACK_SIZE} max={MAX_BACK_SIZE} step={0.5} hint={t("tagBack.sizeHint")} workspace={workspace} disabled={disabled || empty} onChange={(size) => change({ size })} onInteractionActiveChange={onInteractionActiveChange} />
          <RangeProperty id="tagBackDepth" label={t("tagBack.depth")} value={Math.min(kept.depth, deepest)} min={MIN_BACK_DEPTH} max={deepest} step={0.1} hint={t("tagBack.depthHint")} workspace={workspace} disabled={disabled || empty} onChange={(depth) => change({ depth })} onInteractionActiveChange={onInteractionActiveChange} />
          <ToggleProperty label={t("tagBack.fill")} value={Boolean(kept.fill)} disabled={disabled || empty} onChange={(on) => change({ fill: on ? kept.fill ?? DEFAULT_BACK_FILL : undefined })} />
          {kept.fill ? (
            <div className="tag-back-fill">
              <label className="name-tag-swatch" style={{ "--swatch": kept.fill } as CSSProperties} title={t("tagBack.fillColor")}>
                <CustomColorInput color={kept.fill} ariaLabel={t("tagBack.fillColor")} disabled={disabled || empty} onCommit={(fill) => change({ fill })} onInteractionActiveChange={onInteractionActiveChange} />
              </label>
              <span>{t("tagBack.fillColor")}</span>
            </div>
          ) : null}
          <p className="property-hint">{kept.fill ? t("tagBack.fillHint") : t("tagBack.hint")}</p>
        </>
    </div>
  );
}

function LayerRows({ layers, firstLabel, inlayDepth, logo, workspace, disabled, onChange, onInteractionActiveChange }: {
  layers: TextLayer[];
  firstLabel: string;
  /** A name tag's logo (Discussion #2604): a row of its own under the letters, its colour only - it is as high as they are. */
  logo?: { color: string; onColor: (color: string) => void };
  /** Laid in flush (#215): every layer above the bottom one is this deep, whatever its own height says; its field shows it, greyed. */
  inlayDepth?: number;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (layers: TextLayer[]) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const unit = lengthDisplayUnit(workspace).label;
  const writeLayers = onChange;
  const changeLayer = (index: number, changes: Partial<TextLayer>) => writeLayers(layers.map((entry, position) => (position === index ? { ...entry, ...changes } : entry)));
  const layerName = (index: number) => (index === 0 ? firstLabel : t("textLayers.layer", { number: index + 1 }));
  // The layer whose basic colours are open under its row (Discussion #2210); one at a time.
  const [colorOpenLayer, setColorOpenLayer] = useState<number | null>(null);
  return (
    <>
      <div className="name-tag-layers-heading">
        <span>{t("nameTag.layers")}</span>
        <span className="name-tag-stepper">
          <button type="button" aria-label={t("nameTag.removeLayer")} title={t("nameTag.removeLayer")} disabled={disabled || layers.length <= MIN_NAME_TAG_LAYERS} onClick={() => writeLayers(removeTextLayer(layers))}>
            <Minus size={16} strokeWidth={2.8} />
          </button>
          <output aria-label={t("nameTag.layers")}>{layers.length}</output>
          <button type="button" aria-label={t("nameTag.addLayer")} title={t("nameTag.addLayer")} disabled={disabled || layers.length >= MAX_TEXT_LAYERS} onClick={() => writeLayers(addTextLayer(layers))}>
            <Plus size={16} strokeWidth={2.8} />
          </button>
        </span>
      </div>
      <div className="name-tag-layers" role="table" aria-label={t("nameTag.layers")}>
        <div className="name-tag-layer name-tag-layer-head" role="row">
          <span role="columnheader">{t("nameTag.color")}</span>
          <span role="columnheader">{t("nameTag.wider", { unit })}</span>
          <span role="columnheader">{t("nameTag.corners")}</span>
          <span role="columnheader">{t("nameTag.height", { unit })}</span>
          <span role="columnheader">{t("nameTag.noHoles")}</span>
        </div>
        {layers.map((layer, index) => (
          <Fragment key={index}>
          <div className="name-tag-layer" role="row" data-layer={index + 1}>
            <span role="cell">
              <button
                type="button"
                className="name-tag-swatch"
                style={{ "--swatch": layer.color } as CSSProperties}
                title={`${layerName(index)}: ${t("nameTag.color")}`}
                aria-label={`${layerName(index)}: ${t("nameTag.color")}`}
                aria-expanded={colorOpenLayer === index && !disabled}
                disabled={disabled}
                onClick={() => setColorOpenLayer(colorOpenLayer === index ? null : index)}
              />
            </span>
            <span role="cell">
              {index === 0 ? (
                <span className="name-tag-letters">{firstLabel}</span>
              ) : (
                <CompactMeasureField label={`${layerName(index)}: ${t("nameTag.wider", { unit })}`} value={layer.grow} min={0} max={MAX_TEXT_LAYER_GROW} workspace={workspace} disabled={disabled} onChange={(grow) => changeLayer(index, { grow })} onInteractionActiveChange={onInteractionActiveChange} />
              )}
            </span>
            <span role="cell">
              {/* How the wider outline goes round the corners of the letters; the letters themselves have none. */}
              {index === 0 ? null : (
                <select
                  className="name-tag-corner"
                  aria-label={`${layerName(index)}: ${t("nameTag.corners")}`}
                  title={`${layerName(index)}: ${t("nameTag.corners")}`}
                  value={layer.join ?? "round"}
                  disabled={disabled}
                  onChange={(event) => {
                    const join = event.currentTarget.value;
                    changeLayer(index, { join: join === "bevel" || join === "miter" ? join : undefined });
                  }}
                >
                  {(["round", "bevel", "miter"] as const).map((join) => (
                    <option key={join} value={join}>{t(`nameTag.corner.${join}`)}</option>
                  ))}
                </select>
              )}
            </span>
            <span role="cell">
              {inlayDepth !== undefined && index < layers.length - 1 ? (
                // Inlaid, the layer is as deep as the slider under the table sets: shown, not set here.
                <CompactMeasureField label={`${layerName(index)}: ${t("nameTag.height", { unit })}`} value={inlayDepth} min={0} max={40} workspace={workspace} disabled onChange={() => undefined} />
              ) : (
                <CompactMeasureField label={`${layerName(index)}: ${t("nameTag.height", { unit })}`} value={layer.height} min={MIN_TEXT_LAYER_HEIGHT} max={40} workspace={workspace} disabled={disabled} onChange={(height) => changeLayer(index, { height })} onInteractionActiveChange={onInteractionActiveChange} />
              )}
            </span>
            <span role="cell" className="name-tag-check">
              <input type="checkbox" aria-label={`${layerName(index)}: ${t("nameTag.noHoles")}`} checked={Boolean(layer.silhouette)} disabled={disabled} onChange={(event) => changeLayer(index, { silhouette: event.currentTarget.checked || undefined })} />
            </span>
          </div>
          {colorOpenLayer === index && !disabled ? (
            // The basic colours of the colour card of a shape, under the row they belong to; "Custom" is the browser's own picker.
            <div className="name-tag-color-pick" role="group" aria-label={`${layerName(index)}: ${t("paint.basicColors")}`}>
              <div className="color-grid">
                {SOLID_COLORS.map((color) => (
                  <button
                    key={color}
                    className={layer.color.toLowerCase() === color.toLowerCase() ? "selected" : ""}
                    type="button"
                    style={{ "--shape-swatch": color } as CSSProperties}
                    title={color.toUpperCase()}
                    aria-label={t("aria.setColor", { color })}
                    onClick={() => {
                      changeLayer(index, { color });
                      setColorOpenLayer(null);
                    }}
                  />
                ))}
                <label className="custom-color" title={t("inspector.customColor")}>
                  <CustomColorInput color={layer.color} onCommit={(color) => changeLayer(index, { color })} onInteractionActiveChange={onInteractionActiveChange} />
                  <span>{t("inspector.custom")}</span>
                </label>
              </div>
            </div>
          ) : null}
          {index === 0 && logo ? <LogoLayerRow color={logo.color} label={t("nameTag.logo")} open={colorOpenLayer === -1 && !disabled} disabled={disabled} onToggle={() => setColorOpenLayer(colorOpenLayer === -1 ? null : -1)} onColor={(color) => { logo.onColor(color); setColorOpenLayer(null); }} onInteractionActiveChange={onInteractionActiveChange} /> : null}
          </Fragment>
        ))}
      </div>
      {/* What the two less obvious columns do, one line each (Discussion #2059). */}
      <p className="property-hint name-tag-column-hint">{t("nameTag.widerHint")}</p>
      <p className="property-hint name-tag-column-hint">{t("nameTag.noHolesHint")}</p>
    </>
  );
}

/** The logo's row in a name tag's layers (Discussion #2604): its colour, and the basic colours under it when open. */
function LogoLayerRow({ color, label, open, disabled, onToggle, onColor, onInteractionActiveChange }: {
  color: string;
  label: string;
  open: boolean;
  disabled: boolean;
  onToggle: () => void;
  onColor: (color: string) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  return (
    <>
      <div className="name-tag-layer name-tag-logo-layer" role="row" data-layer="logo">
        <span role="cell">
          <button type="button" className="name-tag-swatch" style={{ "--swatch": color } as CSSProperties} title={`${label}: ${t("nameTag.color")}`} aria-label={`${label}: ${t("nameTag.color")}`} aria-expanded={open} disabled={disabled} onClick={onToggle} />
        </span>
        <span role="cell"><span className="name-tag-letters">{label}</span></span>
        <span role="cell" />
        <span role="cell" />
        <span role="cell" />
      </div>
      {open ? (
        <div className="name-tag-color-pick" role="group" aria-label={`${label}: ${t("paint.basicColors")}`}>
          <div className="color-grid">
            {SOLID_COLORS.map((swatch) => (
              <button key={swatch} className={color.toLowerCase() === swatch.toLowerCase() ? "selected" : ""} type="button" style={{ "--shape-swatch": swatch } as CSSProperties} title={swatch.toUpperCase()} aria-label={t("aria.setColor", { color: swatch })} onClick={() => onColor(swatch)} />
            ))}
            <label className="custom-color" title={t("inspector.customColor")}>
              <CustomColorInput color={color} onCommit={onColor} onInteractionActiveChange={onInteractionActiveChange} />
              <span>{t("inspector.custom")}</span>
            </label>
          </div>
        </div>
      ) : null}
    </>
  );
}

/**
 * A name tag's logo (Discussion #2604): closed while there is none. A file (SVG, or a picture traced as for the icon
 * tag) puts it beside the letters; its place and size, another file or none. Its colour is its row in the layers.
 */
export function NameTagLogoFields({ logo, workspace, disabled, onChange, onInteractionActiveChange }: {
  logo: TextLogo | undefined;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (logo: TextLogo | null) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(Boolean(logo));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);
  useEffect(() => () => {
    requestId.current += 1;
  }, []);
  const read = (file: File) => {
    const token = ++requestId.current;
    setBusy(true);
    setError("");
    (async () => {
      const source = await iconSourceFromFile(file);
      if (requestId.current !== token) return;
      const { textLogoFromSvg } = await import("@/lib/editorTextTags");
      const next = await textLogoFromSvg(source.name, source.svg, Boolean(source.picture), logo);
      if (requestId.current !== token) return;
      onChange(next);
    })()
      .catch((reason) => {
        if (requestId.current !== token) return;
        setError(reason instanceof Error ? localizedError(reason.message) : String(reason));
      })
      .finally(() => {
        if (requestId.current === token) setBusy(false);
      });
  };
  return (
    <div className="name-tag-logo" data-testid="name-tag-logo">
      <button className="name-tag-logo-header" type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <ChevronDown className={open ? "" : "collapsed"} size={16} strokeWidth={2.6} />
        <span>{t("nameTag.logo")}</span>
        {logo?.name ? <small>{logo.name}</small> : null}
      </button>
      {open ? (
        <div className="name-tag-logo-body">
          <input
            ref={fileRef}
            type="file"
            accept={`.svg,image/svg+xml,${PICTURE_FILE_ACCEPT}`}
            hidden
            data-testid="name-tag-logo-file"
            onChange={(event) => {
              const chosen = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (chosen) read(chosen);
            }}
          />
          <p className="property-hint">{t("nameTag.logoHint")}</p>
          <div className="name-tag-logo-actions">
            <button className="inspector-action-button" type="button" disabled={disabled || busy} onClick={() => fileRef.current?.click()}>
              <FolderOpen size={17} strokeWidth={2.5} />
              <span>{busy ? t("nameTag.logoBusy") : t(logo ? "nameTag.logoOther" : "nameTag.logoAdd")}</span>
            </button>
            {logo ? (
              <button className="inspector-action-button" type="button" disabled={disabled || busy} onClick={() => onChange(null)}>
                <Trash2 size={17} strokeWidth={2.5} />
                <span>{t("nameTag.logoRemove")}</span>
              </button>
            ) : null}
          </div>
          {error ? <p className="name-tag-hint icon-tag-card-error" role="alert">{error}</p> : null}
          {logo ? (
            <>
              <div className="name-tag-sides" role="radiogroup" aria-label={t("nameTag.logoPlace")}>
                <span>{t("nameTag.logoPlace")}</span>
                {TEXT_LOGO_PLACES.map((place) => (
                  <button key={place} type="button" role="radio" aria-checked={logo.place === place} className={logo.place === place ? "active" : ""} disabled={disabled} onClick={() => onChange({ ...logo, place })}>
                    {t(`nameTag.logoPlace.${place}`)}
                  </button>
                ))}
              </div>
              <RangeProperty id="nameTagLogoSize" label={t("nameTag.logoSize")} value={logo.size} min={MIN_TEXT_LOGO_SIZE} max={MAX_TEXT_LOGO_SIZE} step={0.5} hint={t("nameTag.logoSizeHint")} workspace={workspace} disabled={disabled} onChange={(size) => onChange({ ...logo, size })} onInteractionActiveChange={onInteractionActiveChange} />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The name tag (#215): a layered text's card, open and first. Words, font and letter size; every
 * layer in a row of its own - colour, how much wider than the letters, height, without holes -
 * with "+" and "–" and, for a wider layer, its corners; the key ring hole; the name list. Every
 * change builds the stack again.
 */
/**
 * A tag whose layers carry changes of their own (a surface texture, rounded or bevelled edges,
 * paint) loses them when a card change builds the layers anew (Discussion #1999). Such a change
 * asks first, with Cancel as the answer Enter gives; a change that only recolours the layers keeps
 * them and does not ask. `guard` runs a change now or holds it for the question; Cancel drops it
 * and `resetKey` puts the card's fields back to the tag as it stands.
 */
/**
 * The question whether to go on although the tag's layers are counted in print layers. A window that can be moved
 * aside (it sat right over the tag in the view) and holds Tab and Escape while it is open: after a click on the dimmed
 * page round it, Escape no longer reached it and cleared the selection behind it (Antigravity round 35). Mounted only
 * while the question is open.
 */
function LayerStepsQuestion({ onCancel, onContinue }: { onCancel: () => void; onContinue: () => void }) {
  const movable = useMovablePanel<HTMLDivElement>("layerling.inspector.layerStepsQuestionPosition");
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, { onEscape: onCancel, focusOnOpen: movable.panelRef, ownEscapeInside: true });
  return (
    <section
      ref={dialogRef}
      className="dashboard-confirm-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="tag-steps-title"
      onKeyDown={(event) => {
        // No key reaches the editor behind the question.
        event.stopPropagation();
        if (event.key !== "Escape") return;
        event.preventDefault();
        onCancel();
      }}
    >
      <div
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="tag-steps-title">{t("nameTag.layerStepsTitle")}</strong>
          <button type="button" aria-label={t("confirm.cancel")} onClick={onCancel}>
            <X size={18} />
          </button>
        </header>
        <p>{t("nameTag.layerStepsAsk")}</p>
        <div className="dashboard-confirm-actions">
          <button className="dashboard-confirm-cancel" type="button" autoFocus data-testid="tag-steps-cancel" onClick={onCancel}>
            {t("confirm.cancel")}
          </button>
          <button className="dashboard-confirm-delete" type="button" data-testid="tag-steps-continue" onClick={onContinue}>
            {t("nameTag.layerStepsContinue")}
          </button>
        </div>
      </div>
    </section>
  );
}

function useLayerStepsGuard(layerSteps: boolean) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const guard = (run: () => void, keepsSteps = false) => {
    if (!layerSteps || keepsSteps) run();
    else setPending(() => run);
  };
  const cancel = () => {
    setPending(null);
    setResetKey((key) => key + 1);
  };
  const dialog = pending ? (
    <LayerStepsQuestion onCancel={cancel} onContinue={() => { const run = pending; setPending(null); run(); }} />
  ) : null;
  return { guard, dialog, held: Boolean(pending), resetKey };
}

function NameTagCard({
  shapeId,
  stack,
  layerSteps,
  size,
  workspace,
  disabled,
  onLayerText: layerText,
  onTextTags,
  onInteractionActiveChange,
}: {
  shapeId: string;
  stack: NameTagStack;
  /** The finished tag's own size as built, layers and key ring tab included: width, length (depth) and height, in mm. */
  size: { width: number; depth: number; height: number };
  /** A layer has a step of its own (texture, edges, paint), which building the layers anew takes off (Discussion #1692). */
  layerSteps: boolean;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onLayerText: (patch: TextLayerPatch) => void;
  onTextTags: (names: string[], gap: number) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const { source, layers, keyring, keyring2 } = stack;
  // Upright or curved letters keep a cable channel for later without cutting it (textLayerShapes): it is in nobody's way there.
  const cableCut = Boolean(source.textCable && !source.textCurved && !source.textVertical);
  const tagSide = useTagSide(!source.textCurved && (!cableCut || Boolean(stack.back)));
  const steps = useLayerStepsGuard(layerSteps);
  // Every change goes through the question; new colours only keep the layers' own changes and do not ask.
  const onLayerText = (patch: TextLayerPatch) => steps.guard(
    () => layerText(patch),
    Boolean(patch.layers) && Object.keys(patch).every((key) => key === "layers") && layersOnlyRecolored(layers, patch.layers!),
  );
  disabled = disabled || steps.held;
  // A long text takes no letter edge (MAX_EDGED_TEXT_LENGTH): the buttons are greyed out and a line says why.
  const edgeAllowed = textAllowsEdge(source);
  const writeLayers = (next: TextLayer[]) => onLayerText({ layers: next });
  const shown = (value: number) => formatPropertyNumber(millimetersToDisplay(value, workspace), workspace.accuracy, 0.1);
  // The finished width, as for an icon tag (Discussion #2059): the letter size that gives it follows from the letters' width now.
  const finishedNow = nameTagFinishedWidth(source, layers);
  const finishedAt = (letters: number) => nameTagFinishedWidth({ ...source, ...textLetterSizePatch(source, letters) }, layers);
  const changeLayer = (index: number, changes: Partial<TextLayer>) => writeLayers(layers.map((entry, position) => (position === index ? { ...entry, ...changes } : entry)));
  const alongLimit = (ring: NameTagKeyring) => nameTagKeyringAlongLimit(source, layers, ring);
  const alongReach = (ring: NameTagKeyring) => keyringAlongReach(alongLimit(ring));
  const spreadRings = (first: NameTagKeyring, second: NameTagKeyring) =>
    spreadSameSideKeyrings(first, second, alongReach(first), alongReach(second))
    ?? spreadSameSideKeyrings(first, second, alongLimit(first), alongLimit(second));
  const properties: ShapePropertyConfig[] = [
    { type: "text", id: "nameTagText", label: t("prop.text"), value: source.text ?? "TEXT", maxLength: MAX_TEXT_LENGTH, onChange: (text) => onLayerText({ text: limitedText(text) }) },
    textFontProperty(source, (patch) => { if (typeof patch.font === "string") onLayerText({ font: patch.font }); }),
    { id: "letterSize", label: t("nameTag.letterSize"), value: textLetterSize(source), min: MIN_LETTER_SIZE, max: 60, typedMax: MAX_LETTER_SIZE, step: 0.5, hint: t("nameTag.letterSizeHint"), onChange: (letterSize) => onLayerText({ letterSize }) },
    ...(finishedNow !== null ? [{ id: "nameTagFinishedWidth", label: t("iconTag.iconWidth"), value: finishedNow, min: finishedAt(MIN_LETTER_SIZE)!, max: finishedAt(60)!, typedMax: finishedAt(MAX_LETTER_SIZE)!, step: 0.5, hint: t("nameTag.finishedWidthHint"), onChange: (finished: number) => { const letterSize = nameTagLetterSizeFor(source, layers, finished, MIN_LETTER_SIZE, MAX_LETTER_SIZE); if (letterSize !== null) onLayerText({ letterSize }); } } satisfies ShapePropertyConfig] : []),
    ...(source.textCurved ? [] : [{ type: "toggle", id: "nameTagVertical", label: t("prop.textVertical"), value: Boolean(source.textVertical), onChange: (vertical: boolean) => onLayerText({ vertical }) } satisfies ShapePropertyConfig]),
    // A name on two lines and a rectangular plate under it (Discussion #2604): a straight line of letters only.
    ...(source.textCurved || source.textVertical ? [] : [{ type: "toggle", id: "nameTagTwoLines", label: t("nameTag.twoLines"), value: Boolean(source.textTwoLines), hint: t("nameTag.twoLinesHint"), onChange: (twoLines: boolean) => onLayerText({ twoLines }) } satisfies ShapePropertyConfig]),
    ...(source.textCurved || source.textVertical || layers.length < 2 ? [] : [{ type: "toggle", id: "nameTagPlate", label: t("nameTag.plate"), value: Boolean(source.textPlate), hint: t("nameTag.plateHint"), onChange: (plate: boolean) => onLayerText({ plate }) } satisfies ShapePropertyConfig]),
    // A cable channel along the underside (Discussion #2887): pressed onto a USB or network cable, the tag holds on to it.
    // Its two rows show only while it is on; a new channel takes the printer's play (play -1, filled in by the editor).
    ...(source.textCurved || source.textVertical ? [] : [{ type: "toggle", id: "nameTagCable", label: t("nameTag.cable"), value: Boolean(source.textCable),
      // Text on the back sits in the middle of the underside, where the channel runs: the two do not go together.
      ...(stack.back && !source.textCable ? { disabled: true, hint: t("nameTag.cableNoBack"), showHint: true } : { hint: t("nameTag.cableHint") }), onChange: (on: boolean) => onLayerText({ cable: on ? { diameter: DEFAULT_TAG_CABLE_DIAMETER, grip: DEFAULT_TAG_CABLE_GRIP, play: -1 } : null }) } satisfies ShapePropertyConfig]),
    ...(source.textCable && !source.textCurved && !source.textVertical ? [
      {
        id: "nameTagCableDiameter",
        label: t("nameTag.cableDiameter"),
        value: source.textCable.diameter,
        min: MIN_TAG_CABLE_DIAMETER,
        max: MAX_TAG_CABLE_DIAMETER,
        step: 0.1,
        hint: t("nameTag.cableDiameterHint"),
        // How thick the bottom layer becomes and how wide the opening is, as the values change.
        note: t("nameTag.cableNote", { thickness: formatLengthWithUnit(tagCableThickness(source.textCable, stack.flush?.depth ?? 0), workspace), opening: formatLengthWithUnit(tagCableOpening(source.textCable), workspace) }),
        onChange: (diameter: number) => onLayerText({ cable: { ...source.textCable!, diameter } }),
        // This card has no saved defaults: the arrow and the slider's double click go back to the channel's own start values.
        ...(source.textCable.diameter !== DEFAULT_TAG_CABLE_DIAMETER ? { onReset: () => onLayerText({ cable: { ...source.textCable!, diameter: DEFAULT_TAG_CABLE_DIAMETER } }) } : {}),
      },
      {
        id: "nameTagCableGrip",
        label: t("nameTag.cableGrip"),
        value: source.textCable.grip,
        min: minTagCableGrip(source.textCable.diameter, source.textCable.play),
        max: maxTagCableGrip(source.textCable.diameter),
        step: 0.1,
        hint: t("nameTag.cableGripHint"),
        onChange: (grip: number) => onLayerText({ cable: { ...source.textCable!, grip } }),
        ...(source.textCable.grip !== normalizeTagCable({ ...source.textCable, grip: DEFAULT_TAG_CABLE_GRIP })!.grip ? { onReset: () => onLayerText({ cable: normalizeTagCable({ ...source.textCable!, grip: DEFAULT_TAG_CABLE_GRIP })! }) } : {}),
      },
    ] satisfies ShapePropertyConfig[] : []),
  ];

  return (
    <div className={`property-card name-tag-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`name-tag-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("nameTag.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <p className="name-tag-hint">
          {t("nameTag.cardHint")}
          <GuideHelpLink chapter="text" section="textLayers" className="inspector-help-link" />
        </p>
      ) : null}
      {open && layerSteps ? <p className="name-tag-hint name-tag-steps-note" role="note">{t("nameTag.layerStepsNote")}</p> : null}
      {steps.dialog}
      {open ? (
        <div key={steps.resetKey} className="property-list text-layers-body name-tag-body" id={`name-tag-${shapeId}`}>
          {source.textCurved ? null : <TagSideSwitch side={tagSide.side} hasBack={Boolean(stack.back)} backDisabled={cableCut} onChange={tagSide.choose} />}
          {cableCut && !stack.back ? <p className="property-hint">{t("nameTag.cableBackNote")}</p> : null}
          {tagSide.side === "back" ? (
            <TagBackFields back={stack.back} layers={layers} flush={stack.flush} font={source.font} followsTag workspace={workspace} disabled={disabled} onChange={(back) => onLayerText({ back, ...(back && source.textCable ? { cable: null } : {}) })} onInteractionActiveChange={onInteractionActiveChange} />
          ) : (
            <>
              <ShapePropertyRows properties={properties} workspace={workspace} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} />
              {/* A logo beside the letters (Discussion #2604), for a straight line of letters only. */}
              {textTakesLogo(source) ? <NameTagLogoFields logo={source.textLogo} workspace={workspace} disabled={disabled} onChange={(logo) => onLayerText({ logo })} onInteractionActiveChange={onInteractionActiveChange} /> : null}
            </>
          )}
          <LayerRows layers={layers} firstLabel={t("nameTag.letters")} logo={source.textLogo && textTakesLogo(source) ? { color: source.textLogo.color ?? DEFAULT_TEXT_LOGO_COLOR, onColor: (color) => onLayerText({ logo: { ...source.textLogo!, color } }) } : undefined} inlayDepth={stack.flush && layers.length > 1 ? flushDepthFor(stack.flush.depth, layers[layers.length - 1].height) : undefined} workspace={workspace} disabled={disabled} onChange={writeLayers} onInteractionActiveChange={onInteractionActiveChange} />
          <TagFlushRows flush={stack.flush} layers={layers} workspace={workspace} disabled={disabled} onChange={(flush) => onLayerText({ flush })} onInteractionActiveChange={onInteractionActiveChange} />
          {/* The top edge of the letters (#225): a printed tag's letters on top are finished, not cut square. */}
          <div className="name-tag-sides name-tag-edge" role="radiogroup" aria-label={t("nameTag.letterEdge")}>
            <span>{t("nameTag.letterEdge")}</span>
            {(["none", "round", "chamfer"] as const).map((kind) => {
              const active = (edgeAllowed ? layers[0]?.edge?.kind ?? "none" : "none") === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={active ? "active" : ""}
                  disabled={disabled || !layers.length || !edgeAllowed}
                  onClick={() => changeLayer(0, { edge: kind === "none" ? undefined : { kind, size: layers[0]?.edge?.size ?? Math.min(0.4, layers[0].height) } })}
                >
                  {t(`nameTag.edge.${kind}`)}
                </button>
              );
            })}
          </div>
          {edgeAllowed ? null : <p className="property-hint">{t("nameTag.letterEdgeTooLong", { max: MAX_EDGED_TEXT_LENGTH })}</p>}
          {edgeAllowed && layers[0]?.edge ? (
            <RangeProperty
              id="letterEdgeSize"
              label={t("nameTag.letterEdgeSize")}
              value={layers[0].edge.size}
              min={MIN_TEXT_EDGE}
              max={Math.max(MIN_TEXT_EDGE, Math.min(MAX_TEXT_EDGE, layers[0].height))}
              step={0.05}
              workspace={workspace}
              disabled={disabled}
              onChange={(size) => changeLayer(0, { edge: { kind: layers[0].edge!.kind, size } })}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          ) : null}
          <ToggleProperty
            label={t("nameTag.keyring")}
            value={Boolean(keyring)}
            disabled={disabled || Boolean(source.textCurved)}
            onChange={(on) => onLayerText(on ? { keyring: { side: "left", diameter: DEFAULT_KEYRING_DIAMETER } } : { keyring: null, keyring2: null })}
          />
          {keyring ? (
            <>
              <RangeProperty id="keyringDiameter" label={t("nameTag.keyringDiameter")} value={keyring.diameter} min={MIN_KEYRING_DIAMETER} max={10} step={0.05} workspace={workspace} disabled={disabled} onChange={(diameter) => { const next = { ...keyring, diameter }; const apart = keyring2 && spreadRings(next, keyring2); onLayerText({ keyring: next, ...(apart && apart.keyring2 !== keyring2 ? { keyring: apart.keyring, keyring2: apart.keyring2 } : {}) }); }} onInteractionActiveChange={onInteractionActiveChange} />
              <div className="name-tag-sides" role="radiogroup" aria-label={t("nameTag.keyringSide")}>
                <span>{t("nameTag.keyringSide")}</span>
                {TEXT_KEYRING_SIDES.map((side) => (
                  <button
                    key={side}
                    type="button"
                    role="radio"
                    aria-checked={!keyring.free && keyring.side === side}
                    className={!keyring.free && keyring.side === side ? "active" : ""}
                    disabled={disabled}
                    onClick={() => {
                      // The side it has already: nothing to change, and a second ring beside it keeps its place (Discussion #2705).
                      if (!keyring.free && keyring.side === side) return;
                      const moved2 = keyring2 && !keyring2.free && keyring2.side === side
                        ? { ...keyring2, side: !keyring.free ? keyring.side : oppositeKeyringSide(side) }
                        : undefined;
                      onLayerText({ keyring: { side, diameter: keyring.diameter }, ...(moved2 ? { keyring2: moved2 } : {}) });
                    }}
                  >
                    {t(`nameTag.side.${side}`)}
                  </button>
                ))}
                <button type="button" role="radio" aria-checked={Boolean(keyring.free)} className={keyring.free ? "active" : ""} title={t("nameTag.side.freeHint")} disabled={disabled} onClick={() => onLayerText({ keyringTab: true })}>
                  {t("nameTag.side.free")}
                </button>
              </div>
              {/* A hole fixed freely (#598) stands where it was put, not on a side. */}
              {!keyring.free ? <KeyringAlongProperty keyring={keyring} limit={alongLimit(keyring)} workspace={workspace} disabled={disabled} onChange={(next) => onLayerText({ keyring: keyring2 ? apartAlong(next, keyring2, alongReach(keyring), keyring.along ?? 0) : next })} onInteractionActiveChange={onInteractionActiveChange} /> : null}
              <ToggleProperty
                label={t("nameTag.keyring2")}
                value={Boolean(keyring2)}
                disabled={disabled}
                onChange={(on) => onLayerText({ keyring2: on ? { side: oppositeKeyringSide(keyring.side), diameter: keyring.diameter } : null })}
              />
              {keyring2 ? (
                <>
                  <RangeProperty id="keyring2Diameter" label={t("nameTag.keyringDiameter")} value={keyring2.diameter} min={MIN_KEYRING_DIAMETER} max={10} step={0.05} workspace={workspace} disabled={disabled} onChange={(diameter) => { const next = { ...keyring2, diameter }; const apart = spreadRings(keyring, next); onLayerText(apart && apart.keyring2 !== next ? { keyring: apart.keyring, keyring2: apart.keyring2 } : { keyring2: next }); }} onInteractionActiveChange={onInteractionActiveChange} />
                  <div className="name-tag-sides" role="radiogroup" aria-label={t("nameTag.keyringSide")}>
                    <span>{t("nameTag.keyringSide")}</span>
                    {TEXT_KEYRING_SIDES.map((side) => {
                      const next: NameTagKeyring = { side, diameter: keyring2.diameter };
                      // Both rings on one side: the first goes to the start of it, the second to the end, when the tabs fit side by side (Discussion #2705).
                      const apart = !keyring.free && keyring.side === side
                        ? spreadRings(keyring, next)
                        : undefined;
                      const taken = !keyring.free && keyring.side === side && !apart && (Boolean(keyring2.free) || keyring2.side !== side);
                      return (
                        <button
                          key={side}
                          type="button"
                          role="radio"
                          aria-checked={!keyring2.free && keyring2.side === side}
                          className={!keyring2.free && keyring2.side === side ? "active" : ""}
                          disabled={disabled || taken}
                          onClick={() => { if (!keyring2.free && keyring2.side === side) return; onLayerText(apart ? { keyring: apart.keyring, keyring2: apart.keyring2 } : { keyring2: next }); }}
                        >
                          {t(`nameTag.side.${side}`)}
                        </button>
                      );
                    })}
                  </div>
                  {!keyring2.free ? <KeyringAlongProperty id="keyring2Along" keyring={keyring2} limit={alongLimit(keyring2)} workspace={workspace} disabled={disabled} onChange={(next) => onLayerText({ keyring2: apartAlong(next, keyring, alongReach(keyring2), keyring2.along ?? 0) })} onInteractionActiveChange={onInteractionActiveChange} /> : null}
                </>
              ) : null}
            </>
          ) : null}
          {/* The finished tag as built, layers and key ring tab included (as on the icon tag card). */}
          <p className="name-tag-finished-size" role="status">
            <span>{t("iconTag.finishedSize")}</span>
            <output>{t("iconTag.finishedSizeValue", { width: shown(size.width), length: shown(size.depth), height: shown(size.height), unit: lengthDisplayUnit(workspace).label })}</output>
          </p>
          <NameListFields disabled={disabled} onTextTags={onTextTags} onInteractionActiveChange={onInteractionActiveChange} />
        </div>
      ) : null}
    </div>
  );
}

/** What the icon tag card changes: the icon's width and the layers; the rest stays as it is. */
export type IconLayerPatch = { width?: number; /** The finished width (Discussion #2059): the widest layer's, without the key ring tab; the icon is worked out from it. */ finishedWidth?: number; layers?: TextLayer[]; keyring?: NameTagKeyring | null; /** "Free" (#598): the hole comes off the tag and a key ring tab of its own is put beside it. */ keyringTab?: boolean; /** Laid in flush (#215), or stacked again (null). */ flush?: TagFlush | null; /** Text on the back (tagBack.ts), or none (null). */ back?: TagBack | null };

/**
 * The icon tag card's wiring: the stack as it stands, the build, the copies on the plate, and
 * the plate's size for "As many as fit". `isTag` is false for a plain sketch body, which gets
 * the way to an icon tag instead of the card.
 */
export type IconTagControls = {
  stack: IconLayerStack;
  isTag: boolean;
  plate: { width: number; depth: number };
  /** How much of the plate one tag takes, seen from above, as it stands. */
  footprint: { width: number; depth: number };
  /** The finished tag's own size, layers and key ring tab included: width, length (depth) and height, in mm. */
  size: { width: number; depth: number; height: number };
  onLayer: (patch: IconLayerPatch) => void;
  onCopies: (count: number) => void;
  /** Puts another SVG's icon on the tag, keeping its layers and width. */
  onReplaceSvg: (file: File) => Promise<void>;
};

/**
 * A swappable label's Text field (Discussion #2509): the text it shows, its own or else its shelf's, whether its letters
 * are left out as too small, whether its bin's plates are built so the field can make it again, and the change.
 */
export type GridfinityLabelTextControls = {
  value: string;
  lettersLeftOut: boolean;
  ready: boolean;
  onChange: (text: string) => void;
};

/** The QR code card's wiring (#553): the settings the code was made with, and making it again with a new text. */
export type QrCodeControls = {
  settings: QrCodeSettings;
  onRegenerate: (text: string) => Promise<void>;
};

/**
 * The QR code card, open and first: the code's text, and "Make again" to build the code anew with
 * it - where it stands, as wide as it is now. The other choices stay as they were made.
 */
function QrCodeCard({ shapeId, controls, disabled }: { shapeId: string; controls: QrCodeControls; disabled: boolean }) {
  const [open, setOpen] = useState(true);
  const [text, setText] = useState(controls.settings.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setText(controls.settings.text), [controls.settings.text]);
  const fits = qrTextFits(text, controls.settings.errorCorrection);
  const capacity = QR_BYTE_CAPACITY[controls.settings.errorCorrection];
  const ready = Boolean(text) && fits && text !== controls.settings.text && !busy && !disabled;
  const regenerate = () => {
    if (!ready) return;
    setBusy(true);
    setError("");
    controls.onRegenerate(text)
      .catch((reason) => setError(reason instanceof Error ? localizedError(reason.message) : String(reason)))
      .finally(() => setBusy(false));
  };
  return (
    <div className={`property-card name-tag-card qr-code-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`qr-code-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("qrCode.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <p className="name-tag-hint">
          {t("qrCode.cardHint")}
          <GuideHelpLink chapter="text" section="qrCode" className="inspector-help-link" />
        </p>
      ) : null}
      {open ? (
        <div className="property-list name-tag-body" id={`qr-code-${shapeId}`}>
          <label className="qr-code-text">
            <span>{t("qrCode.text")}</span>
            <textarea
              rows={3}
              value={text}
              disabled={disabled || busy}
              aria-invalid={!fits}
              data-testid="qr-code-card-text"
              onChange={(event) => setText(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  regenerate();
                }
              }}
            />
            <small className={fits ? "" : "qr-code-warning"}>
              {fits ? t("qrCode.count", { used: qrByteLength(text), max: capacity }) : t("qrCode.tooLong", { used: qrByteLength(text), max: capacity })}
            </small>
          </label>
          <button className="inspector-action-button" type="button" disabled={!ready} onClick={regenerate}>
            <RefreshCw size={17} strokeWidth={2.5} />
            <span>{busy ? t("qrCode.building") : t("qrCode.regenerate")}</span>
          </button>
          {error ? <p className="name-tag-hint icon-tag-card-error" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The SBC board card's wiring (#1098): the board, clearance and reach it was made with, and making it again with others. */
export type SbcBoardControls = {
  settings: SbcBoardSettings;
  onRegenerate: (settings: SbcBoardSettings) => Promise<void>;
};

/**
 * The SBC board card, open and first: which board, how much room the connectors at its edge get and
 * how much further out they reach. Any change makes the board again where it stands.
 */
function SbcBoardCard({ shapeId, controls, workspace, disabled, onInteractionActiveChange }: {
  shapeId: string;
  controls: SbcBoardControls;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const regenerate = (patch: Partial<SbcBoardSettings>) => {
    const next = normalizeSbcBoardSettings({ ...controls.settings, ...patch });
    const same = !next || JSON.stringify(next) === JSON.stringify(normalizeSbcBoardSettings(controls.settings));
    if (busy || disabled || same || !next) return;
    setBusy(true);
    setError("");
    controls.onRegenerate(next)
      .catch((reason) => setError(reason instanceof Error ? localizedError(reason.message) : String(reason)))
      .finally(() => setBusy(false));
  };
  const unit = lengthDisplayUnit(workspace).label;
  return (
    <div className={`property-card name-tag-card sbc-board-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`sbc-board-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("sbcBoard.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <p className="name-tag-hint">
          {t("sbcBoard.cardHint")}
          <GuideHelpLink chapter="threads" section="sbcBoard" className="inspector-help-link" />
        </p>
      ) : null}
      {open ? (
        <div className="property-list name-tag-body" id={`sbc-board-${shapeId}`} data-testid="sbc-board-card">
          <SelectProperty
            type="select"
            label={t("sbcBoard.board")}
            value={controls.settings.board}
            options={SBC_BOARD_ORDER.map((board) => ({ value: board, label: SBC_BOARDS[board].name }))}
            disabled={disabled || busy}
            onChange={(value) => regenerate({ board: value as SbcBoardType })}
          />
          <label className="select-property sbc-board-clearance">
            <span>{t("sbcBoard.clearance")} ({unit})</span>
            <CompactMeasureField
              label={t("sbcBoard.clearance")}
              value={controls.settings.clearance}
              min={0}
              max={MAX_SBC_CLEARANCE}
              workspace={workspace}
              disabled={disabled || busy}
              onChange={(clearance) => regenerate({ clearance })}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          </label>
          <p className="name-tag-hint">{t("sbcBoard.clearanceHint")}</p>
          <label className="select-property sbc-board-reach">
            <span>{t("sbcBoard.reach")} ({unit})</span>
            <CompactMeasureField
              label={t("sbcBoard.reach")}
              value={controls.settings.reach ?? 0}
              min={0}
              max={MAX_SBC_REACH}
              workspace={workspace}
              disabled={disabled || busy}
              onChange={(reach) => regenerate({ reach })}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          </label>
          <p className="name-tag-hint">{t("sbcBoard.reachHint")}</p>
          {sbcBoardHasRibbon(SBC_BOARDS[controls.settings.board]) ? (
            <>
              <label className="check-property sbc-board-ribbon-up">
                <input type="checkbox" checked={controls.settings.ribbonUp === true} disabled={disabled || busy} data-testid="sbc-board-ribbon-up" onChange={(event) => regenerate({ ribbonUp: event.currentTarget.checked })} />
                <span>{t("sbcBoard.ribbonUp")}</span>
              </label>
              <label className="check-property sbc-board-ribbon-side">
                <input type="checkbox" checked={controls.settings.ribbonSide === true} disabled={disabled || busy} data-testid="sbc-board-ribbon-side" onChange={(event) => regenerate({ ribbonSide: event.currentTarget.checked })} />
                <span>{t("sbcBoard.ribbonSide")}</span>
              </label>
            </>
          ) : null}
          {sbcBoardHasGpio(SBC_BOARDS[controls.settings.board]) ? (
            <label className="check-property sbc-board-gpio-up">
              <input type="checkbox" checked={controls.settings.gpioUp === true} disabled={disabled || busy} data-testid="sbc-board-gpio-up" onChange={(event) => regenerate({ gpioUp: event.currentTarget.checked })} />
              <span>{t("sbcBoard.gpioUp")}</span>
            </label>
          ) : null}
          {sbcBoardHasLens(SBC_BOARDS[controls.settings.board]) ? (
            <label className="check-property sbc-board-lens-up">
              <input type="checkbox" checked={controls.settings.lensUp === true} disabled={disabled || busy} data-testid="sbc-board-lens-up" onChange={(event) => regenerate({ lensUp: event.currentTarget.checked })} />
              <span>{t("sbcBoard.lensUp")}</span>
            </label>
          ) : null}
          {(() => {
            const board = SBC_BOARDS[controls.settings.board];
            return (controls.settings.ribbonUp && sbcBoardHasRibbon(board))
              || (controls.settings.gpioUp && sbcBoardHasGpio(board))
              || (controls.settings.lensUp && sbcBoardHasLens(board));
          })() ? (
            <label className="select-property sbc-board-up-reach">
              <span>{t("sbcBoard.upReach")} ({unit})</span>
              <CompactMeasureField
                label={t("sbcBoard.upReach")}
                value={controls.settings.upReach ?? MIN_SBC_UP_REACH}
                min={MIN_SBC_UP_REACH}
                max={MAX_SBC_UP_REACH}
                workspace={workspace}
                disabled={disabled || busy}
                onChange={(upReach) => regenerate({ upReach })}
                onInteractionActiveChange={onInteractionActiveChange}
              />
            </label>
          ) : null}
          {sbcBoardHasButtons(SBC_BOARDS[controls.settings.board]) ? (
            <>
              <label className="select-property sbc-board-button-reach">
                <span>{t("sbcBoard.buttonReach")} ({unit})</span>
                <CompactMeasureField
                  label={t("sbcBoard.buttonReach")}
                  value={controls.settings.buttonReach ?? 0}
                  min={0}
                  max={MAX_SBC_BUTTON_REACH}
                  workspace={workspace}
                  disabled={disabled || busy}
                  onChange={(buttonReach) => regenerate({ buttonReach })}
                  onInteractionActiveChange={onInteractionActiveChange}
                />
              </label>
              <p className="name-tag-hint">{t("sbcBoard.buttonReachHint")}</p>
            </>
          ) : null}
          <p className="name-tag-hint">{busy ? t("sbcBoard.building") : t("sbcBoard.passagesHint")}</p>
          {error ? <p className="name-tag-hint icon-tag-card-error" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The folding handle card's wiring (Discussion #1897): the mount and measures it was made with, and making it again with others. */
/** The pictures the marked words of the energy chain's print hint show in a bubble. */
const ENERGY_CHAIN_TIPS: Record<string, { label: MessageKey; pictures: string[] }> = {
  // Where to paint the support, and the piece sliced with it.
  wall: { label: "energyChain.tip.wall", pictures: ["assets/editor/energy-chain/support-end-piece.webp", "assets/editor/energy-chain/sliced-end-piece.webp"] },
  pin: { label: "energyChain.tip.pin", pictures: ["assets/editor/energy-chain/support-last-link.webp", "assets/editor/energy-chain/sliced-last-link.webp"] },
  settings: { label: "energyChain.tip.settings", pictures: ["assets/editor/energy-chain/support-settings-hu.webp"] },
};

/**
 * A print hint whose {wall}, {pin} and {settings} stand for words drawn in another colour, underlined with dots: pointed
 * at, or tapped, they show their picture in a bubble. A language whose text leaves one out shows no picture for it.
 */
function openTipFor(word: HTMLElement, pictures: number) {
  // Room above and below the hint inside the panel and viewport, against the bubble's height (shown by now on hover, focus or tap; guessed while its pictures load).
  word.removeAttribute("data-below");
  // The top and bottom of the nearest boxes that scroll (the panel) clip the bubble, not just the window's.
  let clipTop = 0;
  let clipBottom = window.innerHeight || Number.POSITIVE_INFINITY;
  for (let box = word.parentElement; box; box = box.parentElement) {
    const overflow = getComputedStyle(box).overflowY;
    if (overflow !== "visible") {
      const rect = box.getBoundingClientRect();
      clipTop = Math.max(clipTop, rect.top);
      clipBottom = Math.min(clipBottom, rect.bottom);
    }
  }
  // The bubble stands on the hint's paragraph, not on the word.
  const anchor = (word.closest(".energy-chain-print-hint") ?? word).getBoundingClientRect();
  const roomAbove = anchor.top - clipTop;
  const roomBelow = clipBottom - anchor.bottom;
  const shown = word.querySelector(".energy-chain-tip-bubble")?.getBoundingClientRect().height ?? 0;
  const height = shown > 40 ? shown : 190 * pictures + 40;
  // Flip below only when above does not fit AND below actually has more room.
  word.toggleAttribute("data-below", roomAbove < height + 12 && roomBelow > roomAbove);
}

function EnergyChainTipText({ text }: { text: string }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rootRef = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    if (!openKey) return;
    const onPointerDown = (event: PointerEvent) => {
      const insideTip = event.target instanceof Element ? event.target.closest(".energy-chain-tip") : null;
      if (insideTip && rootRef.current?.contains(insideTip)) return;
      setOpenKey(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.keyCode === 229 || event.defaultPrevented || escapeWasHandled(event) || editorKeysHeld()) return;
      event.preventDefault();
      markEscapeHandled(event);
      setOpenKey(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openKey]);
  const parts = text.split(/\{(wall|pin|settings)\}/);
  return (
    <span ref={rootRef}>
      {parts.map((part, index) => {
        if (index % 2 === 0) return part;
        const tip = ENERGY_CHAIN_TIPS[part];
        // The settings picture shows Bambu Studio in Hungarian: other languages get the plain word.
        if (part === "settings" && getLanguage() !== "hu") return <span key={index}>{t(tip.label)}</span>;
        return (
          <span
            key={index}
            className="energy-chain-tip"
            tabIndex={0}
            data-open={openKey === part ? "" : undefined}
            // The bubble opens above the text, or below it where there is no room above and more room below.
            onMouseEnter={(event) => openTipFor(event.currentTarget, tip.pictures.length)}
            onFocus={(event) => openTipFor(event.currentTarget, tip.pictures.length)}
            onPointerDown={(event) => {
              if (event.pointerType === "mouse") return;
              event.preventDefault();
              const next = openKey === part ? null : part;
              if (next) openTipFor(event.currentTarget, tip.pictures.length);
              setOpenKey(next);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              markEscapeHandled(event.nativeEvent);
              setOpenKey(null);
              event.currentTarget.blur();
            }}
          >
            {t(tip.label)}
            <span className={`energy-chain-tip-bubble energy-chain-tip-${part}`} role="tooltip">
              {tip.pictures.map((picture) => (
                <img
                  key={picture}
                  src={picture}
                  alt={t(tip.label)}
                  onLoad={(event) => {
                    const word = event.currentTarget.closest<HTMLElement>(".energy-chain-tip");
                    if (word) openTipFor(word, tip.pictures.length);
                  }}
                />
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

export type EnergyChainControls = {
  settings: EnergyChainSettings;
  /** The chain's box on the plate and the build plate's, in mm: a chain bigger than the plate says so. */
  footprint: { width: number; depth: number };
  plate: { width: number; depth: number };
  onRegenerate: (settings: EnergyChainSettings) => Promise<void>;
};

/**
 * The energy chain card: the size, the length (a slider that adds or takes away one link at a time, and a field for
 * the length in mm, made of whole links), what that makes (links and length), the light chain with windows, the end
 * pieces, and how to print it. Any change makes the chain again where it lies; a change made while one is being made
 * waits for it and goes next, so the last value of a slider is never lost while the card stays open (a change still waiting when the chain is deselected is dropped, since the rebuild works on the selected chain).
 */
function EnergyChainCard({ shapeId, controls, workspace, disabled, onInteractionActiveChange }: {
  shapeId: string;
  controls: EnergyChainControls;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const pending = useRef<EnergyChainSettings | null>(null);
  // What is being built now: the next change builds on it, not on what the shape still carries.
  const inFlight = useRef<EnergyChainSettings | null>(null);
  const latest = useRef(controls.settings);
  latest.current = controls.settings;
  const onRegenerateRef = useRef(controls.onRegenerate);
  onRegenerateRef.current = controls.onRegenerate;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current = null;
    };
  }, []);
  const run = (next: EnergyChainSettings) => {
    inFlight.current = next;
    setBusy(true);
    setError("");
    onRegenerateRef.current(next)
      .catch((reason) => {
        if (mounted.current) setError(reason instanceof Error ? localizedError(reason.message) : String(reason));
      })
      .finally(() => {
        if (!mounted.current) {
          inFlight.current = null;
          pending.current = null;
          return;
        }
        const queued = pending.current;
        pending.current = null;
        if (queued) return run(queued);
        inFlight.current = null;
        setBusy(false);
      });
  };
  const regenerate = (patch: Partial<EnergyChainSettings>) => {
    const base = pending.current ?? inFlight.current ?? latest.current;
    const next = normalizeEnergyChain({ ...base, ...patch });
    if (disabled || !next || JSON.stringify(next) === JSON.stringify(normalizeEnergyChain(base))) return;
    if (inFlight.current) {
      pending.current = next;
      return;
    }
    run(next);
  };
  const settings = pending.current ?? inFlight.current ?? controls.settings;
  const spec = energyChainSpec(settings);
  const length = energyChainLength(spec, settings.links, settings.ends);
  const minLength = energyChainLength(spec, MIN_CHAIN_LINKS, settings.ends);
  const maxLength = energyChainLength(spec, maxChainLinks(settings.size, settings.ends), settings.ends);
  const tooBig = controls.footprint.width > controls.plate.width + 0.5 || controls.footprint.depth > controls.plate.depth + 0.5;
  // Lengths as the person's language and unit write them (a decimal comma in Hungarian).
  const mm = (value: number) => formatLengthWithUnit(Number(value.toFixed(2)), workspace);
  return (
    <div className={`property-card name-tag-card energy-chain-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`energy-chain-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("energyChain.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? <p className="name-tag-hint">{t("energyChain.cardHint")}</p> : null}
      {open ? <p className="name-tag-hint energy-chain-material">{t("energyChain.material")}</p> : null}
      {open ? (
        <div className="property-list name-tag-body" id={`energy-chain-${shapeId}`} data-testid="energy-chain-card">
          <SelectProperty
            type="select"
            label={t("energyChain.size")}
            value={settings.size}
            options={ENERGY_CHAIN_SIZES.map((size) => ({ value: size, label: size.replace("x", " × ") }))}
            disabled={disabled}
            onChange={(value) => {
              // The length stays as near as whole links of the other size allow.
              const size = value as EnergyChainSize;
              regenerate({ size, links: linksForLength(size, settings.ends, length) });
            }}
          />
          <RangeProperty
            id="energyChainLength"
            label={t("energyChain.length")}
            value={length}
            min={minLength}
            max={maxLength}
            step={spec.P}
            workspace={workspace}
            disabled={disabled}
            onChange={(value) => regenerate({ links: linksForLength(settings.size, settings.ends, value) })}
            onInteractionActiveChange={onInteractionActiveChange}
          />
          <p className="name-tag-hint" data-testid="energy-chain-summary">
            {t(settings.ends ? "energyChain.countWithEnds" : "energyChain.countWithoutEnds", { links: settings.links, length: mm(length) })}
          </p>
          <RangeProperty
            id="energyChainPinPlay"
            label={t("energyChain.pinPlay")}
            value={settings.pinPlay * spec.fp}
            min={MIN_CHAIN_PIN_PLAY * spec.fp}
            max={MAX_CHAIN_PIN_PLAY * spec.fp}
            step={0.05 * spec.fp}
            workspace={workspace}
            disabled={disabled}
            onChange={(value) => regenerate({ pinPlay: value / spec.fp })}
            onInteractionActiveChange={onInteractionActiveChange}
          />
          <p className="name-tag-hint">{t("energyChain.pinPlayHint", { pin: mm(spec.pinD), hole: mm(spec.pinD + 2 * spec.pinPlay) })}</p>
          <ToggleProperty label={t("energyChain.windows")} value={settings.windows} disabled={disabled} onChange={(windows) => regenerate({ windows })} />
          <ToggleProperty label={t("energyChain.ends")} value={settings.ends} disabled={disabled} onChange={(ends) => regenerate({ ends, links: linksForLength(settings.size, ends, length) })} />
          <p className="name-tag-hint">{t("energyChain.printHint")}</p>
          <p className="name-tag-hint energy-chain-print-hint"><EnergyChainTipText text={t(settings.ends ? "energyChain.endsPrintHint" : "energyChain.noEndsPrintHint")} /></p>
          {busy ? <p className="name-tag-hint">{t("energyChain.building")}</p> : null}
          {tooBig && !busy ? (
            <p className="name-tag-hint icon-tag-card-error" role="alert">
              {t("energyChain.tooBig", {
                width: formatLengthShort(controls.footprint.width, workspace),
                depth: formatLengthShort(controls.footprint.depth, workspace),
                plateWidth: formatLengthShort(controls.plate.width, workspace),
                plateDepth: formatLengthShort(controls.plate.depth, workspace),
                unit: lengthDisplayUnit(workspace).label,
              })}
            </p>
          ) : null}
          {error ? <p className="name-tag-hint icon-tag-card-error" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The tool insert card's wiring (Discussion #2427): what the insert was made with, and opening its window again. */
export type ToolInsertControls = {
  settings: ToolInsertSettings;
  pockets: number;
  onEdit: () => void;
};

/**
 * The tool insert card, open and first: what the insert was made with, and "Change settings" to open the tool insert
 * window again with them, to change the insert and make it anew where it stands.
 */
function ToolInsertCard({ shapeId, controls, workspace, disabled }: { shapeId: string; controls: ToolInsertControls; workspace: WorkplaneWorkspaceSettings; disabled: boolean }) {
  const [open, setOpen] = useState(true);
  const { settings } = controls;
  const summary = t(settings.base === "gridfinity" ? (settings.magnets ? "toolInsert.cardSummaryGridfinityMagnets" : "toolInsert.cardSummaryGridfinity") : "toolInsert.cardSummaryBox", {
    pockets: controls.pockets,
    depth: formatInspectorLength(settings.pocketDepth, workspace, 2),
  });
  return (
    <div className={`property-card name-tag-card tool-insert-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`tool-insert-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("toolInsert.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <p className="name-tag-hint">
          {t("toolInsert.cardHint")}
          <GuideHelpLink chapter="threads" section="toolInsert" className="inspector-help-link" />
        </p>
      ) : null}
      {open ? (
        <div className="property-list name-tag-body" id={`tool-insert-${shapeId}`}>
          <p className="name-tag-hint" data-testid="tool-insert-card-summary">{summary}</p>
          <button className="inspector-action-button" type="button" disabled={disabled} data-testid="tool-insert-card-edit" onClick={controls.onEdit}>
            <SlidersHorizontal size={17} strokeWidth={2.5} />
            <span>{t("toolInsert.edit")}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

export type FrenchCleatControls = {
  settings: FrenchCleatSettings;
  onRegenerate: (settings: FrenchCleatSettings) => Promise<void>;
};

/**
 * The French cleat card (Discussion #1625), open and first: which rails, their measures, the slope, the play and the
 * screws. Any change makes the cleat again where it lies.
 */
function FrenchCleatCard({ shapeId, controls, workspace, disabled, onInteractionActiveChange }: {
  shapeId: string;
  controls: FrenchCleatControls;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const settings = controls.settings;
  const regenerate = (patch: Partial<FrenchCleatSettings>) => {
    const next = normalizeFrenchCleatSettings({ ...settings, ...patch });
    if (busy || disabled || !next || JSON.stringify(next) === JSON.stringify(settings)) return;
    setBusy(true);
    setError("");
    controls.onRegenerate(next)
      .catch((reason) => setError(reason instanceof Error ? localizedError(reason.message) : String(reason)))
      .finally(() => setBusy(false));
  };
  const unit = lengthDisplayUnit(workspace).label;
  const limits = {
    ...FRENCH_CLEAT_LIMITS,
    railHeight: { ...FRENCH_CLEAT_LIMITS.railHeight, min: frenchCleatMinHeight(settings.thickness, settings.angle, settings.play) },
    screwHead: { ...FRENCH_CLEAT_LIMITS.screwHead, max: frenchCleatMaxHead(settings) },
  };
  const field = (key: Exclude<keyof typeof FRENCH_CLEAT_LIMITS, "angle" | "screws">, label: MessageKey) => (
    <label className={`select-property french-cleat-${key}`}>
      <span>{t(label)} ({unit})</span>
      <CompactMeasureField
        label={t(label)}
        value={settings[key]}
        min={limits[key].min}
        max={limits[key].max}
        workspace={workspace}
        disabled={disabled || busy}
        onChange={(value) => regenerate({ [key]: value })}
        onInteractionActiveChange={onInteractionActiveChange}
      />
    </label>
  );
  const size = frenchCleatSize(settings);
  const unitSuffix = ` ${unit}`;
  const lengthNum = (value: number) => {
    const text = formatLengthWithUnit(value, workspace);
    return text.endsWith(unitSuffix) ? text.slice(0, -unitSuffix.length) : text;
  };
  return (
    <div className={`property-card name-tag-card french-cleat-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`french-cleat-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("shape.frenchCleat")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? <p className="name-tag-hint">{t("frenchCleat.cardHint")}</p> : null}
      {open ? (
        <div className="property-list name-tag-body" id={`french-cleat-${shapeId}`} data-testid="french-cleat-card">
          <SelectProperty
            type="select"
            label={t("frenchCleat.part")}
            value={settings.part}
            options={FRENCH_CLEAT_PARTS.map((part) => ({ value: part, label: t(`frenchCleat.part.${part}`) }))}
            disabled={disabled || busy}
            onChange={(value) => regenerate({ part: value as FrenchCleatSettings["part"] })}
          />
          <p className="name-tag-hint">{t(`frenchCleat.partHint.${settings.part}`)} {t("frenchCleat.size", { width: lengthNum(size.width), depth: lengthNum(size.depth), height: formatLengthWithUnit(size.height, workspace) })}</p>
          {field("length", "frenchCleat.length")}
          {field("railHeight", "frenchCleat.railHeight")}
          {field("thickness", "frenchCleat.thickness")}
          <RangeProperty id="frenchCleatAngle" label={t("frenchCleat.angle")} value={settings.angle} min={limits.angle.min} max={limits.angle.max} step={1} workspace={workspace} disabled={disabled || busy} onChange={(angle) => regenerate({ angle })} onInteractionActiveChange={onInteractionActiveChange} />
          {field("play", "frenchCleat.play")}
          <p className="name-tag-hint">{t("frenchCleat.playHint")}</p>
          <SelectProperty
            type="select"
            label={t("frenchCleat.screws")}
            value={String(settings.screws)}
            options={Array.from({ length: frenchCleatMaxScrews(settings.length, settings.screwHead) + 1 }, (_, count) => ({ value: String(count), label: String(count) }))}
            disabled={disabled || busy}
            onChange={(value) => regenerate({ screws: Number(value) })}
          />
          {settings.screws > 0 ? field("screwShaft", "frenchCleat.screwShaft") : null}
          {settings.screws > 0 ? field("screwHead", "frenchCleat.screwHead") : null}
          {busy ? <p className="name-tag-hint">{t("frenchCleat.building")}</p> : null}
          {error ? <p className="name-tag-hint icon-tag-card-error" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export type FoldingHandleControls = {
  settings: FoldingHandleSettings;
  onRegenerate: (settings: FoldingHandleSettings) => Promise<void>;
};

/**
 * The folding handle card, open and first: on the face or in its own tray, the room for the hand, the reach, the bar,
 * arms and pins, and the play the handle turns with. Any change makes the handle again round the pins' axis.
 */
function FoldingHandleCard({ shapeId, controls, workspace, disabled, onInteractionActiveChange }: {
  shapeId: string;
  controls: FoldingHandleControls;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const settings = controls.settings;
  const regenerate = (patch: Partial<FoldingHandleSettings>) => {
    const next = normalizeFoldingHandleSettings({ ...settings, ...patch });
    const same = !next || JSON.stringify(next) === JSON.stringify(normalizeFoldingHandleSettings(settings));
    if (busy || disabled || same || !next) return;
    setBusy(true);
    setError("");
    controls.onRegenerate(next)
      .catch((reason) => setError(reason instanceof Error ? localizedError(reason.message) : String(reason)))
      .finally(() => setBusy(false));
  };
  const unit = lengthDisplayUnit(workspace).label;
  const limits = {
    ...FOLDING_HANDLE_LIMITS,
    reach: { ...FOLDING_HANDLE_LIMITS.reach, min: foldingHandleMinReach(settings.thickness, settings.grip) },
    pin: { ...FOLDING_HANDLE_LIMITS.pin, max: foldingHandleMaxPin(settings.thickness, settings.play) },
  };
  const field = (key: keyof typeof FOLDING_HANDLE_LIMITS, label: MessageKey) => (
    <label className={`select-property folding-handle-${key}`}>
      <span>{t(label)} ({unit})</span>
      <CompactMeasureField
        label={t(label)}
        value={settings[key]}
        min={limits[key].min}
        max={limits[key].max}
        workspace={workspace}
        disabled={disabled || busy}
        onChange={(value) => regenerate({ [key]: value })}
        onInteractionActiveChange={onInteractionActiveChange}
      />
    </label>
  );
  const size = foldingHandleSize(settings);
  const lengthWithUnit = (value: number) => formatLengthWithUnit(value, workspace);
  const unitSuffix = ` ${lengthDisplayUnit(workspace).label}`;
  const lengthNum = (value: number) => {
    const text = lengthWithUnit(value);
    return text.endsWith(unitSuffix) ? text.slice(0, -unitSuffix.length) : text;
  };
  return (
    <div className={`property-card name-tag-card folding-handle-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`folding-handle-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("foldingHandle.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? <p className="name-tag-hint">{t("foldingHandle.cardHint")}</p> : null}
      {open ? (
        <div className="property-list name-tag-body" id={`folding-handle-${shapeId}`} data-testid="folding-handle-card">
          <SelectProperty
            type="select"
            label={t("foldingHandle.mount")}
            value={settings.mount}
            options={FOLDING_HANDLE_MOUNTS.map((mount) => ({ value: mount, label: t(mount === "external" ? "foldingHandle.mount.external" : "foldingHandle.mount.recessed") }))}
            disabled={disabled || busy}
            onChange={(value) => regenerate({ mount: value as FoldingHandleSettings["mount"] })}
          />
          <p className="name-tag-hint">{t(settings.mount === "external" ? "foldingHandle.mountHint.external" : "foldingHandle.mountHint.recessed", { width: lengthNum(size.width), depth: lengthNum(size.depth), height: lengthWithUnit(size.height) })}</p>
          {field("span", "foldingHandle.span")}
          {field("reach", "foldingHandle.reach")}
          {field("grip", "foldingHandle.grip")}
          {field("armWidth", "foldingHandle.armWidth")}
          {field("thickness", "foldingHandle.thickness")}
          {field("pin", "foldingHandle.pin")}
          {field("play", "foldingHandle.play")}
          <p className="name-tag-hint">{busy ? t("foldingHandle.building") : t("foldingHandle.playHint")}</p>
          {error ? <p className="name-tag-hint icon-tag-card-error" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The fan card's wiring (Discussion #1962): the fan, clearance and reaches it was made with, and making it again with others. */
export type FanControls = {
  settings: FanSettings;
  onRegenerate: (settings: FanSettings) => Promise<void>;
};

/**
 * The fan card, open and first: which fan, how much room it gets and how far its inlet, its outlet
 * and its screw holes reach out, to cut through a wall. Any change makes the fan again where it stands.
 */
function FanCard({ shapeId, controls, workspace, disabled, onInteractionActiveChange }: {
  shapeId: string;
  controls: FanControls;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const regenerate = (patch: Partial<FanSettings>) => {
    const next = normalizeFanSettings({ ...controls.settings, ...patch });
    const same = !next || JSON.stringify(next) === JSON.stringify(normalizeFanSettings(controls.settings));
    if (busy || disabled || same || !next) return;
    setBusy(true);
    setError("");
    controls.onRegenerate(next)
      .catch((reason) => setError(reason instanceof Error ? localizedError(reason.message) : String(reason)))
      .finally(() => setBusy(false));
  };
  const unit = lengthDisplayUnit(workspace).label;
  const reachField = (key: "inletReach" | "outletReach" | "screwReach", label: MessageKey) => (
    <label className={`select-property fan-${key}`}>
      <span>{t(label)} ({unit})</span>
      <CompactMeasureField
        label={t(label)}
        value={controls.settings[key] ?? 0}
        min={0}
        max={MAX_FAN_REACH}
        workspace={workspace}
        disabled={disabled || busy}
        onChange={(value) => regenerate({ [key]: value })}
        onInteractionActiveChange={onInteractionActiveChange}
      />
    </label>
  );
  return (
    <div className={`property-card name-tag-card fan-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`fan-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("fan.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? <p className="name-tag-hint">{t("fan.cardHint")}</p> : null}
      {open ? (
        <div className="property-list name-tag-body" id={`fan-${shapeId}`} data-testid="fan-card">
          <SelectProperty
            type="select"
            label={t("fan.fan")}
            value={controls.settings.fan}
            options={FAN_ORDER.map((fan) => ({ value: fan, label: t(FAN_LABEL_KEYS[fan]) }))}
            disabled={disabled || busy}
            onChange={(value) => regenerate({ fan: value as FanType })}
          />
          <label className="select-property fan-clearance">
            <span>{t("fan.clearance")} ({unit})</span>
            <CompactMeasureField
              label={t("fan.clearance")}
              value={controls.settings.clearance}
              min={0}
              max={MAX_FAN_CLEARANCE}
              workspace={workspace}
              disabled={disabled || busy}
              onChange={(clearance) => regenerate({ clearance })}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          </label>
          <p className="name-tag-hint">{t("fan.clearanceHint")}</p>
          {reachField("inletReach", "fan.inletReach")}
          {reachField("outletReach", "fan.outletReach")}
          {reachField("screwReach", "fan.screwReach")}
          <p className="name-tag-hint">{busy ? t("fan.building") : t(FANS[controls.settings.fan].kind === "axial" ? "fan.reachHintAxial" : "fan.reachHintBlower")}</p>
          {error ? <p className="name-tag-hint icon-tag-card-error" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Where calibrating a reference image stands (#680): waiting for the first or second click, or for the real distance. */
export type ReferenceImageCalibration = { step: "first" | "second" } | { step: "distance"; measured: number };

export type ReferenceImageControls = {
  /** How see-through the picture is, in per cent: 0 solid, 90 barely there. */
  seeThrough: number;
  onSeeThrough: (percent: number) => void;
  calibration: ReferenceImageCalibration | null;
  onCalibrate: () => void;
  onCalibrateDistance: (distance: number) => void;
  onCancelCalibration: () => void;
};

/**
 * The reference image card (#680), open and first: how see-through the picture is, and calibrating it
 * as in the sketch - two clicks on the picture and the real distance between them. Lock in the header
 * keeps it put and lets clicks through to the plate.
 */
function ReferenceImageCard({ shapeId, controls, workspace, locked, onInteractionActiveChange }: {
  shapeId: string;
  controls: ReferenceImageControls;
  workspace: WorkplaneWorkspaceSettings;
  locked: boolean;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const { calibration } = controls;
  const [distance, setDistance] = useState("");
  const measured = calibration?.step === "distance" ? calibration.measured : null;
  useEffect(() => {
    // The distance is typed and shown in the workspace unit, as in the sketch (#2739).
    if (measured !== null) setDistance(String(Math.round(millimetersToDisplay(measured, workspace) * 1000) / 1000));
  }, [measured, workspace.units, workspace.scale]);
  const parsed = displayToMillimeters(parseLengthInput(distance, workspace), workspace);
  const ready = Number.isFinite(parsed) && parsed > 0;
  const apply = () => {
    if (ready) controls.onCalibrateDistance(parsed);
  };
  return (
    <div className={`property-card name-tag-card reference-image-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`reference-image-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("referenceImage.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <p className="name-tag-hint">
          {t(locked ? "referenceImage.lockedHint" : "referenceImage.cardHint")}
          <GuideHelpLink chapter="measuring" section="referenceImage" className="inspector-help-link" />
        </p>
      ) : null}
      {open ? (
        <div className="property-list name-tag-body" id={`reference-image-${shapeId}`}>
          <RangeProperty
            id="imageSeeThrough"
            label={t("referenceImage.seeThrough")}
            value={controls.seeThrough}
            min={0}
            max={90}
            step={1}
            workspace={workspace}
            disabled={locked}
            onChange={(value) => controls.onSeeThrough(Math.round(Math.min(90, Math.max(0, value))))}
            onInteractionActiveChange={onInteractionActiveChange}
          />
          {!calibration ? (
            <button className="inspector-action-button" type="button" disabled={locked} onClick={controls.onCalibrate}>
              <Ruler size={17} strokeWidth={2.5} />
              <span>{t("referenceImage.calibrate")}</span>
            </button>
          ) : calibration.step !== "distance" ? (
            <>
              <p className="name-tag-hint" role="status">{t(calibration.step === "first" ? "referenceImage.clickFirst" : "referenceImage.clickSecond")}</p>
              <button className="inspector-action-button" type="button" onClick={controls.onCancelCalibration}>
                <span>{t("common.cancel")}</span>
              </button>
            </>
          ) : (
            <>
              <p className="name-tag-hint" role="status">{t("referenceImage.measured", { length: formatLengthWithUnit(calibration.measured, workspace) })}</p>
              <label className="reference-image-distance">
                <span>{t("referenceImage.distance", { unit: lengthDisplayUnit(workspace).label })}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={distance}
                  autoFocus
                  aria-invalid={!ready}
                  data-testid="reference-image-distance"
                  onChange={(event) => setDistance(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      apply();
                    } else if (event.key === "Escape") {
                      event.preventDefault();
                      controls.onCancelCalibration();
                    }
                  }}
                />
              </label>
              <div className="reference-image-actions">
                <button className="inspector-action-button" type="button" disabled={!ready} onClick={apply}>
                  <Ruler size={17} strokeWidth={2.5} />
                  <span>{t("referenceImage.apply")}</span>
                </button>
                <button className="inspector-action-button" type="button" onClick={controls.onCancelCalibration}>
                  <span>{t("common.cancel")}</span>
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** A sketch body's way to an icon tag, first in its settings: one click splits it into the start layers. */
function MakeIconLayersButton({ disabled, onLayer }: { disabled: boolean; onLayer: (patch: IconLayerPatch) => void }) {
  return (
    <div className="name-tag-start">
      <button className="inspector-action-button name-tag-start-button" type="button" disabled={disabled} onClick={() => onLayer({ layers: [...ICON_TAG_LAYERS] })}>
        <Layers size={17} strokeWidth={2.5} />
        <span>{t("nameTag.makeLayers")}</span>
      </button>
      <p className="name-tag-hint">
        {t("iconTag.makeLayersHint")}
        <GuideHelpLink chapter="text" section="iconTag" className="inspector-help-link" />
      </p>
    </div>
  );
}

/**
 * The icon tag card, open and first: the icon's width, the layers as the name tag has them, and
 * how many tags of it - typed in, or as many as fit on the plate - laid out on the plate's middle.
 */
/** The key ring "Along" slider's reach: floored to its 0.1 mm step so 0 stays reachable on the slider. */
function keyringAlongReach(limit: number) {
  return Math.max(0, Math.floor(limit * 10) / 10);
}

/**
 * Where along its side the key ring tab sits (#671), in mm off the middle: up on the left and
 * right, to the right on top. The slider stays within the side, so the tab never leaves it.
 */
function KeyringAlongProperty({ id = "keyringAlong", keyring, limit, workspace, disabled, onChange, onInteractionActiveChange }: {
  id?: string;
  keyring: NameTagKeyring;
  limit: number;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (keyring: NameTagKeyring) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const reach = keyringAlongReach(limit);
  const value = Math.min(reach, Math.max(-reach, keyring.along ?? 0));
  const change = (along: number) => {
    const { along: _along, ...rest } = keyring;
    const shift = Math.round(Math.min(reach, Math.max(-reach, along)) * 1000) / 1000;
    onChange(shift ? { ...rest, along: shift } : rest);
  };
  return (
    <RangeProperty
      id={id}
      label={t("nameTag.keyringAlong")}
      hint={t(keyring.side === "top" ? "nameTag.keyringAlongHintTop" : "nameTag.keyringAlongHint")}
      value={value}
      min={-reach}
      max={reach}
      step={0.1}
      workspace={workspace}
      disabled={disabled || reach <= 0}
      onChange={change}
      onReset={value !== 0 ? () => change(0) : undefined}
      onInteractionActiveChange={onInteractionActiveChange}
    />
  );
}

function IconTagCard({ shapeId, controls, layerSteps, workspace, disabled, onInteractionActiveChange }: {
  shapeId: string;
  controls: IconTagControls;
  /** A layer has a step of its own (texture, edges, paint), which building the layers anew takes off (Discussion #1692). */
  layerSteps: boolean;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const [count, setCount] = useState(1);
  const [fitNote, setFitNote] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [replaceError, setReplaceError] = useState("");
  const tagSide = useTagSide();
  const fileRef = useRef<HTMLInputElement>(null);
  const { stack, plate, onCopies, onReplaceSvg } = controls;
  const steps = useLayerStepsGuard(layerSteps);
  // Every change goes through the question; new colours only keep the layers' own changes and do not ask.
  const onLayer = (patch: IconLayerPatch) => steps.guard(
    () => controls.onLayer(patch),
    Boolean(patch.layers) && Object.keys(patch).every((key) => key === "layers") && layersOnlyRecolored(stack.layers, patch.layers!),
  );
  disabled = disabled || steps.held;
  const replace = (file: File) => steps.guard(() => replaceNow(file));
  const replaceNow = (file: File) => {
    setReplacing(true);
    setReplaceError("");
    onReplaceSvg(file)
      .catch((reason) => setReplaceError(reason instanceof Error ? localizedError(reason.message) : String(reason)))
      .finally(() => setReplacing(false));
  };
  const properties: ShapePropertyConfig[] = [
    // The finished width (Discussion #2059): the bottom layer's, without the key ring tab; the icon and the layers above give way to it.
    { id: "iconWidth", label: t("iconTag.iconWidth"), value: iconTagFinishedWidth(stack), min: MIN_ICON_TAG_WIDTH + 2 * iconLayersReach(stack.layers), max: MAX_ICON_TAG_WIDTH + 2 * iconLayersReach(stack.layers), step: 0.5, hint: t("iconTag.iconWidthHint"), onChange: (finishedWidth) => onLayer({ finishedWidth }) },
    { id: "iconTagCount", label: t("iconTag.count"), value: count, min: 1, max: MAX_ICON_TAGS, step: 1, hint: t("iconTag.countHint"), onChange: (value) => { setFitNote(false); setCount(normalizeIconTagCount(value)); } },
  ];
  const shown = (value: number) => formatPropertyNumber(millimetersToDisplay(value, workspace), workspace.accuracy, 0.1);
  const fill = () => {
    const fits = iconTagFitCount(controls.footprint, plate);
    setFitNote(fits === 0);
    setCount(normalizeIconTagCount(Math.max(1, fits)));
  };
  return (
    <div className={`property-card name-tag-card icon-tag-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`icon-tag-${shapeId}`} onClick={() => setOpen((current) => !current)}>
        <span>{t("iconTag.title")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <p className="name-tag-hint">
          {t("iconTag.cardHint")}
          <GuideHelpLink chapter="text" section="iconTag" className="inspector-help-link" />
        </p>
      ) : null}
      {open && layerSteps ? <p className="name-tag-hint name-tag-steps-note" role="note">{t("nameTag.layerStepsNote")}</p> : null}
      {steps.dialog}
      {open ? (
        <div key={steps.resetKey} className="property-list text-layers-body name-tag-body" id={`icon-tag-${shapeId}`}>
          <input
            ref={fileRef}
            type="file"
            accept={`.svg,image/svg+xml,${PICTURE_FILE_ACCEPT}`}
            hidden
            data-testid="icon-tag-replace-file"
            onChange={(event) => {
              const chosen = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (chosen) replace(chosen);
            }}
          />
          {controls.isTag ? <TagSideSwitch side={tagSide.side} hasBack={Boolean(stack.back)} onChange={tagSide.choose} /> : null}
          {tagSide.side === "back" && controls.isTag ? (
            <TagBackFields back={stack.back} layers={stack.layers} flush={stack.flush} workspace={workspace} disabled={disabled} onChange={(back) => onLayer({ back })} onInteractionActiveChange={onInteractionActiveChange} />
          ) : (
            <>
              <button className="inspector-action-button" type="button" disabled={disabled || replacing} onClick={() => fileRef.current?.click()}>
                <FolderOpen size={17} strokeWidth={2.5} />
                <span>{replacing ? t("iconTag.building") : t("iconTag.replace")}</span>
              </button>
              {replaceError ? <p className="name-tag-hint icon-tag-card-error" role="alert">{replaceError}</p> : null}
              <ShapePropertyRows properties={properties.slice(0, 1)} workspace={workspace} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} />
            </>
          )}
          <LayerRows layers={stack.layers} firstLabel={t("iconTag.icon")} inlayDepth={stack.flush && stack.layers.length > 1 ? flushDepthFor(stack.flush.depth, stack.layers[stack.layers.length - 1].height) : undefined} workspace={workspace} disabled={disabled} onChange={(layers) => onLayer({ layers })} onInteractionActiveChange={onInteractionActiveChange} />
          <TagFlushRows flush={stack.flush} layers={stack.layers} workspace={workspace} disabled={disabled} onChange={(flush) => onLayer({ flush })} onInteractionActiveChange={onInteractionActiveChange} />
          {/* The key ring hole as on the name tag (#391): its size and its side; the ear is on the bottom layer. */}
          <ToggleProperty
            label={t("nameTag.keyring")}
            value={Boolean(stack.keyring)}
            disabled={disabled}
            onChange={(on) => onLayer({ keyring: on ? { side: "left", diameter: DEFAULT_KEYRING_DIAMETER } : null })}
          />
          {stack.keyring ? (
            <>
              <RangeProperty id="keyringDiameter" label={t("nameTag.keyringDiameter")} value={stack.keyring.diameter} min={MIN_KEYRING_DIAMETER} max={10} step={0.05} workspace={workspace} disabled={disabled} onChange={(diameter) => onLayer({ keyring: { ...stack.keyring!, diameter } })} onInteractionActiveChange={onInteractionActiveChange} />
              <div className="name-tag-sides" role="radiogroup" aria-label={t("nameTag.keyringSide")}>
                <span>{t("nameTag.keyringSide")}</span>
                {TEXT_KEYRING_SIDES.map((side) => (
                  <button key={side} type="button" role="radio" aria-checked={!stack.keyring!.free && stack.keyring!.side === side} className={!stack.keyring!.free && stack.keyring!.side === side ? "active" : ""} disabled={disabled} onClick={() => onLayer({ keyring: { side, diameter: stack.keyring!.diameter } })}>
                    {t(`nameTag.side.${side}`)}
                  </button>
                ))}
                <button type="button" role="radio" aria-checked={Boolean(stack.keyring!.free)} className={stack.keyring!.free ? "active" : ""} title={t("nameTag.side.freeHint")} disabled={disabled} onClick={() => onLayer({ keyringTab: true })}>
                  {t("nameTag.side.free")}
                </button>
              </div>
              {!stack.keyring.free ? <KeyringAlongProperty
                keyring={stack.keyring}
                limit={iconKeyringAlongLimit(stack.source, stack.keyring.side, stack.keyring.diameter, stack.layers[stack.layers.length - 1]?.grow ?? 0, stack.width)}
                workspace={workspace}
                disabled={disabled}
                onChange={(next) => onLayer({ keyring: next })}
                onInteractionActiveChange={onInteractionActiveChange}
              /> : null}
            </>
          ) : null}
          {/* The finished tag as built, layers and key ring tab included (Discussion #2059). */}
          <p className="name-tag-finished-size" role="status">
            <span>{t("iconTag.finishedSize")}</span>
            <output>{t("iconTag.finishedSizeValue", { width: shown(controls.size.width), length: shown(controls.size.depth), height: shown(controls.size.height), unit: lengthDisplayUnit(workspace).label })}</output>
          </p>
          {/* The copies are not part of the tag's design: a line keeps them apart. */}
          <div className="name-tag-count-separator" role="separator" />
          <ShapePropertyRows properties={properties.slice(1)} workspace={workspace} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} />
          <button className="inspector-action-button" type="button" disabled={disabled} onClick={fill}>
            <Grid3x3 size={17} strokeWidth={2.5} />
            <span>{t("iconTag.fill")}</span>
          </button>
          {fitNote ? <p className="name-tag-hint" role="status">{t("iconTag.fitsNone")}</p> : null}
          <button className="inspector-action-button" type="button" disabled={disabled || count < 2} onClick={() => onCopies(count)}>
            <Tags size={17} strokeWidth={2.5} />
            <span>{t("iconTag.makeTags", { count })}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Wrapping a flat body around a cylinder (#106): the diameter of the wall,
 * outward or into the wall, and the button. Folded away until asked for, as
 * it is a step one takes once rather than a setting one tunes.
 */
function CylinderWrapCard({
  id,
  bodies,
  workspace,
  disabled,
  onWrap,
  onPreview,
  onInteractionActiveChange,
}: {
  id: string;
  /**
   * The bodies as they are, not with the source of a parametric shape laid over them: the wrap goes by their meshes.
   * Several go around one axis together (Discussion #2976). A stable list, new only when a body changes.
   */
  bodies: readonly WorkplaneShape[];
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onWrap: (diameter: number, inward: boolean, fullCircle: boolean, standing: boolean) => void;
  onPreview?: (preview: CylinderWrapPreview | null) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  // Once around (Discussion #2383): the diameter follows from the length, and the ends join into a ring.
  const [fullCircle, setFullCircle] = useState(false);
  // The length the wrap goes by is the body's extent left to right as it stands, not its own width: a body turned on
  // the plate, tapered or leaning goes by its box, as the wrapping itself does (Antigravity on #2383).
  const fullCircleLength = useMemo(() => {
    if (!open || !fullCircle) return 0;
    const bounds = boundsForShapes([...bodies]);
    return Number.isFinite(bounds.maxX - bounds.minX) ? bounds.maxX - bounds.minX : shapeWidth(bodies[0]);
  }, [open, fullCircle, bodies]);
  // A diameter the body just goes once around reads as the natural start; most
  // people then type the diameter of their cup or tube.
  const startDiameter = (length: number) => Math.max(10, Math.round(length / Math.PI * 1.25));
  const [diameter, setDiameter] = useState(() => startDiameter(shapeWidth(bodies[0])));
  // Several bodies go by the length of all of them together, measured when the card is first opened: every new selection
  // makes a new card, and measuring many bodies each time would hold the selecting up.
  const measured = useRef(bodies.length < 2);
  const toggleOpen = () => {
    if (!measured.current) {
      measured.current = true;
      const together = boundsForShapes([...bodies]);
      if (Number.isFinite(together.maxX - together.minX)) setDiameter(startDiameter(together.maxX - together.minX));
    }
    setOpen((current) => !current);
  };
  const [inward, setInward] = useState(false);
  // An upright body keeps its height; its depth becomes the thickness (Discussion #2580).
  const [standing, setStanding] = useState(false);
  // The cylinder the wrap would go round, shown while the card is open (Discussion #2580). Where the wrapped body will
  // stand: its axis lies behind the body's middle by the wall's middle radius, the lower rim at the body's bottom, the
  // height the body's depth (see cylinderWrappedShape).
  const preview = useMemo<CylinderWrapPreview | null>(() => {
    if (!open || !onPreview || bodies.every((body) => body.hidden)) return null;
    const bounds = boundsForShapes([...bodies]);
    const used = fullCircle ? fullCircleWrapDiameter(bounds.maxX - bounds.minX) : diameter;
    // Standing, the depth is the thickness and the height stays the height.
    const thickness = standing ? bounds.maxZ - bounds.minZ : bounds.maxY - bounds.minY;
    const radius = used / 2;
    return {
      x: (bounds.minX + bounds.maxX) / 2,
      z: (bounds.minZ + bounds.maxZ) / 2 - (radius + (inward ? -thickness / 2 : thickness / 2)),
      bottom: bounds.minY,
      height: standing ? bounds.maxY - bounds.minY : bounds.maxZ - bounds.minZ,
      radius,
    };
  }, [open, onPreview, bodies, fullCircle, diameter, inward, standing]);
  useEffect(() => {
    onPreview?.(preview);
  }, [onPreview, preview]);
  useEffect(() => () => onPreview?.(null), [onPreview]);
  return (
    <div className={`property-card ${open ? "" : "collapsed"}`}>
      <button
        className="property-card-header"
        type="button"
        aria-expanded={open}
        aria-controls={`cylinder-wrap-${id}`}
        onClick={toggleOpen}
      >
        <span>{t("inspector.wrapCylinder")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list cylinder-wrap-body" id={`cylinder-wrap-${id}`}>
          <ToggleProperty label={t("inspector.wrapFullCircle")} value={fullCircle} disabled={disabled} onChange={setFullCircle} />
          {fullCircle ? (
            <p className="cylinder-wrap-hint">
              {t("inspector.wrapFullCircleHint", { diameter: `${shownNumber(formatLengthMm(fullCircleWrapDiameter(fullCircleLength), workspace.accuracy, workspace))} ${lengthDisplayUnit(workspace).label}` })}
            </p>
          ) : (
            <RangeProperty
              id="diameter"
              label={t("inspector.wrapDiameter")}
              value={diameter}
              min={1}
              max={400}
              // Tenths of a millimetre: a cup is 63.5 across, not 63 or 64 (#274).
              step={0.1}
              workspace={workspace}
              disabled={disabled}
              onChange={setDiameter}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          )}
          <ToggleProperty label={t("inspector.wrapInward")} value={inward} disabled={disabled} onChange={setInward} />
          <ToggleProperty label={t("inspector.wrapStanding")} value={standing} disabled={disabled} onChange={setStanding} />
          <p className="cylinder-wrap-hint">
            {t(inward ? "inspector.wrapInwardHint" : standing ? "inspector.wrapStandingHint" : "inspector.wrapHint")}
            <GuideHelpLink section="wrapCylinder" className="inspector-help-link" />
          </p>
          {bodies.length > 1 ? <p className="cylinder-wrap-hint">{t("inspector.wrapTogetherHint")}</p> : null}
          <p className="cylinder-wrap-hint">{t("inspector.wrapMeshHint")}</p>
          <button className="inspector-action-button" type="button" disabled={disabled} onClick={() => onWrap(diameter, inward, fullCircle, standing)}>
            <Cylinder size={17} strokeWidth={2.5} />
            <span>{t("inspector.wrapApply")}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** The shapes a bump can take, the half ball first. */
const BUMP_SHAPES = ["dome", "pointed", "round", "flat"] as const;

/** What the spacing and the width are called where they mean something else than a groove's. */
const SURFACE_SPACING_LABEL: Partial<Record<SurfaceTexturePattern, MessageKey>> = {
  cells: "inspector.surfaceSpacingCells",
  bricks: "inspector.surfaceSpacingBricks",
  siding: "inspector.surfaceSpacingSiding",
  timber: "inspector.surfaceSpacingTimber",
  stones: "inspector.surfaceSpacingStones",
  roof: "inspector.surfaceSpacingRoof",
  squares: "inspector.surfaceSpacingSquares",
  triangles: "inspector.surfaceSpacingTriangles",
  knit: "inspector.surfaceSpacingKnit",
  rope: "inspector.surfaceSpacingRope",
  weave: "inspector.surfaceSpacingWeave",
  carbon: "inspector.surfaceSpacingCarbon",
  bark: "inspector.surfaceSpacingBark",
  grain: "inspector.surfaceSpacingGrain",
  wrinkle: "inspector.surfaceSpacingWrinkle",
  topographic: "inspector.surfaceSpacingTopographic",
  image: "inspector.surfaceSpacingImage",
};
const SURFACE_COVERAGE_LABEL: Partial<Record<SurfaceTexturePattern, MessageKey>> = {
  cells: "inspector.surfaceCoverageCells",
  hammered: "inspector.surfaceCoverageHammered",
  wrinkle: "inspector.surfaceCoverageWrinkle",
  topographic: "inspector.surfaceCoverageTopographic",
  knit: "inspector.surfaceCoverageKnit",
  rope: "inspector.surfaceCoverageRope",
  weave: "inspector.surfaceCoverageWeave",
  carbon: "inspector.surfaceCoverageCarbon",
};

/** How many patterns one body can carry, the first included (see WorkplaneShape.surfaceTextureLayers). */
const SURFACE_TEXTURE_MAX_LAYERS = 6;

/**
 * The settings when another pattern is chosen. A pattern with values of its own to start from (cells, knitting, rope,
 * weave, grain, an image) gets them, and leaving one gives the next the plain defaults back, so a knitted stitch's 5 mm
 * do not become knurling's spacing. Bumps start as half balls: the V the grooves have by default would make them cones.
 */
function surfaceSettingsForPattern(current: SurfaceTextureSettings, pattern: SurfaceTexturePattern): Partial<SurfaceTextureSettings> {
  const leaving = current.pattern === "bumps" ? null : SURFACE_TEXTURE_STARTERS[current.pattern];
  // A bark brings its own size and depth: leaving it gives them back too.
  const leavingKeys = [...Object.keys(leaving ?? {}), ...(current.pattern === "bark" ? ["spacing", "depth"] : [])];
  // Bumps' half balls go back to the V: kept, knurling after them came out as rounded scales (issue #3019).
  if (current.pattern === "bumps" && current.profile === "dome") leavingKeys.push("profile");
  const reset = Object.fromEntries(leavingKeys.map((key) => [key, SURFACE_TEXTURE_DEFAULTS[key as keyof SurfaceTextureSettings]]));
  const starter = pattern === "bumps" ? (current.profile === "pointed" ? { profile: "dome" as const } : {}) : SURFACE_TEXTURE_STARTERS[pattern] ?? {};
  const tile = pattern === "image" ? { spacing: surfaceTextureImageTile(current.image), tileHeight: 0 } : {};
  const own = pattern === "bark" ? { spacing: BARK_STARTS[current.barkType].spacing, depth: BARK_STARTS[current.barkType].depth } : pattern === "wood" ? { ringWidth: WOOD_RINGS[current.woodType] } : {};
  return { ...reset, ...starter, ...tile, ...own, pattern };
}

/**
 * A picture file as one's own image for the texture: drawn small (SURFACE_TEXTURE_OWN_IMAGE_SIZE) and turned grey. A
 * drawing in two tones, an SVG (#1268) or a bitmap such as a scanned line drawing or a logo (#1347), also keeps its
 * outlines, found on a fine drawing of it, so an image pressed on once is cut along them as a text is, not along the
 * points of the small image.
 */
async function surfaceImageFromFile(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const drawing = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
    // A drawing without a size of its own (an SVG) is drawn as large as one's image may be.
    const width = picture.naturalWidth || SURFACE_TEXTURE_OWN_IMAGE_SIZE, height = picture.naturalHeight || SURFACE_TEXTURE_OWN_IMAGE_SIZE;
    const draw = (limit: number) => {
      const scale = drawing ? limit / Math.max(width, height) : Math.min(1, limit / Math.max(width, height));
      const w = Math.max(2, Math.round(width * scale)), h = Math.max(2, Math.round(height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("no canvas");
      // A large photo or scan made small: averaged well, so a line's edge stays an even grey ramp the outline is found on.
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(picture, 0, 0, w, h);
      return { w, h, data: context.getImageData(0, 0, w, h).data };
    };
    const small = draw(SURFACE_TEXTURE_OWN_IMAGE_SIZE);
    const own = surfaceTextureOwnImage(small.data, small.w, small.h);
    // A bitmap no larger than one's image is looked at as it is; a larger one, and an SVG, on the fine raster.
    const fine = !drawing && Math.max(width, height) <= SURFACE_TEXTURE_OWN_IMAGE_SIZE ? small : draw(SURFACE_IMAGE_OUTLINE_RASTER);
    const outline = ownImageOutline(fine.data, fine.w, fine.h, !drawing);
    return outline.length ? { ...own, outline } : own;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * The button that puts a vase's accessories together round it, to look at how they fit; while they are put together
 * a line says so (they sit inside one another then, and are laid out again to print) and the check's findings follow:
 * every pair that runs into each other, or that everything fits.
 */
function VaseAssembly({ shape, disabled, report, onAssemble }: { shape: WorkplaneShape; disabled?: boolean; report?: string[]; onAssemble?: () => void }) {
  if (!onAssemble) return null;
  const assembled = shape.vaseAssembled !== undefined;
  return (
    <>
      <button className="inspector-action-button" type="button" disabled={disabled} aria-pressed={assembled} onClick={onAssemble}>
        <Boxes size={17} strokeWidth={2.5} />
        <span>{t("vase.partsAssemble")}</span>
      </button>
      {assembled ? <p className="cylinder-wrap-hint">{t("vase.partsAssembledHint")}</p> : null}
      {assembled && report ? (
        <div className="vase-assembly-report" role="status">
          {report.length
            ? report.map((line) => <p key={line} className="vase-print-verdict supports">{line}</p>)
            : <p className="vase-print-verdict fine"><span className="vase-print-dot" aria-hidden="true" />{t("vase.assemblyFits")}</p>}
        </div>
      ) : null}
    </>
  );
}

/**
 * A vase's patterns on a card of their own: the patterns as tiles, each with a picture shaded from the pattern itself
 * (leaves have a row of leaf shapes of their own, and a board for one's own leaf), one's own picture or text, and the
 * rows of the chosen pattern - those that matter most at once, the finer ones under More. The rows come from the
 * vase's property list (ids "vasePattern." and "vasePatternMore."); only the tiles, the leaf board and the picture's
 * button are drawn here.
 */
export function VasePatternCard({
  shape,
  rows,
  workspace,
  disabled,
  open,
  onOpenChange,
  onUpdate,
  onInteractionActiveChange,
}: {
  shape: WorkplaneShape;
  rows: ShapePropertyConfig[];
  workspace: WorkplaneWorkspaceSettings;
  disabled?: boolean;
  open: boolean;
  onOpenChange: Dispatch<SetStateAction<boolean>>;
  onUpdate: ShapeInspectorUpdate;
  onInteractionActiveChange: (active: boolean) => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const pictureInput = useRef<HTMLInputElement>(null);
  const pictureRequestId = useRef(0);
  const [pictureError, setPictureError] = useState("");
  useEffect(() => {
    pictureRequestId.current += 1;
    setPictureError("");
    return () => {
      pictureRequestId.current += 1;
    };
  }, [shape.id]);
  const vase = normalizeVaseSettings(shape.vase);
  const width = shape.width ?? shape.size;
  const depth = shape.depth ?? shape.size;
  const setVase = (patch: Partial<VaseSettings>) => applyVaseChange({ id: shape.id, width, depth, height: shape.height }, normalizeVaseSettings({ ...normalizeVaseSettings(vaseAsAsked({ id: shape.id, width, depth, height: shape.height, vase }).vase), ...patch }), (vasePatch) => onUpdate(vasePatch));
  // One's own picture for the relief, from a file: drawn small and grey as a surface texture's own image is. It takes
  // the place of a text's picture, so the text goes.
  const loadPicture = async (file: File | undefined) => {
    if (!file) return;
    const token = ++pictureRequestId.current;
    try {
      const own = await surfaceImageFromFile(file);
      if (pictureRequestId.current !== token) return;
      const picture = normalizeOwnPicture({ width: own.width, height: own.height, data: own.data });
      if (!picture) throw new Error("no picture");
      setPictureError("");
      setVase({ patternImage: picture, patternText: "" });
    } catch (error) {
      if (pictureRequestId.current !== token) return;
      setPictureError(t("status.surfaceImageFailed", { error: localizedErrorDetail(error instanceof Error ? error.message : String(error)) }));
    }
  };
  const effect = findSelectProperty(rows, "vasePattern.effect");
  const leafShape = findSelectProperty(rows, "vasePattern.leafShape");
  const main = rows.filter((row) => row.id.startsWith("vasePattern.") && row !== effect && row !== leafShape);
  const more = rows.filter((row) => row.id.startsWith("vasePatternMore."));
  const tileLook = (patch: Record<string, unknown>) => ({ ...VASE_PATTERN_TILE_LOOK, ...patch });
  // A relief up into the neck where a lid sits: a line that says so, and a button that keeps the neck smooth.
  const safeZone = lidSafeZoneTo(vase);
  const zoneIntoNeck = safeZone !== null && vase.body === "hohl" && vase.effect !== "keine" && vase.effect !== "lowpoly" && vase.zoneTo > safeZone;
  const lidLabel = VASE_CHOICES.lidMode?.[vase.lidMode];
  return (
    <div className={`property-card ${open ? "" : "collapsed"}`}>
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`vase-pattern-${shape.id}`} onClick={() => onOpenChange((current) => !current)}>
        <span>{t("inspector.vasePattern")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list" id={`vase-pattern-${shape.id}`}>
          {effect ? (
            <div className="gear-type-property" role="group" aria-label={effect.label}>
              <div className="gear-type-options icon-options vase-pattern-options">
                {VASE_PATTERN_TILES.map((value) => {
                  const option = effect.options.find((entry) => entry.value === value);
                  if (!option) return null;
                  return (
                    <button key={value} type="button" className={effect.value === value ? "selected" : ""} disabled={disabled} aria-pressed={effect.value === value} title={option.label} onClick={() => effect.onChange(value)}>
                      <PatternPicture settings={tileLook(value === "bild" ? { effect: value, patternImage: vase.patternImage } : { effect: value })} />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
              {effect.hint ? <p className="cylinder-wrap-hint">{vase.effect === "keine" ? t("vase.patternNoneHint") : effect.hint}</p> : null}
            </div>
          ) : null}
          {leafShape ? (
            <div className="gear-type-property" role="group" aria-label={leafShape.label}>
              <span>{leafShape.label}</span>
              <div className="gear-type-options icon-options vase-pattern-options">
                {VASE_LEAF_TILES.map((value) => {
                  const option = leafShape.options.find((entry) => entry.value === value);
                  if (!option) return null;
                  return (
                    <button key={value} type="button" className={leafShape.value === value ? "selected" : ""} disabled={disabled} aria-pressed={leafShape.value === value} title={option.label} onClick={() => leafShape.onChange(value)}>
                      <PatternPicture size={44} settings={tileLook({ effect: "blaetter", leafShape: value, leafPoints: value === "eigen" ? vase.leafPoints : null, leafOverlap: 10 })} />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {vase.effect === "blaetter" && vase.leafShape === "eigen" ? (
            <LeafEditor
              key={shape.id}
              points={vase.leafPoints}
              disabled={disabled}
              labels={{ title: t("vase.leafOwnTitle"), hint: t("vase.leafOwnHint"), reset: t("vase.leafOwnReset") }}
              onChange={(points) => setVase({ leafPoints: points })}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          ) : null}
          {vase.effect === "bild" ? (
            <div className="vase-own-picture">
              <input
                ref={pictureInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => {
                  void loadPicture(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <button className="inspector-action-button" type="button" disabled={disabled} onClick={() => pictureInput.current?.click()}>
                <ImageUp size={17} strokeWidth={2.5} />
                <span>{t("inspector.surfaceImageLoad")}</span>
              </button>
              <p className="cylinder-wrap-hint">{pictureError || t("vase.pictureHint")}</p>
            </div>
          ) : null}
          <ShapePropertyRows properties={main} workspace={workspace} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} />
          {zoneIntoNeck ? (
            <div className="vase-neck-hint">
              <p className="cylinder-wrap-hint">{t("vase.zoneNeckHint", { lid: lidLabel ? t(lidLabel) : "" })}</p>
              <button type="button" className="inspector-action-button" disabled={disabled} onClick={() => setVase({ zoneTo: safeZone })}>
                <span>{t("vase.zoneNeckSmooth", { percent: String(safeZone) })}</span>
              </button>
            </div>
          ) : null}
          {more.length ? (
            <>
              <button className="name-tag-more" type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((current) => !current)}>
                <ChevronDown className={moreOpen ? "open" : ""} size={15} strokeWidth={2.6} />
                <span>{t(moreOpen ? "inspector.less" : "inspector.more")}</span>
              </button>
              {moreOpen ? <ShapePropertyRows properties={more} workspace={workspace} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} /> : null}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * A surface texture on this body: the pattern, where it goes, and the button. Folded away until
 * asked for, like wrapping: a step one takes, and undo takes it back. The card keeps its
 * settings through that undo, so the next try starts from the last one.
 */
export function SurfaceTextureCard({
  shape,
  workspace,
  disabled,
  onApply,
  onRemove,
  open: openProp,
  onOpenChange,
  onInteractionActiveChange,
  facePicking = false,
  pickedFaces = null,
  facesShown = false,
  onFacePick,
  textureLook = false,
  onTextureLookChange,
  regionDrawing = false,
  drawnRegion = null,
  onRegionDraw,
  maskMode,
  onMaskChange,
}: {
  shape: WorkplaneShape;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  /** Makes the texture: the first layer and the further ones (see WorkplaneShape.surfaceTextureLayers). */
  onApply: (settings: SurfaceTextureSettings, layers?: SurfaceTextureSettings[]) => Promise<void> | void;
  /** Takes the texture off; given while the body keeps what was under it. */
  onRemove?: () => void;
  /** Open or closed as the editor holds it, so the button under "Modify" shows and changes the same; else the card's own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onInteractionActiveChange?: (active: boolean) => void;
  /** Faces picked with clicks in the view (the editor holds the clicks): while picking, they are the card's faces. */
  facePicking?: boolean;
  pickedFaces?: SurfaceTextureFace[] | null;
  /** The faces of the shown layer are lit for a look, without picking (Discussion #1607). */
  facesShown?: boolean;
  onFacePick?: (faces: SurfaceTextureFace[] | null, edgeAngle: number, review?: boolean) => void;
  /** The body is drawn in a plain grey so that its relief reads on any colour (Discussion #1972): a look only, nothing changes. */
  textureLook?: boolean;
  onTextureLookChange?: (look: boolean) => void;
  /**
   * A region drawn on the face in the view (Discussion #1579; the editor holds the drawing): it comes back once per lasso,
   * for the layer shown when drawing began.
   */
  regionDrawing?: boolean;
  drawnRegion?: { region: SurfaceTextureRegion } | null;
  onRegionDraw?: (drawing: boolean) => void;
  maskMode?: "none" | SurfaceTextureMaskMode;
  onMaskChange?: (mode: "none" | SurfaceTextureMaskMode) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (next: boolean) => (onOpenChange ? onOpenChange(next) : setOwnOpen(next));
  // Opened while it is on screen (from the toolbar, the panel scrolled elsewhere), the card comes into view.
  const cardRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) cardRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    wasOpen.current = open;
  }, [open]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // The layers of the texture (see WorkplaneShape.surfaceTextureLayers): the first, and more patterns on faces of their
  // own. The card shows one of them at a time; its fields and the faces picked belong to that one.
  // A body without a texture starts with the settings of the texture made last (Discussion #2281), else the defaults.
  const layersOf = (body: WorkplaneShape) => [body.surfaceTexture ? surfaceTextureToChange(body.surfaceTexture) : surfaceTextureStart(), ...(body.surfaceTextureLayers ?? []).map(surfaceTextureToChange)];
  const [layers, setLayers] = useState(() => layersOf(shape));
  const [layerIndex, setLayerIndex] = useState(0);
  const shownLayer = Math.min(layerIndex, layers.length - 1);
  const settings = layers[shownLayer];
  // The layer the faces picked in the view belong to: the one shown when picking began or went on.
  const pickedLayer = useRef(shownLayer);
  const setSettings = (next: SurfaceTextureSettings | ((current: SurfaceTextureSettings) => SurfaceTextureSettings)) =>
    setLayers((all) => all.map((layer, index) => (index === shownLayer ? (typeof next === "function" ? next(layer) : next) : layer)));
  const set = (patch: Partial<SurfaceTextureSettings>) => setSettings((current) => normalizeSurfaceTexture({ ...current, ...patch }));
  // The pattern as a part of its own is a choice for the whole texture: the first layer holds it, whichever is shown.
  const setFirst = (patch: Partial<SurfaceTextureSettings>) => setLayers((all) => all.map((layer, index) => (index === 0 ? normalizeSurfaceTexture({ ...layer, ...patch }) : layer)));
  const applied = shape.surfaceTexture;
  // A texture made or changed elsewhere (by an assistant, by redo, in a project opened again) shows its own settings;
  // one taken off leaves the card as it was, to apply again.
  const keyOf = (layer: SurfaceTextureSettings) => ({ ...layer, masks: layer.masks.length, textOutline: layer.textOutline.length, imageOwn: layer.imageOwn ? layer.imageOwn.data.length : 0 });
  const appliedKey = applied ? JSON.stringify([keyOf(applied), ...(shape.surfaceTextureLayers ?? []).map(keyOf)]) : "";
  const [shownKey, setShownKey] = useState(appliedKey);
  if (appliedKey !== shownKey) {
    setShownKey(appliedKey);
    if (applied) {
      // The group shown stays the one shown while it is still there (Discussion #1972): after "Change texture" the next
      // change goes on with the same group and its faces rather than with the first one.
      const next = layersOf(shape);
      const kept = Math.min(shownLayer, next.length - 1);
      setLayers(next);
      setLayerIndex(kept);
      pickedLayer.current = kept;
    }
  }
  // Another body starts with its first group.
  const [shownShapeId, setShownShapeId] = useState(shape.id);
  if (shape.id !== shownShapeId) {
    setShownShapeId(shape.id);
    setLayerIndex(0);
    pickedLayer.current = 0;
  }
  // Each click in the view comes back as the faces picked so far, for the layer they are picked for.
  useEffect(() => {
    if (pickedFaces) setLayers((all) => all.map((layer, index) => (index === pickedLayer.current ? normalizeSurfaceTexture({ ...layer, faces: pickedFaces }) : layer)));
  }, [pickedFaces]);
  // A region drawn in the view is the place of the layer it was drawn for, instead of faces picked.
  useEffect(() => {
    if (drawnRegion) setLayers((all) => all.map((layer, index) => (index === pickedLayer.current ? normalizeSurfaceTexture({ ...layer, region: drawnRegion.region, faces: [] }) : layer)));
  }, [drawnRegion]);
  /** Shows another layer: picking faces goes on with that layer's faces; drawing a region stops. */
  const showLayer = (index: number) => {
    pickedLayer.current = index;
    setLayerIndex(index);
    if (facePicking) onFacePick?.(layers[index].faces, layers[index].edgeAngle);
    else if (facesShown) onFacePick?.(layers[index].faces.length > 0 ? layers[index].faces : null, layers[index].edgeAngle, true);
    if (regionDrawing) onRegionDraw?.(false);
  };
  const addLayer = () => {
    // A new layer starts on no faces and asks for them at once: it goes only where it is picked.
    const next = normalizeSurfaceTexture({ pattern: "knurl" });
    const index = layers.length;
    setLayers((all) => [...all, next]);
    pickedLayer.current = index;
    setLayerIndex(index);
    onFacePick?.([], next.edgeAngle);
  };
  const removeLayer = (index: number) => {
    if (index === 0) return;
    setLayers((all) => all.filter((_, at) => at !== index));
    const shown = Math.max(0, index - 1);
    pickedLayer.current = shown;
    setLayerIndex(shown);
    if (facePicking || facesShown) onFacePick?.(null, settings.edgeAngle);
    if (regionDrawing) onRegionDraw?.(false);
  };
  /** Draws a region for the layer shown (or stops): picking faces stops, the region takes their place. */
  const drawRegion = (drawing: boolean) => {
    pickedLayer.current = shownLayer;
    if (drawing && (facePicking || facesShown)) onFacePick?.(null, settings.edgeAngle);
    onRegionDraw?.(drawing);
  };
  // A further layer needs faces of its own; the first, picking none, takes the faces the others leave.
  const layerWithoutFaces = layers.findIndex((layer, index) => index > 0 && !surfaceTextureLayerPlaced(layer));
  const needsFaces = shownLayer > 0 && !surfaceTextureLayerPlaced(settings);
  // What the body carries, every layer's pattern: "Bricks + Knurling".
  const appliedPatterns = applied ? [applied.pattern, ...(shape.surfaceTextureLayers ?? []).map((layer) => layer.pattern)].map(surfacePatternLabel).join(" + ") : "";
  // A texture that keeps the body under it shows its settings to change; one that does not only says what it is.
  const changeable = Boolean(applied && onRemove && surfaceTextureEntry(shape));
  const options = <T extends string>(values: readonly T[], label: (value: T) => string) => values.map((value) => ({ value, label: label(value) }));
  const range = (id: string, label: string, value: number, [min, max]: [number, number], step: number, onChange: (value: number) => void) => (
    <RangeProperty
      id={id}
      label={label}
      value={value}
      min={min}
      max={max}
      step={step}
      workspace={workspace}
      disabled={disabled || busy}
      onChange={onChange}
      onInteractionActiveChange={onInteractionActiveChange}
    />
  );
  const striped = settings.pattern === "grooves" || settings.pattern === "knurl";
  const cracks = settings.pattern === "cracks";
  // Carbon: a weave, and the crossing bands' width in mm.
  const carbon = settings.pattern === "carbon";
  // Bricks: a bond, a course's height and the joint's width in mm instead of a share of the spacing.
  const bricks = settings.pattern === "bricks";
  // Squares and triangles: the gap in mm, and the first row at the bottom edge if wanted.
  const tiles = settings.pattern === "squares" || settings.pattern === "triangles";
  // Siding: which way the boards run, how far they lean out over each other, and the joint in mm.
  const siding = settings.pattern === "siding";
  // Half-timbering: its bracing, a storey's height, the beams' width (the depth is their height), rails and grain.
  const timber = settings.pattern === "timber";
  // A natural stone wall: how different and how round its stones are, the joint in mm, and its arrangement.
  const stones = settings.pattern === "stones";
  // A roof: its covering, a piece's width and the joint in mm, the seed for shakes and slates.
  const roof = settings.pattern === "roof";
  // Bark and wood: a tree and a wood of their own, and the annual rings on a log's ends.
  const bark = settings.pattern === "bark";
  const wood = settings.pattern === "wood";
  const endRings = settings.topFree === 0 && settings.bottomFree === 0;
  // Grooves, rope and knitting can lie on a top in rings (see SurfaceTextureSettings.capStyle).
  const ringPattern = settings.pattern === "grooves" || settings.pattern === "rope" || settings.pattern === "knit";
  // Running over or folding over a rim only goes with those: for the others such a choice shows as automatic.
  const capEdgeShown = !ringPattern && (settings.capEdge === "over" || settings.capEdge === "fold") ? "auto" : settings.capEdge;
  // Grain lies in space: no projection, no axis. An image's grey values are its profile and width.
  const grain = settings.pattern === "grain";
  // Wrinkle paint lies in space as grain does, but keeps its profile and width.
  const wrinkle = settings.pattern === "wrinkle";
  const inSpace = grain || wrinkle;
  const image = settings.pattern === "image";
  const imageInput = useRef<HTMLInputElement>(null);
  const imageRequestId = useRef(0);
  const [imageError, setImageError] = useState("");
  useEffect(() => {
    imageRequestId.current += 1;
    setImageError("");
    return () => {
      imageRequestId.current += 1;
    };
  }, [shape.id, shownLayer]);
  const loadImage = async (file: File | undefined) => {
    if (!file) return;
    const token = ++imageRequestId.current;
    try {
      const imageOwn = await surfaceImageFromFile(file);
      if (imageRequestId.current !== token) return;
      setImageError("");
      set({ image: "own", imageOwn, tileHeight: 0 });
    } catch (error) {
      if (imageRequestId.current !== token) return;
      setImageError(t("status.surfaceImageFailed", { error: localizedErrorDetail(error instanceof Error ? error.message : String(error)) }));
    }
  };
  // A text goes where it is put: what stays smooth for a pattern all over does not hold it back, so those fields go.
  const text = settings.pattern === "text";
  // So does an image pressed on once (#1176): it is placed as a text is.
  const once = image && settings.imageTiling === "once";
  const placedHere = text || once;
  const picked = settings.faces.length > 0;
  // The pattern as a part of its own (Discussion #1347): which way it goes with these layers, and its colour - the one
  // chosen, else the one the pattern part has, the one chosen last, or one that stands out against the body.
  const patternPart = layers[0].patternPart;
  const patternWay = surfacePatternPartWay(layers[0], layers.slice(1));
  const patternColor = layers[0].patternColor || surfacePatternPartOf(shape)?.color || surfacePatternColor(layers[0], shape.color);
  const percent = (id: string, label: string, value: number, onChange: (value: number) => void) => range(id, label, Math.round(value * 100), [0, 100], 1, (share) => onChange(share / 100));
  const apply = async () => {
    // The faces picked so far are in the settings already; picking ends with the texture made, and so does drawing.
    if (facePicking || facesShown) onFacePick?.(null, settings.edgeAngle);
    if (regionDrawing) onRegionDraw?.(false);
    setBusy(true);
    try {
      await onApply(layers[0], layers.slice(1));
      // The next body's card starts with these settings, until the editor is closed.
      rememberSurfaceTexture(layers[0]);
      setCopied(copiedSurfaceTexture());
    } finally {
      setBusy(false);
    }
  };
  // Copy and paste (Discussion #2333): like a format painter, the texture of one body goes onto another that has a
  // texture of its own already. A body without one starts with the copied texture anyway (see surfaceTextureStart).
  const [copied, setCopied] = useState(() => copiedSurfaceTexture());
  const [copiedNote, setCopiedNote] = useState(false);
  // A texture copied with Alt+C or from the menu at the pointer (Discussion #2333) is ready to paste here at once.
  useEffect(() => onSurfaceTextureRemembered(() => setCopied(copiedSurfaceTexture())), []);
  // The user's own default texture (Discussion #2676): the pattern and settings shown, kept in this browser, so every
  // body without a texture starts with them, after a reload as well. The faces picked and the region drawn stay behind.
  const [savedDefault, setSavedDefault] = useState(() => savedSurfaceTextureDefault());
  const [defaultNote, setDefaultNote] = useState<{ kind: "saved" | "notKept"; pattern: SurfaceTexturePattern } | { kind: "reset" } | null>(null);
  // Keep in sync when another tab or a settings import saves, updates or resets the default texture.
  useEffect(() => onSurfaceTextureDefaultChanged(() => {
    setSavedDefault(savedSurfaceTextureDefault());
    setCopied(copiedSurfaceTexture());
    setDefaultNote(null);
  }), []);
  const placeless = (layer: SurfaceTextureSettings) => JSON.stringify(portableSurfaceTexture(layer));
  // On further layers the pattern-as-part choice is shown from layer 0 (setFirst), so saving a default keeps what is shown.
  const defaultCandidate = shownLayer === 0
    ? settings
    : normalizeSurfaceTexture({
        ...settings,
        patternPart: settings.pattern === "cracks" && settings.crackGold ? false : layers[0].patternPart,
        patternColor: settings.pattern === "cracks" && settings.crackGold ? "" : layers[0].patternColor,
      });
  const sameAsDefault = savedDefault !== null && placeless(defaultCandidate) === placeless(savedDefault);
  const saveDefault = () => {
    const kept = saveSurfaceTextureDefault(defaultCandidate);
    setSavedDefault(savedSurfaceTextureDefault());
    setCopied(copiedSurfaceTexture());
    setDefaultNote({ kind: kept ? "saved" : "notKept", pattern: defaultCandidate.pattern });
  };
  const resetDefault = () => {
    resetSurfaceTextureDefault();
    setSavedDefault(null);
    setCopied(copiedSurfaceTexture());
    setDefaultNote({ kind: "reset" });
  };
  /** Remembers the texture this body carries (its first layer, as made, not what the card shows unapplied) for the next body. */
  const copyTexture = () => {
    if (!applied) return;
    rememberSurfaceTexture(applied);
    setCopied(copiedSurfaceTexture());
    setCopiedNote(true);
  };
  /**
   * Makes the texture of this body again with the copied pattern and settings, in the place its own texture had (see
   * pastedSurfaceTexture); its further layers stay. One click, as a format painter does; undo takes it back.
   */
  const pasteTexture = async () => {
    if (!copied) return;
    const next = [pastedSurfaceTexture(layers[0], copied), ...layers.slice(1)];
    if (facePicking || facesShown) onFacePick?.(null, settings.edgeAngle);
    if (regionDrawing) onRegionDraw?.(false);
    setLayers(next);
    setLayerIndex(0);
    pickedLayer.current = 0;
    setBusy(true);
    try {
      await onApply(next[0], next.slice(1));
    } finally {
      setBusy(false);
    }
  };
  // The note "copied" belongs to the body it was copied from.
  const [copiedNoteShape, setCopiedNoteShape] = useState(shape.id);
  if (shape.id !== copiedNoteShape) {
    setCopiedNoteShape(shape.id);
    setCopiedNote(false);
    setDefaultNote(null);
    setCopied(copiedSurfaceTexture());
  }
  return (
    <div className={`property-card ${open ? "" : "collapsed"}`} ref={cardRef}>
      <button
        className="property-card-header"
        type="button"
        aria-expanded={open}
        aria-controls={`surface-texture-${shape.id}`}
        onClick={() => setOpen(!open)}
      >
        <span>{t("inspector.surfaceTexture")}</span>
        {maskMode && maskMode !== "none" && !open ? <span className="property-card-note">{t("inspector.surfaceMask")}: {t(SURFACE_TEXTURE_LABELS.mask[maskMode])}</span> : null}
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list cylinder-wrap-body" id={`surface-texture-${shape.id}`}>
          {maskMode && onMaskChange ? (
            <>
              <SelectProperty
                type="select"
                label={t("inspector.surfaceMask")}
                value={maskMode}
                options={(["none", ...SURFACE_TEXTURE_MASK_MODES] as const).map((value) => ({ value, label: t(SURFACE_TEXTURE_LABELS.mask[value]) }))}
                disabled={disabled}
                onChange={(value) => onMaskChange(value as "none" | SurfaceTextureMaskMode)}
              />
              {maskMode !== "none" ? (
                <p className="cylinder-wrap-hint">
                  {t("inspector.surfaceMaskHint")}
                  <GuideHelpLink section="surfaceTexture" className="inspector-help-link" />
                </p>
              ) : null}
            </>
          ) : null}
          {applied && !changeable ? (
            <p className="cylinder-wrap-hint">
              {t("inspector.surfaceApplied", { pattern: appliedPatterns })}
              <GuideHelpLink section="surfaceTexture" className="inspector-help-link" />
            </p>
          ) : (
            <>
              {/* Several patterns on one body: a tab per layer; the first takes the faces the others leave. */}
              {onFacePick ? (
                <div className="surface-layers" role="tablist" aria-label={t("inspector.surfaceLayers")}>
                  {layers.map((layer, index) => (
                    <button
                      key={index}
                      type="button"
                      role="tab"
                      aria-selected={index === shownLayer}
                      className={`${index === shownLayer ? "active" : ""} ${index > 0 && !surfaceTextureLayerPlaced(layer) ? "needed" : ""}`}
                      disabled={busy}
                      onClick={() => showLayer(index)}
                    >
                      <span className="surface-layer-number">{index + 1}</span>
                      {surfacePatternLabel(layer.pattern)}
                    </button>
                  ))}
                  {layers.length < SURFACE_TEXTURE_MAX_LAYERS ? (
                    <button type="button" className="surface-layer-add" title={t("inspector.surfaceLayerAdd")} aria-label={t("inspector.surfaceLayerAdd")} disabled={disabled || busy} onClick={addLayer}>
                      <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
                      {t("inspector.surfaceLayerAddShort")}
                    </button>
                  ) : null}
                </div>
              ) : null}
              {layers.length > 1 ? <p className="cylinder-wrap-hint">{t("inspector.surfaceLayersHint")}</p> : null}
              <SurfacePatternPicker value={settings.pattern} disabled={disabled || busy} onChange={(value) => set(surfaceSettingsForPattern(settings, value))} />
              {settings.pattern === "topographic" ? (
                <SelectProperty
                  type="select"
                  label={t("inspector.surfaceCrackStyle")}
                  value={settings.topoStyle}
                  options={options(SURFACE_TEXTURE_TOPO_STYLES, (value) => t(SURFACE_TEXTURE_LABELS.topoStyle[value]))}
                  disabled={disabled || busy}
                  // Each style with the depth it starts at: a line two layers high, terraces a layer a step.
                  onChange={(value) => set({ topoStyle: value as SurfaceTextureSettings["topoStyle"], depth: SURFACE_TEXTURE_TOPO_DEPTH[value as SurfaceTextureSettings["topoStyle"]] })}
                />
              ) : null}
              {cracks ? (
                <>
                  <SelectProperty
                    type="select"
                    label={t("inspector.surfaceCrackStyle")}
                    value={settings.crackStyle}
                    options={options(SURFACE_TEXTURE_CRACK_STYLES, (value) => t(SURFACE_TEXTURE_LABELS.crackStyle[value]))}
                    disabled={disabled || busy}
                    onChange={(value) => set({ crackStyle: value as SurfaceTextureSettings["crackStyle"] })}
                  />
                  <SelectProperty
                    type="select"
                    label={t("inspector.surfaceCrackStart")}
                    value={settings.crackStart}
                    options={options(SURFACE_TEXTURE_CRACK_STARTS, (value) => t(SURFACE_TEXTURE_LABELS.crackStart[value]))}
                    disabled={disabled || busy}
                    onChange={(value) => set({ crackStart: value as SurfaceTextureSettings["crackStart"] })}
                  />
                  {range("surfaceCrackCount", t("inspector.surfaceCrackCount"), settings.crackCount, [1, SURFACE_TEXTURE_LIMITS.crackCount[1]], 1, (crackCount) => set({ crackCount }))}
                  {range("surfaceCrackLength", t("inspector.surfaceCrackLength"), settings.crackLength, [SURFACE_TEXTURE_LIMITS.crackLength[0], 150], 1, (crackLength) => set({ crackLength }))}
                  {range("surfaceCrackWidth", t("inspector.surfaceCrackWidth"), settings.crackWidth, SURFACE_TEXTURE_LIMITS.crackWidth, 0.1, (crackWidth) => set({ crackWidth }))}
                </>
              ) : text ? (
                <>
                  <TextProperty type="text" label={t("inspector.surfaceTextContent")} value={settings.textContent} maxLength={200} disabled={disabled || busy} onChange={(textContent) => set({ textContent })} />
                  <SelectProperty
                    type="select"
                    label={t("prop.font")}
                    value={settings.textFont}
                    options={surfaceTextFontOptions(settings.textFont)}
                    disabled={disabled || busy}
                    onChange={(textFont) => set({ textFont })}
                  />
                  <ToggleProperty label={t("prop.textVertical")} value={settings.textVertical} disabled={disabled || busy} onChange={(textVertical) => set({ textVertical })} />
                  {range("surfaceTextSize", t("inspector.surfaceTextSize"), settings.textSize, [SURFACE_TEXTURE_LIMITS.textSize[0], 60], 0.5, (textSize) => set({ textSize }))}
                  {range("surfaceTextAround", t("inspector.surfaceTextAround"), settings.textAround, SURFACE_TEXTURE_LIMITS.textAround, 1, (textAround) => set({ textAround }))}
                  {range("surfaceTextHeight", t("inspector.surfaceTextHeight"), settings.textHeight, SURFACE_TEXTURE_LIMITS.textHeight, 1, (textHeight) => set({ textHeight }))}
                  {range("surfaceTextTurn", t("inspector.surfaceTextTurn"), settings.textTurn, SURFACE_TEXTURE_LIMITS.textTurn, 1, (textTurn) => set({ textTurn }))}
                  <p className="cylinder-wrap-hint">{t("inspector.surfaceTextHint")}</p>
                </>
              ) : (
                <>
                  {image ? (
                    <>
                      <SelectProperty
                        type="select"
                        label={t("inspector.surfaceImage")}
                        value={settings.image}
                        // One's own image is there to choose again once it is loaded.
                        options={options(
                          SURFACE_TEXTURE_IMAGES.filter((value) => value !== "own" || settings.imageOwn),
                          (value) => t(SURFACE_TEXTURE_LABELS.image[value]),
                        )}
                        disabled={disabled || busy}
                        onChange={(value) => {
                          const next = value as SurfaceTextureSettings["image"];
                          set({ image: next, spacing: surfaceTextureImageTile(next), tileHeight: 0 });
                        }}
                      />
                      <input
                        ref={imageInput}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(event) => {
                          void loadImage(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                      <button className="inspector-action-button" type="button" disabled={disabled || busy} onClick={() => imageInput.current?.click()}>
                        <ImageUp size={17} strokeWidth={2.5} />
                        <span>{t("inspector.surfaceImageLoad")}</span>
                      </button>
                      {imageError ? <p className="cylinder-wrap-hint">{imageError}</p> : null}
                    </>
                  ) : null}
                  {carbon ? (
                    <SelectProperty
                      type="select"
                      label={t("inspector.surfaceCarbonWeave")}
                      value={settings.carbonWeave}
                      options={options(SURFACE_TEXTURE_CARBON_WEAVES, (value) => t(SURFACE_TEXTURE_LABELS.carbonWeave[value]))}
                      hint={t(SURFACE_TEXTURE_LABELS.carbonWeaveHint[settings.carbonWeave])}
                      disabled={disabled || busy}
                      onChange={(value) => set({ carbonWeave: value as SurfaceTextureSettings["carbonWeave"] })}
                    />
                  ) : null}
                  {bricks ? (
                    <SelectProperty
                      type="select"
                      label={t("inspector.surfaceBrickBond")}
                      value={settings.brickBond}
                      options={options(SURFACE_TEXTURE_BRICK_BONDS, (value) => t(SURFACE_TEXTURE_LABELS.brickBond[value]))}
                      hint={t(SURFACE_TEXTURE_LABELS.brickBondHint[settings.brickBond])}
                      disabled={disabled || busy}
                      onChange={(value) => set({ brickBond: value as SurfaceTextureSettings["brickBond"] })}
                    />
                  ) : null}
                  {siding ? (
                    <SelectProperty
                      type="select"
                      label={t("inspector.surfaceSidingBoards")}
                      value={settings.sidingBoards}
                      options={options(SURFACE_TEXTURE_SIDING_BOARDS, (value) => t(SURFACE_TEXTURE_LABELS.sidingBoards[value]))}
                      disabled={disabled || busy}
                      onChange={(value) => set({ sidingBoards: value as SurfaceTextureSettings["sidingBoards"] })}
                    />
                  ) : null}
                  {roof ? (
                    <SelectProperty
                      type="select"
                      label={t("inspector.surfaceRoofType")}
                      value={settings.roofType}
                      options={options(SURFACE_TEXTURE_ROOF_TYPES, (value) => t(SURFACE_TEXTURE_LABELS.roofType[value]))}
                      hint={t(SURFACE_TEXTURE_LABELS.roofTypeHint[settings.roofType])}
                      disabled={disabled || busy}
                      onChange={(value) => set({ roofType: value as SurfaceTextureSettings["roofType"] })}
                    />
                  ) : null}
                  {timber ? (
                    <SelectProperty
                      type="select"
                      label={t("inspector.surfaceTimberBracing")}
                      value={settings.timberBracing}
                      options={options(SURFACE_TEXTURE_TIMBER_BRACINGS, (value) => t(SURFACE_TEXTURE_LABELS.timberBracing[value]))}
                      hint={t(SURFACE_TEXTURE_LABELS.timberBracingHint[settings.timberBracing])}
                      disabled={disabled || busy}
                      onChange={(value) => set({ timberBracing: value as SurfaceTextureSettings["timberBracing"] })}
                    />
                  ) : null}
                  {bark ? (
                    <SelectProperty
                      type="select"
                      label={t("inspector.surfaceBarkType")}
                      value={settings.barkType}
                      options={options(SURFACE_TEXTURE_BARK_TYPES, (value) => t(SURFACE_TEXTURE_LABELS.barkType[value]))}
                      hint={t(SURFACE_TEXTURE_LABELS.barkTypeHint[settings.barkType])}
                      disabled={disabled || busy}
                      onChange={(value) => {
                        const barkType = value as SurfaceTextureSettings["barkType"];
                        set({ barkType, spacing: BARK_STARTS[barkType].spacing, depth: BARK_STARTS[barkType].depth });
                      }}
                    />
                  ) : null}
                  {wood ? (
                    <>
                      <SelectProperty
                        type="select"
                        label={t("inspector.surfaceWoodType")}
                        value={settings.woodType}
                        options={options(SURFACE_TEXTURE_WOOD_TYPES, (value) => t(SURFACE_TEXTURE_LABELS.woodType[value]))}
                        disabled={disabled || busy}
                        onChange={(value) => {
                          const woodType = value as SurfaceTextureSettings["woodType"];
                          set({ woodType, ringWidth: WOOD_RINGS[woodType] });
                        }}
                      />
                      <SelectProperty
                        type="select"
                        label={t("inspector.surfaceWoodCut")}
                        value={settings.woodCut}
                        options={options(SURFACE_TEXTURE_WOOD_CUTS, (value) => t(SURFACE_TEXTURE_LABELS.woodCut[value]))}
                        hint={t(SURFACE_TEXTURE_LABELS.woodCutHint[settings.woodCut])}
                        disabled={disabled || busy}
                        onChange={(value) => set({ woodCut: value as SurfaceTextureSettings["woodCut"] })}
                      />
                    </>
                  ) : (
                    range(
                      "surfaceSpacing",
                      t(once ? "inspector.surfaceImageWidth" : (SURFACE_SPACING_LABEL[settings.pattern] ?? "inspector.surfaceSpacing")),
                      settings.spacing,
                      [SURFACE_TEXTURE_LIMITS.spacing[0], image ? SURFACE_TEXTURE_LIMITS.spacing[1] : 50],
                      0.1,
                      (spacing) => set({ spacing }),
                    )
                  )}
                  {bark || wood ? (
                    <>
                      <ToggleProperty
                        label={t("inspector.surfaceEndRings")}
                        value={endRings}
                        disabled={disabled || busy}
                        onChange={(on) => set({ topFree: on ? 0 : SURFACE_TEXTURE_DEFAULTS.topFree, bottomFree: on ? 0 : SURFACE_TEXTURE_DEFAULTS.bottomFree })}
                      />
                      {wood || endRings ? range("surfaceRingWidth", t("inspector.surfaceRingWidth"), settings.ringWidth, [SURFACE_TEXTURE_LIMITS.ringWidth[0], 10], 0.1, (ringWidth) => set({ ringWidth })) : null}
                    </>
                  ) : null}
                  {image ? (
                    <>
                      {range("surfaceTileHeight", t(once ? "inspector.surfaceImageHeight" : "inspector.surfaceTileHeight"), settings.tileHeight, SURFACE_TEXTURE_LIMITS.tileHeight, 0.5, (tileHeight) => set({ tileHeight }))}
                      <SelectProperty
                        type="select"
                        label={t("inspector.surfaceImageTiling")}
                        value={settings.imageTiling}
                        options={options(SURFACE_TEXTURE_TILINGS, (value) => t(SURFACE_TEXTURE_LABELS.tiling[value]))}
                        disabled={disabled || busy}
                        // Once starts no wider than 40 mm: a tile is often wider than the body it goes on.
                        onChange={(value) => set({ imageTiling: value as SurfaceTextureSettings["imageTiling"], ...(value === "once" && settings.spacing > 40 ? { spacing: 40 } : {}) })}
                      />
                      {/* Once: where its middle goes, as for a text; it turns with the image's own turn. */}
                      {once ? range("surfaceTextAround", t("inspector.surfaceTextAround"), settings.textAround, SURFACE_TEXTURE_LIMITS.textAround, 1, (textAround) => set({ textAround })) : null}
                      {once ? range("surfaceTextHeight", t("inspector.surfaceTextHeight"), settings.textHeight, SURFACE_TEXTURE_LIMITS.textHeight, 1, (textHeight) => set({ textHeight })) : null}
                      {once ? range("surfaceImageTurn", t("inspector.surfaceImageTurn"), settings.imageTurn, SURFACE_TEXTURE_LIMITS.imageTurn, 1, (imageTurn) => set({ imageTurn })) : null}
                      <ToggleProperty label={t("inspector.surfaceImageInvert")} value={settings.imageInvert} disabled={disabled || busy} onChange={(imageInvert) => set({ imageInvert })} />
                      <p className="cylinder-wrap-hint">{t(once ? "inspector.surfaceImageOnceHint" : "inspector.surfaceImageHint")}</p>
                    </>
                  ) : null}
                  {carbon ? (
                    <>
                      {range("surfaceCarbonCross", t("inspector.surfaceCarbonCross"), settings.carbonCross, [SURFACE_TEXTURE_LIMITS.carbonCross[0], 10], 0.1, (carbonCross) => set({ carbonCross }))}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceCarbonHint")}</p>
                    </>
                  ) : null}
                  {bricks ? (
                    <>
                      {range("surfaceBrickHeight", t("inspector.surfaceBrickHeight"), settings.brickHeight, [SURFACE_TEXTURE_LIMITS.brickHeight[0], 30], 0.1, (brickHeight) => set({ brickHeight }))}
                      {range("surfaceBrickJoint", t("inspector.surfaceBrickJoint"), settings.brickJoint, [SURFACE_TEXTURE_LIMITS.brickJoint[0], 5], 0.05, (brickJoint) => set({ brickJoint }))}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceBrickHint")}</p>
                    </>
                  ) : null}
                  {siding ? (
                    <>
                      {percent("surfaceSidingLap", t("inspector.surfaceSidingLap"), settings.sidingLap, (sidingLap) => set({ sidingLap }))}
                      {range("surfaceSidingGap", t("inspector.surfaceSidingGap"), settings.sidingGap, [SURFACE_TEXTURE_LIMITS.sidingGap[0], 3], 0.05, (sidingGap) => set({ sidingGap }))}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceSidingHint")}</p>
                    </>
                  ) : null}
                  {timber ? (
                    <>
                      {range("surfaceTimberHeight", t("inspector.surfaceTimberHeight"), settings.timberHeight, [SURFACE_TEXTURE_LIMITS.timberHeight[0], 100], 0.5, (timberHeight) => set({ timberHeight }))}
                      {range("surfaceTimberBeam", t("inspector.surfaceTimberBeam"), settings.timberBeam, [SURFACE_TEXTURE_LIMITS.timberBeam[0], 10], 0.1, (timberBeam) => set({ timberBeam }))}
                      {range("surfaceTimberRails", t("inspector.surfaceTimberRails"), settings.timberRails, SURFACE_TEXTURE_LIMITS.timberRails, 1, (timberRails) => set({ timberRails }))}
                      {percent("surfaceTimberGrain", t("inspector.surfaceTimberGrain"), settings.timberGrain, (timberGrain) => set({ timberGrain }))}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceTimberGrainHint")}</p>
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceTimberHint")}</p>
                    </>
                  ) : null}
                  {roof ? (
                    <>
                      {range("surfaceRoofWidth", t("inspector.surfaceRoofWidth"), settings.roofWidth, [SURFACE_TEXTURE_LIMITS.roofWidth[0], 30], 0.1, (roofWidth) => set({ roofWidth }))}
                      {settings.roofType === "tiles" || settings.roofType === "sTile" || settings.roofType === "metal" ? null : range("surfaceRoofGap", t("inspector.surfaceRoofGap"), settings.roofGap, [SURFACE_TEXTURE_LIMITS.roofGap[0], 2], 0.05, (roofGap) => set({ roofGap }))}
                      {settings.roofType === "shakes" || settings.roofType === "slate" ? range("surfaceSeed", t("inspector.surfaceSeed"), settings.seed, [SURFACE_TEXTURE_LIMITS.seed[0], SURFACE_TEXTURE_LIMITS.seed[1]], 1, (seed) => set({ seed })) : null}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceRoofHint")}</p>
                    </>
                  ) : null}
                  {stones ? (
                    <>
                      {percent("surfaceStoneVary", t("inspector.surfaceStoneVary"), settings.stoneVary, (stoneVary) => set({ stoneVary }))}
                      {percent("surfaceStoneRound", t("inspector.surfaceStoneRound"), settings.stoneRound, (stoneRound) => set({ stoneRound }))}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceStoneRoundHint")}</p>
                      {range("surfaceStoneJoint", t("inspector.surfaceBrickJoint"), settings.stoneJoint, [SURFACE_TEXTURE_LIMITS.stoneJoint[0], 5], 0.05, (stoneJoint) => set({ stoneJoint }))}
                      {range("surfaceSeed", t("inspector.surfaceSeed"), settings.seed, [SURFACE_TEXTURE_LIMITS.seed[0], SURFACE_TEXTURE_LIMITS.seed[1]], 1, (seed) => set({ seed }))}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceStoneSeedHint")}</p>
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceStoneHint")}</p>
                    </>
                  ) : null}
                  {tiles ? (
                    <>
                      {range("surfaceTileGap", t("inspector.surfaceTileGap"), settings.tileGap, [SURFACE_TEXTURE_LIMITS.tileGap[0], 20], 0.1, (tileGap) => set({ tileGap }))}
                      <ToggleProperty label={t("inspector.surfaceTileFromBottom")} value={settings.tileFromBottom} disabled={disabled || busy} onChange={(tileFromBottom) => set({ tileFromBottom })} />
                      {settings.pattern === "squares" ? (
                        <>
                          {percent("surfaceTileChecker", t("inspector.surfaceTileChecker"), settings.tileChecker, (tileChecker) => set({ tileChecker }))}
                          <p className="cylinder-wrap-hint">{t("inspector.surfaceTileCheckerHint")}</p>
                        </>
                      ) : null}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceTileHint")}</p>
                    </>
                  ) : null}
                  {settings.pattern === "cells" || settings.pattern === "hammered" || settings.pattern === "topographic" || inSpace ? (
                    <>
                      {range("surfaceSeed", t("inspector.surfaceSeed"), settings.seed, [SURFACE_TEXTURE_LIMITS.seed[0], SURFACE_TEXTURE_LIMITS.seed[1]], 1, (seed) => set({ seed }))}
                      <p className="cylinder-wrap-hint">{t(settings.pattern === "hammered" ? "inspector.surfaceHammeredHint" : settings.pattern === "topographic" ? "inspector.surfaceTopographicHint" : wrinkle ? "inspector.surfaceWrinkleHint" : "inspector.surfaceSeedHint")}</p>
                    </>
                  ) : null}
                </>
              )}
              {settings.pattern === "bumps" ? (
                <>
                  <SelectProperty
                    type="select"
                    label={t("inspector.surfaceBumpShape")}
                    value={settings.profile}
                    options={options(BUMP_SHAPES, (value) => t(SURFACE_TEXTURE_LABELS.bumpShape[value]))}
                    disabled={disabled || busy}
                    onChange={(value) => set({ profile: value as SurfaceTextureSettings["profile"] })}
                  />
                  {/* Laid evenly, the bumps lie round points spread over the surface: no rows to choose. */}
                  {settings.projection === "even" ? null : (
                    <SelectProperty
                      type="select"
                      label={t("inspector.surfaceBumpGrid")}
                      value={settings.bumpGrid}
                      options={options(SURFACE_TEXTURE_BUMP_GRIDS, (value) => t(SURFACE_TEXTURE_LABELS.bumpGrid[value]))}
                      disabled={disabled || busy}
                      onChange={(value) => set({ bumpGrid: value as SurfaceTextureSettings["bumpGrid"] })}
                    />
                  )}
                </>
              ) : null}
              {range("surfaceDepth", t(timber ? "inspector.surfaceDepthTimber" : "inspector.surfaceDepth"), settings.depth, SURFACE_TEXTURE_LIMITS.depth, 0.05, (depth) => set({ depth }))}
              <SelectProperty
                type="select"
                label={t("inspector.surfaceDirection")}
                value={settings.direction}
                options={options(SURFACE_TEXTURE_DIRECTIONS, (value) => t(SURFACE_TEXTURE_LABELS.direction[value]))}
                disabled={disabled || busy}
                onChange={(value) => set({ direction: value as SurfaceTextureSettings["direction"] })}
              />
              {cracks ? (
                <>
                  {/* The gold: a part of its own in the notch, for a second filament. */}
                  <ToggleProperty
                    label={t("inspector.surfaceCrackGold")}
                    value={settings.crackGold}
                    disabled={disabled || busy}
                    // The gold is the cracks' part of its own: the first layer's gold and the pattern part go one or the other.
                    onChange={(crackGold) => set({ crackGold, ...(crackGold ? { direction: "inward" as const, ...(shownLayer === 0 ? { patternPart: false } : {}) } : {}) })}
                  />
                  {settings.crackGold ? range("surfaceCrackRecess", t("inspector.surfaceCrackRecess"), settings.crackRecess, SURFACE_TEXTURE_LIMITS.crackRecess, 0.05, (crackRecess) => set({ crackRecess })) : null}
                  {settings.crackGold ? <p className="cylinder-wrap-hint">{t("inspector.surfaceCrackGoldHint")}</p> : null}
                </>
              ) : placedHere ? null : inSpace ? (
                <p className="cylinder-wrap-hint">{t(wrinkle ? "inspector.surfaceWrinkleSpaceHint" : "inspector.surfaceGrainHint")}</p>
              ) : wood ? (
                <p className="cylinder-wrap-hint">{t("inspector.surfaceWoodHint")}</p>
              ) : (
                <SelectProperty
                  type="select"
                  label={t("inspector.surfaceProjection")}
                  value={settings.projection}
                  // Laid evenly is only for patterns without a direction (see SURFACE_TEXTURE_EVEN_PATTERNS).
                  options={options(SURFACE_TEXTURE_PROJECTIONS.filter((value) => value !== "even" || SURFACE_TEXTURE_EVEN_PATTERNS.includes(settings.pattern)), (value) => t(SURFACE_TEXTURE_LABELS.projection[value]))}
                  hint={t(SURFACE_TEXTURE_LABELS.projectionHint[settings.projection])}
                  disabled={disabled || busy}
                  onChange={(value) => set({ projection: value as SurfaceTextureSettings["projection"] })}
                />
              )}
              {/* A board's pith runs along its longest side: only a log asks for its axis. */}
              {!inSpace && !(wood && settings.woodCut !== "log") && (cracks || placedHere || wood || (settings.projection !== "allRound" && settings.projection !== "even")) ? (
                <SelectProperty
                  type="select"
                  label={t("inspector.surfaceAxis")}
                  value={settings.axis}
                  options={options(SURFACE_TEXTURE_AXES, (value) => value.toUpperCase())}
                  disabled={disabled || busy}
                  onChange={(value) => set({ axis: value as SurfaceTextureSettings["axis"] })}
                />
              ) : null}
              {/* The pattern as a part of its own, in a colour of its own: a bundle of the body and the pattern. */}
              <ToggleProperty
                label={t("inspector.surfacePatternPart")}
                value={patternPart}
                disabled={disabled || busy}
                onChange={(on) => setFirst({ patternPart: on, ...(on ? { crackGold: false } : {}) })}
              />
              {patternPart ? (
                <>
                  {/* As the colour card's own colour: the picker in a pill with the colour's code, beside its name. */}
                  <label className="select-property surface-pattern-color">
                    <span>{t("inspector.surfacePatternColor")}</span>
                    <span className={disabled || busy ? "custom-color disabled" : "custom-color"}>
                      <CustomColorInput color={patternColor} disabled={disabled || busy} onCommit={(color) => setFirst({ patternColor: color })} onInteractionActiveChange={onInteractionActiveChange} />
                      <span>{patternColor.toUpperCase()}</span>
                    </span>
                  </label>
                  <p className="cylinder-wrap-hint">
                    {t(patternWay === "outward" ? "inspector.surfacePatternRaisedHint" : patternWay === "inward" ? "inspector.surfacePatternCutHint" : "inspector.surfacePatternWayHint")}
                  </p>
                </>
              ) : null}
              {/* Where it goes: every face, or only the faces clicked in the view (a text goes where it is put). An image
                  once goes onto the picked faces too, its middle on them where Around and Height aim past them (#1206, #1462).
                  A region drawn on a face takes the place of the faces (Discussion #1579). */}
              {text || !onFacePick || settings.region ? null : (
                <>
                  <p className={`cylinder-wrap-hint ${needsFaces ? "surface-layer-missing" : ""}`}>
                    {picked
                      ? t("inspector.surfaceFacesSome", { count: settings.faces.length })
                      : needsFaces
                        ? t("inspector.surfaceLayerNeedsFaces")
                        : layers.length > 1
                          ? t("inspector.surfaceFacesRest")
                          : t("inspector.surfaceFacesAll")}
                  </p>
                  <button
                    className={`inspector-action-button ${facePicking ? "active" : ""}`}
                    type="button"
                    aria-pressed={facePicking}
                    disabled={disabled || busy}
                    onClick={() => onFacePick(facePicking ? null : settings.faces, settings.edgeAngle)}
                  >
                    <MousePointerClick size={17} strokeWidth={2.5} />
                    <span>{t(facePicking ? "inspector.surfaceFacesDone" : "inspector.surfaceFacesPick")}</span>
                  </button>
                  {picked && !facePicking ? (
                    <button
                      className={`inspector-action-button ${facesShown ? "active" : ""}`}
                      type="button"
                      aria-pressed={facesShown}
                      disabled={disabled || busy}
                      onClick={() => onFacePick(facesShown ? null : settings.faces, settings.edgeAngle, true)}
                    >
                      {facesShown ? <EyeOff size={17} strokeWidth={2.5} /> : <Eye size={17} strokeWidth={2.5} />}
                      <span>{t(facesShown ? "inspector.surfaceFacesShowDone" : "inspector.surfaceFacesShow")}</span>
                    </button>
                  ) : null}
                  {facesShown ? <p className="cylinder-wrap-hint">{t("inspector.surfaceFacesShowHint")}</p> : null}
                  {picked && shownLayer === 0 ? (
                    <button
                      className="inspector-action-button"
                      type="button"
                      disabled={disabled || busy}
                      onClick={() => {
                        set({ faces: [] });
                        if (facePicking) onFacePick([], settings.edgeAngle);
                        else if (facesShown) onFacePick(null, settings.edgeAngle);
                      }}
                    >
                      <RotateCcw size={17} strokeWidth={2.5} />
                      <span>{t("inspector.surfaceFacesClear")}</span>
                    </button>
                  ) : null}
                  {facePicking ? <p className="cylinder-wrap-hint">{t("inspector.surfaceFacesPickHint")}</p> : null}
                </>
              )}
              {/* The edges and the frame round the pattern together, in sight and not under More (Discussion #2281): how the
                  side meets the top, which edges stay smooth, how far the pattern keeps away from them and how it fades in. */}
              <div className="property-subheading">
                <span>{t("inspector.surfaceEdgesGroup")}</span>
              </div>
              {placedHere ? null : (
                <>
                  {/* Where the side meets a patterned top or bottom: sharp, the side's rows running over (ring patterns), a border. */}
                  {settings.projection !== "allRound" && settings.projection !== "flat" && settings.projection !== "even" && !inSpace && !cracks && !wood && settings.pattern !== "text" ? (
                    <>
                      <SelectProperty
                        type="select"
                        label={t("inspector.surfaceCapEdge")}
                        value={capEdgeShown}
                        options={options(SURFACE_TEXTURE_CAP_EDGES.filter((value) => ringPattern || (value !== "over" && value !== "fold")), (value) => t(SURFACE_TEXTURE_LABELS.capEdge[value]))}
                        disabled={disabled || busy}
                        onChange={(value) => set({ capEdge: value as SurfaceTextureSettings["capEdge"] })}
                      />
                      {/* What the chosen edge does, one line under the whole row: the long label leaves the hint column too narrow. */}
                      <p className="cylinder-wrap-hint">{t(SURFACE_TEXTURE_LABELS.capEdgeHint[capEdgeShown])}</p>
                    </>
                  ) : null}
                  <ToggleProperty label={t("inspector.surfaceKeepEdges")} value={settings.keepEdges} disabled={disabled || busy} onChange={(keepEdges) => set({ keepEdges })} />
                </>
              )}
              {range("surfaceMargin", t("inspector.surfaceMargin"), settings.margin, SURFACE_TEXTURE_LIMITS.margin, 0.5, (margin) => set({ margin }))}
              <p className="cylinder-wrap-hint">{t("inspector.surfaceMarginHint")}</p>
              {range("surfaceFade", t("inspector.surfaceFade"), settings.fade, SURFACE_TEXTURE_LIMITS.fade, 0.1, (fade) => set({ fade }))}
              <p className="cylinder-wrap-hint">{t("inspector.surfaceFadeHint")}</p>
              {/* Or a region drawn on a face (Discussion #1579): the pattern only inside it, the rest of the face smooth or
                  another layer's. Several layers can each have one on the same face. */}
              {text || !onRegionDraw ? null : (
                <>
                  <p className="cylinder-wrap-hint">
                    {settings.region ? t("inspector.surfaceRegionSome", { count: settings.region.points.length }) : t("inspector.surfaceRegionNone")}
                  </p>
                  <button
                    className={`inspector-action-button ${regionDrawing ? "active" : ""}`}
                    type="button"
                    aria-pressed={regionDrawing}
                    disabled={disabled || busy}
                    onClick={() => drawRegion(!regionDrawing)}
                  >
                    <Lasso size={17} strokeWidth={2.5} />
                    <span>{t(regionDrawing ? "inspector.surfaceRegionStop" : settings.region ? "inspector.surfaceRegionAgain" : "inspector.surfaceRegionDraw")}</span>
                  </button>
                  {settings.region ? (
                    <button
                      className="inspector-action-button"
                      type="button"
                      disabled={disabled || busy}
                      onClick={() => {
                        set({ region: null });
                        if (regionDrawing) onRegionDraw(false);
                      }}
                    >
                      <RotateCcw size={17} strokeWidth={2.5} />
                      <span>{t("inspector.surfaceRegionClear")}</span>
                    </button>
                  ) : null}
                  {regionDrawing ? <p className="cylinder-wrap-hint">{t("inspector.surfaceRegionDrawHint")}</p> : null}
                </>
              )}
              {shownLayer > 0 ? (
                <button className="inspector-action-button" type="button" disabled={disabled || busy} onClick={() => removeLayer(shownLayer)}>
                  <Trash2 size={17} strokeWidth={2.5} />
                  <span>{t("inspector.surfaceLayerRemove")}</span>
                </button>
              ) : null}
              <button className="name-tag-more" type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((current) => !current)}>
                <ChevronDown className={moreOpen ? "open" : ""} size={15} strokeWidth={2.6} />
                <span>{t(moreOpen ? "inspector.less" : "inspector.more")}</span>
              </button>
              {moreOpen ? (
                <>
                  {cracks ? (
                    <>
                      {percent("surfaceCrackBranch", t("inspector.surfaceCrackBranch"), settings.crackBranch, (crackBranch) => set({ crackBranch }))}
                      {percent("surfaceCrackJag", t("inspector.surfaceCrackJag"), settings.crackJag, (crackJag) => set({ crackJag }))}
                      {percent("surfaceCrackRough", t("inspector.surfaceCrackRough"), settings.crackRough, (crackRough) => set({ crackRough }))}
                      {range("surfaceCrackSeed", t("inspector.surfaceCrackSeed"), settings.crackSeed, [0, 999], 1, (crackSeed) => set({ crackSeed }))}
                      <p className="cylinder-wrap-hint">{t("inspector.surfaceCrackSeedHint")}</p>
                    </>
                  ) : bark || wood ? (
                    <>
                      {wood ? range("surfaceWoodKnots", t("inspector.surfaceWoodKnots"), settings.woodKnots, SURFACE_TEXTURE_LIMITS.woodKnots, 1, (woodKnots) => set({ woodKnots })) : null}
                      {wood ? percent("surfaceWoodWobble", t("inspector.surfaceWoodWobble"), settings.woodWobble, (woodWobble) => set({ woodWobble })) : null}
                      {range("surfaceSeed", t("inspector.surfaceSeed"), settings.seed, [SURFACE_TEXTURE_LIMITS.seed[0], SURFACE_TEXTURE_LIMITS.seed[1]], 1, (seed) => set({ seed }))}
                      <p className="cylinder-wrap-hint">{t(wood ? "inspector.surfaceWoodSeedHint" : "inspector.surfaceBarkSeedHint")}</p>
                    </>
                  ) : text || grain ? null : image ? (
                    <>
                      {once ? null : range("surfaceImageTurn", t("inspector.surfaceImageTurn"), settings.imageTurn, SURFACE_TEXTURE_LIMITS.imageTurn, 1, (imageTurn) => set({ imageTurn }))}
                      {range("surfaceImageBlur", t("inspector.surfaceImageBlur"), settings.imageBlur, SURFACE_TEXTURE_LIMITS.imageBlur, 1, (imageBlur) => set({ imageBlur }))}
                    </>
                  ) : bricks ? (
                    <>
                      {percent("surfaceBrickVary", t("inspector.surfaceBrickVary"), settings.brickVary, (brickVary) => set({ brickVary }))}
                      {settings.brickVary > 0 ? (
                        <>
                          {range("surfaceSeed", t("inspector.surfaceSeed"), settings.seed, [SURFACE_TEXTURE_LIMITS.seed[0], SURFACE_TEXTURE_LIMITS.seed[1]], 1, (seed) => set({ seed }))}
                          <p className="cylinder-wrap-hint">{t("inspector.surfaceBrickVaryHint")}</p>
                        </>
                      ) : null}
                    </>
                  ) : tiles || siding || timber || stones || roof ? null : (
                    range(
                      "surfaceCoverage",
                      t(SURFACE_COVERAGE_LABEL[settings.pattern] ?? "inspector.surfaceCoverage"),
                      Math.round(settings.width * 100),
                      [SURFACE_TEXTURE_LIMITS.width[0] * 100, 100],
                      1,
                      (share) => set({ width: share / 100 }),
                    )
                  )}
                  {placedHere ? null : (
                    <>
                      {settings.pattern === "bumps" || grain || image || bark || wood || siding || timber || stones || roof ? null : (
                        <SelectProperty
                          type="select"
                          label={t("inspector.surfaceProfile")}
                          value={settings.profile}
                          options={options(SURFACE_TEXTURE_PROFILES, (value) => t(SURFACE_TEXTURE_LABELS.profile[value]))}
                          // Squares and triangles: what the profile makes of a tile.
                          hint={tiles ? t("inspector.surfaceTileProfileHint") : undefined}
                          disabled={disabled || busy}
                          onChange={(value) => set({ profile: value as SurfaceTextureSettings["profile"] })}
                        />
                      )}
                      {striped ? range("surfaceAngle", t("inspector.surfaceAngle"), settings.angle, SURFACE_TEXTURE_LIMITS.angle, 1, (angle) => set({ angle })) : null}
                      {/* Top and bottom: grooves, rope and knitting in rows or rings, and the pattern's direction there. */}
                      {ringPattern && settings.projection !== "allRound" && settings.projection !== "flat" ? (
                        <>
                          <SelectProperty
                            type="select"
                            label={t("inspector.surfaceCapStyle")}
                            value={settings.capStyle}
                            options={options(SURFACE_TEXTURE_CAP_STYLES, (value) => t(SURFACE_TEXTURE_LABELS.capStyle[value]))}
                            hint={t("inspector.surfaceCapStyleHint")}
                            disabled={disabled || busy}
                            onChange={(value) => set({ capStyle: value as SurfaceTextureSettings["capStyle"] })}
                          />
                        </>
                      ) : null}
                      {inSpace || cracks || bricks || tiles || timber || stones || wood || bark ? null : (
                        <>
                          {range("surfaceFaceTurn", t("inspector.surfaceFaceTurn"), settings.faceTurn, SURFACE_TEXTURE_LIMITS.faceTurn, 1, (faceTurn) => set({ faceTurn }))}
                          <p className="cylinder-wrap-hint">{t("inspector.surfaceFaceTurnHint")}</p>
                        </>
                      )}
                      {/* Picked faces say where it goes: walls, top, bottom and the height band then do not count. */}
                      {picked ? null : (
                        <>
                          <ToggleProperty label={t("inspector.surfaceOutside")} value={settings.outside} disabled={disabled || busy} onChange={(outside) => set({ outside })} />
                          <ToggleProperty label={t("inspector.surfaceInside")} value={settings.inside} disabled={disabled || busy} onChange={(inside) => set({ inside })} />
                          {range("surfaceBottomFree", t("inspector.surfaceBottomFree"), settings.bottomFree, SURFACE_TEXTURE_LIMITS.bottomFree, 1, (bottomFree) => set({ bottomFree }))}
                          {range("surfaceTopFree", t("inspector.surfaceTopFree"), settings.topFree, SURFACE_TEXTURE_LIMITS.topFree, 1, (topFree) => set({ topFree }))}
                          {range("surfaceZoneFrom", t("inspector.surfaceZoneFrom"), settings.zoneFrom, SURFACE_TEXTURE_LIMITS.zoneFrom, 1, (zoneFrom) => set({ zoneFrom }))}
                          {range("surfaceZoneTo", t("inspector.surfaceZoneTo"), settings.zoneTo, SURFACE_TEXTURE_LIMITS.zoneTo, 1, (zoneTo) => set({ zoneTo }))}
                        </>
                      )}
                    </>
                  )}
                  <SelectProperty
                    type="select"
                    label={t("inspector.surfaceDetail")}
                    value={settings.detail}
                    options={options(SURFACE_TEXTURE_DETAILS, (value) => t(SURFACE_TEXTURE_LABELS.detail[value]))}
                    disabled={disabled || busy}
                    onChange={(value) => set({ detail: value as SurfaceTextureSettings["detail"] })}
                  />
                  <p className="cylinder-wrap-hint">{t("inspector.surfaceMaskTip")}</p>
                </>
              ) : null}
              <p className="cylinder-wrap-hint">
                {applied ? t("inspector.surfaceChangeHint", { pattern: appliedPatterns }) : t("inspector.surfaceHint")}
                <GuideHelpLink section="surfaceTexture" className="inspector-help-link" />
              </p>
              {/* A look only (Discussion #1972): the relief is hard to make out on a white body. */}
              {applied && onTextureLookChange ? (
                <>
                  <ToggleProperty label={t("inspector.surfaceLook")} value={textureLook} disabled={busy} onChange={onTextureLookChange} />
                  {textureLook ? <p className="cylinder-wrap-hint">{t("inspector.surfaceLookHint")}</p> : null}
                </>
              ) : null}
              {/* The button that makes the texture stays in sight at the bottom of the panel while the long card scrolls (Discussion #1972). */}
              <div className="surface-texture-actions">
                {layerWithoutFaces > 0 ? (
                  <p className="cylinder-wrap-hint surface-layer-missing" role="status">{t("inspector.surfaceLayerNeedsFacesNumber", { number: layerWithoutFaces + 1 })}</p>
                ) : null}
                <button className="inspector-action-button" type="button" disabled={disabled || busy || layerWithoutFaces > 0} onClick={apply}>
                  <Waves size={17} strokeWidth={2.5} />
                  <span>{t(busy ? "inspector.surfaceWorking" : applied ? "inspector.surfaceChange" : "inspector.surfaceApply")}</span>
                </button>
              </div>
              {applied ? (
                <button className="inspector-action-button" type="button" disabled={disabled || busy} onClick={onRemove}>
                  <Eraser size={17} strokeWidth={2.5} />
                  <span>{t("inspector.surfaceRemove")}</span>
                </button>
              ) : null}
              {applied ? (
                <div className="surface-texture-copy">
                  <button className="inspector-action-button" type="button" disabled={disabled || busy} onClick={copyTexture}>
                    <Copy size={17} strokeWidth={2.5} />
                    <span>{t("inspector.surfaceCopy")}</span>
                  </button>
                  <button
                    className="inspector-action-button"
                    type="button"
                    disabled={disabled || busy || !copied}
                    title={copied ? t("inspector.surfacePasteTitle", { pattern: surfacePatternLabel(copied.pattern) }) : t("inspector.surfacePasteNone")}
                    onClick={pasteTexture}
                  >
                    <ClipboardPaste size={17} strokeWidth={2.5} />
                    <span>{t("inspector.surfacePaste")}</span>
                  </button>
                </div>
              ) : null}
              {applied && copiedNote && copied ? <p className="cylinder-wrap-hint" role="status">{t("inspector.surfaceCopied", { pattern: surfacePatternLabel(copied.pattern) })}</p> : null}
              <div className="property-defaults-actions surface-texture-defaults">
                <button type="button" disabled={disabled || busy || sameAsDefault} title={t("inspector.surfaceSaveDefaultHint")} onClick={saveDefault}>
                  {t("inspector.saveDefaults")}
                </button>
                <button type="button" disabled={busy || !savedDefault} title={t("inspector.surfaceResetDefaultHint")} onClick={resetDefault}>
                  {t("inspector.resetDefaults")}
                </button>
              </div>
              {defaultNote ? (
                <p className="cylinder-wrap-hint" role="status">
                  {defaultNote.kind === "reset" ? t("inspector.surfaceDefaultReset") : t(defaultNote.kind === "saved" ? "inspector.surfaceDefaultSaved" : "inspector.surfaceDefaultNotKept", { pattern: surfacePatternLabel(defaultNote.pattern) })}
                </p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function BentTubeSegmentsCard({
  shape,
  workspace,
  locked,
  onUpdate,
  onInteractionActiveChange,
  onSegmentChange,
}: {
  shape: WorkplaneShape;
  workspace: WorkplaneWorkspaceSettings;
  locked: boolean;
  onUpdate: ShapeInspectorUpdate;
  onInteractionActiveChange?: (active: boolean) => void;
  onSegmentChange?: (shapeId: string, segment: number | null) => void;
}) {
  const [open, setOpen] = useState(true);
  const [selected, setSelected] = useState(0);
  const fields = normalizedBentTubeFields(shape);
  const segments = fields.bentTubeSegments;
  const index = Math.min(selected, segments.length - 1);
  const segment = segments[index];
  const minRadius = minBentTubeBendRadius(fields.bentTubeProfile, fields.bentTubeSize, fields.bentTubeQuality, fields.bentTubeProfileWidth, fields.bentTubeWall);
  const selfIntersectionKey = JSON.stringify([fields.bentTubeProfile, fields.bentTubeSize, fields.bentTubeProfileWidth, fields.bentTubeQuality, segments, fields.bentTubeWall]);
  const selfIntersects = useMemo(() => {
    const [bentTubeProfile, bentTubeSize, bentTubeProfileWidth, bentTubeQuality, bentTubeSegments, bentTubeWall] = JSON.parse(selfIntersectionKey);
    return bentTubeSelfIntersects({ bentTubeProfile, bentTubeSize, bentTubeProfileWidth, bentTubeQuality, bentTubeSegments, bentTubeWall });
  }, [selfIntersectionKey]);

  useEffect(() => setSelected(0), [shape.id]);

  // While the card is worked in - the pointer over it, or one of its fields in use - the chosen segment is lit up on
  // the tube itself. Lit all the time the tube was selected, the sleeve looked like a stray part round it (#2434).
  const shapeId = shape.id;
  // The card is made afresh for every tube (its key), so it starts from where the pointer and the focus are now:
  // a tube copied or undone under a still pointer, or a field kept in use while another tube is picked.
  const cardRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    setFocused(card.contains(document.activeElement));
    // The browser marks a new element as hovered only a frame or two after it is put in, so ask again then.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setHovered(card.matches(":hover")));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const lit = open && (hovered || focused);
  useEffect(() => {
    onSegmentChange?.(shapeId, lit ? index : null);
    return () => onSegmentChange?.(shapeId, null);
  }, [index, lit, onSegmentChange, shapeId]);

  const writeSegments = (next: typeof segments) => onUpdate(bentTubeParameterPatch(shape, { bentTubeSegments: next }));
  const changeSegment = (changes: Partial<(typeof segments)[number]>) => {
    writeSegments(segments.map((entry, position) => (position === index ? { ...entry, ...changes } : entry)));
  };
  const properties: ShapePropertyConfig[] = [
    {
      type: "select",
      id: "bentTubeSegment",
      label: t("prop.bentTubeSegment"),
      value: String(index),
      options: segments.map((_entry, position) => ({ value: String(position), label: t("bentTube.segmentNumber", { number: position + 1 }) })),
      onChange: (value) => setSelected(Number(value)),
    },
    {
      id: "bentTubeSegmentLength",
      label: t("prop.bentTubeSegmentLength"),
      value: segment.length,
      min: 0,
      max: 200,
      step: 0.5,
      onChange: (value) => changeSegment({ length: value }),
    },
    {
      id: "bentTubeBendAngle",
      label: t("prop.bentTubeBendAngle"),
      value: segment.bendAngle,
      min: -MAX_BENT_TUBE_BEND_ANGLE,
      max: MAX_BENT_TUBE_BEND_ANGLE,
      step: 1,
      onChange: (value) => changeSegment({ bendAngle: value }),
    },
    {
      id: "bentTubeBendRadius",
      label: t("prop.bentTubeBendRadius"),
      value: segment.bendRadius,
      min: minRadius,
      max: Math.max(100, minRadius + 50),
      step: 0.5,
      onChange: (value) => changeSegment({ bendRadius: value }),
    },
    {
      id: "bentTubeRoll",
      label: t("prop.bentTubeRoll"),
      value: segment.roll,
      min: -MAX_BENT_TUBE_ROLL,
      max: MAX_BENT_TUBE_ROLL,
      step: 1,
      onChange: (value) => changeSegment({ roll: value }),
    },
  ];

  return (
    <div
      ref={cardRef}
      className={`property-card ${open ? "" : "collapsed"}`}
      onPointerEnter={() => setHovered(true)}
      onPointerMove={() => {
        if (!hovered) setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <button
        className="property-card-header"
        type="button"
        aria-expanded={open}
        aria-controls={`bent-tube-segments-${shape.id}`}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{t("inspector.bentTubeSegments")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list" id={`bent-tube-segments-${shape.id}`}>
          <ShapePropertyRows properties={properties} workspace={workspace} disabled={locked} onInteractionActiveChange={onInteractionActiveChange} />
          <div className="bent-tube-segment-actions">
            <button
              className="inspector-action-button"
              type="button"
              disabled={locked || segments.length >= MAX_BENT_TUBE_SEGMENTS}
              onClick={() => {
                const added = { length: 20, bendAngle: 0, bendRadius: segment.bendRadius, roll: 0 };
                writeSegments([...segments.slice(0, index + 1), added, ...segments.slice(index + 1)]);
                setSelected(index + 1);
              }}
            >
              {t("bentTube.addSegment")}
            </button>
            <button
              className="inspector-action-button"
              type="button"
              disabled={locked || segments.length <= 1}
              onClick={() => {
                writeSegments(segments.filter((_entry, position) => position !== index));
                setSelected(Math.max(0, index - 1));
              }}
            >
              {t("bentTube.removeSegment")}
            </button>
          </div>
          {selfIntersects ? <p className="bent-tube-warning" role="status">{t("bentTube.selfIntersects")}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Where a compartment label sits along its side: towards -x on a back or front side, towards the back on a left or right one. */
const GRIDFINITY_LABEL_ALIGN_OPTIONS: Record<"across" | "deep", Array<{ value: NonNullable<GridfinityCompartmentLabel["align"]>; label: MessageKey }>> = {
  across: [{ value: "start", label: "gridfinity.alignLeft" }, { value: "middle", label: "gridfinity.alignMiddle" }, { value: "end", label: "gridfinity.alignRight" }],
  deep: [{ value: "start", label: "gridfinity.alignBack" }, { value: "middle", label: "gridfinity.alignMiddle" }, { value: "end", label: "gridfinity.alignFront" }],
};
/** A side's opening rows (#455): their ids and their names. */
const GRIDFINITY_OPENING_KEYS: Record<GridfinityWall, { depth: string; width: string; position: string; distance: string; depthLabel: MessageKey; widthLabel: MessageKey; positionLabel: MessageKey; distanceLabel: MessageKey }> = {
  back: { depth: "gridfinityOpeningDepthBack", width: "gridfinityOpeningWidthBack", position: "gridfinityOpeningPositionBack", distance: "gridfinityOpeningDistanceBack", depthLabel: "prop.gridfinityOpeningDepthBack", widthLabel: "prop.gridfinityOpeningWidthBack", positionLabel: "prop.gridfinityOpeningPositionBack", distanceLabel: "prop.gridfinityOpeningDistanceBack" },
  front: { depth: "gridfinityOpeningDepthFront", width: "gridfinityOpeningWidthFront", position: "gridfinityOpeningPositionFront", distance: "gridfinityOpeningDistanceFront", depthLabel: "prop.gridfinityOpeningDepthFront", widthLabel: "prop.gridfinityOpeningWidthFront", positionLabel: "prop.gridfinityOpeningPositionFront", distanceLabel: "prop.gridfinityOpeningDistanceFront" },
  left: { depth: "gridfinityOpeningDepthLeft", width: "gridfinityOpeningWidthLeft", position: "gridfinityOpeningPositionLeft", distance: "gridfinityOpeningDistanceLeft", depthLabel: "prop.gridfinityOpeningDepthLeft", widthLabel: "prop.gridfinityOpeningWidthLeft", positionLabel: "prop.gridfinityOpeningPositionLeft", distanceLabel: "prop.gridfinityOpeningDistanceLeft" },
  right: { depth: "gridfinityOpeningDepthRight", width: "gridfinityOpeningWidthRight", position: "gridfinityOpeningPositionRight", distance: "gridfinityOpeningDistanceRight", depthLabel: "prop.gridfinityOpeningDepthRight", widthLabel: "prop.gridfinityOpeningWidthRight", positionLabel: "prop.gridfinityOpeningPositionRight", distanceLabel: "prop.gridfinityOpeningDistanceRight" },
};
/** Why a compartment's label shelf is left out (#455): its side open in full, or switched open with a partial opening. */
const COMPARTMENT_LABEL_LEFT_OUT_HINTS: Record<"open" | "switched", MessageKey> = { open: "gridfinity.compartmentLabelOpenHint", switched: "gridfinity.compartmentLabelSwitchedHint" };
/** The note under a wall label's choice where it is set but not built (Discussion #2509); a built wedge's says its reach. */
const LABEL_OUTSIDE_STATE_HINTS: Partial<Record<ReturnType<typeof gridfinityLabelOutsideStates>[GridfinityWall], MessageKey>> = { blocked: "gridfinity.labelOutsideBlockedHint", solid: "gridfinity.labelOutsideSolidHint", shelf: "gridfinity.labelOutsideShelfHint", noRoom: "gridfinity.labelOutsideRoomHint", low: "gridfinity.labelWedgeLowHint" };
const GRIDFINITY_LABEL_SIDE_OPTIONS: Array<{ value: GridfinityWall; label: MessageKey }> = [
  { value: "back", label: "gridfinity.labelSideBack" },
  { value: "front", label: "gridfinity.labelSideFront" },
  { value: "left", label: "gridfinity.labelSideLeft" },
  { value: "right", label: "gridfinity.labelSideRight" },
];

/**
 * A Gridfinity bin's compartments (#554): how many each way, how thick and how high the dividers are, then a menu that picks one
 * divider each way and its slider that moves it, and menus for the row and the column that pick the compartment whose
 * label the rows under them set. Shown on every bin with room for dividers, so a bin of one compartment can be divided here.
 */
function GridfinityCompartmentsCard({
  shape,
  workspace,
  locked,
  defaults,
  onUpdate,
  onInteractionActiveChange,
}: {
  shape: WorkplaneShape;
  workspace: WorkplaneWorkspaceSettings;
  locked: boolean;
  /** What the counts, the thickness and the height are on a bin made new, for the reset arrows beside them. */
  defaults?: PropertyDefaultValues | null;
  onUpdate: ShapeInspectorUpdate;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const [open, setOpen] = useInspectorCard("gridfinityCompartments", true);
  const [chosen, setChosen] = useState({ x: 0, z: 0, row: 0, column: 0 });

  useEffect(() => setChosen({ x: 0, z: 0, row: 0, column: 0 }), [shape.id]);

  const fields = { ...shape, depth: shapeOverallFootprintDimensions(shape).depth };
  if (!gridfinityDividerFits(fields)) return null;
  const compartments = gridfinityCompartments(fields);
  const choose = (changes: Partial<typeof chosen>) => {
    // Safari gives a list no focus: a number still in its field is taken over while the rows are its compartment's. The
    // next one may have no such row at all.
    const active = document.activeElement;
    if (active instanceof HTMLElement && isTypingTarget(active) && !isNonTextControl(active)) active.blur();
    setChosen((current) => ({ ...current, ...changes }));
  };
  const counts = { x: gridfinityCompartmentCount(fields, "x"), z: gridfinityCompartmentCount(fields, "z") };
  // The reset arrow gives the divider height saved as the default, held to this bin's full height, or the full height when none is saved.
  const fullHeight = gridfinityDividerHeight({ ...fields, gridfinityDividerHeight: undefined });
  const savedHeight = defaults?.get("gridfinityDividerHeight");
  const cardDefaults = defaults && new Map(defaults).set("gridfinityDividerHeight", typeof savedHeight === "number" ? gridfinityDividerHeight({ ...fields, gridfinityDividerHeight: savedHeight }) : fullHeight);
  const countRow = (axis: GridfinityAxis, id: string, label: MessageKey, hint?: string): ShapePropertyConfig => {
    const max = gridfinityCompartmentMax(fields, axis);
    return { id, label: t(label), value: counts[axis], min: 1, max, step: 1, hint, onChange: (value) => onUpdate(gridfinityCompartmentCountPatch(axis, clamp(Math.round(value), 1, max))) };
  };
  const properties: ShapePropertyConfig[] = [
    countRow("x", "gridfinityCompartmentsX", "prop.gridfinityCompartmentsX"),
    countRow("z", "gridfinityCompartmentsZ", "prop.gridfinityCompartmentsZ", t(normalizeGridfinityType(fields.gridfinityType) === "tray" ? "gridfinity.compartmentsTrayHint" : "gridfinity.compartmentsHint")),
  ];
  if (compartments) {
    properties.push({ id: "gridfinityDividerThickness", label: t("prop.gridfinityDividerThickness"), value: gridfinityDividerThickness(fields), min: MIN_GRIDFINITY_DIVIDER_THICKNESS, max: MAX_GRIDFINITY_DIVIDER_THICKNESS, step: 0.1, onChange: (value) => onUpdate({ gridfinityDividerThickness: clamp(value, MIN_GRIDFINITY_DIVIDER_THICKNESS, MAX_GRIDFINITY_DIVIDER_THICKNESS) }) });
    // Dividers lower than their full height (#1560), from the floor; a height built at the full height is written as unset, so it follows the bin's.
    properties.push({ id: "gridfinityDividerHeight", label: t("prop.gridfinityDividerHeight"), value: gridfinityDividerHeight(fields), min: MIN_GRIDFINITY_DIVIDER_HEIGHT, max: fullHeight, step: 0.1, hint: t("gridfinity.dividerHeightHint"), onChange: (value) => onUpdate({ gridfinityDividerHeight: gridfinityDividerHeight({ ...fields, gridfinityDividerHeight: value }) === fullHeight ? undefined : Math.max(value, MIN_GRIDFINITY_DIVIDER_HEIGHT) }) });
  }

  // One menu and one slider each way, whichever divider the menu picks; moving it writes that way's whole list.
  ([["x", "gridfinityDividerX", "prop.gridfinityDividerAcross", "gridfinity.fromLeft"], ["z", "gridfinityDividerZ", "prop.gridfinityDividerDeep", "gridfinity.fromBack"]] as const).forEach(([axis, id, label, numbered]) => {
    const positions = gridfinityDividerPositions(fields, axis);
    if (positions.length === 0) return;
    const index = Math.min(chosen[axis], positions.length - 1);
    const limits = gridfinityDividerLimits(fields, axis, index);
    if (!limits) return;
    properties.push(
      {
        type: "select",
        id,
        label: t(label),
        value: String(index),
        options: positions.map((_position, position) => ({ value: String(position), label: t(numbered, { number: position + 1 }) })),
        onChange: (value) => choose({ [axis]: Number(value) }),
      },
      {
        id: axis === "x" ? "gridfinityDividerPositionX" : "gridfinityDividerPositionZ",
        target: `divider ${index}`,
        label: t("prop.gridfinityDividerPosition"),
        value: clamp(positions[index], limits.min, limits.max),
        min: limits.min,
        max: limits.max,
        step: 0.1,
        hint: `${t("gridfinity.dividerPositionHint")} ${t("gridfinity.dividerDragHint")}`,
        onChange: (value) => onUpdate(gridfinityDividerPositionPatch(fields, axis, index, value)),
      },
    );
  });

  // One compartment chosen by its row and column, which can be split further (#1799) and take a label.
  const rows = counts.z;
  const columns = counts.x;
  const row = Math.min(chosen.row, rows - 1);
  const column = Math.min(chosen.column, columns - 1);
  const target = `compartment ${column},${row}`;
  if (compartments) {
    const numbered = (count: number, key: MessageKey) => Array.from({ length: count }, (_entry, position) => ({ value: String(position), label: t(key, { number: position + 1 }) }));
    if (rows > 1) properties.push({ type: "select", id: "gridfinityCompartmentRow", label: t("prop.gridfinityCompartmentRow"), value: String(row), options: numbered(rows, "gridfinity.fromBack"), onChange: (value) => choose({ row: Number(value) }) });
    if (columns > 1) properties.push({ type: "select", id: "gridfinityCompartmentColumn", label: t("prop.gridfinityCompartmentColumn"), value: String(column), options: numbered(columns, "gridfinity.fromLeft"), onChange: (value) => choose({ column: Number(value) }) });
    const parts = gridfinityCompartmentParts(fields, column, row);
    ([["x", "gridfinityCompartmentSplitX", "prop.gridfinityCompartmentSplitX"], ["z", "gridfinityCompartmentSplitZ", "prop.gridfinityCompartmentSplitZ"]] as const).forEach(([axis, id, label]) => {
      const max = gridfinityCompartmentPartsMax(fields, column, row, axis);
      // A compartment too small to split is offered no row, unless it is split already that way.
      if (max < 2 && parts[axis] < 2) return;
      const hint = axis === "z" ? t("gridfinity.compartmentSplitHint") : undefined;
      properties.push({ id, target, label: t(label), value: parts[axis], min: 1, max: Math.max(max, parts[axis]), step: 1, hint, onChange: (value) => onUpdate(gridfinityCompartmentSplitPatch(fields, column, row, axis, clamp(Math.round(value), 1, Math.max(max, parts[axis])))) });
      // Under the count, the place of each divider between the parts, as its grip in the view sets it (#1799).
      gridfinityPartPositions(fields, column, row, axis).forEach((position, index) => {
        const limits = gridfinityPartLimits(fields, column, row, axis, index);
        if (!limits) return;
        properties.push({
          id: `gridfinityPartPosition${axis === "x" ? "X" : "Z"}-${index}`,
          target,
          label: t(axis === "x" ? "gridfinity.partGripAcross" : "gridfinity.partGripDeep", { number: index + 1 }),
          value: clamp(position, limits.min, limits.max),
          min: limits.min,
          max: limits.max,
          step: 0.1,
          hint: `${t("gridfinity.partPositionHint")} ${t("gridfinity.dividerDragHint")}`,
          onChange: (value) => onUpdate(gridfinityPartPositionPatch(fields, column, row, axis, index, value)),
        });
      });
    });
  }

  if (compartments && gridfinityLabelFits(fields)) {
    // The part of a split compartment (#1799) a label on a side stands in: the compartment itself when it is not split.
    const cellFor = (side: GridfinityCompartmentLabel["side"]) => gridfinityCompartmentLabelCell(fields, column, row, side);
    const cell = cellFor("back");
    if (cell) {
      const labels = shape.gridfinityCompartmentLabels ?? [];
      const stored = labels.find((entry) => entry.column === column && entry.row === row);
      // Every other compartment's label stays as it is, also those of compartments a smaller count leaves out for now.
      const writeLabel = (next: GridfinityCompartmentLabel | null) => {
        const rest = labels.filter((entry) => entry.column !== column || entry.row !== row);
        const all = (next ? [...rest, next] : rest).sort((a, b) => a.row - b.row || a.column - b.column);
        onUpdate({ gridfinityCompartmentLabels: all.length > 0 ? all : undefined });
      };
      // A side is offered when a label 4 mm wide still leaves 6 mm open, and the side already set always is.
      const storedCell = stored && cellFor(stored.side);
      const leftOut = stored && storedCell ? gridfinityCompartmentLabelLeftOut(storedCell, stored.side) : null;
      const sides = GRIDFINITY_LABEL_SIDE_OPTIONS.filter(({ value }) => {
        const sideCell = cellFor(value);
        return value === stored?.side || (sideCell !== null && gridfinityCompartmentLabelMaxWidth(fields, sideCell, value) >= MIN_GRIDFINITY_LABEL_WIDTH);
      });
      properties.push({
        type: "select",
        id: "gridfinityCompartmentLabel",
        label: t("prop.gridfinityCompartmentLabel"),
        value: stored?.side ?? "none",
        options: [{ value: "none", label: t("gridfinity.labelNone") }, ...sides.map(({ value, label }) => ({ value, label: t(label) }))],
        hint: leftOut ? t(COMPARTMENT_LABEL_LEFT_OUT_HINTS[leftOut]) : undefined,
        showHint: Boolean(leftOut),
        onChange: (value) => {
          const side = GRIDFINITY_LABEL_SIDE_OPTIONS.find((option) => option.value === value)?.value;
          writeLabel(side ? { ...stored, column, row, side } : null);
        },
      });
      const built = gridfinityCompartmentLabel(fields, column, row);
      const builtCell = built && cellFor(built.side);
      if (stored && built && builtCell) {
        const maxWidth = gridfinityCompartmentLabelMaxWidth(fields, builtCell, built.side);
        const change = (changes: Partial<GridfinityCompartmentLabel>) => {
          const next: GridfinityCompartmentLabel = { ...stored, ...changes };
          // 100 % and the middle are what a label has unset, so they are written as unset, and so is no text.
          if (next.length === undefined || next.length >= 100) delete next.length;
          if (next.align === "middle") delete next.align;
          if (!next.text) delete next.text;
          writeLabel(next);
        };
        // A shelf that comes out shorter than 4 mm is left out, which the row says rather than leave it unexplained.
        const tooShort = built.length < 100 && (built.length / 100) * 2 * (built.side === "back" || built.side === "front" ? builtCell.hx : builtCell.hz) < MIN_GRIDFINITY_COMPARTMENT_LABEL_MM;
        properties.push({ id: "gridfinityCompartmentLabelLength", target, label: t("prop.gridfinityCompartmentLabelLength"), value: built.length, min: MIN_GRIDFINITY_COMPARTMENT_LABEL_LENGTH, max: 100, step: 1, showHint: tooShort, hint: t(tooShort ? "gridfinity.compartmentLabelTooShortHint" : "gridfinity.compartmentLabelLengthHint"), onChange: (value) => change({ length: clamp(value, MIN_GRIDFINITY_COMPARTMENT_LABEL_LENGTH, 100) }) });
        if (built.length < 100) {
          const options = GRIDFINITY_LABEL_ALIGN_OPTIONS[built.side === "back" || built.side === "front" ? "across" : "deep"];
          properties.push({
            type: "select",
            id: "gridfinityCompartmentLabelAlign",
            label: t("prop.gridfinityLabelOffset"),
            value: built.align,
            options: options.map(({ value, label }) => ({ value, label: t(label) })),
            onChange: (value) => change({ align: options.find((option) => option.value === value)?.value ?? "middle" }),
          });
        }
        const labelMaxWidth = Math.max(MIN_GRIDFINITY_LABEL_WIDTH, maxWidth);
        properties.push({ id: "gridfinityCompartmentLabelWidth", target, label: t("prop.gridfinityLabelWidth"), value: built.width, min: MIN_GRIDFINITY_LABEL_WIDTH, max: labelMaxWidth, step: 0.5, onChange: (value) => change({ width: clamp(value, MIN_GRIDFINITY_LABEL_WIDTH, labelMaxWidth) }) });
        properties.push(gridfinityLabelTextProperty(fields, { column, row }, stored.text, (text) => change({ text }), undefined, target));
      }
    }
  }

  return (
    <div className={`property-card ${open ? "" : "collapsed"}`}>
      <button
        className="property-card-header"
        type="button"
        aria-expanded={open}
        aria-controls={`gridfinity-compartments-${shape.id}`}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{t("inspector.gridfinityCompartments")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list" id={`gridfinity-compartments-${shape.id}`}>
          <ShapePropertyRows properties={properties} defaults={cardDefaults} workspace={workspace} disabled={locked} onInteractionActiveChange={onInteractionActiveChange} />
        </div>
      ) : null}
    </div>
  );
}

type PropertyDefaultValues = ReadonlyMap<string, number | string | boolean>;

/**
 * The rows that follow the printer's play (printerPlay.ts) say "from your fit test" under them while their value is the
 * one the play gives, so it is clear where the number comes from; changed by hand, the line goes.
 */
function withFitTestNotes(properties: ShapePropertyConfig[], kind: WorkplaneShape["kind"], printerPlay: number | null): ShapePropertyConfig[] {
  const rows = printerPlayShapeRows(kind);
  if (printerPlay === null || rows.length === 0) return properties;
  return properties.map((property) => {
    if (property.type !== undefined && property.type !== "range") return property;
    const row = rows.find((entry) => entry.property === property.id);
    return row && fromPrinterPlay(row.id, property.value, printerPlay) ? { ...property, note: t("printerPlay.fromFitTest") } : property;
  });
}

/**
 * The values a shape of this kind has when it is made new, with the defaults saved in the
 * settings, by property id. The main list, the taper card, the twist card and a Gridfinity
 * bin's compartments card each have their own, as some ids (a pyramid's top width) mean
 * different things in them. Null for a shape that is not made from the toolbar: a sketch,
 * a mesh, a group.
 */
function shapePropertyDefaults(kind: WorkplaneShape["kind"], workspace: WorkplaneWorkspaceSettings, gridfinityType?: GridfinityType, printerPlay: number | null = null, washer = false, vesaSpacing?: number) {
  const asset = washer && (kind === "tube" || kind === "ring") ? washerAsset : shapeDefaultsAsset(kind, vesaSpacing);
  if (!asset) return null;
  try {
    // A tray (#837) is held to a tray made new, its floor starting at 1.2 mm, and a bin or baseplate to its own type
    // where the defaults make a tray.
    const saved = workspace.shapeCustomizations[kind];
    const tray = gridfinityType === "tray" || (gridfinityType !== undefined && normalizeGridfinityType(saved?.gridfinityType) === "tray");
    // A clearance that follows the printer's play goes back to what the play gives, as a shape made now starts with.
    const fresh = makeShapeFromAsset(asset, undefined, withPrinterPlay(kind, tray ? { ...saved, gridfinityType } : saved, printerPlay));
    const main = new Map<string, number | string | boolean>();
    getShapeProperties(fresh, () => undefined, workspace).forEach((property) => {
      if (property.type !== "text") main.set(property.id, property.value);
    });
    if (fresh.kind === "pipeClamp") {
      // A clamp made new is in one piece, without plate or slots: the rows only another kind of clamp shows (the wall strap's
      // ear and plate, the slots' measures) take their defaults from such a clamp (Discussion #2730, Antigravity round 1), its
      // wall thick enough for slots where a thin one is saved as the default (round 2).
      for (const parts of ["onePiece", "strap"] as const) {
        getShapeProperties({ ...fresh, pipeClampParts: parts, pipeClampDiameter2: parts === "strap" ? 0 : fresh.pipeClampDiameter2, pipeClampSpacer: true, pipeClampSlots: true, pipeClampWall: Math.max(normalizePipeClampWall(fresh.pipeClampWall), DEFAULT_PIPE_CLAMP_WALL) }, () => undefined, workspace).forEach((property) => {
          if (property.type !== "text" && !main.has(property.id)) main.set(property.id, property.value);
        });
      }
      main.set("pipeClampSpacer", normalizePipeClampSpacer(fresh.pipeClampSpacer));
      main.set("pipeClampSlots", normalizePipeClampSlots(fresh.pipeClampSlots));
    }
    // A box made new is solid and shows the switch alone: the rows of an open frame take their defaults from such a frame
    // (Discussion #2753, Antigravity round 1).
    if (fresh.kind === "box" || fresh.kind === "roundedBox") {
      getShapeProperties({ ...fresh, boxFrame: true }, () => undefined, workspace).forEach((property) => {
        if (property.type !== "text" && !main.has(property.id)) main.set(property.id, property.value);
      });
    }
    // The flare starts switched off; without a saved one its sizes start by the shape's own height (startsWith).
    if (FLARE_KINDS.has(fresh.kind)) {
      if (!main.has("flare")) main.set("flare", false);
      if (!main.has("flareStyle")) main.set("flareStyle", fresh.flareChamfer ? "chamfer" : "fillet");
    }
    const taperSize = shapeTaperDimensions(fresh);
    const taper = new Map<string, number | string | boolean>([
      ["topLength", taperSize.topDepth],
      ["topWidth", taperSize.topWidth],
      ["bottomLength", taperSize.bottomDepth],
      ["bottomWidth", taperSize.bottomWidth],
    ]);
    const twist = new Map<string, number | string | boolean>([["extrudeTwist", 0], ["extrudeTopOffsetX", 0], ["extrudeTopOffsetZ", 0]]);
    // A Gridfinity bin's compartments card (#554): the counts, the dividers' thickness and a height saved as the default (#1560), not the labels of one bin.
    let compartments: Map<string, number | string | boolean> | null = null;
    if (fresh.kind === "gridfinity") {
      const fields = { ...fresh, depth: shapeOverallFootprintDimensions(fresh).depth };
      compartments = new Map<string, number | string | boolean>([["gridfinityCompartmentsX", gridfinityCompartmentCount(fields, "x")], ["gridfinityCompartmentsZ", gridfinityCompartmentCount(fields, "z")], ["gridfinityDividerThickness", gridfinityDividerThickness(fields)]]);
      if (fresh.gridfinityDividerHeight !== undefined) compartments.set("gridfinityDividerHeight", fresh.gridfinityDividerHeight);
    }
    return { main, taper, twist, compartments };
  } catch {
    return null;
  }
}

/** Values a reset arrow does not belong to: they are not settings of the shape's look. */
// The motor shaft and bearing size preset fill in their own rows, which reset themselves (Discussions #2436, #2894), and so
// does a drive's bit or key (#1052): its size stands right below it.
const NO_RESET_PROPERTY_IDS = new Set(["color", "name", "boreShaft", "bearingPreset", "driveBit"]);

/**
 * The rows of a Gridfinity bin put into groups (Discussion #2509): the basics (size, walls, floor, scoops) first, then the
 * stacking lip with magnets and corners, the label shelves, the open sides and the overhang, each folded away under its header.
 */
function gridfinityBinSections(properties: ShapePropertyConfig[]): ShapePropertyConfig[] {
  const sectionOf = (id: string): MessageKey | undefined => {
    if (id === "gridfinityLip" || id === "gridfinityLipChamfer" || id === "gridfinityLipStoppers" || id === "gridfinityMagnets" || id === "gridfinityBinCornerRadius") return "gridfinity.sectionLip";
    if (id.startsWith("gridfinityLabel")) return "gridfinity.sectionLabels";
    if (id.startsWith("gridfinityOpen")) return "gridfinity.sectionOpenSides";
    if (id.startsWith("gridfinityOverhang")) return "gridfinity.sectionOverhang";
    return undefined;
  };
  const order: Array<MessageKey | undefined> = [undefined, "gridfinity.sectionLip", "gridfinity.sectionLabels", "gridfinity.sectionOpenSides", "gridfinity.sectionOverhang"];
  const marked = properties.map((property) => {
    const section = sectionOf(property.id);
    return section ? { ...property, section } : property;
  });
  // Stable: every group keeps its rows in the order they were made.
  return order.flatMap((section) => marked.filter((property) => property.section === section));
}

/** A folded group of rows under a header of its own; the rows stay in the page while it is closed, hidden by the style sheet. */
function PropertySection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`property-section${open ? "" : " collapsed"}`}>
      <button className="property-section-header" type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <span>{title}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={20} strokeWidth={2.8} />
      </button>
      <div className="property-section-body">{children}</div>
    </div>
  );
}

/** What a row's reset arrow sets: its default, or for a row with `startsWith` one within its range, none below it. */
function propertyFallback(property: ShapePropertyConfig, defaults?: PropertyDefaultValues | null) {
  const saved = defaults?.get(property.id);
  if (property.type === "text" || property.type === "select" || property.type === "toggle" || property.type === "color" || property.startsWith === undefined || !defaults) return saved;
  const value = typeof saved === "number" ? saved : property.startsWith;
  return value < property.min ? undefined : Math.min(value, property.max);
}

function ShapePropertyRows({
  properties,
  defaults,
  workspace,
  disabled,
  formulas,
  onFormula,
  onInteractionActiveChange,
}: {
  properties: ShapePropertyConfig[];
  /** What each value was when the shape was new; a value that differs gets a reset arrow. */
  defaults?: PropertyDefaultValues | null;
  workspace: WorkplaneWorkspaceSettings;
  disabled?: boolean;
  /** The calculations the body's fields remember (#180), and where a field reports the one it was just set from. */
  formulas?: FieldFormulas;
  onFormula?: (id: string, text: string | null | undefined) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  if (properties.some((property) => property.section)) {
    const groups: Array<{ section?: MessageKey; rows: ShapePropertyConfig[] }> = [];
    properties.forEach((property) => {
      const last = groups[groups.length - 1];
      if (last && last.section === property.section) last.rows.push({ ...property, section: undefined });
      else groups.push({ section: property.section, rows: [{ ...property, section: undefined }] });
    });
    return (
      <>
        {groups.map(({ section, rows }, index) => {
          const inner = <ShapePropertyRows properties={rows} defaults={defaults} workspace={workspace} disabled={disabled} formulas={formulas} onFormula={onFormula} onInteractionActiveChange={onInteractionActiveChange} />;
          return section ? <PropertySection key={section} title={t(section)}>{inner}</PropertySection> : <Fragment key={rows[0]?.id ?? index}>{inner}</Fragment>;
        })}
      </>
    );
  }
  const rows = properties.map((property) => {
    if (property.type === "text") {
      return <TextProperty {...property} key={property.id} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} />;
    }
    if (property.type === "color") {
      return <ColorProperty {...property} key={property.id} disabled={disabled} onReset={disabled ? undefined : property.onReset} onInteractionActiveChange={onInteractionActiveChange} />;
    }
    const fallback = disabled || NO_RESET_PROPERTY_IDS.has(property.id) ? undefined : propertyFallback(property, defaults);
    if (property.type === "select") {
      const onReset = typeof fallback === "string" && fallback !== property.value ? () => property.onChange(fallback) : undefined;
      const select = <SelectProperty {...property} key={property.id} disabled={disabled || property.disabled} onReset={property.disabled ? undefined : onReset} />;
      return property.after ? <Fragment key={property.id}>{select}{property.after(Boolean(disabled))}</Fragment> : select;
    }
    if (property.type === "toggle") {
      // A switch greyed out on its own offers no reset either.
      const onReset = !property.disabled && typeof fallback === "boolean" && fallback !== property.value ? () => property.onChange(fallback) : undefined;
      const toggle = <ToggleProperty {...property} key={property.id} disabled={disabled || property.disabled} onReset={onReset} />;
      return property.after ? <Fragment key={property.id}>{toggle}{property.after(Boolean(disabled || property.disabled))}</Fragment> : toggle;
    }
    const differs = typeof fallback === "number" && Math.abs(fallback - property.value) > Math.max(1e-6, (property.step ?? 0.01) / 10);
    const ownReset = disabled || property.disabled ? undefined : property.onReset;
    const onReset = ownReset ?? (differs ? () => property.onChange(fallback as number) : undefined);
    // A double click on the slider goes back to the default, also when the first click of it has just moved the value.
    const onDefault = ownReset ?? (typeof fallback === "number" ? () => property.onChange(fallback) : undefined);
    const range = <RangeProperty {...property} key={property.id} workspace={workspace} disabled={disabled || property.disabled} onReset={onReset} onDefault={onDefault} formula={formulas?.[property.id]} onFormula={onFormula ? (text) => onFormula(property.id, text) : undefined} onInteractionActiveChange={onInteractionActiveChange} />;
    return property.after ? <Fragment key={property.id}>{range}{property.after(Boolean(disabled))}</Fragment> : range;
  });
  // Toggles with a layout are pushed together, back to back, and drawn in one box of it.
  const layoutOf = (property: ShapePropertyConfig | undefined) => (property?.type === "toggle" ? property.layout : undefined);
  return rows.flatMap((row, index) => {
    const layout = layoutOf(properties[index]);
    if (!layout) return [row];
    if (layoutOf(properties[index - 1]) === layout) return [];
    let end = index;
    while (layoutOf(properties[end + 1]) === layout) end += 1;
    return [<div className={`property-layout-${layout}`} key={`layout-${properties[index].id}`}>{rows.slice(index, end + 1)}</div>];
  });
}

/** The small arrow next to a value that differs from its default. */
/**
 * The small "i" behind a property's name (Discussion #2509): the explanation of a setting is folded away until it is asked
 * for, so a panel with many settings is not a wall of text. The paragraph stays in the page, hidden, so it is found as before.
 */
function PropertyInfoButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`property-info${open ? " open" : ""}`}
      
      title={t("inspector.showExplanation")}
      aria-label={t("inspector.showExplanation")}
      aria-expanded={open}
      // Inside a label: neither focus nor the label's own click should reach the field.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
    >
      <Info size={13} strokeWidth={2.4} aria-hidden="true" />
    </button>
  );
}

function PropertyResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="property-reset"
      // Out of the Tab order: Tab goes from one value to the next (#300).
      tabIndex={-1}
      title={t("inspector.resetProperty")}
      aria-label={t("inspector.resetProperty")}
      // Inside a label: neither focus nor the label's own click should reach the slider.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
    >
      <RotateCcw size={16} strokeWidth={2.4} aria-hidden="true" />
    </button>
  );
}

export function SnapGridControl({
  units,
  scale,
  customGrids,
  snap,
  snapOpen,
  onSnapChange,
  onSnapOpenChange,
  objectSnap,
  onObjectSnapChange,
  snapHighlight,
  onSnapHighlightChange,
  onUnitsChange,
  showStuds,
}: {
  units: string;
  /** The workspace scale, so the unit switch names it (Issue #2884). */
  scale?: string;
  /** Switches between the unit systems without the settings window (#422). */
  onUnitsChange?: (units: string) => void;
  /** Whether to offer the "stud" button (in addition to when `units === "Bricks"`). */
  showStuds?: boolean;
  /** The user's own snap measures, listed after the fixed steps. */
  customGrids?: CustomSnapGrid[];
  snap: GridSize;
  snapOpen: boolean;
  onSnapChange: Dispatch<SetStateAction<GridSize>>;
  onSnapOpenChange: Dispatch<SetStateAction<boolean>>;
  /** Only the 3D editor passes these: snapping to other shapes, switched in the same menu. */
  objectSnap?: boolean;
  onObjectSnapChange?: (enabled: boolean) => void;
  snapHighlight?: boolean;
  onSnapHighlightChange?: (enabled: boolean) => void;
}) {
  const label = (size: GridSize) => customSnapGridLabel(size, customGrids) ?? measurementOptionLabel(size);
  // The menu goes onto the page itself: the corner of the 3D view lies under the toolbar and its pinned Shapes
  // panel, so no z-index within it could bring the menu over them (#616, still behind it after 1.93.0).
  const selectRef = useRef<HTMLButtonElement>(null);
  const [menuPlace, setMenuPlace] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    if (!snapOpen) {
      setMenuPlace(null);
      return;
    }
    const place = () => {
      const row = selectRef.current?.parentElement?.getBoundingClientRect();
      if (!row) return;
      setMenuPlace({
        position: "fixed",
        right: Math.max(4, window.innerWidth - row.right),
        bottom: window.innerHeight - row.top + 4,
        // The room above the field, and never more than 70% of the window (Discussion #2122).
        maxHeight: Math.max(120, Math.min(row.top - 12, window.innerHeight * 0.7)),
        zIndex: 75,
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [snapOpen]);
  useEffect(() => {
    if (!snapOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.keyCode === 229 || event.defaultPrevented || escapeWasHandled(event) || editorKeysHeld()) return;
      event.preventDefault();
      markEscapeHandled(event);
      onSnapOpenChange(false);
      selectRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [snapOpen, onSnapOpenChange]);
  return (
    <div className="snap-row">
      <span>{t("inspector.snapGrid")}</span>
      <button
        ref={selectRef}
        type="button"
        className="snap-select"
        aria-label={`${t("inspector.snapGrid")}: ${label(snap)}`}
        aria-expanded={snapOpen}
        aria-haspopup="dialog"
        data-help={t("inspector.snapGrid")}
        onClick={() => onSnapOpenChange((value) => !value)}
      >
        <span className="snap-select-label">{label(snap)}</span>
        <ChevronDown size={12} fill="currentColor" aria-hidden="true" />
      </button>
      {onUnitsChange ? (
        <UnitsSwitch units={units} scale={scale} showStuds={showStuds} onUnitsChange={onUnitsChange} />
      ) : null}
      {snapOpen && menuPlace ? createPortal(
        <div className="snap-menu" role="dialog" aria-label={t("inspector.snapGrid")} style={menuPlace}>
          <SnapGridMenuItems
            units={units}
            customGrids={customGrids}
            snap={snap}
            objectSnap={objectSnap}
            onObjectSnapChange={onObjectSnapChange}
            snapHighlight={snapHighlight}
            onSnapHighlightChange={onSnapHighlightChange}
            onPick={(size) => {
              onSnapChange(size);
              onSnapOpenChange(false);
            }}
          />
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

/**
 * Haelt das Speichern an, solange ein Feld bedient wird, und gibt es auch dann
 * wieder frei, wenn das Feld verschwindet, waehrend es noch den Fokus hat.
 * Chrome meldet dann kein `blur` - die Sperre blieb stehen, und jede weitere
 * Aenderung wurde nur vorgemerkt, nie gespeichert (Diskussion #87).
 *
 * Holds the editor's interaction while a control of this row is in use. One row has several (the number field, the
 * slider, the name to drag), each holding under its own name: the field's blur when the slider below it is pressed
 * released the slider's hold in the middle of its drag, and every step became a change of its own (Antigravity,
 * round 31). The editor hears only when the first takes hold and when the last lets go.
 *
 * `disabled`: a control that is greyed out while it is in use (its body is locked, or being built anew) loses the focus
 * without a `blur` as well, so it lets go by itself.
 */
function useInteractionHold(onInteractionActiveChange?: (active: boolean) => void, disabled = false) {
  const heldRef = useRef(new Set<string>());
  const callbackRef = useRef(onInteractionActiveChange);
  callbackRef.current = onInteractionActiveChange;
  useEffect(() => () => {
    if (!heldRef.current.size) return;
    heldRef.current.clear();
    callbackRef.current?.(false);
  }, []);
  useEffect(() => {
    if (!disabled || !heldRef.current.size) return;
    heldRef.current.clear();
    callbackRef.current?.(false);
  }, [disabled]);
  return useCallback((active: boolean, source = "field") => {
    const held = heldRef.current;
    const wasHeld = held.size > 0;
    if (active) held.add(source);
    else held.delete(source);
    // A repeated hold or release by one control said nothing new before either: the editor only starts or ends once.
    if (wasHeld !== held.size > 0) callbackRef.current?.(held.size > 0);
  }, []);
}

/**
 * Das Feld fuer eine eigene Farbe. Es bleibt dasselbe Element, wenn sich die
 * Farbe aendert - frueher wurde es dabei ausgetauscht, waehrend es noch den
 * Fokus hatte, und eine zweite eigene Farbe kam gar nicht mehr an.
 */
function CustomColorInput({ color, ariaLabel, disabled, onCommit, onInteractionActiveChange }: {
  color: string;
  ariaLabel?: string;
  disabled?: boolean;
  onCommit: (color: string) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  useEffect(() => {
    const input = inputRef.current;
    if (input && input.value.toLowerCase() !== color.toLowerCase()) input.value = color;
  }, [color]);
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    // React's color-input onChange follows the native input event and fires for
    // every movement in the picker. Commit only the native change event, which
    // fires after the user finishes choosing, so dragging stays responsive.
    const commit = () => commitRef.current(input.value);
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, []);
  return (
    <input
      ref={inputRef}
      type="color"
      aria-label={ariaLabel}
      defaultValue={color}
      disabled={disabled}
      onFocus={() => holdInteraction(true)}
      onBlur={() => holdInteraction(false)}
    />
  );
}

/**
 * The colour code at the top of the colour card, to type or paste (Discussion #1674): the colour window of
 * Windows, which Firefox and the desktop app open for Custom, knows only red, green and blue. "#5EBDDB",
 * "5ebddb" and "#5bd" are taken as they are; a value that is no colour goes back to the colour there is.
 * Enter or leaving the field sets the colour, Esc keeps the old one.
 */
function HexColorField({ color, placeholder, disabled, onCommit, onInteractionActiveChange }: {
  color?: string;
  placeholder?: string;
  disabled?: boolean;
  onCommit: (color: string) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const targetId = useContext(ShapeTargetContext);
  const inputRef = useRef<HTMLInputElement>(null);
  const editingTargetRef = useRef<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  // The typed text, read at once: Esc blurs the field before React has the cleared draft.
  const draftRef = useRef<string | null>(null);
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const label = t("aria.colorHex", { name: t("inspector.color") });
  const setTyped = (value: string | null) => {
    draftRef.current = value;
    setDraft(value);
  };
  useEffect(() => {
    if (editingTargetRef.current === null || editingTargetRef.current === targetId) return;
    editingTargetRef.current = null;
    setTyped(null);
    holdInteraction(false);
    inputRef.current?.blur();
  }, [targetId, holdInteraction]);
  const commit = () => {
    const typed = draftRef.current;
    if (typed === null) return;
    setTyped(null);
    const next = normalizeHexColor(typed);
    if (next && next !== color?.toLowerCase()) onCommit(next);
  };
  return (
    <input
      ref={inputRef}
      className="color-value color-hex-input"
      type="text"
      value={draft ?? color?.toUpperCase() ?? ""}
      placeholder={placeholder}
      disabled={disabled}
      maxLength={9}
      spellCheck={false}
      autoComplete="off"
      title={label}
      aria-label={label}
      onChange={(event) => setTyped(event.target.value)}
      onFocus={(event) => {
        editingTargetRef.current = targetId;
        holdInteraction(true);
        event.currentTarget.select();
      }}
      onBlur={() => {
        editingTargetRef.current = null;
        holdInteraction(false);
        commit();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          editingTargetRef.current = null;
          setTyped(null);
          event.currentTarget.blur();
        }
      }}
    />
  );
}

/** How far the name of a value is dragged before it changes the value, and how many pixels make one step of the wheel. */
const SCRUB_START_PX = 3;
const SCRUB_PX_PER_STEP = 4;
/** No first press of a double click is older than this. */
const DOUBLE_CLICK_MS = 2000;

/**
 * The round holes of a group in its panel: one slider sets every hole's diameter, each keeping its middle and depth;
 * holes of one size on one circle, such as the bolt holes of a flange, get a slider for that circle's diameter, moving
 * them in or out and keeping their size (Discussion #2102); "One by one" lists the holes with a diameter each. A change
 * goes to the editor when a slider is let go or a value is typed, as the group is built again for it.
 */
export function GroupHolesCard({
  shape,
  workspace,
  disabled,
  onChange,
  onInteractionActiveChange,
}: {
  shape: WorkplaneShape;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (change: GroupHoleChange) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  useLanguage();
  const holes = useMemo(() => groupRoundHoles(shape), [shape]);
  const [oneByOne, setOneByOne] = useState(false);
  const [draftAll, setDraftAll] = useState<number | null>(null);
  const [draftOne, setDraftOne] = useState<{ key: string; diameter: number } | null>(null);
  const [draftCircle, setDraftCircle] = useState<{ key: string; diameter: number } | null>(null);
  const circles = useMemo(() => holeCircles(holes), [holes]);
  const shapeIdRef = useRef(shape.id);
  shapeIdRef.current = shape.id;
  const pendingRef = useRef<{ shapeId: string; change: GroupHoleChange } | null>(null);
  const send = () => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending && pending.shapeId === shapeIdRef.current) onChange(pending.change);
  };
  // A drag of a slider holds the change until it is let go; a typed value goes at once.
  const draggingRef = useRef(false);
  const hold = (active: boolean) => {
    draggingRef.current = active;
    onInteractionActiveChange?.(active);
    if (!active) send();
  };
  const queue = (change: GroupHoleChange) => {
    pendingRef.current = { shapeId: shape.id, change };
    if (!draggingRef.current) send();
  };
  useEffect(() => {
    setDraftAll(null);
    setDraftOne(null);
    setDraftCircle(null);
  }, [shape]);
  useEffect(() => {
    pendingRef.current = null;
  }, [shape.id]);
  if (!holes.length) return null;
  const allSame = holes.every((hole) => Math.abs(hole.diameter - holes[0].diameter) < 1e-3);
  const shownAll = draftAll ?? holes[0].diameter;
  const maxDiameter = Math.max(20, ...holes.map((hole) => hole.diameter * 2));
  return (
    <div className="property-card" data-help-section-all="grouping">
      <div className="property-list cylinder-wrap-body">
        <RangeProperty
          id="diameter"
          label={t("inspector.groupHoleDiameter")}
          value={shownAll}
          min={0.2}
          max={maxDiameter}
          step={0.1}
          hint={allSame ? undefined : t("inspector.groupHolesDiffer")}
          workspace={workspace}
          disabled={disabled}
          onInteractionActiveChange={hold}
          onChange={(value) => {
            setDraftAll(value);
            queue({ all: value });
          }}
        />
        {circles.map((circle, index) => {
          const key = circle.paths.map((path) => path.join(".")).join("|");
          const holeSize = formatPropertyNumber(millimetersToDisplay(circle.holeDiameter, workspace), workspace.accuracy, 0.1);
          return (
            <RangeProperty
              key={key}
              id="diameter"
              label={circles.length > 1 ? t("inspector.groupHoleCircleNumber", { number: index + 1 }) : t("inspector.groupHoleCircle")}
              value={draftCircle?.key === key ? draftCircle.diameter : circle.diameter}
              min={circle.minDiameter}
              max={Math.max(100, circle.diameter * 3)}
              step={0.1}
              hint={t("inspector.groupHoleCircleHint", { count: circle.paths.length, diameter: holeSize, unit: lengthDisplayUnit(workspace).label })}
              workspace={workspace}
              disabled={disabled}
              onInteractionActiveChange={hold}
              onChange={(value) => {
                setDraftCircle({ key, diameter: value });
                queue({ circle: { paths: circle.paths, centre: circle.centre, from: circle.diameter, to: value } });
              }}
            />
          );
        })}
        <ToggleProperty label={t("inspector.groupHolesOneByOne")} value={oneByOne} disabled={disabled} onChange={setOneByOne} />
        {oneByOne
          ? holes.map((hole, index) => {
            const key = hole.path.join(".");
            return (
              <RangeProperty
                key={key}
                id="diameter"
                label={t("inspector.groupHoleNumber", { number: index + 1 })}
                value={draftOne?.key === key ? draftOne.diameter : hole.diameter}
                min={0.2}
                max={maxDiameter}
                step={0.1}
                workspace={workspace}
                disabled={disabled}
                onInteractionActiveChange={hold}
                onChange={(value) => {
                  setDraftOne({ key, diameter: value });
                  queue({ one: { path: hole.path, diameter: value } });
                }}
              />
            );
          })
          : null}
        <p className="cylinder-wrap-hint">{t("inspector.groupHolesHint", { count: holes.length })}</p>
      </div>
    </div>
  );
}

export function RangeProperty({
  id,
  label,
  value,
  min,
  max,
  typedMax,
  step = 0.01,
  hint, showHint,
  note,
  warning,
  gap,
  runs,
  workspace,
  disabled,
  onChange,
  onReset,
  onDefault,
  formula,
  onFormula,
  onInteractionActiveChange,
  mixed = false,
  onPercent,
  target,
  takeBack,
}: RangePropertyConfig & { workspace: WorkplaneWorkspaceSettings; disabled?: boolean; onReset?: () => void; onDefault?: () => void; formula?: string; onFormula?: (text: string | null | undefined) => void; onInteractionActiveChange?: (active: boolean) => void;
  /** Several parts with different values (#2293): the field stays empty, and only a value typed or set by the slider changes them. */
  mixed?: boolean;
  /** With several parts, "120%" gives each its own share instead of the shown value's. */
  onPercent?: (percent: number) => void;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const targetId = useRowTarget(target);
  const editingTargetRef = useRef<string | null>(null);
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const snapStepMm = useContext(SliderSnapContext);
  const draggingSliderRef = useRef(false);
  // Where a drag of the slider started, for the side a value inside the gap goes to.
  const sliderFromRef = useRef(0);
  // Firefox sends one last value after the pointer is up, so a drag ends a moment later than the pointer does.
  const sliderReleaseTimerRef = useRef<number | undefined>(undefined);
  const sliderReleaseListenerRef = useRef<(() => void) | null>(null);
  const sliderPointerRef = useRef<number | null>(null);
  // The last two presses on the slider, which make a double click, and what each would have taken back.
  const sliderPressesRef = useRef<Array<{ at: number; targetId: string | null; takeBack?: () => void }>>([]);
  const wheelFollowCleanupRef = useRef<(() => void) | null>(null);
  const endSliderDrag = () => {
    window.clearTimeout(sliderReleaseTimerRef.current);
    sliderReleaseTimerRef.current = window.setTimeout(() => { draggingSliderRef.current = false; }, 120);
  };
  // A cylinder's diameter and a cone's radii too (drucktipps3d forum: a cylinder of 198 mm was cut to 160).
  const allowsAboveSliderMax = allowsTypedAboveSliderMax(id);
  const maxTyped = typedMax !== undefined ? Math.max(max, typedMax) : allowsAboveSliderMax ? Math.max(max, POSITION_TYPED_LIMIT) : max;
  const isLength = propertyUsesLengthUnit(id);
  const accuracy = workspace.accuracy;
  // A position can be typed beyond the slider, on both sides (#425).
  const freePosition = id === "positionX" || id === "positionY" || id === "positionZ" || id === "pivotX" || id === "pivotY" || id === "pivotZ";
  // A turn goes round: 216 typed is the same turn as -144, and the wheel carries on past 180 (Discussion #1842).
  const fullTurn = id === "rotateX" || id === "rotateY" || id === "rotateZ";
  const actualValue = freePosition && Number.isFinite(value) ? value : Math.max(min, Number.isFinite(value) ? value : min);
  const controlValue = isLength ? millimetersToDisplay(actualValue, workspace) : actualValue;
  const controlMin = isLength ? millimetersToDisplay(min, workspace) : min;
  const controlMax = isLength ? millimetersToDisplay(max, workspace) : max;
  const controlStep = isLength ? displayStepFromMillimeters(step, workspace) : step;
  const sliderValue = clamp(controlValue, controlMin, controlMax);
  // A value inside the gap goes on to its end on the side it is moving towards, seen from where it started, or up when typed with typedUp.
  const acrossGap = (next: number, from: number, typed = false) => {
    if (!gap) return next;
    const [low, high] = isLength ? [millimetersToDisplay(gap.from, workspace), millimetersToDisplay(gap.to, workspace)] : [gap.from, gap.to];
    return next <= low + 1e-9 || next >= high - 1e-9 ? next : next < from && !(typed && gap.typedUp) ? low : high;
  };
  const position = ((sliderValue - controlMin) / Math.max(Number.EPSILON, controlMax - controlMin)) * 100;
  const [editing, setEditing] = useState(false);
  const [draft, setDraftState] = useState(ROTATION_PROPERTY_IDS.has(id) ? String(Number(controlValue.toFixed(2))) : formatPropertyNumber(controlValue, accuracy, controlStep));
  // Kept in step with `draft` synchronously so rapid wheel/arrow steps and batched blur commits never read a stale render value.
  const draftRef = useRef(draft);
  const setDraft = (next: string) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const unit = isLength ? lengthDisplayUnit(workspace).label : ROTATION_PROPERTY_IDS.has(id) ? "°" : null;
  // Inches read as fractions (1⅝), like similar tools; the slider and typed decimals stay exact.
  // An angle keeps two decimals (11.25 stays 11.25, #552); the other whole-step fields show whole numbers.
  const formatShown = (shown: number) => (unit === "in" && showsInchFractions(workspace)
    ? formatFractionalInches(shown)
    : ROTATION_PROPERTY_IDS.has(id) ? String(Number(shown.toFixed(2))) : formatPropertyNumber(shown, accuracy, controlStep));
  // A unit typed behind a number ("1 in") is read in the fields that hold a length.
  const readable = (text: string) => isLength ? lengthInputText(text, workspace) : text;
  const toModelValue = (nextValue: number) => isLength ? displayToMillimeters(nextValue, workspace) : nextValue;
  // The calculation the field was last set from comes back when it is entered (#180), as long as
  // the value still equals it; a value changed by a handle or the slider shows the number again.
  const shownFormula = formula && formulaMatchesValue(readable(formula), controlValue) ? formula : undefined;
  const openingDraft = () => (mixed ? "" : shownFormula ?? formatShown(controlValue));
  const openedWithRef = useRef<string | null>(null);
  // Escape leaves the field: its blur runs at once, with the text typed still in this render's draft, and must not hand it on.
  const cancelledRef = useRef(false);
  const commitDraft = () => {
    const currentDraft = draftRef.current;
    // Leaving the field untouched keeps the exact value, not its rounded reading - and its formula.
    if (currentDraft === (openedWithRef.current ?? formatShown(controlValue))) {
      setEditing(false);
      holdInteraction(false);
      return;
    }
    // Only the sizes card of several parts hands `onPercent`; there every size field takes a share (Antigravity, round 31:
    // "150%" in the wall of several tubes did nothing).
    if (onPercent && endsInPercent(currentDraft)) {
      const percent = percentInput(currentDraft);
      if (Number.isFinite(percent) && percent > 0) onPercent(percent);
      setEditing(false);
      holdInteraction(false);
      return;
    }
    const next = RELATIVE_SIZE_PROPERTY_IDS.has(id)
      ? resolveMeasurementInput(readable(currentDraft), controlValue)
      : parseMeasurementInput(readable(currentDraft));
    // Something that is no number changes nothing, and keeps the calculation the value was set from (Antigravity, round 21):
    // it set the shown value again and cleared the formula. With different values the shown one is only the first part's.
    const nextModelValue = Number.isFinite(next) ? toModelValue(acrossGap(next, controlValue, true)) : Number.NaN;
    if (!Number.isFinite(nextModelValue)) {
      setEditing(false);
      holdInteraction(false);
      return;
    }
    // The formula rides along with the value it set, in the same change; a plain number clears it.
    onFormula?.(formulaToRemember(currentDraft));
    // A size typed beyond the slider stops where a typed position does (100 m, #425): only a guard against a typo such as 1e9.
    onChange(fullTurn ? signedDegrees(nextModelValue) : freePosition ? clamp(nextModelValue, -POSITION_TYPED_LIMIT, POSITION_TYPED_LIMIT) : clamp(nextModelValue, min, maxTyped));
    onFormula?.(undefined);
    setEditing(false);
    holdInteraction(false);
  };
  // The mouse wheel in a field that has the focus changes its value (#226). Only a field that was clicked, so the
  // panel still scrolls under a pointer that merely passes over one. A listener of its own, as the browser treats a wheel
  // listener of React as one that may not stop the scroll.
  // Named by the label, which else hands a click on it to its first control, the reset arrow (Discussion #2072).
  const numberInputId = useId();
  const numberInputRef = useRef<HTMLInputElement>(null);
  const keepSelectedRef = useRef(false);
  const wheelHandlerRef = useRef<((event: WheelEvent) => void) | null>(null);
  // The wheel stops at the field's lower limit, also for the figure shown: it went on below it, into negative sizes, which the body
  // then kept at the limit and the field showed again as 0.01 only when it was left (#576, prmod3d). Returns the figure to show.
  const setSteppedValue = (turned: number, from: number) => {
    const next = fullTurn ? signedDegrees(turned) : freePosition ? turned : Math.max(acrossGap(turned, from), controlMin);
    const nextModelValue = toModelValue(next);
    onChange(freePosition ? clamp(nextModelValue, -POSITION_TYPED_LIMIT, POSITION_TYPED_LIMIT) : clamp(nextModelValue, min, maxTyped));
    const controlTypedMax = isLength ? millimetersToDisplay(maxTyped, workspace) : maxTyped;
    return formatShown(freePosition ? next : clamp(next, controlMin, controlTypedMax));
  };
  // Dragging the field's name to the left or right changes the value, as in Blender or Figma: a wheel notch for every few pixels,
  // with the same keys as the wheel. A drag that moved does not then put the cursor into the field, as a click on the name does.
  const scrubRef = useRef<{ pointerId: number; heldBy: Element | null; x: number; start: number; moved: boolean } | null>(null);
  const scrubbedRef = useRef(false);
  const scrubbable = !disabled && !editing && !mixed;
  const endScrub = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const scrub = scrubRef.current;
    if (!scrub || scrub.pointerId !== event.pointerId) return;
    scrubRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!scrub.moved) return;
    scrubbedRef.current = true;
    holdInteraction(false, "scrub");
  };
  // Up and Down in the focused field do the same as the wheel: one step, Shift a larger one, Alt a finer one (#749, MartinShake).
  // In a size or position field Shift steps by the snap grid; with the grid off it stays ten steps.
  // A length takes the step set for number fields in the settings, when one is set.
  const stepFieldValue = (direction: 1 | -1, modifiers: { shift: boolean; ctrl: boolean; alt: boolean }) => {
    const autoBase = wheelBaseStep(controlMin, controlMax, controlStep, unit === "in");
    const base = isLength ? lengthFieldWheelStep(autoBase) : autoBase;
    const parsed = parseMeasurementInput(readable(draftRef.current));
    // A step needs a number to start from; an empty field of different values has none.
    if (mixed && !Number.isFinite(parsed)) return;
    const current = Number.isFinite(parsed) ? parsed : controlValue;
    const shiftStep = isLength && snapStepMm > 0 ? millimetersToDisplay(snapStepMm, workspace) : undefined;
    const shown = setSteppedValue(wheelNextValue(current, direction, base, modifiers, shiftStep), current);
    // What is shown is the new starting point, so leaving the field keeps the exact value and does not read it again.
    openedWithRef.current = shown;
    setDraft(shown);
    // The whole value stays selected, so that typing after the wheel replaces it, as after the click (#226).
    // Every render until a key is typed puts the selection back, as the field's value is written again.
    keepSelectedRef.current = true;
  };
  wheelHandlerRef.current = (event: WheelEvent) => {
    const input = numberInputRef.current;
    const turn = wheelTurn(event);
    if (!input || disabled || !editing || document.activeElement !== input || turn === 0) return;
    event.preventDefault();
    const starting = wheelAnchorRef.current === null;
    if (starting) wheelAnchorRef.current = { top: input.getBoundingClientRect().top, until: 0 };
    wheelAnchorRef.current!.until = performance.now() + WHEEL_ANCHOR_MS;
    stepFieldValue(turn < 0 ? 1 : -1, { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey });
    if (starting) holdFieldUnderPointer();
  };
  // A hint above the field can come or go with the value the wheel sets - "The body stands tilted" appears as soon as
  // a rotation leaves 0 - and push the field away from under the pointer, so the next turn of the wheel scrolled the
  // panel instead (forum, StonXX). While the wheel turns, the panel scrolls along by as much as the field moved.
  const wheelAnchorRef = useRef<{ top: number; until: number } | null>(null);
  const keepFieldInPlace = () => {
    const input = numberInputRef.current;
    const anchor = wheelAnchorRef.current;
    if (!input || !anchor) return;
    const moved = input.getBoundingClientRect().top - anchor.top;
    if (Math.abs(moved) >= 1) scrollingAncestor(input)?.scrollBy({ top: moved, behavior: "instant" });
  };
  const holdFieldUnderPointer = () => {
    wheelFollowCleanupRef.current?.();
    // Where the panel cannot scroll far enough the field still moves: until the wheel rests, its turns stay with the
    // field wherever the pointer ended up, rather than zooming the view or scrolling the panel.
    const forward = (event: WheelEvent) => {
      const input = numberInputRef.current;
      if (!input || event.target === input || document.activeElement !== input) return;
      event.stopPropagation();
      wheelHandlerRef.current?.(event);
    };
    let frameId = 0;
    const stop = () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
      wheelAnchorRef.current = null;
      window.removeEventListener("wheel", forward, true);
      if (wheelFollowCleanupRef.current === stop) wheelFollowCleanupRef.current = null;
    };
    wheelFollowCleanupRef.current = stop;
    window.addEventListener("wheel", forward, { capture: true, passive: false });
    // The shape changes in the editor, which can paint the hint a frame or two later than this field's own render.
    const follow = () => {
      frameId = 0;
      keepFieldInPlace();
      if (wheelAnchorRef.current && performance.now() < wheelAnchorRef.current.until) {
        frameId = requestAnimationFrame(follow);
        return;
      }
      stop();
    };
    frameId = requestAnimationFrame(follow);
  };
  useEffect(() => () => {
    window.clearTimeout(sliderReleaseTimerRef.current);
    sliderReleaseListenerRef.current?.();
    wheelFollowCleanupRef.current?.();
  }, []);
  useEffect(() => {
    if (editingTargetRef.current === null || editingTargetRef.current === targetId) return;
    editingTargetRef.current = null;
    cancelledRef.current = true;
    keepSelectedRef.current = false;
    setEditing(false);
    holdInteraction(false);
    numberInputRef.current?.blur();
  }, [targetId, holdInteraction]);
  useLayoutEffect(() => {
    const input = numberInputRef.current;
    if (keepSelectedRef.current && input && document.activeElement === input) selectWholeValue(input);
    keepFieldInPlace();
  });
  useEffect(() => {
    const input = numberInputRef.current;
    if (!input) return;
    const onWheel = (event: WheelEvent) => wheelHandlerRef.current?.(event);
    input.addEventListener("wheel", onWheel, { passive: false });
    return () => input.removeEventListener("wheel", onWheel);
  }, []);
  const handleSliderChange = (nextValue: number) => {
    let next = clamp(Number.isFinite(nextValue) ? nextValue : controlMin, controlMin, controlMax);
    // Dragged with the mouse on a long slider: onto the snap grid (not for a short one, which the grid would only make coarse).
    if (draggingSliderRef.current && isLength && snapStepMm > 0 && max - min >= snapStepMm * 20) {
      const snappedMm = Math.round(toModelValue(next) / snapStepMm) * snapStepMm;
      next = clamp(millimetersToDisplay(clamp(snappedMm, min, max), workspace), controlMin, controlMax);
    }
    next = acrossGap(next, draggingSliderRef.current ? sliderFromRef.current : controlValue);
    onChange(clamp(toModelValue(next), min, max));
    setDraft(formatShown(next));
  };
  const row = (
    <label className="range-property" data-property={id} data-runs={runs} htmlFor={numberInputId} style={{ "--slider-pos": `${position}%` } as CSSProperties}>
      <span className="range-property-header">
        <span
          className={`range-property-name${scrubbable ? " scrubbable" : ""}`}
          title={scrubbable ? t("editor.property.dragToChange") : undefined}
          onPointerDown={(event) => {
            if (!scrubbable || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
            if (dragHeldByAnotherPointer(scrubRef.current, event.pointerId)) return;
            // The end of the last drag never came: what it held is let go before the new one begins.
            if (scrubRef.current?.moved) holdInteraction(false, "scrub");
            // Nor did a click have to follow it: this press is a new one, and its click goes into the field.
            scrubbedRef.current = false;
            capturePointer(event.currentTarget, event.pointerId);
            scrubRef.current = { pointerId: event.pointerId, heldBy: event.currentTarget, x: event.clientX, start: controlValue, moved: false };
          }}
          onPointerMove={(event) => {
            const scrub = scrubRef.current;
            if (!scrub || scrub.pointerId !== event.pointerId) return;
            const name = event.currentTarget;
            const dx = event.clientX - scrub.x;
            if (!scrub.moved) {
              if (Math.abs(dx) < SCRUB_START_PX) return;
              // A number typed in another row can take this row away or grey it out, as at the slider: no drag then.
              leaveFieldForDrag(name.closest(".range-property"));
            }
            if (!name.isConnected || numberInputRef.current?.disabled) {
              scrubRef.current = null;
              if (scrub.moved) holdInteraction(false, "scrub");
              return;
            }
            if (!scrub.moved) {
              scrub.moved = true;
              holdInteraction(true, "scrub");
            }
            const base = wheelBaseStep(controlMin, controlMax, controlStep, unit === "in");
            const shiftStep = isLength && snapStepMm > 0 ? millimetersToDisplay(snapStepMm, workspace) : undefined;
            const notches = Math.trunc(dx / SCRUB_PX_PER_STEP);
            setSteppedValue(wheelNextValue(scrub.start, notches, base, { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey }, shiftStep), scrub.start);
          }}
          onPointerUp={endScrub}
          onPointerCancel={endScrub}
          onLostPointerCapture={endScrub}
          onClick={(event) => {
            if (!scrubbedRef.current) return;
            scrubbedRef.current = false;
            event.preventDefault();
          }}
        >{label}{onReset ? <PropertyResetButton onClick={onReset} /> : null}{hint && !showHint ? <PropertyInfoButton open={infoOpen} onToggle={() => setInfoOpen((current) => !current)} /> : null}</span>
        <span className="range-value-control">
          <input
            id={numberInputId}
            ref={numberInputRef}
            type="text"
            value={editing ? draft : mixed ? "" : formatShown(controlValue)}
            placeholder={mixed ? t("inspector.selectionMixedColors") : undefined}
            disabled={disabled}
            // The decimal pad of an iPhone or iPad has no minus key (#686): a field that takes negative values asks for the keyboard with signs.
            inputMode={unit === "in" || freePosition || controlMin < 0 ? "text" : "decimal"}
            title={shownFormula ? `= ${shownFormula}` : undefined}
            data-formula={shownFormula ? "" : undefined}
            onFocus={(event) => {
              cancelledRef.current = false;
              editingTargetRef.current = targetId;
              holdInteraction(true);
              const opening = openingDraft();
              openedWithRef.current = opening;
              setDraft(opening);
              setEditing(true);
              selectWholeValue(event.currentTarget);
            }}
            onChange={(event) => {
              keepSelectedRef.current = false;
              setDraft(event.currentTarget.value);
            }}
            onBlur={() => {
              editingTargetRef.current = null;
              keepSelectedRef.current = false;
              if (cancelledRef.current) {
                cancelledRef.current = false;
                return;
              }
              commitDraft();
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229) return;
              if (event.key === "Enter") {
                // Leaving the field hands the value on. With Shift held, a size takes the other two along (#1872);
                // with Alt held, it grows round its middle in all three directions (Discussion #2000).
                const input = event.currentTarget;
                const leave = () => (event.shiftKey ? withProportionsKeptOnce(() => input.blur()) : input.blur());
                if (event.altKey) withCenterKeptOnce(leave);
                else leave();
              } else if (event.key === "Escape") {
                // Escape leaves the field with its value as it was: it stayed in the field, still taking keys, which changed
                // the hidden draft and were handed on when it was left later (Antigravity, round 21).
                event.preventDefault();
                event.stopPropagation();
                markEscapeHandled(event.nativeEvent);
                editingTargetRef.current = null;
                cancelledRef.current = true;
                setDraft(openingDraft());
                setEditing(false);
                holdInteraction(false);
                event.currentTarget.blur();
              } else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && !disabled && editing && !event.metaKey) {
                event.preventDefault();
                stepFieldValue(event.key === "ArrowUp" ? 1 : -1, { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey });
              }
            }}
          />
          {unit ? <span className={`range-value-unit${unit === "°" ? " degree" : ""}`}>{unit}</span> : null}
        </span>
      </span>
      <div className="range-control">
        <input
          type="range"
          aria-label={label}
          // Out of the Tab order: the number field above is the keyboard's way in, and Tab goes on to the next value (#300).
          tabIndex={-1}
          min={controlMin}
          max={controlMax}
          step={controlStep}
          value={sliderValue}
          disabled={disabled}
          onFocus={() => holdInteraction(true, "slider")}
          onBlur={() => holdInteraction(false, "slider")}
          onPointerDown={(event) => {
            const pointerId = event.pointerId;
            const pressedSlider = event.currentTarget;
            // A second finger on the slider the first one still drags: the first one's end is the drag's end. That is for a
            // slider the browser drives; the one a finger drives lib/rangeTouch.ts keeps from a second one.
            const pressed = sliderPointerRef.current;
            if (pressed !== null && pressed !== pointerId && pressedSlider.hasPointerCapture?.(pressed)) return;
            // A number typed in another row is a step of its own, before this drag. It can take this slider away or grey it out.
            leaveFieldForDrag(pressedSlider.closest(".range-property"));
            if (!pressedSlider.isConnected || pressedSlider.disabled) return;
            window.clearTimeout(sliderReleaseTimerRef.current);
            sliderReleaseListenerRef.current?.();
            sliderPointerRef.current = pointerId;
            draggingSliderRef.current = true;
            sliderFromRef.current = controlValue;
            sliderPressesRef.current = [...sliderPressesRef.current.slice(-1), { at: Date.now(), targetId, takeBack }];
            holdInteraction(true, "slider");
            // In Safari a slider takes no focus: this row's own field would go on holding the value once the slider is let go.
            const field = numberInputRef.current;
            if (field && document.activeElement === field) field.blur();
            // A button let go outside the slider never reaches it: the window hears it, so the slider's hold cannot stay.
            const remove = () => {
              window.removeEventListener("pointerup", letGo, true);
              window.removeEventListener("pointercancel", letGo, true);
              window.removeEventListener("blur", finish);
              if (sliderReleaseListenerRef.current !== remove) return;
              sliderReleaseListenerRef.current = null;
              sliderPointerRef.current = null;
            };
            // Another finger lifted elsewhere is none of the slider's business.
            const letGo = (released: PointerEvent) => {
              if (released.pointerId === pointerId) finish();
            };
            // Once the window has lost the focus the release may never come, and the editor's keys stayed off.
            const finish = () => {
              remove();
              endSliderDrag();
              holdInteraction(false, "slider");
            };
            sliderReleaseListenerRef.current = remove;
            window.addEventListener("pointerup", letGo, true);
            window.addEventListener("pointercancel", letGo, true);
            window.addEventListener("blur", finish);
          }}
          onChange={(event) => handleSliderChange(Number(event.currentTarget.value))}
          onDoubleClick={(event) => {
            // A finger's taps beside the knob make a double click without a press here (lib/rangeTouch.ts): an old press is none of its. That one counts no clicks.
            const [first, second] = sliderPressesRef.current;
            const madeOther = !takeBack && event.detail > 0 && second && first.targetId === targetId && Date.now() - first.at < DOUBLE_CLICK_MS ? first.takeBack : undefined;
            sliderPressesRef.current = [];
            (madeOther ?? onDefault)?.();
          }}
        />
      </div>
    </label>
  );
  // Outside the label, so a click on the words does not jump into the field.
  return hint || note || warning ? (
    <>
      {row}
      {warning ? <p className="property-hint property-warning" role="status">{warning}</p> : null}
      {note ? <p className="property-hint">{note}</p> : null}
      {hint ? <p className="property-hint" hidden={!infoOpen && !showHint}>{hint}</p> : null}
    </>
  ) : row;
}

/**
 * A text of a shape. The field owns what is typed: `onChange` commits through the editor, for a
 * name tag after an await, and a controlled field set back to the shape's older text meanwhile
 * broke an IME in the middle of a word - "ishi" came out as "いｓい", unconvertible. So the
 * field is uncontrolled: the shape's text is written into it only while it is not being edited,
 * and a word being composed (Japanese, Chinese, Korean) is committed once, when it is done.
 */
function TextProperty({ label, value, hint, showHint, warning, multiline, rows = 3, disabled, maxLength = 24, target, onChange, onInteractionActiveChange }: Omit<TextPropertyConfig, "id"> & { id?: string } & { disabled?: boolean; maxLength?: number; onInteractionActiveChange?: (active: boolean) => void }) {
  const [infoOpen, setInfoOpen] = useState(false);
  const targetId = useRowTarget(target);
  const editingTargetRef = useRef<string | null>(null);
  const holdInteraction = useInteractionHold(onInteractionActiveChange, disabled);
  const field = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const editing = useRef(false);
  const composing = useRef(false);
  useEffect(() => {
    if (editingTargetRef.current !== null && editingTargetRef.current !== targetId) {
      editingTargetRef.current = null;
      editing.current = false;
      composing.current = false;
      holdInteraction(false);
      field.current?.blur();
    }
    if (field.current && !editing.current && field.current.value !== value) field.current.value = value;
  }, [targetId, value, holdInteraction]);
  const sharedHandlers = {
    defaultValue: value,
    disabled,
    maxLength,
    spellCheck: false,
    onFocus: () => {
      editingTargetRef.current = targetId;
      editing.current = true;
      holdInteraction(true);
    },
    onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      editingTargetRef.current = null;
      editing.current = false;
      composing.current = false;
      holdInteraction(false);
      // What the shape kept of the text (trimmed, cut to length), now that the editing is over.
      if (event.currentTarget.value !== value) event.currentTarget.value = value;
    },
    onCompositionStart: () => {
      composing.current = true;
    },
    onCompositionEnd: (event: React.CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      composing.current = false;
      onChange(event.currentTarget.value);
    },
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (!composing.current) onChange(event.currentTarget.value);
    },
  };
  const row = (
    <label className="text-property">
      <span>{label}{hint && !showHint ? <PropertyInfoButton open={infoOpen} onToggle={() => setInfoOpen((current) => !current)} /> : null}</span>
      {multiline ? (
        <textarea ref={field as React.RefObject<HTMLTextAreaElement | null>} rows={rows} {...sharedHandlers} />
      ) : (
        <input ref={field as React.RefObject<HTMLInputElement | null>} type="text" {...sharedHandlers} />
      )}
    </label>
  );
  return hint || warning ? (
    <>
      {row}
      {warning ? <p className="property-hint property-warning" role="status">{warning}</p> : null}
      {hint ? <p className="property-hint" hidden={!infoOpen && !showHint}>{hint}</p> : null}
    </>
  ) : row;
}

function SelectProperty({ label, value, options, wide, hint, showHint, warning, fontSample, previewFont, disabled, onChange, onReset }: Omit<SelectPropertyConfig, "id"> & { id?: string } & { disabled?: boolean; onReset?: () => void }) {
  // As for a number: a click on the label goes to the list and does not press the reset arrow.
  const selectId = useId();
  const [infoOpen, setInfoOpen] = useState(false);
  if (fontSample !== undefined) return <FontPicker label={label} value={value} options={options} sample={fontSample} disabled={disabled} onPreview={previewFont ? previewTextFont : undefined} onChange={onChange} />;
  // Aufeinanderfolgende Eintraege mit derselben Ueberschrift werden zu einem
  // Block; ohne Ueberschrift stehen sie fuer sich.
  const blocks: Array<{ group?: string; items: SelectPropertyOption[] }> = [];
  options.forEach((option) => {
    const last = blocks[blocks.length - 1];
    if (last && last.group === option.group) last.items.push(option);
    else blocks.push({ group: option.group, items: [option] });
  });
  const row = (
    <label className={wide ? "select-property select-property-wide" : "select-property"} htmlFor={selectId}>
      <span>{label}{onReset ? <PropertyResetButton onClick={onReset} /> : null}{hint && !showHint ? <PropertyInfoButton open={infoOpen} onToggle={() => setInfoOpen((current) => !current)} /> : null}</span>
      <select id={selectId} value={value} disabled={disabled} onChange={(event) => onChange(event.currentTarget.value)}>
        {blocks.map((block) => (
          block.group ? (
            <optgroup key={block.group} label={block.group}>
              {block.items.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </optgroup>
          ) : (
            <Fragment key={block.items[0].value}>
              {block.items.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Fragment>
          )
        ))}
      </select>
      {hint ? <small className="select-property-hint" hidden={!infoOpen && !showHint}>{hint}</small> : null}
    </label>
  );
  return warning ? (
    <>
      {row}
      <p className="property-hint property-warning" role="status">{warning}</p>
    </>
  ) : row;
}

function ColorProperty({ label, value, hint, showHint, disabled, onChange, onReset, onInteractionActiveChange }: Omit<ColorPropertyConfig, "id" | "type"> & { disabled?: boolean; onInteractionActiveChange?: (active: boolean) => void }) {
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <div className="select-property">
      <span>{label}{onReset ? <PropertyResetButton onClick={onReset} /> : null}{hint && !showHint ? <PropertyInfoButton open={infoOpen} onToggle={() => setInfoOpen((current) => !current)} /> : null}</span>
      <label className="name-tag-swatch" style={{ "--swatch": value } as CSSProperties} title={label}>
        <CustomColorInput color={value} ariaLabel={label} disabled={disabled} onCommit={onChange} onInteractionActiveChange={onInteractionActiveChange} />
      </label>
      {hint ? <small className="select-property-hint" hidden={!infoOpen && !showHint}>{hint}</small> : null}
    </div>
  );
}

function ToggleProperty({ label, value, area, sub, hint, showHint, disabled, onChange, onReset }: Omit<TogglePropertyConfig, "id" | "type"> & { disabled?: boolean; onReset?: () => void }) {
  const [infoOpen, setInfoOpen] = useState(false);
  const row = (
    <label className={`${area ? `check-property check-property-${area}` : "check-property"}${sub ? " check-property-sub" : ""}`}>
      <input type="checkbox" role="switch" checked={value} disabled={disabled} onChange={(event) => onChange(event.currentTarget.checked)} />
      <span>{label}{onReset ? <PropertyResetButton onClick={onReset} /> : null}{hint && !showHint ? <PropertyInfoButton open={infoOpen} onToggle={() => setInfoOpen((current) => !current)} /> : null}</span>
    </label>
  );
  return hint ? <>{row}<p className="property-hint" hidden={!infoOpen && !showHint}>{hint}</p></> : row;
}

/** Holt eine Auswahl aus der Merkmalsliste heraus, um sie woanders zu zeichnen. */
function findSelectProperty(properties: ShapePropertyConfig[], id: string) {
  const found = properties.find((property) => property.id === id);
  return found && found.type === "select" ? found : null;
}

/**
 * Seitenansichten: Schraube und Stange stehen, Mutter und Loch liegen aufgeschnitten.
 * Ein Rechtsgewinde steigt nach rechts an ("/"), auch in Gewindeloch und Mutter, damit
 * alle Symbole dieselbe Richtung zeigen.
 */
function ThreadRolePreview({ role }: { role: ThreadRole }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (role === "screw") {
    return (
      <svg {...common}>
        <path d="M5 22v-5h14v5z" />
        <path d="M9.5 17V2h5v15" />
        <path d="M9.5 6.1l5-1.1M9.5 9.6l5-1.1M9.5 13.1l5-1.1" />
        <path d="M10.5 22v-5h3v5z" />
      </svg>
    );
  }
  if (role === "nut") {
    return (
      <svg {...common}>
        <path d="M12 2.2l8.5 4.9v9.8L12 21.8 3.5 16.9V7.1z" />
        <circle cx="12" cy="12" r="4.3" />
        <path d="M7.7 11.4l8.6-1M7.7 14.6l8.6-1" />
      </svg>
    );
  }
  if (role === "bore") {
    return (
      <svg {...common}>
        <path d="M3 3h18v18H3z" />
        <path d="M9 3v18M15 3v18" />
        <path d="M9 7.6l6-1.1M9 11.6l6-1.1M9 15.6l6-1.1M9 19.6l6-1.1" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M8 2h8v20H8z" />
      <path d="M8 6.4l8-1.4M8 10.4l8-1.4M8 14.4l8-1.4M8 18.4l8-1.4" />
    </svg>
  );
}

/** A nut's shape seen from above, round its bore (#1131). */
function ThreadNutShapePreview({ shape }: { shape: ThreadHead }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round" as const, "aria-hidden": true };
  const bore = <circle cx="12" cy="12" r="3" />;
  if (shape === "square") return <svg {...common}><path d="M5 5h14v14H5z" />{bore}</svg>;
  if (shape === "round") return <svg {...common}><circle cx="12" cy="12" r="8.5" />{bore}</svg>;
  if (shape === "flange") return <svg {...common}><circle cx="12" cy="12" r="10" /><path d="M16.2 4.7L20.3 12l-4.1 7.3H7.8L3.7 12l4.1-7.3z" />{bore}</svg>;
  if (shape === "wing") return <svg {...common}><path d="M8.3 9.5H4a2.5 2.5 0 0 0 0 5h4.3M15.7 9.5H20a2.5 2.5 0 0 1 0 5h-4.3" /><circle cx="12" cy="12" r="4.5" />{bore}</svg>;
  if (shape === "knob") {
    return (
      <svg {...common}>
        <path d="M12 2.5a2.6 2.6 0 0 1 2.4 1.6 4 4 0 0 0 4.3 2.5 2.6 2.6 0 0 1 2 4.1 4 4 0 0 0 0 5 2.6 2.6 0 0 1-2 4.1 4 4 0 0 0-4.3 2.5 2.6 2.6 0 0 1-4.8 0 4 4 0 0 0-4.3-2.5 2.6 2.6 0 0 1-2-4.1 4 4 0 0 0 0-5 2.6 2.6 0 0 1 2-4.1 4 4 0 0 0 4.3-2.5A2.6 2.6 0 0 1 12 2.5z" />
        {bore}
      </svg>
    );
  }
  return <svg {...common}><path d="M16.6 4l4.6 8-4.6 8H7.4l-4.6-8 4.6-8z" />{bore}</svg>;
}

/** Der Kopf sitzt unten, weil die Schraube so auf der Ebene steht. */
function ThreadHeadPreview({ head }: { head: ThreadHead }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round" as const, "aria-hidden": true };
  const shaft = (
    <>
      <path d="M9 16V3h6v13" />
      <path d="M9 7.1l6-1.1M9 11.1l6-1.1" />
    </>
  );
  // The new heads (#1131), seen from the side like the others: a square head plain, a flange head with its disc under
  // the shaft, a wing head as a long flat bar, a star knob wide with its lobes as bumps.
  if (head === "square") return <svg {...common}><path d="M5 22v-6h14v6z" />{shaft}</svg>;
  if (head === "flange") return <svg {...common}><path d="M6 22v-4.5h12V22z" /><path d="M3 17.5V16h18v1.5z" /><path d="M10 17.5V22M14 17.5V22" />{shaft}</svg>;
  if (head === "wing") return <svg {...common}><path d="M1.5 22v-4a2 2 0 0 1 2-2h17a2 2 0 0 1 2 2v4z" />{shaft}</svg>;
  if (head === "hammer") return <svg {...common}><path d="M2 22v-4h20v4z" />{shaft}</svg>;
  if (head === "knob") return <svg {...common}><path d="M3 22v-4.5a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0V16h6v1.5a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0V22z" />{shaft}</svg>;
  if (head === "countersunk") {
    return (
      <svg {...common}>
        <path d="M4 22l5-6h6l5 6z" />
        <path d="M9 16V3h6v13" />
        <path d="M9 7.1l6-1.1M9 11.1l6-1.1" />
        <path d="M10 22v-2.6h4V22z" />
      </svg>
    );
  }
  if (head === "hex") {
    return (
      <svg {...common}>
        <path d="M4 22v-6h16v6z" />
        <path d="M8 16v6M16 16v6" />
        <path d="M9 16V3h6v13" />
        <path d="M9 7.1l6-1.1M9 11.1l6-1.1" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5.5 22v-6h13v6z" />
      <path d="M9 16V3h6v13" />
      <path d="M9 7.1l6-1.1M9 11.1l6-1.1" />
      <path d="M10.5 22v-3h3v3z" />
    </svg>
  );
}

/** Der Antrieb von oben, so wie man in den Kopf schaut. */
function ThreadDrivePreview({ drive }: { drive: ThreadDrive }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round" as const, "aria-hidden": true };
  const recess = drive === "none" ? null : threadDriveOutline(drive, drive === "phillips" ? 14 : drive === "slot" ? 16 : drive === "robertson" ? 10 : 12);
  const points = recess ? threadDriveOutlinePoints(recess).map(([x, z]) => `${(12 + x).toFixed(2)},${(12 - z).toFixed(2)}`).join(" ") : "";
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="10" />
      {recess ? <polygon points={points} /> : null}
    </svg>
  );
}

function GearTypePreview({ type }: { type: GearType }) {
  return <img src={`assets/editor/gear-types/${type}.png`} alt="" aria-hidden="true" />;
}

function GearTypeSelector({ value, disabled, onChange }: { value: GearType; disabled?: boolean; onChange: (value: GearType) => void }) {
  return (
    <div className="gear-type-property" role="group" aria-label={t("inspector.gearType")}>
      <span>{t("inspector.gearType")}</span>
      <div className="gear-type-options">
        {GEAR_TYPE_OPTIONS.map((option) => (
          <button
            key={option.value}
            className={value === option.value ? "selected" : ""}
            type="button"
            disabled={disabled}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            <GearTypePreview type={option.value} />
            <span>{t(option.label)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The properties panel for several parts at once (#183), as in similar tools: how many are
 * selected, solid or hole and a colour for all of them, and locking. Sizes stay with a single
 * body, the handles and Scale by percent. One locked part holds the whole selection: the
 * panel then only offers unlocking.
 */
export type SelectionPartChange = { id: string; patch: Partial<WorkplaneShape>; options?: ShapeInspectorUpdateOptions };

/** The sizes of several parts of one kind (#2293): a value goes to every one of them, each staying where it stands. */
function SelectionSizesCard({
  shapes,
  workspace,
  disabled,
  onResizeParts,
  onInteractionActiveChange,
}: {
  shapes: readonly WorkplaneShape[];
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onResizeParts: (changes: readonly SelectionPartChange[]) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const language = useLanguage();
  // Each part's field reports into `changes`. The fields are worked out again only when the parts, the settings or the
  // language change, not on every render of the view around them (Antigravity, round 29).
  const changesRef = useRef<SelectionPartChange[]>([]);
  const changes = changesRef.current;
  const fields = useMemo(() => (selectionTakesSizes(shapes)
    ? selectionSizeFields(shapes.map((shape) => getShapeProperties(
      shapeWithParametricSource(shape),
      (patch, options) => changesRef.current.push({ id: shape.id, patch, options }),
      workspace,
    )))
    : []
  ), [shapes, workspace, language]);
  if (!fields.length) return null;
  // Each part's field reports into `changes`; what has come together goes to the editor as one change.
  const send = (apply: () => void) => {
    changes.length = 0;
    apply();
    if (changes.length) onResizeParts(changes.splice(0));
  };
  return (
    <div className="property-card selection-sizes" data-help-section-all="selectionProperties">
      <div className="property-list cylinder-wrap-body">
        {fields.map((field) => (field.type === "select" ? (
          <SelectProperty
            key={field.id}
            type="select"
            label={field.label}
            value={field.mixed ? "" : field.value}
            options={field.mixed ? [{ value: "", label: t("inspector.selectionMixedColors") }, ...field.options] : field.options}
            disabled={disabled}
            onChange={(value) => { if (value) send(() => field.apply(value)); }}
          />
        ) : (
          <RangeProperty
            key={field.id}
            id={field.id}
            label={field.label}
            value={field.value}
            mixed={field.mixed}
            min={field.min}
            max={field.max}
            step={field.step}
            workspace={workspace}
            disabled={disabled}
            onInteractionActiveChange={onInteractionActiveChange}
            onChange={(value) => send(() => field.apply(value))}
            onPercent={(percent) => send(() => field.applyPercent(percent))}
          />
        )))}
        <p className="cylinder-wrap-hint">{t("inspector.selectionSizesHint", { count: shapes.length })}</p>
      </div>
    </div>
  );
}

/** The pivot several bodies turn about, as numbers: the rows one body has for its own (package 91). It belongs to the selection, not to a body. */
function SelectionPivotCard({ shapes, pivot, workspace, disabled, onChange, onRemove, onInteractionActiveChange }: {
  shapes: readonly WorkplaneShape[];
  pivot: PivotPoint;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (change: Partial<PivotPoint>) => void;
  onRemove?: () => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  // Counted from the middle of the build plate the bodies stand on, as a pattern's centre is.
  const middle = useMemo(() => plateMiddleOfShapes(workspace, shapes), [shapes, workspace]);
  const reachX = workspace.width * 1.5;
  const reachY = workspace.depth * 1.5;
  const reachZ = positionReach(workspace, printerPresetById(workspace.printer)?.height);
  const properties: ShapePropertyConfig[] = [
    { id: "pivotX", label: t("prop.pivotX"), value: pivot.x - middle.x, min: -reachX, max: reachX, step: 0.5, onChange: (x) => onChange({ x: x + middle.x }) },
    { id: "pivotY", label: t("prop.pivotY"), value: displayY(pivot.z - middle.z), min: -reachY, max: reachY, step: 0.5, onChange: (y) => onChange({ z: insideZ(y) + middle.z }) },
    { id: "pivotZ", label: t("prop.pivotZ"), value: pivot.y, min: -Math.max(180, reachZ), max: reachZ, step: 0.5, onChange: (y) => onChange({ y }) },
  ];
  return (
    <div className="property-card selection-pivot">
      <div className="property-list cylinder-wrap-body">
        <div className="property-subheading">
          <span>{t("inspector.pivot")}</span>
          {onRemove ? (
            <button type="button" className="property-subheading-action" disabled={disabled} onClick={onRemove}>
              {t("inspector.pivotRemove")}
            </button>
          ) : null}
        </div>
        <ShapePropertyRows properties={properties} workspace={workspace} disabled={disabled} onInteractionActiveChange={onInteractionActiveChange} />
      </div>
    </div>
  );
}

export function SelectionInspector({
  shapes,
  onSetHole,
  onSetColor,
  onUpdateShapes,
  onResizeParts,
  onFitGridfinityOutline,
  onToggleLocked,
  onToggleHidden,
  onInteractionActiveChange,
  workspace,
  snap,
  snapOpen,
  onSnapChange,
  onSnapOpenChange,
  onUnitsChange,
  showStuds,
  onObjectSnapChange,
  onSnapHighlightChange,
  onSnapDockedChange,
  onWrapAroundCylinder,
  onWrapPreview,
  pivot,
  onPivotChange,
  onPivotRemove,
}: {
  shapes: readonly WorkplaneShape[];
  /** The point the selection turns about, while one is set for it, and where its numbers go. */
  pivot?: PivotPoint | null;
  onPivotChange?: (change: Partial<PivotPoint>) => void;
  onPivotRemove?: () => void;
  /** Wraps the selected bodies together around one cylinder (Discussion #2976). */
  onWrapAroundCylinder?: (diameter: number, inward: boolean, fullCircle: boolean, standing: boolean) => void;
  onWrapPreview?: (preview: CylinderWrapPreview | null) => void;
  onSetHole: (hole: boolean) => void;
  onSetColor: (color: string) => void;
  /** Changes to several of the selected parts in one step: "Fit module" for two gears (#645). */
  onUpdateShapes?: (changes: readonly { id: string; patch: Partial<WorkplaneShape> }[], message?: string) => void;
  /** A size set for all selected parts of one kind (#2293): what each part's own field would change, in one step. */
  onResizeParts?: (changes: readonly SelectionPartChange[]) => void;
  /** A baseplate and one other shape selected: fit the plate into what the other stands on (#1061). */
  onFitGridfinityOutline?: (plateId: string, sourceId: string) => Promise<void> | void;
  onToggleLocked: () => void;
  /** Hides the selected parts, or shows them again when all of them are hidden (#491); the button of a single part's panel. */
  onToggleHidden?: () => void;
  onInteractionActiveChange?: (active: boolean) => void;
  /** The snap grid sits at the foot of this panel too, so it stays reachable with several parts selected (#601). */
  workspace: WorkplaneWorkspaceSettings;
  snap: GridSize;
  snapOpen: boolean;
  onSnapChange: Dispatch<SetStateAction<GridSize>>;
  onSnapOpenChange: Dispatch<SetStateAction<boolean>>;
  onUnitsChange?: (units: string) => void;
  showStuds?: boolean;
  onObjectSnapChange?: (enabled: boolean) => void;
  onSnapHighlightChange?: (enabled: boolean) => void;
  /** True while the snap grid is shown in this panel, so the free-standing control steps aside. */
  onSnapDockedChange?: (docked: boolean) => void;
}) {
  useLanguage();
  const movable = useMovablePanel<HTMLElement>(INSPECTOR_POSITION_KEY, INSPECTOR_PANEL);
  useEffect(() => {
    onSnapDockedChange?.(!movable.moved);
    return () => onSnapDockedChange?.(false);
  }, [movable.moved, onSnapDockedChange]);
  const allHidden = shapes.length > 0 && shapes.every((shape) => shape.hidden);
  const [colorOpen, setColorOpen] = useState(false);
  const { colors: recentColors, remember: rememberColor } = useRecentColors(SOLID_COLORS);
  const { colors: keptColors, toggle: toggleKeptColor } = useKeptColors();
  const solidKinds = shapes.filter((shape) => !isNonSolidShape(shape));
  const allLocked = shapes.length > 0 && shapes.every((shape) => shape.locked);
  const anyLocked = shapes.some((shape) => shape.locked);
  const anyColorLocked = anyLocked || shapes.some(holdsShapeLock);
  const allHoles = solidKinds.length > 0 && solidKinds.every((shape) => shape.hole);
  const noHoles = solidKinds.every((shape) => !shape.hole);
  const solids = solidKinds.filter((shape) => !shape.hole);
  const selectionIds = shapes.map((shape) => shape.id);
  const selectionIdsKey = selectionIds.join(",");
  const colorCardRef = useRef<HTMLDivElement>(null);
  const colorCardOpen = colorOpen && solidKinds.length > 0 && noHoles;
  const colorHover = useColorCardHoverPreview(colorCardOpen && !anyColorLocked && !movable.dragging, selectionIds, selectionIdsKey, colorCardRef);
  const sharedColor = solids.length > 0 && solids.every((shape) => shape.color.toLowerCase() === solids[0].color.toLowerCase()) ? solids[0].color : null;
  const swatch = sharedColor ?? solids[0]?.color ?? SOLID_COLORS[0];
  // Two involute gears: where they mesh (#201).
  const gearPair = shapes.length === 2 ? involuteGearPair(shapes[0], shapes[1]) : null;
  // The module that would let them mesh where they stand (#645), unless they mesh there already.
  const fitModule = gearPair?.fitModule && (gearPair.distance === null || Math.abs(gearPair.distance - gearPair.current) > 0.005) ? gearPair.fitModule : null;
  const fitGearPair = () => {
    if (!fitModule || !onUpdateShapes) return;
    onUpdateShapes(gearPairFitPatches(shapes[0], shapes[1], fitModule), t("status.gearPairFitted", { module: plainNumber(fitModule) }));
  };
  // One gear stays, the other is fitted to it, so a chain of gears can be fitted one pair at a time (Discussion #1136).
  const wormPoseOff = Boolean(gearPair?.wormPose && (!gearPair.wormPose.horizontal || !gearPair.wormPose.crossAxis || !gearPair.wormPose.midHeight));
  const gearPairOff = gearPair && (gearPair.distance === null || Math.abs(gearPair.distance - gearPair.current) > 0.005 || wormPoseOff);
  const keepGear = (index: 0 | 1) => {
    if (!onUpdateShapes) return;
    const kept = gearPairKeepPatches(shapes[index], shapes[1 - index]);
    if (!kept) return;
    onUpdateShapes([kept.patch], t("status.gearPairKept", { name: displayShapeName(shapes[index]), module: plainNumber(kept.module), distance: formatLengthWithUnit(kept.distance, { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy }) }));
  };
  // A baseplate and one other shape: the plate can be fitted into what the other stands on (#1061).
  const outlinePlates = shapes.length === 2 ? shapes.filter((shape) => shape.kind === "gridfinity" && normalizeGridfinityType(shape.gridfinityType) === "baseplate") : [];
  const outlineSource = outlinePlates.length === 1 ? shapes.find((shape) => shape !== outlinePlates[0]) : undefined;
  const pick = (color: string) => {
    if (anyColorLocked) return;
    colorHover.clear();
    onSetColor(color);
    rememberColor(color);
    setColorOpen(false);
  };
  return (
    <ShapeTargetContext.Provider value={shapes.map((shape) => shape.id).join(",")}>
    <aside
      ref={movable.panelRef}
      className={`shape-inspector selection-inspector ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={tPlural(shapes.length, "inspector.selectionTitle", "inspector.selectionTitle")}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="shape-inspector-header movable" title={t("inspector.moveHint")} {...movable.handleProps}>
        <div className="inspector-name">
          <strong>{tPlural(shapes.length, "inspector.selectionTitle", "inspector.selectionTitle")}</strong>
        </div>
        <div className="inspector-header-actions">
          <GuideHelpLink section="selectionProperties" className="inspector-help-link" />
          <button className={allLocked ? "inspector-header-icon active" : "inspector-header-icon"} aria-label={allLocked ? t("outliner.unlock") : t("outliner.lock")} aria-keyshortcuts="Control+L" title={t("camera.shortcut", { label: allLocked ? t("outliner.unlock") : t("outliner.lock"), keys: comboLabel("Ctrl+L") })} onClick={onToggleLocked}>
            {allLocked ? <Lock size={16} /> : <Unlock size={16} />}
          </button>
          {onToggleHidden ? (
            <button className={allHidden ? "inspector-header-icon active" : "inspector-header-icon"} aria-label={allHidden ? t("outliner.show") : t("outliner.hide")} aria-keyshortcuts="Control+H" title={t("camera.shortcut", { label: allHidden ? t("outliner.show") : t("outliner.hide"), keys: comboLabel("Ctrl+H") })} onClick={onToggleHidden}>
              {allHidden ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          ) : null}
        </div>
      </div>
      {solidKinds.length > 0 ? (
        <div className="shape-state-card" role="group" aria-label={t("inspector.shapeMode")}>
          <button
            className={noHoles ? "active solid-choice" : "solid-choice"}
            onClick={() => {
              if (noHoles) setColorOpen((open) => !open);
              else onSetHole(false);
            }}
            disabled={anyColorLocked}
            aria-pressed={noHoles}
            aria-expanded={colorOpen && noHoles}
          >
            <span className="large-solid-swatch" style={{ "--swatch": swatch } as CSSProperties} />
            <span>{t("inspector.solid")} <span className="key-hint">(S)</span></span>
          </button>
          <button
            className={allHoles ? "active hole-choice" : "hole-choice"}
            onClick={() => {
              onSetHole(true);
              setColorOpen(false);
            }}
            disabled={anyColorLocked}
            aria-pressed={allHoles}
          >
            <span className="large-hole-swatch" />
            <span>{t("inspector.hole")} <span className="key-hint">(H)</span></span>
          </button>
          {!noHoles && !allHoles ? <p className="selection-mixed-note">{t("inspector.selectionMixed")}</p> : null}
          {onUpdateShapes && solids.length > 0 ? (
            <ToggleProperty
              label={`${t("inspector.transparent")} (T)`}
              value={solids.every((shape) => Boolean(shape.transparent))}
              disabled={anyLocked}
              onChange={(transparent) => onUpdateShapes(
                solids.map((shape) => ({ id: shape.id, patch: { transparent: transparencySetting(shape, transparent) } })),
                transparent ? t("status.selectionTransparent") : t("status.selectionOpaque"),
              )}
            />
          ) : null}
        </div>
      ) : null}
      {colorCardOpen ? (
        <div
          ref={colorCardRef}
          className="color-card"
          aria-label={t("inspector.shapeColor")}
          data-help-section-all="colorCard"
          onPointerLeave={() => colorHover.clear()}
          onPointerCancel={() => colorHover.clear()}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) colorHover.clear();
          }}
        >
          <div className="color-card-header">
            <span>{t("inspector.color")}</span>
            <HexColorField
              color={sharedColor ?? undefined}
              placeholder={t("inspector.selectionMixedColors")}
              disabled={anyColorLocked}
              onCommit={(color) => {
                if (anyColorLocked) return;
                colorHover.clear();
                onSetColor(color);
                rememberColor(color);
              }}
              onInteractionActiveChange={onInteractionActiveChange}
            />
          </div>
          <div className="color-grid">
            {SOLID_COLORS.map((color) => (
              <button
                key={color}
                className={sharedColor?.toLowerCase() === color.toLowerCase() ? "selected" : ""}
                type="button"
                style={{ "--shape-swatch": color } as CSSProperties}
                title={color.toUpperCase()}
                aria-label={t("aria.setColor", { color })}
                disabled={anyColorLocked}
                onPointerEnter={(event) => colorHover.enter(color, event)}
                onPointerLeave={() => colorHover.leave(color)}
                onPointerCancel={() => colorHover.leave(color)}
                onClick={() => pick(color)}
              />
            ))}
            <label className={anyColorLocked ? "custom-color disabled" : "custom-color"} title={t("inspector.customColor")}>
              <CustomColorInput color={swatch} disabled={anyColorLocked} onCommit={pick} onInteractionActiveChange={onInteractionActiveChange} />
              <span>{t("inspector.custom")}</span>
            </label>
          </div>
          <ColorKeepRows
            recent={recentColors}
            kept={keptColors}
            current={sharedColor}
            palette={SOLID_COLORS}
            disabled={anyColorLocked}
            isSelected={(color) => sharedColor?.toLowerCase() === color}
            onPick={pick}
            onToggleKeep={(color) => {
              colorHover.clear();
              toggleKeptColor(color);
            }}
            onPreviewEnter={(color, event) => colorHover.enter(color, event)}
            onPreviewLeave={(color) => colorHover.leave(color)}
          />
        </div>
      ) : null}
      {onResizeParts ? (
        <SliderSnapContext.Provider value={snapGridStep(snap)}>
          <SelectionSizesCard shapes={shapes} workspace={workspace} disabled={anyLocked || shapes.some(holdsShapeLock)} onResizeParts={onResizeParts} onInteractionActiveChange={onInteractionActiveChange} />
        </SliderSnapContext.Provider>
      ) : null}
      {pivot && onPivotChange ? (
        <SliderSnapContext.Provider value={snapGridStep(snap)}>
          <SelectionPivotCard shapes={shapes} pivot={pivot} workspace={workspace} disabled={anyLocked} onChange={onPivotChange} onRemove={onPivotRemove} onInteractionActiveChange={onInteractionActiveChange} />
        </SliderSnapContext.Provider>
      ) : null}
      {gearPair ? (
        <p className="selection-gear-pair" role="status">
          {gearPair.distance === null
            ? gearPair.wormMismatch === "starts"
              ? t("inspector.gearPairWormStartsMismatch")
              : gearPair.wormMismatch === "hand"
                ? t("inspector.gearPairWormHandMismatch")
                : gearPair.wormMismatch === "diameterFactor"
                  ? t("inspector.gearPairWormFactorMismatch")
                  : t("inspector.gearPairMismatch", { a: plainNumber(gearPair.modules[0]), b: plainNumber(gearPair.modules[1]) })
            : t(gearPair.internal ? "inspector.gearPairInternal" : "inspector.gearPair", { distance: formatInspectorLength(gearPair.distance, workspace, 2), current: formatInspectorLength(gearPair.current, workspace, 2) })}
          {gearPair.wormPose && !gearPair.wormPose.horizontal ? <> {t("inspector.gearPairWormLayDown")}</> : null}
          {gearPair.wormPose && gearPair.wormPose.horizontal && !gearPair.wormPose.crossAxis ? <> {t("inspector.gearPairWormCrossAxis")}</> : null}
          {gearPair.wormPose && gearPair.wormPose.horizontal && !gearPair.wormPose.midHeight ? <> {t("inspector.gearPairWormMidHeight")}</> : null}
          {fitModule ? <> {t("inspector.gearPairFit", { module: plainNumber(fitModule) })}</> : null}
        </p>
      ) : null}
      {fitModule && onUpdateShapes ? (
        <button type="button" className="inspector-action-button selection-gear-fit" disabled={anyLocked || shapes.some(holdsShapeLock)} title={t("inspector.gearPairFitHint")} onClick={fitGearPair}>
          {t("inspector.gearPairFitApply")}
        </button>
      ) : null}
      {gearPairOff && onUpdateShapes ? ([0, 1] as const).map((index) => (
        <button key={shapes[index].id} type="button" className="inspector-action-button selection-gear-fit" disabled={anyLocked || shapes.some(holdsShapeLock)} title={t("inspector.gearPairKeepHint")} onClick={() => keepGear(index)}>
          {t("inspector.gearPairKeep", { name: displayShapeName(shapes[index]) })}
        </button>
      )) : null}
      {onWrapAroundCylinder ? (
        <CylinderWrapCard
          key={selectionIdsKey}
          id="selection"
          bodies={shapes}
          workspace={workspace}
          disabled={anyLocked || shapes.some(holdsShapeLock)}
          onWrap={onWrapAroundCylinder}
          onPreview={onWrapPreview}
          onInteractionActiveChange={onInteractionActiveChange}
        />
      ) : null}
      {outlineSource && onFitGridfinityOutline ? (
        <button type="button" className="inspector-action-button" disabled={anyLocked || holdsShapeLock(outlinePlates[0])} title={t("inspector.gridfinityOutlineFitHint")} onClick={() => void onFitGridfinityOutline(outlinePlates[0].id, outlineSource.id)}>
          {t("inspector.gridfinityOutlineFit")}
        </button>
      ) : null}
      <p className="selection-inspector-hint">{t("inspector.selectionHint")}</p>
      {!movable.moved ? (
        <div className="inspector-snap-dock">
          <SnapGridControl units={workspace.units} scale={workspace.scale} showStuds={showStuds || hasBrickShape(shapes)} onUnitsChange={onUnitsChange} customGrids={workspace.customSnapGrids} snap={snap} snapOpen={snapOpen} onSnapChange={onSnapChange} onSnapOpenChange={onSnapOpenChange} objectSnap={workspace.objectSnap} onObjectSnapChange={onObjectSnapChange} snapHighlight={workspace.snapHighlight} onSnapHighlightChange={onSnapHighlightChange} />
        </div>
      ) : null}
    </aside>
    </ShapeTargetContext.Provider>
  );
}
