import type { MessageKey } from "@/lib/messages.en";
import type { ToolCard } from "@/lib/toolCardIndex";

/**
 * Stage 3 help cards (Discussion #3140): settings in the Properties panel and options in tool windows.
 * The text comes from the control's own hint at run time (data-help-card-text), so the card and the
 * folded "i" explanation or window hint never drift apart. Pictures are shared across shapes that use
 * the same kind of setting and live in /guide/img/setting-<id>.webp (built from docs/guide/images/en).
 */
export const SETTING_CARD_TEXT = "data-help-card-text";
export const SETTING_CARD_TITLE = "data-help-card-title";
export const SETTING_CARD_PICTURE = "data-help-card-picture";
export const SETTING_PICTURE_WIDTH = 592;
export const SETTING_PICTURE_HEIGHT = 270;

export const SETTING_PICTURE_IDS = [
  "corner-fillet",
  "top-bottom-fillet",
  "box-frame",
  "cylinder-angle",
  "sides",
  "top-radius",
  "bent-tube-bend",
  "wall-thickness",
  "twist",
  "clearance",
  "gear-teeth",
  "gear-helix",
  "hirth-profile",
  "text-arc",
  "text-silhouette",
  "screw-slot",
  "screw-both-sides",
  "shell-openings",
  "chamfer",
  "chamfer-vs-fillet",
  "edge-concave",
  "array-circle",
  "slope-angle",
  "torus-hollow",
  "knurl-chamfer",
  "egg-open-wall",
  "bell-end",
  "curved-branch",
  "centre-to-opening",
  "thread-start-angle",
  "match-threads",
] as const;

export type SettingPictureId = (typeof SETTING_PICTURE_IDS)[number];

const SETTING_PICTURE_SET: ReadonlySet<string> = new Set(SETTING_PICTURE_IDS);

export function settingPictureName(id: SettingPictureId): string {
  return `setting-${id}`;
}

export function settingPictureUrl(id: SettingPictureId): string {
  return `/guide/img/${settingPictureName(id)}.webp`;
}

/**
 * Shared before/after picture per ShapePropertyConfig id across shapes.
 * Only keep a picture where it matches what that setting actually does in that shape.
 */
export const PROPERTY_PICTURE: Partial<Record<string, SettingPictureId>> = {
  cornerFillet: "corner-fillet",
  "cornerFillet-backLeft": "corner-fillet",
  "cornerFillet-backRight": "corner-fillet",
  "cornerFillet-frontRight": "corner-fillet",
  "cornerFillet-frontLeft": "corner-fillet",
  cornerSeparate: "corner-fillet",
  topBottomFillet: "top-bottom-fillet",
  topFillet: "top-bottom-fillet",
  bottomFillet: "top-bottom-fillet",
  endsSeparate: "top-bottom-fillet",
  boxFrame: "box-frame",
  cylinderAngle: "cylinder-angle",
  sectorAngle: "cylinder-angle",
  torusRingAngle: "cylinder-angle",
  sides: "sides",
  sidesFollowSize: "sides",
  loftSectionSides: "sides",
  topRadius: "top-radius",
  bentTubeBendAngle: "bent-tube-bend",
  bentTubeBendRadius: "bent-tube-bend",
  bentTubeRoll: "bent-tube-bend",
  bentTubeWall: "wall-thickness",
  loftTwist: "twist",
  twistAngle: "twist",
  dovetailClearance: "clearance",
  hingeClearance: "clearance",
  shelfConnectorClearance: "clearance",
  pipeFittingClearance: "clearance",
  bellClearance: "clearance",
  channelDovetailGap: "clearance",
  bellEnd: "bell-end",
  bellDepth: "bell-end",
  pipeFittingCurvedBranch: "curved-branch",
  pipeFittingEndACentre: "centre-to-opening",
  pipeFittingEndBCentre: "centre-to-opening",
  pipeClampPlay: "clearance",
  teeth: "gear-teeth",
  gearModule: "gear-teeth",
  helixAngle: "gear-helix",
  bevelHelixAngle: "gear-helix",
  ringRackHerringbone: "gear-helix",
  hirthProfile: "hirth-profile",
  hirthSteepFlank: "hirth-profile",
  textCurved: "text-arc",
  textRadius: "text-arc",
  textFullCircle: "text-arc",
  textSilhouette: "text-silhouette",
  sketchSilhouette: "text-silhouette",
  screwHoleSlot: "screw-slot",
  screwHoleBothSides: "screw-both-sides",
  chamfer: "chamfer",
  chamferBottom: "chamfer",
  slopeAngle: "slope-angle",
  wedgeAngle: "slope-angle",
  torusHollow: "torus-hollow",
  knurlChamfer: "knurl-chamfer",
  eggOpenWall: "egg-open-wall",
  threadStartAngle: "thread-start-angle",
};

export function settingPictureFor(propertyId: string | undefined): SettingPictureId | undefined {
  return propertyId ? PROPERTY_PICTURE[propertyId] : undefined;
}

/**
 * Fallback hint keys for ShapePropertyConfig rows that do not define a shape-specific `hint` of
 * their own. Used by ShapePropertyRows so both the small "i" and the hover card show the same text.
 */
export const DEFAULT_PROPERTY_HINT_KEYS: Partial<Record<string, MessageKey>> = {
  // Rounding, fillets, and basic geometry
  cornerFillet: "prop.cornerFilletHint",
  "cornerFillet-backLeft": "prop.cornerFilletOneHint",
  "cornerFillet-backRight": "prop.cornerFilletOneHint",
  "cornerFillet-frontRight": "prop.cornerFilletOneHint",
  "cornerFillet-frontLeft": "prop.cornerFilletOneHint",
  topBottomFillet: "prop.topBottomFilletHint",
  topFillet: "prop.topFilletHint",
  bottomFillet: "prop.bottomFilletHint",
  cornerSeparate: "prop.cornerSeparateHint",
  endsSeparate: "prop.endsSeparateHint",
  boxFrame: "prop.boxFrameHint",
  boxFrameEven: "prop.boxFrameEvenHint",
  boxFrameInnerLinked: "prop.boxFrameInnerLinkedHint",
  boxFrameInnerEach: "prop.boxFrameInnerEachHint",
  boxFrameInnerRadius: "prop.boxFrameInnerRadiusHint",
  boxFrameInnerTop: "prop.boxFrameInnerRadiusHint",
  boxFrameInnerFront: "prop.boxFrameInnerRadiusHint",
  boxFrameInnerSide: "prop.boxFrameInnerRadiusHint",
  cylinderAngle: "prop.cylinderAngleHint",
  sectorAngle: "prop.sectorAngleHint",
  torusRingAngle: "prop.torusRingAngleHint",
  sides: "prop.sidesHint",
  sidesFollowSize: "prop.sidesFollowSizeHint",
  steps: "prop.stepsHint",
  topRadius: "prop.topRadiusHint",
  flare: "prop.flareHint",
  flareBottom: "prop.flareHint",
  flareStyle: "prop.flareStyleHint",
  bevel: "prop.bevelHint",
  segments: "prop.segmentsHint",
  wedgeAngle: "prop.wedgeAngleHint",
  coveRadius: "prop.coveRadiusHint",
  coveLand: "prop.coveLandHint",
  slotCentreDistance: "prop.slotCentreDistanceHint",
  slotSmallEnd: "prop.slotSmallEndHint",
  sectorEndRadius: "prop.sectorEndRadiusHint",
  sectorRound: "prop.sectorRoundHint",
  torusHollow: "prop.torusHollowHint",
  torusTube: "prop.torusTubeHint",
  torusAngle: "prop.torusAngleHint",
  torusWall: "prop.torusWallHint",
  taperKeepProportions: "prop.taperKeepProportionsHint",
  taperAngleWidth: "prop.taperAngleHint",
  taperAngleDepth: "prop.taperAngleHint",
  slopeAngle: "prop.slopeAngleHint",
  slopeSide: "prop.slopeSideHint",
  narrowSide: "prop.narrowSideHint",
  extrudeTopOffsetX: "prop.extrudeTopOffsetHint",
  extrudeTopOffsetZ: "prop.extrudeTopOffsetHint",
  startAngle: "prop.startAngleHint",
  sweep: "prop.sweepHint",
  quality: "prop.qualityHint",
  roundedBoxQuality: "prop.qualityHint",
  starQuality: "prop.qualityHint",
  heartQuality: "prop.qualityHint",
  crescentQuality: "prop.qualityHint",
  bentTubeQuality: "prop.qualityHint",

  // Shaped cylinder, arrow, star, heart, crescent, egg
  shapedOpening: "prop.shapedOpeningHint",
  arrowStyle: "prop.arrowStyleHint",
  arrowAngle: "prop.arrowAngleHint",
  arrowDouble: "prop.arrowDoubleHint",
  arrowReverse: "prop.arrowReverseHint",
  starPoints: "prop.starPointsHint",
  starInnerSize: "prop.starInnerSizeHint",
  starOuterFillet: "prop.starOuterFilletHint",
  starInnerFillet: "prop.starInnerFilletHint",
  heartTipFillet: "prop.tipFilletHint",
  crescentTipFillet: "prop.tipFilletHint",
  eggPitch: "prop.eggPitchHint",
  eggCrackWidth: "prop.eggCrackWidthHint",
  eggCrackDepth: "prop.eggCrackDepthHint",

  // Loft, tube, bent tube
  loftTwist: "prop.loftTwistHint",
  loftBottomOutline: "prop.loftOutlineHint",
  loftTopOutline: "prop.loftOutlineHint",
  loftSectionOutline: "prop.loftOutlineHint",
  loftBottomSides: "prop.loftSidesHint",
  loftTopSides: "prop.loftSidesHint",
  loftSectionSides: "prop.loftSidesHint",
  loftBottomCorner: "prop.loftCornerHint",
  loftTopCorner: "prop.loftCornerHint",
  loftSectionCorner: "prop.loftCornerHint",
  loftOffsetX: "prop.loftOffsetHint",
  loftOffsetZ: "prop.loftOffsetHint",
  loftSectionOffsetX: "prop.loftOffsetHint",
  loftSectionOffsetZ: "prop.loftOffsetHint",
  loftTiltX: "prop.loftTiltHint",
  loftTiltZ: "prop.loftTiltHint",
  loftWall: "prop.loftWallHint",
  loftTopWall: "prop.loftWallHint",
  loftSection: "prop.loftSectionHint",
  bentTubeProfile: "prop.bentTubeProfileHint",
  bentTubeInnerProfile: "prop.bentTubeInnerProfileHint",
  tubeBoreHole: "prop.tubeBoreHoleHint",
  bentTubeSegment: "prop.bentTubeSegmentHint",
  bentTubeBendAngle: "prop.bentTubeBendAngleHint",
  bentTubeBendRadius: "prop.bentTubeBendRadiusHint",
  bentTubeRoll: "prop.bentTubeRollHint",

  // Threads, screws, holes, fasteners
  threadRole: "prop.threadRoleHint",
  threadProfile: "prop.threadProfileHint",
  threadHand: "prop.threadHandHint",
  threadSize: "prop.threadSizeHint",
  pitch: "prop.pitchHint",
  threadsPerInch: "prop.threadsPerInchHint",
  threadDepth: "prop.threadDepthHint",
  threadCoreDiameter: "prop.threadCoreDiameterHint",
  threadHead: "prop.threadHeadHint",
  threadNutShape: "prop.threadNutShapeHint",
  threadDrive: "prop.threadDriveHint",
  threadTaper: "prop.threadTaperHint",
  chamfer: "prop.threadChamferHint",
  chamferBottom: "prop.threadChamferBottomHint",
  headChamfer: "prop.headChamferHint",
  knobLobes: "prop.knobLobesHint",
  screwHoleBothSides: "prop.screwHoleBothSidesHint",
  screwHoleSlot: "prop.screwHoleSlotHint",
  screwHoleAngle: "prop.screwHoleAngleHint",
  teardropTipAngle: "prop.teardropTipAngleHint",
  holeBottom: "prop.holeBottomHint",
  keyholeLip: "prop.keyholeLipHint",
  screwBossFastener: "prop.screwBossFastenerHint",
  screwBossGussetHeight: "prop.screwBossGussetHint",
  screwBossGussetThickness: "prop.screwBossGussetHint",
  screwBossReach: "prop.screwBossReachHint",

  // Gears, Hirth, pulley, spring, knurl
  teeth: "prop.teethHint",
  toothSize: "prop.toothSizeHint",
  toothWidth: "prop.toothWidthHint",
  centerHole: "prop.centerHoleHint",
  gearModule: "prop.gearModuleHint",
  gearPressureAngle: "prop.gearPressureAngleHint",
  gearBacklash: "prop.gearBacklashHint",
  gearRim: "prop.gearRimHint",
  helixAngle: "prop.helixAngleHint",
  bevelHelixAngle: "prop.helixAngleHint",
  ringRackHerringbone: "prop.ringRackHerringboneHint",
  hirthProfile: "prop.hirthProfileHint",
  hirthSteepFlank: "prop.hirthSteepFlankHint",
  hirthReverse: "prop.hirthReverseHint",
  pulleyFlangeRise: "prop.pulleyFlangeRiseHint",
  pulleyHubDiameter: "prop.pulleyHubDiameterHint",
  springForm: "prop.springFormHint",
  springHand: "prop.springHandHint",
  springEnds: "prop.springEndsHint",
  springPattern: "prop.springPatternHint",
  turns: "prop.turnsHint",
  wire: "prop.wireHint",
  knurlCount: "prop.knurlCountHint",
  knurlDepth: "prop.knurlDepthHint",
  knurlAngle: "prop.knurlAngleHint",
  knurlChamfer: "prop.knurlChamferHint",

  // Connections, brackets, structural, wall systems
  hingeStyle: "prop.hingeStyleHint",
  hingeAngle: "prop.hingeAngleHint",
  hingeKnuckles: "prop.hingeKnucklesHint",
  hingeLeafStyle: "prop.hingeLeafStyleHint",
  hingeClearance: "prop.hingeClearanceHint",
  hingeTeardrop: "prop.hingeTeardropHint",
  dovetailClearance: "prop.dovetailClearanceHint",
  dovetailNeckWidth: "prop.dovetailNeckWidthHint",
  pipeClampGap: "prop.pipeClampGapHint",
  pipeClampPlay: "prop.pipeClampPlayHint",
  pipeClampNutPocket: "prop.pipeClampNutPocketHint",
  pipeClampSingleEar: "prop.pipeClampSingleEarHint",
  pipeClampSinkHead: "prop.pipeClampSinkHeadHint",
  pipeClampScrewRows: "prop.pipeClampScrewRowsHint",
  profileBarType: "prop.profileBarTypeHint",
  profileBarSize: "prop.profileBarSizeHint",
  profileBarWeb: "prop.profileBarWebHint",
  profileBarFlange: "prop.profileBarFlangeHint",
  profileBarSlot: "prop.profileBarSlotHint",
  profileBarBore: "prop.profileBarBoreHint",
  profileBarRadius: "prop.profileBarRadiusHint",
  corrugatedType: "prop.corrugatedTypeHint",
  snapFitUndercut: "prop.snapFitUndercutHint",
  snapFitClearance: "prop.snapFitClearanceHint",
  latchGrip: "prop.latchGripHint",
  ribTop: "prop.ribTopHint",
  ribFoot: "prop.ribFootHint",
  vesaSpacing: "prop.vesaSpacingHint",
  portCorner: "prop.portCornerHint",
  shelfConnectorType: "prop.shelfConnectorTypeHint",
  shelfConnectorPerArm: "prop.shelfConnectorPerArmHint",
  shelfConnectorGripDepth: "prop.shelfConnectorGripDepthHint",
  shelfConnectorClearance: "prop.shelfConnectorClearanceHint",
  shelfConnectorBrace: "prop.shelfConnectorBraceHint",
  shelfConnectorBraceSize: "prop.shelfConnectorBraceSizeHint",
  shelfConnectorAlign: "prop.shelfConnectorAlignHint",
  shelfConnectorBaseScrews: "prop.shelfConnectorBaseScrewsHint",
  shelfConnectorSideScrews: "prop.shelfConnectorSideScrewsHint",
  shelfConnectorCountersinkInside: "prop.shelfConnectorCountersinkInsideHint",
  pipeFittingType: "prop.pipeFittingTypeHint",
  pipeFittingCurvedBranch: "prop.pipeFittingCurvedBranchHint",
  pipeFittingAngle: "prop.pipeFittingAngleHint",
  pipeFittingBendRadius: "prop.pipeFittingBendRadiusHint",
  pipeFittingMiddleLength: "prop.pipeFittingMiddleLengthHint",
  pipeFittingClearance: "prop.pipeFittingClearanceHint",
  pipeFittingWall: "prop.pipeFittingWallHint",
  pipeFittingEndADiameter: "prop.pipeFittingDiameterSocketHint",
  pipeFittingEndBDiameter: "prop.pipeFittingDiameterSocketHint",
  pipeFittingEndCDiameter: "prop.pipeFittingDiameterSocketHint",
  pipeFittingEndDDiameter: "prop.pipeFittingDiameterSocketHint",
  pipeFittingEndAConnection: "prop.pipeFittingConnectionHint",
  pipeFittingEndBConnection: "prop.pipeFittingConnectionHint",
  pipeFittingEndCConnection: "prop.pipeFittingConnectionHint",
  pipeFittingEndDConnection: "prop.pipeFittingConnectionHint",
  pipeFittingEndACentre: "prop.pipeFittingCentreHint",
  pipeFittingEndBCentre: "prop.pipeFittingCentreHint",
  pipeFittingEndALength: "prop.pipeFittingLengthHint",
  pipeFittingEndBLength: "prop.pipeFittingLengthHint",
  pipeFittingEndCLength: "prop.pipeFittingLengthHint",
  pipeFittingEndDLength: "prop.pipeFittingLengthHint",
  bellEnd: "prop.bellEndHint",
  bellDepth: "prop.bellDepthHint",
  bellClearance: "prop.bellClearanceHint",
  channelDovetail: "prop.channelDovetailHint",
  channelDovetailGap: "prop.channelDovetailGapHint",
  channelBranch: "prop.channelBranchHint",
  channelBranchLength: "prop.channelBranchLengthHint",
  honeycombCellSize: "prop.honeycombCellSizeHint",
  honeycombWallThickness: "prop.honeycombWallThicknessHint",
  honeycombFrameWidth: "prop.honeycombFrameWidthHint",

  // Gridfinity
  gridfinityLip: "prop.gridfinityLipHint",
  gridfinityHalfGrid: "prop.gridfinityHalfGridHint",
  gridfinityMagnets: "prop.gridfinityMagnetsHint",
  gridfinityLargePlate: "prop.gridfinityLargePlateHint",
  gridfinityClipNotches: "prop.gridfinityClipNotchesHint",
  gridfinitySwallowtail: "prop.gridfinitySwallowtailHint",
  gridfinityPuzzle: "prop.gridfinityPuzzleHint",
  gridfinityLabelBack: "prop.gridfinityLabelShelfHint",
  gridfinityLabelFront: "prop.gridfinityLabelShelfHint",
  gridfinityLabelLeft: "prop.gridfinityLabelShelfHint",
  gridfinityLabelRight: "prop.gridfinityLabelShelfHint",
  gridfinityLabelCorner: "prop.gridfinityLabelCornerHint",
  gridfinityLabelCornerSize: "prop.gridfinityLabelCornerSizeHint",
  gridfinityLabelOutsideBack: "prop.gridfinityLabelOutsideHint",
  gridfinityLabelOutsideFront: "prop.gridfinityLabelOutsideHint",
  gridfinityLabelOutsideLeft: "prop.gridfinityLabelOutsideHint",
  gridfinityLabelOutsideRight: "prop.gridfinityLabelOutsideHint",
  gridfinityLabelSwap: "prop.gridfinityLabelSwapHint",
  gridfinityLabelCatch: "prop.gridfinityLabelCatchHint",
  gridfinityLabelCatchShelf: "prop.gridfinityLabelCatchShelfHint",
  gridfinityLabelCatchWall: "prop.gridfinityLabelCatchWallHint",
  gridfinityScoopBack: "prop.gridfinityScoopHint",
  gridfinityScoopFront: "prop.gridfinityScoopHint",
  gridfinityScoopLeft: "prop.gridfinityScoopHint",
  gridfinityScoopRight: "prop.gridfinityScoopHint",
  gridfinityScoopRadius: "prop.gridfinityScoopRadiusHint",
  gridfinityOpenBack: "prop.gridfinityOpenWallHint",
  gridfinityOpenFront: "prop.gridfinityOpenWallHint",
  gridfinityOpenLeft: "prop.gridfinityOpenWallHint",
  gridfinityOpenRight: "prop.gridfinityOpenWallHint",
  gridfinityOpeningPositionBack: "prop.gridfinityOpeningPositionHint",
  gridfinityOpeningPositionFront: "prop.gridfinityOpeningPositionHint",
  gridfinityOpeningPositionLeft: "prop.gridfinityOpeningPositionHint",
  gridfinityOpeningPositionRight: "prop.gridfinityOpeningPositionHint",
  gridfinityOpeningCorner: "prop.gridfinityOpeningCornerHint",
  gridfinityOverhangFront: "prop.gridfinityOverhangHint",
  gridfinityOverhangLeft: "prop.gridfinityOverhangHint",
  gridfinityOverhangRight: "prop.gridfinityOverhangHint",
  gridfinityOverhangLipOnGrid: "prop.gridfinityOverhangLipOnGridHint",
  gridfinityOverhangSolid: "prop.gridfinityOverhangSolidHint",
  gridfinityPaddingFront: "prop.gridfinityPaddingHint",
  gridfinityPaddingLeft: "prop.gridfinityPaddingHint",
  gridfinityPaddingRight: "prop.gridfinityPaddingHint",

  // Skadis
  skadisNotchFront: "prop.skadisNotchHint",
  skadisNotchRight: "prop.skadisNotchHint",
  "skadisOpen-bottom": "prop.skadisOpenEdgeHint",
  "skadisOpen-right": "prop.skadisOpenEdgeHint",
  "skadisOpen-top": "prop.skadisOpenEdgeHint",
  tClipSeatHole: "prop.tClipSeatHoleHint",
  skadisForkGap: "prop.skadisForkGapHint",
  skadisTip: "prop.skadisTipHint",

  // Text & sketch
  textCurved: "prop.textCurvedHint",
  textFullCircle: "prop.textFullCircleHint",
  textInward: "prop.textInwardHint",
  textKerning: "prop.textKerningHint",
  textSilhouette: "prop.textSilhouetteHint",
  sketchSilhouette: "prop.textSilhouetteHint",
  textRadius: "prop.textRadiusHint",
  textEdge: "prop.textEdgeHint",
  textEdgeSide: "prop.textEdgeSideHint",
  textFill: "prop.textFillHint",
  textFlipped: "prop.textFlippedHint",
  textPath: "prop.textPathHint",
  textPathUpright: "prop.textPathUprightHint",
  textStretch: "prop.textStretchHint",
  textVertical: "prop.textVerticalHint",
  textBlockAlign: "prop.textBlockAlignHint",
  sketchCorners: "prop.sketchCornersHint",
  textCorners: "prop.sketchCornersHint",
  sketchLineWidth: "prop.sketchLineWidthHint",
  textLineWidth: "prop.sketchLineWidthHint",

  // Vase & patties
  "vase.purpose": "prop.vasePurposeHint",
  "vase.profile": "prop.vaseProfileHint",
  "vase.section": "prop.vaseSectionHint",
  "vase.sectionWaveStyle": "prop.vaseWaveStyleHint",
  "vase.section2WaveStyle": "prop.vaseWaveStyleHint",
  "vase.twist": "prop.vaseTwistHint",
  "vase.twistMode": "prop.vaseTwistModeHint",
  "vase.twistAlong": "prop.vaseTwistAlongHint",
  "vase.innerShape": "prop.vaseInnerShapeHint",
  "vase.printView": "prop.vasePrintViewHint",
  "vaseFloor.watertight": "prop.vaseWatertightHint",
  "vaseFloor.rubberFeet": "prop.vaseRubberFeetHint",
  "vaseFloor.drainCenter": "prop.vaseDrainCenterHint",
  "vaseFloor.cutoutEdge": "prop.vaseCutoutEdgeHint",
  "vaseFloor.lampBaseShape": "prop.vaseLampBaseShapeHint",
  "vaseFloor.lampBaseLight": "prop.vaseLampBaseLightHint",
  "vaseFloor.lampSocket": "prop.vaseLampSocketHint",
  "vaseFloor.lampNotch": "prop.vaseLampNotchHint",
  "vasePot.drainOn": "vase.floorHint",
  "vasePot.drainCenter": "prop.vaseDrainCenterHint",
  "vasePot.drainAround": "prop.vaseDrainAroundHint",
  "vasePot.saucerMode": "prop.vaseSaucerHint",
  "vasePot.saucerForm": "prop.vaseSaucerFormHint",
  "vasePot.saucerRibs": "prop.vaseSaucerRibsHint",
  "vasePot.saucerSpout": "prop.vaseSaucerSpoutHint",
  "vasePot.saucerGrip": "prop.vaseSaucerGripHint",
  "vasePot.saucerHold": "prop.vaseSaucerHoldHint",
  "vasePot.wallMount": "vase.wallMountHint",
  "vaseLamp.lampBaseShape": "prop.vaseLampBaseShapeHint",
  "vaseLamp.lampBaseLight": "prop.vaseLampBaseLightHint",
  "vaseLamp.lampSocket": "prop.vaseLampSocketHint",
  "vaseLamp.lampNotch": "prop.vaseLampNotchHint",
  "vaseParts.legMode": "prop.vaseLegsHint",
  "vaseParts.saucerMode": "prop.vaseSaucerHint",
  "vaseParts.saucerForm": "prop.vaseSaucerFormHint",
  "vaseParts.saucerRibs": "prop.vaseSaucerRibsHint",
  "vaseParts.saucerSpout": "prop.vaseSaucerSpoutHint",
  "vaseParts.saucerGrip": "prop.vaseSaucerGripHint",
  "vaseParts.saucerHold": "prop.vaseSaucerHoldHint",
  "vaseParts.insertMode": "prop.vaseInsertHint",
  "vaseParts.wallMount": "vase.wallMountHint",
  "vasePattern.patternFit": "prop.vasePatternFitHint",
  "vasePattern.leafFixed": "prop.vaseLeafFixedHint",
  "vasePatternMore.patternInvert": "prop.vasePatternInvertHint",
  "vasePatternMore.printFriendly": "prop.vasePrintFriendlyHint",
  "vasePrint.lineWidth": "prop.vaseLineWidthHint",
  "vasePrint.material": "prop.vaseMaterialHint",
  pattiesOutline: "prop.pattiesOutlineHint",
  pattiesLayout: "prop.pattiesLayoutHint",
  pattiesCell: "prop.pattiesCellHint",
  pattiesFocusX: "prop.pattiesFocusHint",
  pattiesFocusY: "prop.pattiesFocusHint",
  pattiesRoundness: "prop.pattiesRoundnessHint",
  pattiesTurn: "prop.pattiesTurnHint",
  pattiesShakeSize: "prop.pattiesShakeSizeHint",
  pattiesShakeTurn: "prop.pattiesShakeTurnHint",
  pattiesHub: "prop.pattiesHubHint",

  // Bricks, architecture, picture frame, turning knob, ladder, platform, stairs, marble track
  brickType: "prop.brickTypeHint",
  brickScale: "prop.brickScaleHint",
  brickCommonSize: "prop.brickCommonSizeHint",
  brickStuds: "prop.brickStudsHint",
  brickHollow: "prop.brickHollowHint",
  brickPlayUnderOwn: "prop.brickPlayUnderOwnHint",
  archPartBevel: "prop.archPartBevelHint",
  archPartClearance: "prop.archPartClearanceHint",
  archPartOpenPanes: "prop.archPartOpenPanesHint",
  archPartLightHole: "prop.archPartLightHoleHint",
  archPartRelief: "prop.archPartReliefHint",
  houseRoofType: "prop.houseRoofTypeHint",
  houseRoofBreak: "prop.houseRoofBreakHint",
  houseRoofHip: "prop.houseRoofHipHint",
  houseRoofLowerPitch: "prop.houseRoofLowerPitchHint",
  houseRoofOverhang: "prop.houseRoofOverhangHint",
  "pictureFrame.profile": "prop.pictureFrameProfileHint",
  "pictureFrame.edge": "prop.pictureFrameEdgeHint",
  "pictureFrame.edgeBreak": "prop.pictureFrameEdgeBreakHint",
  "pictureFrame.mat": "prop.pictureFrameMatHint",
  "pictureFrame.glass": "prop.pictureFrameGlassHint",
  "pictureFrame.turnButtons": "prop.pictureFrameTurnButtonsHint",
  "pictureFrame.hangers": "prop.pictureFrameHangersHint",
  "pictureFrame.outline": "prop.pictureFrameOutlineHint",
  "pictureFrame.pictures": "prop.pictureFramePicturesHint",
  turningKnobGrip: "prop.turningKnobGripHint",
  turningKnobCenter: "prop.turningKnobCenterHint",
  turningKnobPocketRoom: "prop.turningKnobPocketRoomHint",
  turningKnobPocketSide: "prop.turningKnobPocketSideHint",
  turningKnobNotchDepth: "prop.turningKnobNotchDepthHint",
  turningKnobFlutes: "prop.turningKnobFlutesHint",
  turningKnobFluteDepth: "prop.turningKnobFluteDepthHint",
  ladderCage: "prop.ladderCageHint",
  ladderBracketSetback: "prop.ladderBracketSetbackHint",
  platformGrating: "prop.platformGratingHint",
  platformBarsAlong: "prop.platformBarsAlongHint",
  platformOpening: "prop.platformOpeningHint",
  platformToePlate: "prop.platformToePlateHint",
  platformMidrail: "prop.platformMidrailHint",
  stairsStyle: "prop.stairsStyleHint",
  stairsRailing: "prop.stairsRailingHint",
  stairsRisers: "prop.stairsRisersHint",
  stairsTread: "prop.stairsTreadHint",
  marbleTrackType: "prop.marbleTrackTypeHint",
  towerPart: "prop.towerPartHint",
  towerFace: "prop.towerFaceHint",
  towerEnd: "prop.towerEndHint",
  towerPlay: "prop.towerPlayHint",
  panelScaleType: "prop.panelScaleTypeHint",
  panelScaleAngle: "prop.panelScaleAngleHint",
  panelScaleRotation: "prop.panelScaleRotationHint",
  panelScaleLabels: "prop.panelScaleLabelsHint",
  panelScaleSteps: "prop.panelScaleStepsHint",
  panelScaleMinor: "prop.panelScaleMinorHint",
  panelScaleArc: "prop.panelScaleArcHint",
};

export function defaultPropertyHintKey(propertyId: string | undefined): MessageKey | undefined {
  return propertyId ? DEFAULT_PROPERTY_HINT_KEYS[propertyId] : undefined;
}

/** Data attributes placed on the name element of a setting or tool option that has an explanation. */
export function settingHintProps(label: string, hint?: string, picture?: SettingPictureId): Record<string, string> {
  const trimmed = hint?.trim();
  if (!trimmed) return {};
  const props: Record<string, string> = {
    [SETTING_CARD_TEXT]: trimmed,
    [SETTING_CARD_TITLE]: label,
    "data-help-keep": "",
  };
  if (picture && SETTING_PICTURE_SET.has(picture)) props[SETTING_CARD_PICTURE] = picture;
  return props;
}

export type InlineSettingCard = {
  element: HTMLElement;
  title: string;
  card: ToolCard;
};

function readInlineCard(element: HTMLElement): InlineSettingCard | null {
  const text = element.getAttribute(SETTING_CARD_TEXT)?.trim();
  if (!text) return null;
  const title = element.getAttribute(SETTING_CARD_TITLE)?.trim() || element.textContent?.trim() || "";
  if (!title) return null;
  const pictureAttr = element.getAttribute(SETTING_CARD_PICTURE);
  const picture = pictureAttr && SETTING_PICTURE_SET.has(pictureAttr) ? (pictureAttr as SettingPictureId) : undefined;
  return {
    element,
    title,
    card: {
      t: text,
      u: "",
      ...(picture ? { p: settingPictureUrl(picture), w: SETTING_PICTURE_WIDTH, h: SETTING_PICTURE_HEIGHT } : {}),
    },
  };
}

/**
 * The inline help card for a hovered setting name. Only the name element itself matches (not a nested
 * reset or info button inside it, and not the input field beside it).
 */
export function settingCardOf(target: EventTarget | null): InlineSettingCard | null {
  if (!(target instanceof Element)) return null;
  const element = target.closest<HTMLElement>(`[${SETTING_CARD_TEXT}]`);
  if (!element) return null;
  const nestedControl = target.closest("button, input, select, textarea, a");
  if (nestedControl && nestedControl !== element && element.contains(nestedControl)) return null;
  return readInlineCard(element);
}

/**
 * For Interactive Help: clicking anywhere on a setting row (name or field) shows the same text and
 * picture as resting the pointer on its name.
 */
export function inlineHelpCardFor(hit: Element | null): InlineSettingCard | null {
  const direct = settingCardOf(hit);
  if (direct) return direct;
  if (!hit) return null;
  const label = hit.closest("label");
  if (label) {
    const namedInLabel = label.querySelector<HTMLElement>(`[${SETTING_CARD_TEXT}]`);
    if (namedInLabel) return readInlineCard(namedInLabel);
  }
  const row = hit.closest(".range-property, .select-property, .check-property, .text-property, .edge-modifier-field, .edge-modifier-check, .split-position-control, .mesh-compare-check, .icon-tag-width");
  if (!row) return null;
  const named = row.querySelector<HTMLElement>(`[${SETTING_CARD_TEXT}]`);
  return named ? readInlineCard(named) : null;
}
